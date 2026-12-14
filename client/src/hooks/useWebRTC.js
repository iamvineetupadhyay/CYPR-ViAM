import { useEffect, useRef, useState, useCallback } from 'react';
import { encryptPayload, decryptPayload } from '../utils/cryptoUtils';
import { getWebRTCConfiguration } from '../utils/iceConfig';

export function useWebRTC(socket, roomId, user) {
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isCamOff, setIsCamOff] = useState(false);
  const [isCallConnected, setIsCallConnected] = useState(false);
  const [peerName, setPeerName] = useState('Partner');

  const captureGeneration = useRef(0);
  const sharedDisplay = useRef(null);
  const [mediaError, setMediaError] = useState('');
  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const targetPeerIdRef = useRef(null);
  const isRestartingIceRef = useRef(false);
  const iceQueueRef = useRef([]);

  // Helper to ensure local media tracks are added to RTCPeerConnection cleanly without altering m-line order
  const attachLocalTracks = useCallback((pc) => {
    const peer = pc || pcRef.current;
    const stream = localStreamRef.current;
    if (!peer || !stream) return;
    for (const track of stream.getTracks()) {
      const slot = peer.getTransceivers().find(item => item.receiver.track.kind === track.kind);
      if (!slot) peer.addTrack(track, stream);
      else {
        slot.direction = 'sendrecv';
        slot.sender.setStreams?.(stream);
        slot.sender.replaceTrack(track).catch(error => setMediaError(error.message));
      }
    }
  }, []);

  // Initialize Local Media Stream (Camera + Mic) ON DEMAND
  const initLocalMedia = useCallback(async (isVideo = true, withAudio = true) => {
    const generation = ++captureGeneration.current;
    setMediaError('');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Open this room over HTTPS to use your camera or microphone.');
      let prefs = {};
      try { prefs = JSON.parse(localStorage.getItem('cypr_user_account')) || {}; } catch {}
      const stream = await navigator.mediaDevices.getUserMedia({
        video: isVideo ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } : false,
        audio: withAudio ? { echoCancellation: prefs.echo !== false, noiseSuppression: true } : false
      });
      if (generation !== captureGeneration.current) {
        stream.getTracks().forEach(track => track.stop());
        return null;
      }
      stream.getAudioTracks().forEach(track => { track.enabled = !prefs.moff; });
      stream.getVideoTracks().forEach(track => { track.enabled = !prefs.coff; });
      localStreamRef.current?.getTracks().forEach(track => track.stop());
      localStreamRef.current = stream;
      setLocalStream(stream);
      setIsMicMuted(!withAudio || Boolean(prefs.moff));
      setIsCamOff(!isVideo || Boolean(prefs.coff));
      attachLocalTracks();
      return stream;
    } catch (error) {
      if (generation === captureGeneration.current) {
        setMediaError(error.name === 'NotAllowedError' ? 'Allow camera or microphone access in your browser, then retry.' :
          error.name === 'NotFoundError' ? 'No matching device was found. Check your camera and microphone.' : error.message);
      }
      return null;
    }
  }, [attachLocalTracks]);

  // Process queued ICE candidates
  const processIceQueue = useCallback(async (pc) => {
    const peer = pc || pcRef.current;
    if (!peer || !peer.remoteDescription) return;
    while (iceQueueRef.current.length > 0) {
      const cand = iceQueueRef.current.shift();
      try {
        await peer.addIceCandidate(new RTCIceCandidate(cand));
      } catch (err) {
        console.warn('[WebRTC] Error adding queued ICE candidate:', err?.message || err);
      }
    }
  }, []);

  // Helper to create RTCPeerConnection with STUN + TURN relay and cross-network resilience
  const createPeerConnection = useCallback((targetSocketId, answering = false) => {
    if (pcRef.current && pcRef.current.signalingState !== 'closed') {
      try {
        pcRef.current.close();
      } catch { }
      pcRef.current = null;
    }

    const rtcConfig = getWebRTCConfiguration();
    console.log('[WebRTC] Creating RTCPeerConnection with global STUN/TURN relays:', rtcConfig.iceServers.length, 'servers');
    try {
      if (JSON.parse(localStorage.getItem('cypr_user_account'))?.relay) rtcConfig.iceTransportPolicy = 'relay';
    } catch {}
    const pc = new RTCPeerConnection(rtcConfig);
    pcRef.current = pc;
    targetPeerIdRef.current = targetSocketId;
    isRestartingIceRef.current = false;

    if (!answering) {
      for (const kind of ['audio', 'video']) {
        const track = localStreamRef.current?.getTracks().find(item => item.kind === kind);
        if (track) pc.addTransceiver(track, { direction: 'sendrecv', streams: [localStreamRef.current] });
        else pc.addTransceiver(kind, { direction: 'recvonly' });
      }
    }

    // Handle remote tracks
    pc.ontrack = (event) => {
      console.log('[WebRTC] Remote track received:', event.track?.kind, event.streams);
      let stream = event.streams && event.streams[0];
      if (!stream) {
        setRemoteStream(prev => {
          const s = prev || new MediaStream();
          if (!s.getTracks().some(t => t.id === event.track.id)) {
            s.addTrack(event.track);
          }
          return new MediaStream(s.getTracks());
        });
      } else {
        setRemoteStream(stream);
      }
    };

    // Send local E2EE encrypted ICE candidates to target peer via signaling socket
    pc.onicecandidate = async (event) => {
      if (!event.candidate || !socket) return;
      const targetId = targetPeerIdRef.current || targetSocketId;
      try {
        const candidateData = event.candidate.toJSON ? event.candidate.toJSON() : event.candidate;
        const encryptedCandidate = await encryptPayload(candidateData, roomId);
        socket.emit('webrtc-ice-candidate', {
          targetSocketId: targetId || null,
          candidate: encryptedCandidate
        });
      } catch (err) {
        console.warn('[WebRTC] Failed to send ICE candidate:', err);
      }
    };

    // Monitor ICE connection status for cross-network connectivity and automatic recovery
    pc.oniceconnectionstatechange = () => {
      console.log('[WebRTC] ICE Connection State changed to:', pc.iceConnectionState);
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        setIsCallConnected(true);
        isRestartingIceRef.current = false;
      } else if (pc.iceConnectionState === 'failed') {
        console.warn('[WebRTC] ICE connection failed across networks. Triggering automatic ICE restart...');
        if (!isRestartingIceRef.current && targetPeerIdRef.current && pc.signalingState !== 'closed') {
          isRestartingIceRef.current = true;
          try {
            if (typeof pc.restartIce === 'function') {
              pc.restartIce();
            }
          } catch (restartErr) {
            console.warn('[WebRTC] native restartIce error:', restartErr);
          }
        }
      } else if (pc.iceConnectionState === 'disconnected') {
        console.log('[WebRTC] ICE disconnected (temporary network blip or carrier switch)');
      }
    };

    pc.onconnectionstatechange = () => {
      console.log('[WebRTC] Peer Connection state:', pc.connectionState);
      if (pc.connectionState === 'connected') {
        setIsCallConnected(true);
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        setIsCallConnected(false);
      }
    };

    return pc;
  }, [socket, roomId, attachLocalTracks]);

  // Create WebRTC SDP Offer and Send to Target Peer (Supports ICE restart for network handoffs)
  const createOfferAndSend = useCallback(async (targetSocketId, options = {}) => {
    console.log('[WebRTC] Creating SDP offer for target peer:', targetSocketId, options);
    let pc = pcRef.current;
    if (!pc || pc.signalingState === 'closed') {
      pc = createPeerConnection(targetSocketId);
    }

    // State guard: Do NOT create offer if already in middle of negotiation (glare prevention)
    if (pc.signalingState !== 'stable') {
      console.warn('[WebRTC] Skipping createOffer because signalingState is already negotiating:', pc.signalingState);
      return;
    }

    attachLocalTracks(pc);

    try {
      const offerOptions = {
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
        iceRestart: !!options.iceRestart
      };
      const offer = await pc.createOffer(offerOptions);
      if (pc.signalingState !== 'stable') {
        console.warn('[WebRTC] signalingState changed during offer creation; aborting setLocalDescription. State:', pc.signalingState);
        return;
      }
      await pc.setLocalDescription(offer);
      const encryptedOffer = await encryptPayload(offer, roomId);
      if (socket) {
        socket.emit('webrtc-offer', {
          targetSocketId,
          offer: encryptedOffer,
          sender: { name: user?.name }
        });
      }
    } catch (err) {
      console.error('[WebRTC] Error creating SDP offer:', err);
    }
  }, [createPeerConnection, socket, roomId, user, attachLocalTracks]);

  // Stop Media Tracks (Turn Camera / Mic OFF)
  const stopLocalMedia = useCallback(() => {
    ++captureGeneration.current;
    sharedDisplay.current?.getTracks().forEach(track => track.stop());
    sharedDisplay.current = null;
    iceQueueRef.current = [];
    targetPeerIdRef.current = null;
    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch { }
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        try { track.stop(); } catch { }
      });
      localStreamRef.current = null;
    }
    setLocalStream(null);
    setRemoteStream(null);
    setIsCallConnected(false);
  }, []);

  useEffect(() => {
    if (!socket) return;

    // 1. Peer joined and notified us to initiate WebRTC offer
    const handlePeerReady = async ({ initiatorId, user: remoteUser }) => {
      console.log('[WebRTC] Peer is ready for connection:', initiatorId);
      if (remoteUser?.name) setPeerName(remoteUser.name);
      if (initiatorId && initiatorId !== socket.id) {
        // Only initiate if we don't have an in-flight offer/negotiation
        if (!pcRef.current || pcRef.current.signalingState === 'stable') {
          createOfferAndSend(initiatorId);
        }
      }
    };

    // 2. Incoming offer from the other peer
    const handleOffer = async ({ offer, senderSocketId, sender }) => {
      console.log('[WebRTC] Received E2EE encrypted offer from:', senderSocketId);
      if (sender?.name) setPeerName(sender.name);

      let pc = pcRef.current;
      if (!pc || pc.signalingState === 'closed') {
        pc = createPeerConnection(senderSocketId, true);
      }


      try {
        const rawOffer = await decryptPayload(offer, roomId);
        if (!rawOffer) return;

        // Glare resolution: If in have-local-offer, rollback local offer to accept remote offer
        if (pc.signalingState !== 'stable') {
          console.warn('[WebRTC] Offer collision/glare detected. Rolling back local offer to accept remote offer.');
          try {
            await pc.setLocalDescription({ type: 'rollback' });
          } catch (rbErr) {
            console.warn('[WebRTC] Rollback error, creating fresh RTCPeerConnection:', rbErr?.message || rbErr);
            pc = createPeerConnection(senderSocketId, true);
      
          }
        }

        // Set remote description with clean fallback if previous session left incompatible m-lines
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(rawOffer));
        } catch (srdErr) {
          console.warn('[WebRTC] m-line or session mismatch in setRemoteDescription. Recreating clean RTCPeerConnection...', srdErr?.message || srdErr);
          pc = createPeerConnection(senderSocketId, true);
    
          await pc.setRemoteDescription(new RTCSessionDescription(rawOffer));
        }

        attachLocalTracks(pc);
        await processIceQueue(pc);

        // State check before answering: we must be in have-remote-offer
        if (pc.signalingState !== 'have-remote-offer') {
          console.warn('[WebRTC] Cannot create answer: unexpected signalingState:', pc.signalingState);
          return;
        }

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        const encryptedAnswer = await encryptPayload(answer, roomId);
        socket.emit('webrtc-answer', {
          targetSocketId: senderSocketId,
          answer: encryptedAnswer
        });
      } catch (err) {
        console.error('[WebRTC] Error handling offer:', err);
      }
    };

    // 3. Incoming answer from peer
    const handleAnswer = async ({ answer }) => {
      console.log('[WebRTC] Received E2EE encrypted answer');
      if (pcRef.current && answer) {
        // Strict guard: ignore duplicate or late answers when already stable or closed
        if (pcRef.current.signalingState !== 'have-local-offer') {
          console.log('[WebRTC] Ignoring answer: connection is not expecting an answer (state is:', pcRef.current.signalingState, ')');
          return;
        }

        try {
          const rawAnswer = await decryptPayload(answer, roomId);
          if (rawAnswer && pcRef.current.signalingState === 'have-local-offer') {
            await pcRef.current.setRemoteDescription(new RTCSessionDescription(rawAnswer));
            await processIceQueue(pcRef.current);
          }
        } catch (err) {
          console.error('[WebRTC] Error setting remote description:', err);
        }
      }
    };

    // 4. Incoming ICE candidate
    const handleCandidate = async ({ candidate }) => {
      if (candidate) {
        try {
          const rawCandidate = await decryptPayload(candidate, roomId);
          if (rawCandidate && (rawCandidate.candidate || rawCandidate.sdpMid !== null)) {
            if (pcRef.current && pcRef.current.remoteDescription && pcRef.current.remoteDescription.type) {
              await pcRef.current.addIceCandidate(new RTCIceCandidate(rawCandidate));
            } else {
              iceQueueRef.current.push(rawCandidate);
            }
          }
        } catch (err) {
          console.warn('[WebRTC] Non-fatal notice adding ICE candidate:', err?.message || err);
        }
      }
    };

    // 5. User left or call ended
    const handleUserLeft = () => {
      console.log('[WebRTC] Peer left room');
      stopLocalMedia();
    };

    const handleCallEnded = () => {
      console.log('[WebRTC] Call ended signaling received');
      stopLocalMedia();
    };

    const onCallAccepted = ({ fromSocketId }) => {
      if (fromSocketId && localStreamRef.current) createOfferAndSend(fromSocketId);
    };
    socket.on('call-accepted', onCallAccepted);
    socket.on('call-declined', handleCallEnded);
    socket.on('peer-ready', handlePeerReady);
    socket.on('webrtc-offer', handleOffer);
    socket.on('webrtc-answer', handleAnswer);
    socket.on('webrtc-ice-candidate', handleCandidate);
    socket.on('call-ended', handleCallEnded);
    socket.on('user-left', handleUserLeft);

    return () => {
      socket.off('call-accepted', onCallAccepted);
      socket.off('call-declined', handleCallEnded);
      socket.off('peer-ready', handlePeerReady);
      socket.off('webrtc-offer', handleOffer);
      socket.off('webrtc-answer', handleAnswer);
      socket.off('webrtc-ice-candidate', handleCandidate);
      socket.off('call-ended', handleCallEnded);
      socket.off('user-left', handleUserLeft);
    };
  }, [socket, createPeerConnection, createOfferAndSend, attachLocalTracks, processIceQueue, stopLocalMedia, roomId]);

  // Start Call (Trigger Camera / Mic On Demand)
  const startLocalCall = useCallback(async (isVideo = true, withAudio = true) => {
    const stream = await initLocalMedia(isVideo, withAudio);
    return stream;
  }, [initLocalMedia]);

  useEffect(() => () => stopLocalMedia(), [roomId, stopLocalMedia]);

  const setDisplayStream = async (stream) => {
    const sender = pcRef.current?.getTransceivers().find(item => item.receiver.track.kind === 'video')?.sender;
    if (!sender && stream) throw new Error('Connect to the call before sharing your screen.');
    await sender?.replaceTrack(stream?.getVideoTracks()[0] || localStreamRef.current?.getVideoTracks()[0] || null);
    sharedDisplay.current?.getTracks().forEach(track => track.stop());
    sharedDisplay.current = stream;
  };

  // Toggle Microphone
  const toggleMic = () => {
    if (localStreamRef.current) {
      const audioTracks = localStreamRef.current.getAudioTracks();
      if (audioTracks.length > 0) {
        const nextState = !audioTracks[0].enabled;
        audioTracks[0].enabled = nextState;
        setIsMicMuted(!nextState);
      }
    }
  };

  // Toggle Camera
  const toggleCam = () => {
    if (localStreamRef.current) {
      const videoTracks = localStreamRef.current.getVideoTracks();
      if (videoTracks.length > 0) {
        const nextState = !videoTracks[0].enabled;
        videoTracks[0].enabled = nextState;
        setIsCamOff(!nextState);
      }
    }
  };

  return {
    localStream,
    remoteStream,
    isMicMuted,
    isCamOff,
    isCallConnected,
    peerName,
    startLocalCall,
    mediaError,
    setDisplayStream,
    createOfferAndSend,
    stopLocalMedia,
    toggleMic,
    toggleCam
  };
}