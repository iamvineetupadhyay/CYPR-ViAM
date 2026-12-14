import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Phone, PhoneOff, Video, VideoOff, Mic, MicOff,
  ShieldCheck, Monitor, Volume2, VolumeX, Maximize2,
  Minimize2, Grid, User, RefreshCw, MessageSquare, ArrowLeft,
  Sparkles, Settings, Activity
} from 'lucide-react';
import { getT } from '../utils/themeTokens';

export default function CallPage({
  currentUser,
  roomId,
  socket,
  roomUsers,
  initialIsVideo = true,
  isInitiator = false,
  webrtc,
  onBackToChat,
  onCallFinished,
  onMinimizeCall,
  theme = 'light'
}) {
  const T = getT(theme);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteBgVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);

  const [isVideoCall, setIsVideoCall] = useState(initialIsVideo);
  const [callTime, setCallTime] = useState(0);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [screenStream, setScreenStream] = useState(null);
  const [isSpeakerMuted, setIsSpeakerMuted] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [facingMode, setFacingMode] = useState('user');
  const [audioLevel, setAudioLevel] = useState(0);

  // Dynamic Camera Orientation (Portrait vs Landscape)
  const [isRemotePortrait, setIsRemotePortrait] = useState(false);
  const [isLocalPortrait, setIsLocalPortrait] = useState(false);

  const detectRemoteOrientation = useCallback(() => {
    if (remoteVideoRef.current) {
      const { videoWidth, videoHeight } = remoteVideoRef.current;
      if (videoWidth && videoHeight) {
        setIsRemotePortrait(videoHeight > videoWidth);
      }
    }
  }, []);

  const detectLocalOrientation = useCallback(() => {
    if (localVideoRef.current) {
      const { videoWidth, videoHeight } = localVideoRef.current;
      if (videoWidth && videoHeight) {
        setIsLocalPortrait(videoHeight > videoWidth);
      }
    }
  }, []);

  const {
    localStream, remoteStream,
    isMicMuted, isCamOff, isCallConnected,
    peerName, startLocalCall, createOfferAndSend,
    stopLocalMedia, toggleMic, toggleCam
  } = webrtc || {};

  // Initialize Call on Mount: start local media, and ONLY emit call-invite if this user is the initiator!
  useEffect(() => {
    let mounted = true;
    const initCall = async () => {
      if (mounted && startLocalCall && !localStream) {
        const stream = await startLocalCall(isVideoCall);
        if (!mounted || !stream) return;
        if (!isInitiator) socket?.emit('call-accepted', { to: roomId });
        if (socket && isInitiator) {
          console.log('[CallPage] Initiator emitting call-invite to room:', roomId);
          socket.emit('call-invite', { isVideo: isVideoCall, to: roomId });
        }
      }
    };
    initCall();

    return () => {
      mounted = false;
    };
  }, [attempt, startLocalCall, isVideoCall, socket, isInitiator, roomId]);

  // Socket event listeners for call lifecycle
  useEffect(() => {
    if (!socket) return;

    const handleCallEnded = () => {
      console.log('[CallPage] Call ended by partner');
      stopLocalMedia?.();
      onCallFinished?.();
    };

    const handleCallDeclined = () => {
      console.log('[CallPage] Call declined by partner');
      stopLocalMedia?.();
      alert('Partner declined the call.');
      onCallFinished?.();
    };

    const handleUserLeft = () => {
      console.log('[CallPage] Partner left room');
      stopLocalMedia?.();
      onCallFinished?.();
    };

    socket.on('call-ended', handleCallEnded);
    socket.on('call-declined', handleCallDeclined);
    socket.on('user-left', handleUserLeft);

    return () => {
      socket.off('call-ended', handleCallEnded);
      socket.off('call-declined', handleCallDeclined);
      socket.off('user-left', handleUserLeft);
    };
  }, [socket, createOfferAndSend, stopLocalMedia, onCallFinished]);

  // Attach local media stream to local video element
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      if (localVideoRef.current.srcObject !== localStream) {
        localVideoRef.current.srcObject = localStream;
      }
      localVideoRef.current.play()
        .then(() => detectLocalOrientation())
        .catch((err) => {
          if (err.name !== 'AbortError') console.warn('[CallPage] Local video play notice:', err?.message || err);
        });
    }
  }, [localStream, isCamOff, detectLocalOrientation]);

  // Attach remote stream to remote video & audio elements without interrupting active playback
  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      if (remoteVideoRef.current.srcObject !== remoteStream) {
        remoteVideoRef.current.srcObject = remoteStream;
      }
      remoteVideoRef.current.play()
        .then(() => detectRemoteOrientation())
        .catch((err) => {
          if (err.name !== 'AbortError') console.warn('[CallPage] Remote video play notice:', err?.message || err);
        });
    }
    if (remoteBgVideoRef.current && remoteStream) {
      if (remoteBgVideoRef.current.srcObject !== remoteStream) {
        remoteBgVideoRef.current.srcObject = remoteStream;
      }
      remoteBgVideoRef.current.play().catch((err) => {
        if (err.name !== 'AbortError') console.warn('[CallPage] Remote BG video notice:', err?.message || err);
      });
    }
    if (remoteAudioRef.current && remoteStream) {
      if (remoteAudioRef.current.srcObject !== remoteStream) {
        remoteAudioRef.current.srcObject = remoteStream;
      }
      remoteAudioRef.current.play().catch((err) => {
        if (err.name !== 'AbortError') console.warn('[CallPage] Remote audio notice:', err?.message || err);
      });
    }
  }, [remoteStream, isCallConnected, isVideoCall, detectRemoteOrientation]);

  // Call duration timer
  useEffect(() => {
    if (!isCallConnected) return;
    const interval = setInterval(() => setCallTime((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, [isCallConnected]);

  // Circular sound-level meter from remote (or local) audio stream
  useEffect(() => {
    const targetStream = (remoteStream && remoteStream.getAudioTracks?.().length > 0)
      ? remoteStream
      : (localStream && localStream.getAudioTracks?.().length > 0 ? localStream : null);
    if (!targetStream) {
      setAudioLevel(0);
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    let rafId = null;
    let ctx = null;
    try {
      ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(targetStream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / (data.length * 255);
        setAudioLevel(Math.min(1, avg * 2.4));
        rafId = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      setAudioLevel(0);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (ctx && ctx.state !== 'closed') ctx.close().catch(() => {});
    };
  }, [remoteStream, localStream]);

  const formatTimer = (secs) => {
    const mins = Math.floor(secs / 60);
    const remainingSecs = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(remainingSecs).padStart(2, '0')}`;
  };

  const handleEndCall = () => {
    if (socket) {
      socket.emit('call-ended', { to: roomId });
    }
    if (screenStream) {
      screenStream.getTracks().forEach((track) => track.stop());
    }
    stopLocalMedia();
    onCallFinished?.();
  };

  const handleToggleScreenShare = async () => {
    if (isScreenSharing && screenStream) {
      await webrtc.setDisplayStream(null);
      if (localVideoRef.current) localVideoRef.current.srcObject = localStream;
      setScreenStream(null);
      setIsScreenSharing(false);
    } else {
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        try { await webrtc.setDisplayStream(stream); }
        catch (error) { stream.getTracks().forEach(track => track.stop()); throw error; }
        setScreenStream(stream);
        setIsScreenSharing(true);
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
        stream.getVideoTracks()[0].onended = async () => {
          await webrtc.setDisplayStream(null);
          setIsScreenSharing(false);
          setScreenStream(null);
          if (localVideoRef.current && localStream) {
            localVideoRef.current.srcObject = localStream;
          }
        };
      } catch (err) {
        console.warn('[Screen Share Cancelled / Error]:', err);
      }
    }
  };

  const handleRotateCamera = async () => {
    const nextMode = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextMode);
    if (!navigator.mediaDevices?.getUserMedia || !localStream) return;
    try {
      const newCamStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: nextMode } }
      });
      const newTrack = newCamStream.getVideoTracks()[0];
      if (!newTrack) return;

      const oldTrack = localStream.getVideoTracks()[0];
      if (oldTrack) {
        localStream.removeTrack(oldTrack);
        oldTrack.stop();
      }
      localStream.addTrack(newTrack);

      const sender = webrtc?.peerConnection?.getSenders?.()?.find(s => s.track?.kind === 'video');
      if (sender) {
        await sender.replaceTrack(newTrack);
      }

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = localStream;
      }
    } catch (err) {
      console.warn('[CallPage] Camera rotate notice:', err?.message || err);
    }
  };

  const partner = roomUsers.find((u) => u.socketId !== socket?.id);
  const displayName = partner?.name || peerName || 'Partner';
  const callStatusLabel = isCallConnected
    ? `Connected (${formatTimer(callTime)})`
    : partner
      ? 'Alerting...'
      : 'Calling...';
  const hasRemoteVideo = Boolean(
    isVideoCall &&
    isCallConnected &&
    remoteStream &&
    remoteStream.getVideoTracks &&
    remoteStream.getVideoTracks().length > 0
  );

  return (
    <div className="call-page app-surface" style={{
      width: '100vw', height: '100dvh', minHeight: '100vh',
      background: 'var(--bg)', color: T.isLight ? '#1D1D1F' : '#fafafa',
      display: 'flex', flexDirection: 'column',
      position: 'fixed', inset: 0, zIndex: 9999,
      fontFamily: 'var(--sans)',
      overflow: 'hidden'
    }}>
      {/* Persistent Pastel Tricolor Mesh Background */}
      <div className="bg" aria-hidden="true"><i className="g"></i><i className="h"></i></div>

      {/* Hidden Audio Element for Remote Sound Output */}
      <audio ref={remoteAudioRef} autoPlay playsInline muted={isSpeakerMuted} />

      {/* ═══════ TOP CONTROLS BAR ═══════ */}
      <div className="call-top-controls" style={{
        width: 'calc(100% - 28px)',
        maxWidth: '1120px',
        margin: '16px auto 0',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: '10px',
        zIndex: 20, flexShrink: 0
      }}>
        {/* Left: Back Navigation & Room Code */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={onBackToChat}
            style={{
              background: T.isLight ? 'rgba(255, 255, 255, 0.72)' : 'rgba(255, 255, 255, 0.08)',
              backdropFilter: 'blur(20px) saturate(180%)',
              WebkitBackdropFilter: 'blur(20px) saturate(180%)',
              border: T.isLight ? '1px solid rgba(255, 255, 255, 0.88)' : '1px solid rgba(255, 255, 255, 0.14)',
              borderRadius: '9999px', width: '38px', height: '38px',
              color: T.isLight ? '#1D1D1F' : '#fafafa',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', transition: 'all 0.15s',
              boxShadow: '0 4px 14px rgba(29, 29, 31, 0.05)'
            }}
            title="Back to Lounge Chat"
          >
            <ArrowLeft size={16} strokeWidth={1.6} />
          </button>

          <div style={{
            background: T.isLight ? 'rgba(255, 255, 255, 0.72)' : 'rgba(255, 255, 255, 0.08)',
            backdropFilter: 'blur(20px) saturate(180%)',
            WebkitBackdropFilter: 'blur(20px) saturate(180%)',
            border: T.isLight ? '1px solid rgba(255, 255, 255, 0.88)' : '1px solid rgba(255, 255, 255, 0.14)',
            borderRadius: '9999px', padding: '7px 14px',
            fontSize: '12.5px', fontWeight: 600,
            color: T.isLight ? '#1D1D1F' : '#fafafa',
            display: 'flex', alignItems: 'center', gap: '6px',
            boxShadow: '0 4px 14px rgba(29, 29, 31, 0.05)'
          }}>
            <ShieldCheck size={14} strokeWidth={1.6} color={T.isLight ? '#1D1D1F' : '#fafafa'} />
            <span style={{ maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{roomId}</span>
          </div>
        </div>

        {/* Center: Calling Status ("Calling...", "Alerting...", "Connected (05:45)") */}
        <div style={{
          background: T.isLight ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.10)',
          backdropFilter: 'blur(20px) saturate(180%)',
          WebkitBackdropFilter: 'blur(20px) saturate(180%)',
          border: T.isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.16)',
          borderRadius: '9999px', padding: '7px 16px',
          display: 'flex', alignItems: 'center', gap: '8px',
          boxShadow: '0 4px 14px rgba(29, 29, 31, 0.05)'
        }}>
          <span style={{
            width: 8, height: 8, borderRadius: '50%',
            background: isCallConnected ? '#9EEFE5' : '#F2DFBA',
            border: '1px solid rgba(29, 29, 31, 0.18)',
            flexShrink: 0
          }} />
          <span style={{ fontSize: '12.5px', fontWeight: 700, color: T.isLight ? '#1D1D1F' : '#fafafa', whiteSpace: 'nowrap' }}>
            {callStatusLabel}
          </span>
        </div>

        {/* Right: Chat Toggle & Camera Rotate */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={() => (onMinimizeCall ? onMinimizeCall() : onBackToChat?.())}
            style={{
              background: T.isLight ? 'rgba(255, 255, 255, 0.72)' : 'rgba(255, 255, 255, 0.08)',
              backdropFilter: 'blur(20px) saturate(180%)',
              WebkitBackdropFilter: 'blur(20px) saturate(180%)',
              border: T.isLight ? '1px solid rgba(255, 255, 255, 0.88)' : '1px solid rgba(255, 255, 255, 0.14)',
              borderRadius: '9999px', padding: '7px 14px',
              color: T.isLight ? '#1D1D1F' : '#fafafa',
              fontSize: '12.5px', fontWeight: 600,
              display: 'inline-flex', alignItems: 'center', gap: '6px',
              cursor: 'pointer', transition: 'all 0.15s',
              boxShadow: '0 4px 14px rgba(29, 29, 31, 0.05)'
            }}
            title={`Chat with ${displayName}`}
          >
            <MessageSquare size={14} strokeWidth={1.6} />
            <span className="mobile-text-hidden">Chat</span>
          </button>

          <button
            type="button"
            onClick={handleRotateCamera}
            disabled={!isVideoCall}
            style={{
              width: 38, height: 38, borderRadius: '9999px',
              background: T.isLight ? 'rgba(255, 255, 255, 0.72)' : 'rgba(255, 255, 255, 0.08)',
              backdropFilter: 'blur(20px) saturate(180%)',
              WebkitBackdropFilter: 'blur(20px) saturate(180%)',
              border: T.isLight ? '1px solid rgba(255, 255, 255, 0.88)' : '1px solid rgba(255, 255, 255, 0.14)',
              color: T.isLight ? '#1D1D1F' : '#fafafa',
              opacity: !isVideoCall ? 0.45 : 1,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: !isVideoCall ? 'not-allowed' : 'pointer',
              boxShadow: '0 4px 14px rgba(29, 29, 31, 0.05)'
            }}
            title="Rotate Camera (Front / Back)"
          >
            <RefreshCw size={15} strokeWidth={1.6} />
          </button>
        </div>
      </div>

      {/* Media / HTTPS Notice Pill */}
      {webrtc.mediaError && (
        <div
          role="alert"
          style={{
            width: 'calc(100% - 28px)',
            maxWidth: '680px',
            margin: '12px auto 0',
            padding: '10px 16px',
            borderRadius: '9999px',
            background: T.isLight ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.08)',
            backdropFilter: 'blur(20px) saturate(180%)',
            WebkitBackdropFilter: 'blur(20px) saturate(180%)',
            border: T.isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.16)',
            boxShadow: '0 8px 24px rgba(29, 29, 31, 0.05)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px',
            fontSize: '12.5px', fontWeight: 500,
            color: T.isLight ? '#1D1D1F' : '#fafafa',
            zIndex: 20, flexShrink: 0
          }}
        >
          <span>{webrtc.mediaError}</span>
          <button
            type="button"
            onClick={() => setAttempt(value => value + 1)}
            style={{
              padding: '5px 14px', borderRadius: '9999px',
              background: T.isLight ? '#1D1D1F' : '#fafafa',
              color: T.isLight ? '#FFFFFF' : '#0a0a0a',
              border: 'none', fontSize: '11.5px', fontWeight: 600,
              cursor: 'pointer', flexShrink: 0
            }}
          >
            Retry
          </button>
        </div>
      )}

      {/* ═══════ MAIN STAGE AREA ═══════ */}
      <main style={{ flex: 1, position: 'relative', background: 'transparent', overflow: 'hidden', zIndex: 2 }}>

        {/* Ambient Blurred Video Background for Portrait Feeds */}
        {hasRemoteVideo && isRemotePortrait && (
          <video
            ref={remoteBgVideoRef}
            autoPlay
            playsInline
            muted
            style={{
              position: 'absolute',
              inset: '-40px',
              width: 'calc(100% + 80px)',
              height: 'calc(100% + 80px)',
              objectFit: 'cover',
              filter: 'blur(45px) brightness(0.75) saturate(1.2)',
              zIndex: 1,
              pointerEvents: 'none'
            }}
          />
        )}

        {/* Primary Remote Video Feed: Adaptive Portrait / Landscape Presentation */}
        {hasRemoteVideo && (
          <div style={{
            position: 'absolute',
            inset: '14px 14px 96px',
            zIndex: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none'
          }}>
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              muted
              onLoadedMetadata={detectRemoteOrientation}
              onResize={detectRemoteOrientation}
              onTimeUpdate={detectRemoteOrientation}
              style={{
                width: isRemotePortrait ? 'auto' : '100%',
                height: '100%',
                maxHeight: '100%',
                maxWidth: '100%',
                aspectRatio: isRemotePortrait ? '9 / 16' : 'auto',
                objectFit: isRemotePortrait ? 'contain' : 'cover',
                borderRadius: '26px',
                boxShadow: '0 20px 50px rgba(29, 29, 31, 0.16)',
                border: T.isLight ? '1px solid rgba(255, 255, 255, 0.85)' : '1px solid rgba(255, 255, 255, 0.16)',
                pointerEvents: 'auto',
                background: 'rgba(29, 29, 31, 0.85)',
                transition: 'all 0.3s ease'
              }}
            />
          </div>
        )}

        {/* Center Circular DP with Sound-Level Ring & Username */}
        {!hasRemoteVideo && (
          <div style={{
            position: 'absolute', inset: 0, zIndex: 3,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: '24px 24px 104px'
          }}>
            <div style={{
              textAlign: 'center',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px'
            }}>
              {/* Circular DP with Live Circular Sound-Level Rings */}
              <div style={{
                position: 'relative',
                width: '132px', height: '132px',
                display: 'flex', alignItems: 'center', justifyContent: 'center'
              }}>
                {/* Outer sound-reactive pastel halo */}
                <div style={{
                  position: 'absolute', inset: 0, borderRadius: '50%',
                  background: 'linear-gradient(135deg, rgba(158, 239, 229, 0.55), rgba(242, 223, 186, 0.45), rgba(232, 199, 202, 0.55))',
                  transform: `scale(${1 + audioLevel * 0.28})`,
                  opacity: isCallConnected ? 0.35 + audioLevel * 0.55 : 0.3,
                  transition: 'transform 0.09s ease-out, opacity 0.12s ease-out',
                  pointerEvents: 'none'
                }} />

                {/* Inner sound-level border ring */}
                <div style={{
                  position: 'absolute', inset: '9px', borderRadius: '50%',
                  border: `2.5px solid ${isCallConnected ? '#9EEFE5' : '#F2DFBA'}`,
                  transform: `scale(${1 + audioLevel * 0.14})`,
                  opacity: 0.55 + audioLevel * 0.45,
                  transition: 'transform 0.08s ease-out, opacity 0.1s ease-out',
                  pointerEvents: 'none'
                }} />

                {/* Circular DP */}
                <div style={{
                  position: 'relative', zIndex: 2,
                  padding: '3px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #9EEFE5 0%, #F2DFBA 50%, #E8C7CA 100%)',
                  boxShadow: '0 8px 24px rgba(29, 29, 31, 0.08)'
                }}>
                  {partner?.avatar ? (
                    <img
                      src={partner.avatar}
                      alt={displayName}
                      style={{
                        width: '96px', height: '96px', borderRadius: '50%',
                        objectFit: 'cover', display: 'block',
                        border: T.isLight ? '2px solid #FFFFFF' : '2px solid rgba(255, 255, 255, 0.18)'
                      }}
                    />
                  ) : (
                    <div style={{
                      width: '96px', height: '96px', borderRadius: '50%',
                      background: T.isLight ? 'rgba(255, 255, 255, 0.94)' : '#18181b',
                      border: T.isLight ? '2px solid #FFFFFF' : '2px solid rgba(255, 255, 255, 0.18)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '36px', fontWeight: 700,
                      color: T.isLight ? '#1D1D1F' : '#fafafa'
                    }}>
                      {displayName ? displayName[0].toUpperCase() : 'P'}
                    </div>
                  )}
                </div>
              </div>

              {/* Username / Display Name */}
              <h2 style={{
                margin: 0, fontSize: '20px', fontWeight: 700,
                color: T.isLight ? '#1D1D1F' : '#fafafa',
                letterSpacing: '-0.02em'
              }}>
                {partner?.username ? `@${partner.username}` : displayName}
              </h2>
            </div>
          </div>
        )}

        {/* Local PIP Preview Video (Frosted Glass Card) */}
        <div style={{
          position: 'absolute',
          bottom: 'clamp(92px, 13vh, 112px)',
          right: 'clamp(14px, 3vw, 28px)',
          zIndex: 40,
          width: isLocalPortrait ? 'clamp(100px, 26vw, 135px)' : 'clamp(148px, 36vw, 224px)',
          height: isLocalPortrait ? 'clamp(150px, 36vw, 220px)' : 'clamp(96px, 24vw, 140px)',
          borderRadius: '20px',
          overflow: 'hidden',
          background: T.isLight ? 'rgba(255, 255, 255, 0.65)' : 'rgba(24, 24, 27, 0.85)',
          backdropFilter: 'blur(24px) saturate(180%)',
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
          border: T.isLight ? '1px solid rgba(255, 255, 255, 0.88)' : '1px solid rgba(255, 255, 255, 0.16)',
          boxShadow: T.isLight ? '0 12px 32px rgba(29, 29, 31, 0.08)' : '0 12px 32px rgba(0, 0, 0, 0.45)',
          transition: 'all 0.3s cubic-bezier(0.2, 0.8, 0.2, 1)'
        }}>
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            onLoadedMetadata={detectLocalOrientation}
            onResize={detectLocalOrientation}
            onTimeUpdate={detectLocalOrientation}
            style={{
              width: '100%', height: '100%', objectFit: 'cover',
              transform: facingMode === 'user' ? 'scaleX(-1)' : 'none',
              display: !isCamOff ? 'block' : 'none'
            }}
          />
          {isCamOff && (
            <div style={{
              height: '100%', display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center',
              color: T.isLight ? '#515154' : '#a1a1aa', gap: '6px'
            }}>
              <VideoOff size={20} strokeWidth={1.5} />
              <span style={{ fontSize: '11px', fontWeight: 600 }}>Camera off</span>
            </div>
          )}

          <div style={{
            position: 'absolute', bottom: '8px', left: '8px',
            background: T.isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(9, 9, 11, 0.8)',
            backdropFilter: 'blur(12px)',
            border: T.isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.12)',
            borderRadius: '9999px', padding: '3px 9px',
            fontSize: '11px', fontWeight: 600,
            color: T.isLight ? '#1D1D1F' : '#ffffff',
            display: 'flex', alignItems: 'center', gap: '5px'
          }}>
            {isMicMuted ? <MicOff size={11} strokeWidth={1.8} color="#dc2626" /> : <Mic size={11} strokeWidth={1.8} color={T.isLight ? '#1D1D1F' : '#9EEFE5'} />}
            <span>You</span>
          </div>
        </div>
        {/* Floating Pill Call Control Dock */}
        <div
          role="toolbar"
          aria-label="Call controls"
          style={{
            position: 'absolute',
            bottom: '22px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 60,
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '9px 14px',
            borderRadius: '9999px',
            background: T.isLight ? 'rgba(255, 255, 255, 0.78)' : 'rgba(18, 18, 20, 0.82)',
            backdropFilter: 'blur(24px) saturate(180%)',
            WebkitBackdropFilter: 'blur(24px) saturate(180%)',
            border: T.isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.16)',
            boxShadow: T.isLight ? '0 12px 36px rgba(29, 29, 31, 0.10)' : '0 12px 36px rgba(0, 0, 0, 0.5)'
          }}
        >
          {/* Toggle Microphone */}
          <button
            type="button"
            onClick={toggleMic}
            style={{
              width: '46px', height: '46px', borderRadius: '9999px',
              background: isMicMuted
                ? 'rgba(220, 38, 38, 0.14)'
                : (T.isLight ? 'rgba(255, 255, 255, 0.88)' : 'rgba(255, 255, 255, 0.08)'),
              border: isMicMuted
                ? '1px solid rgba(220, 38, 38, 0.3)'
                : (T.isLight ? '1px solid rgba(29, 29, 31, 0.08)' : '1px solid rgba(255, 255, 255, 0.14)'),
              color: isMicMuted ? '#dc2626' : (T.isLight ? '#1D1D1F' : '#fafafa'),
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', transition: 'all 0.18s ease', flexShrink: 0
            }}
            title={isMicMuted ? 'Unmute Microphone' : 'Mute Microphone'}
          >
            {isMicMuted ? <MicOff size={18} strokeWidth={1.6} /> : <Mic size={18} strokeWidth={1.6} />}
          </button>

          {/* Toggle Camera */}
          {isVideoCall && (
            <button
              type="button"
              onClick={toggleCam}
              style={{
                width: '46px', height: '46px', borderRadius: '9999px',
                background: isCamOff
                  ? 'rgba(220, 38, 38, 0.14)'
                  : (T.isLight ? 'rgba(255, 255, 255, 0.88)' : 'rgba(255, 255, 255, 0.08)'),
                border: isCamOff
                  ? '1px solid rgba(220, 38, 38, 0.3)'
                  : (T.isLight ? '1px solid rgba(29, 29, 31, 0.08)' : '1px solid rgba(255, 255, 255, 0.14)'),
                color: isCamOff ? '#dc2626' : (T.isLight ? '#1D1D1F' : '#fafafa'),
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', transition: 'all 0.18s ease', flexShrink: 0
              }}
              title={isCamOff ? 'Turn Camera On' : 'Turn Camera Off'}
            >
              {isCamOff ? <VideoOff size={18} strokeWidth={1.6} /> : <Video size={18} strokeWidth={1.6} />}
            </button>
          )}

          {/* Share Screen */}
          <button
            type="button"
            disabled={!isCallConnected || !navigator.mediaDevices?.getDisplayMedia}
            onClick={handleToggleScreenShare}
            style={{
              width: '46px', height: '46px', borderRadius: '9999px',
              background: isScreenSharing
                ? (T.isLight ? '#1D1D1F' : '#fafafa')
                : (T.isLight ? 'rgba(255, 255, 255, 0.88)' : 'rgba(255, 255, 255, 0.08)'),
              border: T.isLight ? '1px solid rgba(29, 29, 31, 0.08)' : '1px solid rgba(255, 255, 255, 0.14)',
              color: isScreenSharing
                ? (T.isLight ? '#FFFFFF' : '#0a0a0a')
                : (T.isLight ? '#1D1D1F' : '#fafafa'),
              opacity: (!isCallConnected || !navigator.mediaDevices?.getDisplayMedia) ? 0.45 : 1,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: (!isCallConnected || !navigator.mediaDevices?.getDisplayMedia) ? 'not-allowed' : 'pointer',
              transition: 'all 0.18s ease', flexShrink: 0
            }}
            title="Share Screen"
          >
            <Monitor size={18} strokeWidth={1.6} />
          </button>

          {/* Toggle Speaker Audio */}
          <button
            type="button"
            onClick={() => setIsSpeakerMuted(!isSpeakerMuted)}
            style={{
              width: '46px', height: '46px', borderRadius: '9999px',
              background: isSpeakerMuted
                ? 'rgba(220, 38, 38, 0.14)'
                : (T.isLight ? 'rgba(255, 255, 255, 0.88)' : 'rgba(255, 255, 255, 0.08)'),
              border: isSpeakerMuted
                ? '1px solid rgba(220, 38, 38, 0.3)'
                : (T.isLight ? '1px solid rgba(29, 29, 31, 0.08)' : '1px solid rgba(255, 255, 255, 0.14)'),
              color: isSpeakerMuted ? '#dc2626' : (T.isLight ? '#1D1D1F' : '#fafafa'),
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', transition: 'all 0.18s ease', flexShrink: 0
            }}
            title={isSpeakerMuted ? 'Unmute Speaker' : 'Mute Speaker'}
          >
            {isSpeakerMuted ? <VolumeX size={18} strokeWidth={1.6} /> : <Volume2 size={18} strokeWidth={1.6} />}
          </button>

          {/* End Call Pill Button */}
          <button
            type="button"
            onClick={handleEndCall}
            style={{
              height: '46px',
              padding: '0 20px',
              borderRadius: '9999px',
              background: '#dc2626',
              border: 'none',
              color: '#FFFFFF',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '7px',
              fontSize: '13px', fontWeight: 600,
              cursor: 'pointer',
              boxShadow: '0 6px 18px rgba(220, 38, 38, 0.35)',
              transition: 'transform 0.15s ease',
              flexShrink: 0,
              marginLeft: '4px'
            }}
            onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.04)')}
            onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
            title="End Call"
          >
            <PhoneOff size={17} strokeWidth={1.8} />
            <span>End</span>
          </button>
        </div>
      </main>
    </div>
  );
}
