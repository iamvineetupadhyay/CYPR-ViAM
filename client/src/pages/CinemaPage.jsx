import React, { useState, useEffect, useCallback } from 'react';
import {
  Heart, Film, ArrowLeft, Copy, Check, Users, Sparkles, Search,
  X, Paperclip, Smile, Send, Subtitles, Settings, Maximize, Play, Pause,
  Volume2, Video, VideoOff, Mic, MicOff, MessageSquare, Brain, Home,
  PhoneCall, PhoneOff, UserCheck, ShieldCheck, Zap, Sun, Moon
} from 'lucide-react';
import CinemaPlayer from '../components/CinemaPlayer';
import SourcePicker from '../components/SourcePicker';
import VideoCall from '../components/VideoCall';
import VoiceAssistant from '../components/VoiceAssistant';
import ChatWindow from '../components/ChatWindow';
import ChatInput from '../components/ChatInput';
import RoomServiceHeader from '../components/RoomServiceHeader';
import AiCinemaCompanion from '../components/AiCinemaCompanion';
import { encryptPayload, decryptPayload } from '../utils/cryptoUtils';
import { SERVER_URL, searchRequest } from '../utils/apiUrl';
import { getT } from '../utils/themeTokens';


export default function CinemaPage({
  currentUser,
  roomId,
  socket,
  roomUsers,
  webrtc,
  chatEnabled = true,
  avEnabled = true,
  onBack,
  onNavigate,
  onLeave,
  onOpenChat,
  onOpenAI,
  onOpenRooms,
  onMediaChange,
  mediaState: initialMedia,
  onOpenProfile,
  onGlobalVoiceAction,
  onToggleTheme,
  theme = 'light'
}) {
  const T = getT(theme);

  const [mediaState, setMediaState] = useState(initialMedia || {
    sourceType: 'direct',
    url: '',
    title: 'No movie selected',
    currentTime: 0,
    isPlaying: false
  });
  const [showSourcePicker, setShowSourcePicker] = useState(!initialMedia?.url);
  const [showAiCompanion, setShowAiCompanion] = useState(false);
  const [initialQuery, setInitialQuery] = useState('');
  const [mediaError, setMediaError] = useState('');
  const [copied, setCopied] = useState(false);
  const [messages, setMessages] = useState([]);
  const [urlInput, setUrlInput] = useState('');
  const [showChatSidebar, setShowChatSidebar] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 1024 : true));
  const [unreadCount, setUnreadCount] = useState(0);

  // Auto-open Source Picker modal if no movie URL is set to prevent blank screen
  useEffect(() => {
    if (!mediaState?.url) {
      setShowSourcePicker(true);
    }
  }, [mediaState?.url]);

  // Face-to-Face Video & Mic Request States
  const [incomingCamRequest, setIncomingCamRequest] = useState(null);
  const [camRequestSent, setCamRequestSent] = useState(false);

  const {
    localStream, remoteStream,
    isMicMuted, isCamOff, isCallConnected, peerName,
    startLocalCall, createOfferAndSend, stopLocalMedia, toggleMic, toggleCam
  } = webrtc || {};

  // Request initial room media state on join/mount
  useEffect(() => {
    if (socket) {
      socket.emit('media-sync-request');
    }
  }, [socket]);

  // Sync E2EE encrypted media state and chat messages from socket
  useEffect(() => {
    if (!socket) return;

    const receiveMedia = async data => {
      if (!data) return;
      const next = await decryptPayload(data, roomId);
      if (!next) return;
      setMediaState(next);
      if (next.url) setShowSourcePicker(false);
      setMediaError('');
    };
    socket.on('media-changed', receiveMedia);
    socket.on('initial-media-state', receiveMedia);
    const updateHost = ({ hostSocketId }) => setMediaState(prev =>
      prev?.sourceType === 'hdplay4u' ? { ...prev, hostSocketId } : prev);
    const updatePermissions = ({ hostOnly }) => setMediaState(prev =>
      prev?.sourceType === 'hdplay4u' ? { ...prev, hostOnlyControl: hostOnly } : prev);
    socket.on('room-users-update', updateHost);
    socket.on('host-control-updated', updatePermissions);

    socket.on('initial-chat-history', async (history) => {
      if (Array.isArray(history) && history.length > 0) {
        const decryptedList = await Promise.all(
          history.map(async (msg) => {
            if (msg.isAI) return msg;
            const dec = msg.__e2ee ? await decryptPayload(msg, roomId) : msg;
            return dec || msg;
          })
        );
        setMessages(decryptedList);
      }
    });

    socket.on('chat-message-received', async (data) => {
      const decrypted = data.isAI ? data : (data.__e2ee ? await decryptPayload(data, roomId) : data);
      if (decrypted) {
        setMessages((prev) => {
          const isDuplicate = prev.some(m =>
            (m.id && decrypted.id && m.id === decrypted.id) ||
            (m.timestamp === decrypted.timestamp && m.senderName === decrypted.senderName && m.text === decrypted.text)
          );
          if (isDuplicate) return prev;
          return [...prev, decrypted];
        });

        // Emit delivery/seen tick to partner if received from partner
        if (decrypted.senderId && socket?.id && decrypted.senderId !== socket.id) {
          socket.emit('message-delivered', { messageId: decrypted.id || decrypted.timestamp, senderSocketId: decrypted.senderId });
          if (currentUser?.typing !== false) socket.emit('message-seen', { messageId: decrypted.id || decrypted.timestamp, senderSocketId: decrypted.senderId });
        }

        // Increment unread count if sidebar is closed
        setShowChatSidebar(current => {
          if (!current) setUnreadCount(c => c + 1);
          return current;
        });
      }
    });

    // WhatsApp Read Receipts Status Listener
    socket.on('message-status-update', ({ messageId, status }) => {
      setMessages(prev => prev.map(m => {
        const isTarget = (m.id && messageId && m.id === messageId) || (m.timestamp && m.timestamp === messageId);
        if (isTarget) {
          return {
            ...m,
            delivered: true,
            read: status === 'seen' ? true : m.read
          };
        }
        return m;
      }));
    });

    socket.on('message-deleted', ({ messageId }) => {
      setMessages(prev => prev.map(m =>
        (m.id === messageId || m.timestamp === messageId) ? { ...m, deleted: true } : m
      ));
    });

    socket.on('message-reacted', ({ messageId, reactions }) => {
      setMessages(prev => prev.map(m => {
        const mId = String(m.id || m.timestamp);
        const targetId = String(messageId);
        if (mId === targetId || String(m.id) === targetId || String(m.timestamp) === targetId) {
          return { ...m, reactions: reactions || {} };
        }
        return m;
      }));
    });

    // Face-to-Face video socket listeners (video only, no audio)
    socket.on('cinema-cam-request', (data) => {
      setIncomingCamRequest(data);
    });

    socket.on('cinema-cam-accepted', async (data) => {
      setCamRequestSent(false);
      // Video ONLY, no audio!
      const targetId = data?.senderSocketId;
      if (targetId && createOfferAndSend) {
        createOfferAndSend(targetId);
      }
    });

    socket.on('cinema-cam-declined', (data) => {
      setCamRequestSent(false);
      stopLocalMedia();
      alert(`⚠️ ${data.from?.name || 'Partner'} declined the Face Cam request.`);
    });

    socket.on('cinema-cam-stopped', () => {
      stopLocalMedia();
    });

    return () => {
      socket.off('media-changed', receiveMedia);
      socket.off('initial-media-state', receiveMedia);
      socket.off('room-users-update', updateHost);
      socket.off('host-control-updated', updatePermissions);
      socket.off('initial-chat-history');
      socket.off('chat-message-received');
      socket.off('message-status-update');
      socket.off('message-deleted');
      socket.off('message-reacted');
      socket.off('cinema-cam-request');
      socket.off('cinema-cam-accepted');
      socket.off('cinema-cam-declined');
      socket.off('cinema-cam-stopped');
    };
  }, [socket, roomId, onMediaChange, startLocalCall, createOfferAndSend, stopLocalMedia]);

  const handleSelectMedia = async (newMedia) => {
    const switching = Boolean(newMedia?.previousSource && newMedia.previousSource === mediaState?.url);
    const isLocal = Boolean(newMedia?.isLocalSharedStream || newMedia?.localBlobUrl);
    const updated = {
      ...newMedia,
      localBlobUrl: isLocal ? newMedia.localBlobUrl : null,
      isLocalSharedStream: isLocal,
      streamId: isLocal ? (newMedia.streamId || null) : null,
      currentTime: switching ? newMedia.currentTime : 0,
      isPlaying: true,
      senderSocketId: socket?.id
    };
    if (isLocal || switching || newMedia.sourceType === 'hdplay4u') {
      try {
        if (!socket?.connected) throw new Error();
        const result = await socket.timeout(20000).emitWithAck('media-change', updated);
        if (result?.success) return true;
        setMediaError(result?.error || 'Could not start playback. Try again.');
      } catch {
        setMediaError('Playback was not confirmed. Check your connection and try again.');
      }
      return false;
    }
    setMediaState(updated);
    setShowSourcePicker(false);
    setInitialQuery('');
    onMediaChange?.(updated);

    socket?.emit('media-change', updated);
  };

  const handleSendChatMessage = async (msgData) => {
    const msgId = Date.now().toString() + '-' + Math.random().toString(36).substr(2, 6);
    const payload = typeof msgData === 'string'
      ? { id: msgId, senderId: socket?.id, text: msgData, senderName: currentUser?.name || 'You', timestamp: Date.now(), chatId: 'group', target: 'group', recipientSocketId: 'group' }
      : { id: msgId, senderId: socket?.id, ...msgData, senderName: currentUser?.name || 'You', timestamp: Date.now(), chatId: 'group', target: 'group', recipientSocketId: 'group' };

    setMessages((prev) => [...prev, payload]);
    socket?.emit('chat-message', payload);
  };

  // Face-to-Face camera handlers (video only, no audio)
  const handleRequestFaceCam = async () => {
    if (!socket) return;
    if (!await startLocalCall(true, false)) return;
    socket.emit('cinema-cam-request', { from: { name: currentUser?.name }, isVideo: true, roomId });
    setCamRequestSent(true);
    setTimeout(() => setCamRequestSent(false), 12000);
  };

  const handleAcceptFaceCam = async () => {
    if (incomingCamRequest) {
      const requesterSocketId = incomingCamRequest.senderSocketId;
      setIncomingCamRequest(null);
      // Video ONLY, no audio!
      if (!await startLocalCall(true, false)) return;
      socket?.emit('cinema-cam-accepted', {
        from: { name: currentUser?.name },
        roomId,
        targetSocketId: requesterSocketId,
        senderSocketId: socket?.id
      });
    }
  };

  const handleDeclineFaceCam = () => {
    if (incomingCamRequest) {
      socket?.emit('cinema-cam-declined', { from: { name: currentUser?.name }, roomId });
      setIncomingCamRequest(null);
    }
  };

  const handleStopFaceCam = () => {
    stopLocalMedia();
    socket?.emit('cinema-cam-stopped');
  };

  const handleVoiceCommand = async (parsed) => {
    if (parsed.action === 'SEARCH_AND_PLAY') {
      try {
        const res = await searchRequest(`all?q=${encodeURIComponent(parsed.query)}`);
        const data = await res.json();
        if (data.movies?.length > 0) {
          handleSelectMedia({ sourceType: data.movies[0].type, url: data.movies[0].url, title: data.movies[0].title, servers: data.movies[0].servers });
        } else if (data.youtube?.length > 0) {
          handleSelectMedia({ sourceType: 'youtube', url: data.youtube[0].url, title: data.youtube[0].title });
        } else {
          setInitialQuery(parsed.query);
          setShowSourcePicker(true);
        }
      } catch { setInitialQuery(parsed.query); setShowSourcePicker(true); }
    } else if (parsed.action === 'SEARCH') {
      setInitialQuery(parsed.query);
      setShowSourcePicker(true);
    }
  };

  const copyInvite = () => {
    navigator.clipboard.writeText(`${window.location.origin}/?room=${encodeURIComponent(roomId)}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const partnerCount = roomUsers?.filter(u => u.socketId !== socket?.id).length || 0;
  const isVideoActive = Boolean(localStream || remoteStream || isCallConnected);

  return (
    <div className="app-page-dark cinema-page app-surface" style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
      width: '100vw',
      background: 'transparent',
      color: 'var(--fg)',
      overflow: 'hidden',
      fontFamily: "var(--sans)",
      position: 'relative'
    }}>
      <div className="bg" aria-hidden="true"><i className="g"></i><i className="h"></i></div>

      <RoomServiceHeader
        activePage="cinema"
        roomId={roomId}
        currentUser={currentUser}
        theme={theme}
        onOpenHome={onBack}
        onOpenProfile={onOpenProfile}
        onLeave={onLeave || onBack}
        onToggleTheme={onToggleTheme}
        onNavigate={onNavigate}
        pageAction={chatEnabled &&
          <button
            type="button"
            className="room-service-action"
            onClick={() => {
              setShowChatSidebar((v) => !v);
              setUnreadCount(0);
            }}
            aria-pressed={showChatSidebar}
            title={showChatSidebar ? 'Collapse Live Chat' : 'Open Live Chat'}
          >
            <span style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: '#9EEFE5',
              border: '1px solid rgba(29, 29, 31, 0.18)',
              flexShrink: 0
            }} />
            <span>{showChatSidebar ? 'Chat' : (unreadCount > 0 ? `Chat (${unreadCount})` : 'Chat')}</span>
          </button>
        }
        tools={<VoiceAssistant onCommand={handleVoiceCommand} onSearchMovie={() => setShowSourcePicker(true)} onGlobalVoiceAction={onGlobalVoiceAction} theme={theme} showLabel={false} />}
      />

      {/* 2. CINEMA PLAYER WITH FLOATING LIVE CHAT DRAWER */}
      <div className="cinema-workspace" style={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative', padding: (!mediaState?.url || showSourcePicker) ? '0 20px 14px 0' : '10px 20px 20px', gap: showChatSidebar ? '20px' : '0px' }}>

        {/* CENTER COLUMN: 4K CINEMA SCREEN & PLAYBACK OR INLINE MOVIE PICKER */}
        <div
          className="cinema-theater-container"
          style={{
            flex: 1,
            background: (!mediaState?.url || showSourcePicker) ? 'transparent' : '#1D1D1F',
            borderRadius: (!mediaState?.url || showSourcePicker) ? '0px' : '28px',
            display: 'flex',
            flexDirection: 'column',
            position: 'relative',
            overflow: 'hidden'
          }}
        >
          {mediaError && <p role="alert">{mediaError}</p>}
          {webrtc?.mediaError && <p role="alert">{webrtc.mediaError}</p>}
          {(!mediaState?.url || showSourcePicker) ? (
            <SourcePicker
              inline={true}
              isOpen={true}
              onClose={() => {
                if (mediaState?.url) {
                  setShowSourcePicker(false);
                  setInitialQuery('');
                  if (mediaState.sourceType === 'hdplay4u') socket?.emit('media-sync-request');
                }
              }}
              accountId={currentUser?.id}
              onSelectMedia={handleSelectMedia}
              onToggleChat={chatEnabled && (() => {
                setShowChatSidebar((v) => !v);
                setUnreadCount(0);
              })}
              showChatSidebar={showChatSidebar}
              unreadChatCount={unreadCount}
              initialQuery={initialQuery}
              theme={theme}
              roomId={roomId}
              currentlyPlaying={mediaState?.url ? mediaState : null}
            />
          ) : (
            <CinemaPlayer
              mediaState={mediaState}
              socket={socket}
              currentUser={currentUser}
              roomId={roomId}
              onOpenSourcePicker={() => setShowSourcePicker(true)}
              onMediaChange={handleSelectMedia}
            >
              {/* Floating WebRTC Duo Webcams (Face-to-Face Live Overlay on Player ONLY IF Sidebar is Closed) */}
              {!showChatSidebar && isVideoActive && (
                <VideoCall
                  layoutMode="floating"
                  localStream={localStream}
                  remoteStream={remoteStream}
                  isCamOff={isCamOff}
                  toggleCam={toggleCam}
                  isCallConnected={isCallConnected}
                  peerName={peerName}
                  currentUser={currentUser}
                  audioEnabled={false}
                />
              )}
            </CinemaPlayer>
          )}

          {/* Floating frosted pill button to re-open chat when watching a movie */}
          {chatEnabled && !showChatSidebar && !showSourcePicker && mediaState?.url && (
            <button
              onClick={() => {
                setShowChatSidebar(true);
                setUnreadCount(0);
              }}
              style={{
                position: 'absolute',
                bottom: '68px',
                right: '24px',
                zIndex: 90,
                width: '44px',
                height: '44px',
                borderRadius: '50%',
                background: T.isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(24, 24, 27, 0.85)',
                border: T.isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.16)',
                color: T.isLight ? '#1D1D1F' : '#fafafa',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                boxShadow: '0 8px 24px rgba(29, 29, 31, 0.12)',
                backdropFilter: 'blur(20px)',
                transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
              }}
              onMouseEnter={e => {
                e.currentTarget.style.transform = 'scale(1.1) translateY(-2px)';
                e.currentTarget.style.boxShadow = '0 14px 40px var(--tint)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.transform = '';
                e.currentTarget.style.boxShadow = '0 10px 32px rgba(0,0,0,0.7), 0 0 24px var(--tint)';
              }}
              title="Open Cinema Live Chat & Face-to-Face Cam"
            >
              <MessageSquare size={20} />
              {unreadCount > 0 && (
                <span style={{
                  position: 'absolute',
                  top: '-4px',
                  right: '-4px',
                  background: '#22c55e',
                  color: '#fff',
                  borderRadius: '50%',
                  width: '18px',
                  height: '18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '10px',
                  fontWeight: 900,
                  boxShadow: '0 2px 6px rgba(0,0,0,0.5)'
                }}>
                  {unreadCount}
                </span>
              )}
            </button>
          )}

          {/* 🌟 INCOMING FACE-TO-FACE VIDEO/MIC REQUEST MODAL (Over Cinema Screen) */}
          {incomingCamRequest && (
            <div style={{
              position: 'absolute',
              top: '20px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 100,
              background: 'rgba(15, 18, 28, 0.96)',
              border: '1.5px solid var(--fg)',
              borderRadius: '20px',
              padding: '18px 24px',
              boxShadow: '0 20px 60px rgba(0, 0, 0, 0.9), 0 0 30px var(--tint)',
              backdropFilter: 'blur(20px)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              maxWidth: '420px',
              width: '90%',
              animation: 'fadeIn 0.3s ease'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{
                  width: '44px', height: '44px', borderRadius: '50%',
                  background: 'linear-gradient(135deg, var(--fg), #b83200)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#fff', boxShadow: '0 4px 16px var(--tint)'
                }}>
                  <Video size={22} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '14.5px', fontWeight: '800', color: '#fff' }}>
                    {incomingCamRequest.from?.name || 'Partner'}
                  </div>
                  <div style={{ fontSize: '12px', color: '#a1a1aa' }}>
                    is requesting to turn on Face Cam (Silent Video Overlay)!
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <button
                  onClick={handleAcceptFaceCam}
                  style={{
                    height: '38px', borderRadius: '10px',
                    background: 'linear-gradient(135deg, #22c55e, #16a34a)',
                    border: 'none', color: '#fff', fontSize: '12.5px', fontWeight: '800',
                    cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px'
                  }}
                >
                  <Video size={14} /> Accept & Start
                </button>
                <button
                  onClick={handleDeclineFaceCam}
                  style={{
                    height: '38px', borderRadius: '10px',
                    background: 'rgba(255, 255, 255, 0.08)',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    color: '#a1a1aa', fontSize: '12.5px', fontWeight: '700',
                    cursor: 'pointer'
                  }}
                >
                  Decline
                </button>
              </div>
            </div>
          )}

          {/* Request Sent Waiting Feedback Toast */}
          {camRequestSent && (
            <div style={{
              position: 'absolute',
              top: '20px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 95,
              background: 'rgba(15, 18, 28, 0.92)',
              border: '1px solid var(--fg)',
              borderRadius: '16px',
              padding: '10px 20px',
              color: '#fff',
              fontSize: '12.5px',
              fontWeight: '700',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 10px 30px rgba(0,0,0,0.6)'
            }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--fg)', animation: 'pulse 1s infinite' }} />
              <span>Face-to-Face video request sent to partner...</span>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: DETACHED FLOATING FROSTED GLASS LIVE CHAT DRAWER */}
        {chatEnabled && showChatSidebar && (
          <div
            className="cinema-mobile-chat-overlay"
            style={{
              width: '340px',
              height: '100%',
              background: T.isLight ? 'rgba(255, 255, 255, 0.62)' : T.cinemaSidebarBg,
              backdropFilter: 'blur(24px) saturate(180%)',
              WebkitBackdropFilter: 'blur(24px) saturate(180%)',
              border: T.isLight ? '1px solid rgba(255, 255, 255, 0.80)' : `1px solid ${T.border2}`,
              borderRadius: '24px',
              boxShadow: T.isLight ? '0 12px 36px rgba(29, 29, 31, 0.06)' : 'none',
              display: 'flex',
              flexDirection: 'column',
              flexShrink: 0,
              overflow: 'hidden',
              position: 'relative',
              transition: 'all 0.25s ease'
            }}
          >
            {/* Header with Face-to-Face Video/Mic Trigger */}
            <div style={{
              height: '54px', padding: '0 16px',
              background: 'transparent',
              borderBottom: T.isLight ? '1px solid rgba(255, 255, 255, 0.80)' : `1px solid ${T.border2}`,
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              flexShrink: 0, gap: '8px'
            }}>
              <span style={{ fontSize: '12px', fontWeight: '800', color: T.textPrimary, display: 'flex', alignItems: 'center', gap: '6px' }}>
                <MessageSquare size={14} color="var(--fg)" />
                Live Chat
              </span>

              {/* 🌟 TOP REQUEST TO VIDEO CAMERA & MICROPHONE BUTTON */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                {!avEnabled ? null : !isVideoActive ? (
                  <button
                    onClick={handleRequestFaceCam}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '5px',
                      background: 'linear-gradient(135deg, var(--tint) 0%, var(--tint) 100%)',
                      border: '1px solid var(--tint)',
                      borderRadius: '16px', padding: '4px 10px',
                      color: 'var(--fg)', fontSize: '11px', fontWeight: '800',
                      cursor: 'pointer', transition: 'all 0.15s ease'
                    }}
                    title="Request partner to turn on Face Cam (Video Only)"
                    onMouseEnter={e => e.currentTarget.style.background = 'var(--tint)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'var(--tint)'}
                  >
                    <Video size={12} color="var(--fg)" />
                    <span>Face Cam</span>
                  </button>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <button
                      onClick={toggleCam}
                      style={{
                        width: '26px', height: '26px', borderRadius: '50%',
                        background: isCamOff ? 'rgba(239, 68, 68, 0.2)' : 'rgba(34, 197, 94, 0.2)',
                        border: isCamOff ? '1px solid #ef4444' : '1px solid #22c55e',
                        color: isCamOff ? '#ef4444' : '#22c55e',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
                      }}
                      title={isCamOff ? 'Turn Camera On' : 'Turn Camera Off'}
                    >
                      {isCamOff ? <VideoOff size={12} /> : <Video size={12} />}
                    </button>

                    <button
                      onClick={handleStopFaceCam}
                      style={{
                        width: '26px', height: '26px', borderRadius: '50%',
                        background: 'rgba(239, 68, 68, 0.2)', border: '1px solid #ef4444',
                        color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
                      }}
                      title="Stop Face Cam"
                    >
                      <PhoneOff size={12} />
                    </button>
                  </div>
                )}

                {/* Close Sidebar Button */}
                <button
                  onClick={() => setShowChatSidebar(false)}
                  style={{
                    background: 'transparent', border: 'none', color: T.textMuted2,
                    cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '4px', borderRadius: '6px'
                  }}
                  onMouseEnter={e => e.currentTarget.style.color = T.textPrimary}
                  onMouseLeave={e => e.currentTarget.style.color = T.textMuted2}
                  title="Hide Chat Sidebar (Click floating button to restore)"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            {/* 🌟 RECTANGULAR / SQUARE LIVE WEBCAM VIDEO CARDS (Below Live Chat Header, Above Encryption) */}
            {isVideoActive && (
              <VideoCall
                layoutMode="sidebar"
                localStream={localStream}
                remoteStream={remoteStream}
                isCamOff={isCamOff}
                toggleCam={toggleCam}
                isCallConnected={isCallConnected}
                peerName={peerName}
                currentUser={currentUser}
                audioEnabled={false}
              />
            )}

            {/* Messages Stream Area */}
            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <ChatWindow
                messages={messages.filter(message => !message.recipientSocketId || message.recipientSocketId === 'group')}
                setMessages={setMessages}
                currentUser={currentUser}
                socket={socket}
                theme={theme}
              />
            </div>

            {/* Bottom Chat Input */}
            <div style={{ flexShrink: 0 }}>
              <ChatInput
                onSendMessage={handleSendChatMessage}
                socket={socket}
                currentUser={currentUser}
                partnerName={peerName}
                compact={true}
                theme={theme}
              />
            </div>
          </div>
        )}

      </div>


      {/* Groq AI Cinema Companion Floating Drawer */}
      <AiCinemaCompanion
        isOpen={showAiCompanion}
        onClose={() => setShowAiCompanion(false)}
        currentMovie={mediaState}
        socket={socket}
        roomId={roomId}
        currentUser={currentUser}
        theme={theme}
      />
    </div>
  );
}
