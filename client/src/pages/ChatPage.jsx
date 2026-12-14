import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Heart, Film, Copy, Check, Moon, Sun, ArrowLeft,
  Phone, PhoneOff, Video, VideoOff,
  Mic, MicOff, X, Search, Users, Lock,
  ShieldCheck, Sparkles, Send, MessageSquare, Crown, User, Hash, Bot, Lightbulb, HelpCircle, Dices, Zap,
  Filter, LogOut, UserPlus, Home, ArrowUpRight
} from 'lucide-react';
import ChatWindow from '../components/ChatWindow';
import ChatInput from '../components/ChatInput';
import ProfileModal from '../components/ProfileModal';
import HeaderProfileMenu from '../components/HeaderProfileMenu';
import VoiceAssistant from '../components/VoiceAssistant';
import { encryptPayload, decryptPayload } from '../utils/cryptoUtils';
import { getT } from '../utils/themeTokens';


/* ─────────────────────────────────────────
   QUICK AI PROMPTS
───────────────────────────────────────── */
const quickAiPrompts = [
  { label: 'Recommend a Movie', prompt: 'Recommend a movie for date night', icon: Film },
  { label: 'Explain Movie Ending', prompt: 'Explain the ending of Interstellar', icon: HelpCircle },
  { label: 'Movie Trivia', prompt: 'Give me fun trivia about Inception', icon: Sparkles },
  { label: 'Cinema Quiz Game', prompt: "Let's play a movie guessing quiz game", icon: Dices }
];

/* ─────────────────────────────────────────
   MAIN CHAT PAGE WITH GROQ AI COMPANION
───────────────────────────────────────── */
export default function ChatPage({
  currentUser, roomId, socket, roomUsers = [],
  roomPhoto, mediaState, onOpenHome, onOpenCinema, onOpenAI, onOpenRooms, onOpenProfile, onOpenCall, onLeave,
  onToggleTheme,
  onGlobalVoiceAction,
  theme = 'light'
}) {
  const T = getT(theme);

  const [messages, setMessages] = useState([]);
  const [copied, setCopied] = useState(false);
  const [floatingEmojis, setFloatingEmojis] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [showMobileChat, setShowMobileChat] = useState(false);
  const [isPollModalOpen, setIsPollModalOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('What should we watch next?');
  const [pollOptions, setPollOptions] = useState(['Interstellar (4K)', 'Inception', 'Sintel']);

  // Active Chat State: 'group' (Main Lounge) OR 'direct' (1-on-1 with member / AI)
  const [activeChat, setActiveChat] = useState({
    type: 'group',
    id: 'group',
    name: 'Main Lounge'
  });

  // Typing & Unread Indicators
  const [groupTyping, setGroupTyping] = useState(null);
  const [directTyping, setDirectTyping] = useState({}); // { [senderSocketId]: string (senderName) }
  const [unreadCounts, setUnreadCounts] = useState({}); // { [chatKey]: number }

  // Theme is now driven by App.jsx prop — removed local theme state

  // Other members in room (excluding current client socket)
  const otherMembers = roomUsers.filter(u => u.socketId && u.socketId !== socket?.id);

  // Clear unread badge when activeChat changes
  useEffect(() => {
    if (activeChat.type === 'group') {
      setUnreadCounts(prev => ({ ...prev, group: 0 }));
    } else if (activeChat.type === 'direct' && activeChat.id) {
      setUnreadCounts(prev => ({ ...prev, [activeChat.id]: 0 }));
    }
  }, [activeChat]);

  // Toggle body class for mobile dock hiding when chatting
  useEffect(() => {
    document.body.classList.toggle('mobile-chat-open', showMobileChat);
    return () => {
      document.body.classList.remove('mobile-chat-open');
    };
  }, [showMobileChat]);

  // Socket listeners for Messages, Reactions, Typing, and Calls
  useEffect(() => {
    if (!socket) return;

    socket.on('initial-chat-history', async (history) => {
      if (Array.isArray(history) && history.length > 0) {
        const decryptedList = await Promise.all(
          history.map(async (msg) => {
            if (msg.isAI) return msg;
            const dec = await decryptPayload(msg, roomId);
            return dec || msg;
          })
        );
        setMessages(decryptedList);
      }
    });

    // Request full persistent chat history from server on mount
    socket.emit('get-chat-history', { roomId });

    socket.on('chat-message-received', async (data) => {
      const decrypted = data.isAI ? data : await decryptPayload(data, roomId);
      if (decrypted) {
        let targetChatKey = 'group';
        if (decrypted.recipientSocketId && decrypted.recipientSocketId !== 'group') {
          if (decrypted.senderId === socket?.id) {
            targetChatKey = `dm_${decrypted.recipientSocketId}`;
          } else {
            targetChatKey = `dm_${decrypted.senderId}`;
          }
        }

        const enrichedMsg = {
          ...decrypted,
          chatId: targetChatKey
        };

        setMessages(prev => {
          const isDuplicate = prev.some(m =>
            (m.id && enrichedMsg.id && m.id === enrichedMsg.id) ||
            (m.timestamp === enrichedMsg.timestamp && m.senderName === enrichedMsg.senderName && m.text === enrichedMsg.text)
          );
          if (isDuplicate) return prev;
          return [...prev, enrichedMsg];
        });

        // Update Unread Count & Emit WhatsApp Read Receipt
        if (enrichedMsg.senderId !== socket.id) {
          socket.emit('message-delivered', { messageId: enrichedMsg.id || enrichedMsg.timestamp, senderSocketId: enrichedMsg.senderId });
          if (currentUser?.typing !== false) socket.emit('message-seen', { messageId: enrichedMsg.id || enrichedMsg.timestamp, senderSocketId: enrichedMsg.senderId });

          if (enrichedMsg.recipientSocketId && enrichedMsg.recipientSocketId !== 'group') {
            const senderSocketId = enrichedMsg.senderId;
            setActiveChat(current => {
              if (current.type !== 'direct' || current.id !== senderSocketId) {
                setUnreadCounts(u => ({ ...u, [senderSocketId]: (u[senderSocketId] || 0) + 1 }));
              }
              return current;
            });
          } else {
            setGroupTyping(null);
            setActiveChat(current => {
              if (current.type !== 'group') {
                setUnreadCounts(u => ({ ...u, group: (u.group || 0) + 1 }));
              }
              return current;
            });
          }
        }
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

    socket.on('reaction-received', async (data) => {
      const decrypted = await decryptPayload(data, roomId);
      const emoji = decrypted?.emoji || data?.emoji;
      if (emoji) triggerFloatingEmoji(emoji);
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

    socket.on('poll-updated', ({ messageId, pollOptions: nextOpts }) => {
      setMessages(prev => prev.map(m => {
        const mId = String(m.id || m.timestamp);
        const targetId = String(messageId);
        if (mId === targetId || String(m.id) === targetId || String(m.timestamp) === targetId) {
          return { ...m, pollOptions: nextOpts };
        }
        return m;
      }));
    });

    // Typing Indicators
    socket.on('partner-typing', ({ senderName, senderSocketId, isDirect }) => {
      if (currentUser?.typing === false) return;
      if (isDirect && senderSocketId) {
        setDirectTyping(prev => ({ ...prev, [senderSocketId]: senderName }));
      } else {
        setGroupTyping(senderName);
      }
    });

    socket.on('partner-typing-stop', ({ senderName, senderSocketId }) => {
      if (senderSocketId) {
        setDirectTyping(prev => {
          const copy = { ...prev };
          delete copy[senderSocketId];
          return copy;
        });
      }
      setGroupTyping(prev => (prev === senderName || !senderName ? null : prev));
    });

    socket.on('user-left', ({ userName }) => {
      if (userName) {
        setMessages(prev => [...prev, {
          type: 'text', text: `👋 ${userName} left the lounge.`,
          senderName: 'System', timestamp: Date.now(), isSystem: true, chatId: 'group'
        }]);
      }
    });

    return () => {
      socket.off('initial-chat-history');
      socket.off('chat-message-received');
      socket.off('message-status-update');
      socket.off('message-deleted');
      socket.off('message-reacted');
      socket.off('poll-updated');
      socket.off('reaction-received');
      socket.off('partner-typing');
      socket.off('partner-typing-stop');
      socket.off('user-left');
    };
  }, [socket, roomId]);

  const triggerFloatingEmoji = useCallback((emoji) => {
    const id = Date.now() + Math.random();
    const left = 20 + Math.random() * 60;
    setFloatingEmojis(prev => [...prev, { id, emoji, left }]);
    setTimeout(() => setFloatingEmojis(prev => prev.filter(e => e.id !== id)), 3000);
  }, []);

  // Send Message (Handles both Group Lounge & 1-on-1 Direct Message / AI Bot)
  const handleSendMessage = async (msgData) => {
    const msgId = Date.now().toString() + '-' + Math.random().toString(36).substr(2, 6);
    const isDirect = activeChat.type === 'direct';
    const targetChatId = isDirect ? `dm_${activeChat.id}` : 'group';

    const payload = {
      ...msgData,
      id: msgData.id || msgId,
      senderName: currentUser?.name || 'You',
      senderId: socket?.id,
      timestamp: Date.now(),
      chatId: targetChatId,
      recipientSocketId: isDirect ? activeChat.id : 'group',
      recipientName: isDirect ? activeChat.name : 'Main Lounge',
      target: isDirect ? 'direct' : 'group'
    };

    // Optimistic local append
    setMessages(prev => [...prev, payload]);

    socket?.emit('chat-message', payload);

    // If in 1-on-1 AI Bot mode, show typing indicator locally
    if (activeChat.id === 'viam-ai-bot') {
      setDirectTyping(prev => ({ ...prev, 'viam-ai-bot': 'ViAM AI 🤖' }));
    }
  };

  const handleSendReaction = async (emoji) => {
    triggerFloatingEmoji(emoji);
    const encrypted = await encryptPayload({ emoji, senderName: currentUser?.name }, roomId);
    socket?.emit('send-reaction', encrypted);
  };

  const startCall = (isVideo) => {
    if (activeChat.id === 'viam-ai-bot') {
      alert("🤖 ViAM AI Voice Mode: Type in chat or use the Voice Assistant mic below!");
      return;
    }
    if (onOpenCall) {
      onOpenCall(isVideo);
    }
  };

  const copyInvite = () => {
    navigator.clipboard.writeText(`${window.location.origin}/?room=${encodeURIComponent(roomId)}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Filter messages for current active thread
  const threadMessages = messages.filter(m => {
    if (activeChat.type === 'group') return !m.recipientSocketId || m.recipientSocketId === 'group';
    if (activeChat.type === 'direct') {
      const partner = activeChat.id;
      const account = roomUsers.find(member => member.socketId === partner)?.id;
      if (account && m.authorAccountId && m.recipientAccountId) {
        return (m.authorAccountId === currentUser.id && m.recipientAccountId === account) ||
          (m.recipientAccountId === currentUser.id && m.authorAccountId === account);
      }
      return (m.senderId === partner && m.recipientSocketId === socket?.id) ||
        (m.senderId === socket?.id && m.recipientSocketId === partner) ||
        (partner === 'viam-ai-bot' && m.chatId === 'dm_viam-ai-bot');
    }
    return true;
  });

  // Filter with Search query if user types in search bar
  const displayedMessages = searchQuery.trim()
    ? threadMessages.filter(m => m.type === 'text' && (m.text || '').toLowerCase().includes(searchQuery.toLowerCase()))
    : threadMessages;

  // Active Typing indicator for current view
  const currentTypingStatus = activeChat.type === 'group'
    ? groupTyping
    : (directTyping[activeChat.id] || null);

  // Filtered members for sidebar search
  const filteredMembers = otherMembers.filter(u =>
    (u.name || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatSyncTime = (sec) => {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${pad(h)}:${pad(m)}:${pad(rem)}` : `${pad(m)}:${pad(rem)}`;
  };

  const isMoviePlaying = Boolean(
    mediaState &&
    (mediaState.isPlaying || mediaState.playing) &&
    (mediaState.url || mediaState.src || mediaState.videoId || (mediaState.title && mediaState.title !== 'No movie selected'))
  );
  const activeMovieTitle = mediaState?.title || mediaState?.name || 'Now Playing';
  const activeMovieThumb = mediaState?.poster || mediaState?.thumbnail || mediaState?.backdrop || 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=400&q=80';
  const activeSyncTime = formatSyncTime(mediaState?.currentTime || 0);
  const activeProgressPct = mediaState?.duration ? Math.min(100, Math.round(((mediaState.currentTime || 0) / mediaState.duration) * 100)) : 0;

  return (
    <div className="chat-page chat-glass-shell app-surface" style={{ background: 'transparent', color: T.textPrimary, fontFamily: "var(--sans)" }}>
      {/* Persistent Pastel Mesh Background */}
      <div className="bg" aria-hidden="true"><i className="g"></i><i className="h"></i></div>

      {/* Floating emojis */}
      {floatingEmojis.map(item => (
        <div key={item.id} className="floating-emoji"
          style={{ left: `${item.left}%`, bottom: '30%', zIndex: 999 }}>
          {item.emoji}
        </div>
      ))}

      {/* ═══════ LEFT PANEL: FLOATING FROSTED SIDEBAR CARD ═══════ */}
      <aside
        className={`chat-page-sidebar chat-glass-sidebar ${showMobileChat ? 'mobile-hidden' : ''}`}
      >

        {/* Top Header: Brand Logo + Frosted Home Pill */}
        <div style={{
          height: 64, display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', padding: '0 16px',
          borderBottom: T.isLight ? '1px solid rgba(255, 255, 255, 0.7)' : '1px solid var(--line)',
          gap: '8px', flexShrink: 0
        }}>
          <div
            onClick={onOpenHome}
            style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', flexShrink: 0 }}
            title="Return to Home Hub"
          >
            <img
              src="/viam_logo.png"
              alt="CYPR ViAM"
              style={{ height: '26px', width: 'auto', objectFit: 'contain' }}
            />
            <span style={{ fontSize: '15.5px', fontWeight: 700, letterSpacing: '-0.02em', color: T.isLight ? '#1D1D1F' : '#fafafa' }}>
              CYPR VIAM
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenHome}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '5px',
              padding: '6px 12px', borderRadius: '9999px',
              background: T.isLight ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.08)',
              border: T.isLight ? '1px solid rgba(255, 255, 255, 0.92)' : '1px solid rgba(255, 255, 255, 0.16)',
              color: T.isLight ? '#1D1D1F' : '#fafafa',
              fontSize: '12px', fontWeight: 600, cursor: 'pointer',
              transition: 'transform 0.15s ease, background 0.15s ease'
            }}
          >
            <ArrowLeft size={13} strokeWidth={1.6} />
            <span>Home</span>
          </button>
        </div>

        {/* Frosted Pill Search & Filter Bar */}
        <div style={{ padding: '12px 14px 8px', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{
              flex: 1,
              background: T.isLight ? 'rgba(255, 255, 255, 0.72)' : 'rgba(255, 255, 255, 0.06)',
              border: T.isLight ? '1px solid rgba(255, 255, 255, 0.9)' : '1px solid var(--line)',
              borderRadius: '9999px', padding: '7px 12px',
              display: 'flex', alignItems: 'center', gap: '8px'
            }}>
              <Search size={14} strokeWidth={1.6} color={T.isLight ? '#515154' : T.chatSubtext} />
              <input
                type="text"
                placeholder="Search or start new chat"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: '100%', background: 'transparent', border: 'none',
                  color: T.isLight ? '#1D1D1F' : T.textPrimary, fontSize: '12.5px', outline: 'none'
                }}
              />
              {searchQuery && (
                <X size={13} color={T.chatSubtext} style={{ cursor: 'pointer' }} onClick={() => setSearchQuery('')} />
              )}
            </div>
            <button
              type="button"
              style={{
                width: 34, height: 34, borderRadius: '9999px',
                background: T.isLight ? 'rgba(255, 255, 255, 0.72)' : 'rgba(255, 255, 255, 0.06)',
                border: T.isLight ? '1px solid rgba(255, 255, 255, 0.9)' : '1px solid var(--line)',
                color: T.isLight ? '#1D1D1F' : T.chatSubtext,
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
              }}
              title="Filter Chats"
            >
              <Filter size={14} strokeWidth={1.6} />
            </button>
          </div>
        </div>

        {/* Chat List */}
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', padding: '6px 12px' }}>

          {/* 1. MAIN LOUNGE (ELEVATED MILKY-WHITE GLASS CARD) */}
          <div
            onClick={() => {
              setActiveChat({ type: 'group', id: 'group', name: 'Main Lounge' });
              setShowMobileChat(true);
            }}
            style={{
              padding: '12px 14px',
              borderRadius: '18px',
              background: activeChat.type === 'group'
                ? (T.isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.10)')
                : (T.isLight ? 'rgba(255, 255, 255, 0.45)' : 'transparent'),
              border: activeChat.type === 'group'
                ? (T.isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.2)')
                : '1px solid transparent',
              boxShadow: activeChat.type === 'group' && T.isLight ? '0 6px 18px rgba(29, 29, 31, 0.05)' : 'none',
              display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer',
              transition: 'all 0.16s ease'
            }}
          >
            {/* Group Avatar */}
            <div style={{
              width: 42, height: 42, borderRadius: '13px',
              background: T.isLight ? 'rgba(255, 255, 255, 0.9)' : 'rgba(255, 255, 255, 0.08)',
              border: T.isLight ? '1px solid rgba(29, 29, 31, 0.08)' : '1px solid rgba(255, 255, 255, 0.14)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: T.isLight ? '#1D1D1F' : '#fafafa', flexShrink: 0
            }}>
              {roomPhoto ? <img className="lounge-room-photo" src={roomPhoto} alt="" /> : <Film size={18} strokeWidth={1.6} />}
            </div>

            {/* Chat Info */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2px' }}>
                <span style={{ fontSize: '14px', fontWeight: 700, color: T.isLight ? '#1D1D1F' : '#fafafa' }}>
                  Main Lounge
                </span>
                <span style={{ fontSize: '11px', color: T.isLight ? '#515154' : T.chatSubtext, fontWeight: 500 }}>
                  Now
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ fontSize: '12px', color: T.isLight ? '#515154' : T.chatSubtext, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {groupTyping ? (
                    <span style={{ color: T.isLight ? '#1D1D1F' : '#9EEFE5', fontWeight: 600 }}>{groupTyping} is typing...</span>
                  ) : (
                    <>
                      <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#9EEFE5', border: '1px solid rgba(29, 29, 31, 0.15)', flexShrink: 0 }} />
                      <span>{Math.max(1, roomUsers.length)} online &bull; {Math.max(1, roomUsers.length)} co-watching</span>
                    </>
                  )}
                </div>
                {unreadCounts['group'] > 0 && (
                  <span style={{
                    background: '#1D1D1F', color: '#FFFFFF', fontSize: '10px', fontWeight: 700,
                    padding: '1px 6px', borderRadius: '9999px', minWidth: '16px', textAlign: 'center'
                  }}>
                    {unreadCounts['group']}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Section Divider: DIRECT MESSAGES */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '16px 6px 8px', fontSize: '11px', fontWeight: 700,
            textTransform: 'uppercase', color: T.isLight ? '#515154' : T.chatSubtext, letterSpacing: '0.6px'
          }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Lock size={11} strokeWidth={1.6} color={T.isLight ? '#515154' : T.chatSubtext} /> Direct Messages
            </span>
            <span style={{
              background: T.isLight ? 'rgba(255, 255, 255, 0.72)' : T.chipBg,
              color: T.isLight ? '#1D1D1F' : T.chatSubtext,
              padding: '1px 7px', borderRadius: '9999px', fontSize: '10px',
              border: T.isLight ? '1px solid rgba(255, 255, 255, 0.9)' : 'none'
            }}>
              {otherMembers.length}
            </span>
          </div>

          {/* 3. DYNAMIC MEMBER LIST FOR 1-ON-1 DIRECT MESSAGES */}
          {otherMembers.length > 0 ? (
            filteredMembers.map((member) => {
              const isSelected = activeChat.type === 'direct' && activeChat.id === member.socketId;
              const isTyping = directTyping[member.socketId];
              const unread = unreadCounts[member.socketId] || 0;

              return (
                <div
                  key={member.socketId}
                  onClick={() => {
                    setActiveChat({
                      type: 'direct',
                      id: member.socketId,
                      name: member.name,
                      user: member
                    });
                    setShowMobileChat(true);
                  }}
                  style={{
                    padding: '12px 16px',
                    background: isSelected ? T.chatActiveItemBg : 'transparent',
                    borderLeft: isSelected ? (T.isLight ? '3px solid var(--fg)' : '3px solid #e4e4e7') : '3px solid transparent',
                    borderBottom: `1px solid ${T.chatCardBorder}`,
                    display: 'flex', alignItems: 'center', gap: '14px', cursor: 'pointer',
                    transition: 'background 0.15s'
                  }}
                  onMouseEnter={e => { if (!isSelected) e.currentTarget.style.background = T.chatHoverItemBg; }}
                  onMouseLeave={e => { if (!isSelected) e.currentTarget.style.background = 'transparent'; }}
                >
                  {/* Member Avatar */}
                  <div style={{ position: 'relative', flexShrink: 0 }}>
                    <img
                      src={member.avatar || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80"}
                      alt={member.name}
                      style={{ width: '46px', height: '46px', borderRadius: '50%', objectFit: 'cover', border: `1px solid ${T.border2}` }}
                    />
                    <span style={{
                      position: 'absolute', bottom: 0, right: 0,
                      width: 10, height: 10, borderRadius: '50%',
                      background: '#22c55e',
                      border: `2px solid ${T.isLight ? '#f0ebe0' : '#111218'}`
                    }} />
                  </div>

                  {/* Name + Status */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <span style={{ fontSize: '14.5px', fontWeight: '600', color: isSelected ? (T.isLight ? 'var(--fg)' : '#ffffff') : T.textPrimary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '140px' }}>
                          {member.name}
                        </span>
                        {member.isHost && (
                          <span style={{ fontSize: '9px', fontWeight: '800', background: 'rgba(234, 179, 8, 0.15)', color: '#eab308', padding: '1px 4px', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '2px' }}>
                            <Crown size={9} /> Host
                          </span>
                        )}
                      </div>
                      <span style={{ fontSize: '11px', color: unread > 0 ? '#22c55e' : T.chatSubtext, fontWeight: '500' }}>
                        online
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div style={{ fontSize: '12.5px', color: isTyping ? '#22c55e' : T.chatSubtext, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {isTyping ? (
                          `${member.name} is typing...`
                        ) : (
                          <>
                            <ShieldCheck size={12} color="#22c55e" />
                            <span>Private 1-on-1 Encrypted</span>
                          </>
                        )}
                      </div>
                      {unread > 0 && (
                        <span style={{
                          background: '#22c55e', color: '#fff', fontSize: '10.5px', fontWeight: '700',
                          padding: '1px 6px', borderRadius: '10px'
                        }}>
                          {unread}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div style={{
              padding: '28px 16px', textAlign: 'center',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px'
            }}>
              <div style={{ fontSize: '12px', color: T.isLight ? '#8c7d70' : '#8696a0' }}>
                No other members in lounge yet.
              </div>
              <button
                onClick={copyInvite}
                style={{
                  padding: '8px 16px', borderRadius: '9999px',
                  background: T.isLight ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255,255,255,0.08)',
                  border: T.isLight ? '1px solid rgba(255, 255, 255, 0.92)' : '1px solid rgba(255,255,255,0.16)',
                  color: T.isLight ? '#1D1D1F' : '#fafafa',
                  fontSize: '12px', fontWeight: 600,
                  cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px',
                  transition: 'all 0.15s'
                }}
              >
                <UserPlus size={13} strokeWidth={1.6} />
                <span>{copied ? 'Invite Link Copied' : 'Invite Partner / Friend'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Sidebar Bottom User Dock */}
        <div style={{
          padding: '10px 14px',
          borderTop: T.isLight ? '1px solid rgba(255, 255, 255, 0.7)' : `1px solid ${T.border2}`,
          background: 'transparent',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: '8px', flexShrink: 0
        }}>
          {/* Bottom Left: User Profile Avatar Menu + Label */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <HeaderProfileMenu
              userAccount={currentUser}
              onOpenProfile={onOpenProfile}
              onOpenHistory={onOpenProfile}
              onOpenRooms={onOpenRooms}
              onLogout={onLeave}
              dropUp={true}
              theme={theme}
            />
            <span style={{ fontSize: '12.5px', fontWeight: 600, color: T.isLight ? '#1D1D1F' : '#fafafa' }}>
              {currentUser?.name || 'You'}
            </span>
          </div>

          {/* Bottom Right: Blush Leave Pill */}
          <button
            onClick={onLeave}
            style={{
              background: T.isLight ? 'rgba(232, 199, 202, 0.45)' : 'rgba(232, 199, 202, 0.18)',
              border: T.isLight ? '1px solid rgba(255, 255, 255, 0.8)' : '1px solid rgba(232, 199, 202, 0.3)',
              color: T.isLight ? '#9E4747' : '#f5b8bc',
              fontSize: '11.5px', fontWeight: 600, cursor: 'pointer',
              borderRadius: '9999px', padding: '6px 12px',
              display: 'flex', alignItems: 'center', gap: '5px'
            }}
            title="Leave Lounge"
          >
            <LogOut size={12} strokeWidth={1.6} /> Leave
          </button>
        </div>
      </aside>

      {/* Profile Modal */}
      <ProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        userAccount={currentUser}
        onLogout={onLeave}
        theme={theme}
      />

      {/* ═══════ RIGHT: FLOATING FROSTED MAIN CHAT STAGE ═══════ */}
      <main
        className={`chat-page-main chat-glass-stage ${!showMobileChat ? 'mobile-hidden' : ''}`}
      >

        {/* Top Room Header */}
        <div style={{
          padding: '14px 22px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          borderBottom: T.isLight ? '1px solid rgba(255, 255, 255, 0.7)' : `1px solid ${T.border2}`,
          flexShrink: 0, zIndex: 40
        }}>
          {/* Header Left: Current Thread Info with Mobile Back Button & Rounded Glass Film Icon */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1, marginRight: '8px' }}>
            <button
              type="button"
              onClick={() => setShowMobileChat(false)}
              className="mobile-back-btn"
              style={{
                background: T.isLight ? 'rgba(255, 255, 255, 0.75)' : T.pillBg,
                border: T.isLight ? '1px solid rgba(255, 255, 255, 0.9)' : `1px solid ${T.pillBorder}`,
                color: T.isLight ? '#1D1D1F' : T.textPrimary,
                borderRadius: '9999px',
                width: '34px', height: '34px',
                display: 'none',
                alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', flexShrink: 0, padding: 0
              }}
              title="Back to Lounge Members"
            >
              <ArrowLeft size={15} strokeWidth={1.6} />
            </button>
            {activeChat.type === 'group' ? (
              <div style={{
                width: 38, height: 38, borderRadius: '12px',
                background: T.isLight ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.08)',
                border: T.isLight ? '1px solid rgba(255, 255, 255, 0.92)' : '1px solid rgba(255, 255, 255, 0.14)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: T.isLight ? '#1D1D1F' : '#fafafa', flexShrink: 0
              }}>
                {roomPhoto ? <img className="lounge-room-photo" src={roomPhoto} alt="" /> : <Film size={17} strokeWidth={1.6} />}
              </div>
            ) : activeChat.id === 'viam-ai-bot' ? (
              <div style={{
                width: 38, height: 38, borderRadius: '50%',
                background: T.isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.1)',
                border: T.isLight ? '1px solid rgba(255, 255, 255, 0.92)' : '1px solid rgba(255, 255, 255, 0.16)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: T.isLight ? '#1D1D1F' : '#fafafa', flexShrink: 0
              }}>
                <Sparkles size={17} strokeWidth={1.6} />
              </div>
            ) : (
              <div style={{ position: 'relative', flexShrink: 0 }}>
                <img
                  src={activeChat.user?.avatar || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80"}
                  alt={activeChat.name}
                  style={{ width: '38px', height: '38px', borderRadius: '50%', objectFit: 'cover', border: T.isLight ? '1px solid rgba(255, 255, 255, 0.9)' : `1px solid ${T.border2}` }}
                />
                <span style={{
                  position: 'absolute', bottom: 0, right: 0,
                  width: 9, height: 9, borderRadius: '50%',
                  background: '#9EEFE5', border: `1.5px solid ${T.isLight ? '#FFFFFF' : '#161722'}`
                }} />
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                <span style={{
                  fontSize: '14.5px', fontWeight: 700, color: T.isLight ? '#1D1D1F' : '#fafafa',
                  letterSpacing: '-0.02em',
                  whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
                }}>
                  {activeChat.name}
                </span>
                {activeChat.id === 'viam-ai-bot' ? (
                  <span style={{
                    fontSize: '10px', fontWeight: 600,
                    background: T.isLight ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.1)',
                    color: T.isLight ? '#1D1D1F' : '#fafafa',
                    border: T.isLight ? '1px solid rgba(255, 255, 255, 0.9)' : 'none',
                    padding: '1px 7px', borderRadius: '9999px', flexShrink: 0
                  }}>
                    Groq 70B
                  </span>
                ) : activeChat.type === 'direct' ? (
                  <span style={{
                    fontSize: '10px', fontWeight: 600,
                    background: T.isLight ? 'rgba(158, 239, 229, 0.35)' : 'rgba(158, 239, 229, 0.16)',
                    color: T.isLight ? '#1D1D1F' : '#9EEFE5',
                    border: T.isLight ? '1px solid rgba(255, 255, 255, 0.85)' : 'none',
                    padding: '1px 7px', borderRadius: '9999px', flexShrink: 0
                  }}>
                    1-on-1
                  </span>
                ) : null}
              </div>

              <div style={{
                fontSize: '11.5px',
                color: T.isLight ? '#515154' : T.chatSubtext,
                fontWeight: 500,
                display: 'flex', alignItems: 'center', gap: '5px',
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
              }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#9EEFE5', border: '1px solid rgba(29, 29, 31, 0.15)', flexShrink: 0 }} />
                <span>
                  {currentTypingStatus ? `${currentTypingStatus} is typing...` : (
                    activeChat.id === 'viam-ai-bot'
                      ? 'AI Assistant'
                      : activeChat.type === 'group'
                      ? `${Math.max(1, roomUsers.length)} online`
                      : 'online'
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Header Right: 5 Circular Frosted Glass Action Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            {[
              { onClick: () => startCall(false), title: activeChat.type === 'direct' ? `Voice Call with ${activeChat.name}` : 'Room Voice Call', Icon: Phone, cls: '' },
              { onClick: () => startCall(true), title: activeChat.type === 'direct' ? `Video Call with ${activeChat.name}` : 'Room Video Call', Icon: Video, cls: '' },
              { onClick: onOpenCinema, title: 'Watch & Choose Movies Together (4K Cinema)', Icon: Film, cls: 'desktop-only-nav' },
              { onClick: onOpenAI, title: 'Open ViAM AI Companion', Icon: Sparkles, cls: 'desktop-only-nav' }
            ].map(({ onClick, title, Icon, cls }, idx) => (
              <button
                key={idx}
                type="button"
                onClick={onClick}
                className={cls}
                title={title}
                style={{
                  width: '36px', height: '36px', borderRadius: '9999px',
                  background: T.isLight ? 'rgba(255, 255, 255, 0.75)' : 'rgba(255, 255, 255, 0.08)',
                  border: T.isLight ? '1px solid rgba(255, 255, 255, 0.92)' : '1px solid rgba(255, 255, 255, 0.14)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer',
                  color: T.isLight ? '#1D1D1F' : '#fafafa',
                  transition: 'transform 0.16s ease, background 0.16s ease'
                }}
              >
                <Icon size={15} strokeWidth={1.5} />
              </button>
            ))}

            {/* 5. Voice Assistant */}
            <VoiceAssistant onGlobalVoiceAction={onGlobalVoiceAction} theme={theme} showLabel={false} />
          </div>
        </div>

        {/* Embedded Live "Now Watching" Cinema Strip (shown only when a movie is playing) */}
        {isMoviePlaying && (
        <div className="chat-now-watching-strip">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
            <img
              src={activeMovieThumb}
              alt={activeMovieTitle}
              style={{
                width: '96px', height: '54px', borderRadius: '12px',
                objectFit: 'cover', flexShrink: 0,
                border: T.isLight ? '1px solid rgba(255, 255, 255, 0.9)' : '1px solid rgba(255, 255, 255, 0.14)'
              }}
            />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: '11px', fontWeight: 600, color: T.isLight ? '#515154' : T.chatSubtext, marginBottom: '2px' }}>
                Now Watching
              </div>
              <div style={{
                fontSize: '14px', fontWeight: 700, color: T.isLight ? '#1D1D1F' : '#fafafa',
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginBottom: '4px'
              }}>
                {activeMovieTitle}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: T.isLight ? '#515154' : T.chatSubtext, marginBottom: '5px' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#9EEFE5', border: '1px solid rgba(29, 29, 31, 0.15)' }} />
                  Live Sync {activeSyncTime} &bull; Sync Active
                </span>
              </div>
              <div style={{ width: '100%', maxWidth: '240px', height: '4px', borderRadius: '9999px', background: T.isLight ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.12)', overflow: 'hidden' }}>
                <div style={{ width: `${activeProgressPct}%`, height: '100%', borderRadius: '9999px', background: T.isLight ? '#1D1D1F' : '#fafafa' }} />
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => handleSendReaction('🍿')}
              style={{
                padding: '8px 14px', borderRadius: '9999px',
                background: T.isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.1)',
                border: T.isLight ? '1px solid rgba(255, 255, 255, 0.95)' : '1px solid rgba(255, 255, 255, 0.18)',
                color: T.isLight ? '#1D1D1F' : '#fafafa',
                fontSize: '12px', fontWeight: 600, cursor: 'pointer'
              }}
            >
              React 🍿
            </button>
            <button
              type="button"
              onClick={onOpenCinema}
              style={{
                padding: '8px 16px', borderRadius: '9999px',
                background: T.isLight ? '#1D1D1F' : '#fafafa',
                border: 'none',
                color: T.isLight ? '#FFFFFF' : '#0a0a0a',
                fontSize: '12px', fontWeight: 600, cursor: 'pointer',
                display: 'inline-flex', alignItems: 'center', gap: '5px'
              }}
            >
              <span>Open Theater</span>
              <ArrowUpRight size={13} strokeWidth={1.8} />
            </button>
          </div>
        </div>
        )}

        {/* Messages Stream for Current Selected Thread */}
        <ChatWindow
          messages={displayedMessages}
          setMessages={setMessages}
          currentUser={currentUser}
          onSendReaction={handleSendReaction}
          onQuickPrefill={(val) => window._chatPrefillInput?.(val)}
          onCreatePoll={() => setIsPollModalOpen(true)}
          showQuickActions={true}
          partnerTyping={!searchQuery ? currentTypingStatus : null}
          socket={socket}
          theme={theme}
        />

        {/* Floating Pill Message Dock */}
        <ChatInput
          onSendMessage={handleSendMessage}
          socket={socket}
          partnerName={activeChat.name}
          currentUser={currentUser}
          activeChat={activeChat}
          onOpenPoll={() => setIsPollModalOpen(true)}
          theme={theme}
        />
      </main>

      {/* Create Watch Poll Modal */}
      {isPollModalOpen && (
        <div
          onClick={() => setIsPollModalOpen(false)}
          style={{
            position: 'fixed', inset: 0, zIndex: 1000,
            background: 'rgba(29, 29, 31, 0.24)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: '16px'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%', maxWidth: '420px',
              borderRadius: '24px', padding: '22px',
              background: T.isLight ? 'rgba(255, 255, 255, 0.88)' : 'rgba(20, 20, 22, 0.92)',
              backdropFilter: 'blur(24px) saturate(180%)',
              WebkitBackdropFilter: 'blur(24px) saturate(180%)',
              border: T.isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.16)',
              boxShadow: '0 20px 48px rgba(29, 29, 31, 0.16)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <div style={{ fontSize: '15.5px', fontWeight: 700, color: T.isLight ? '#1D1D1F' : '#fafafa' }}>
                📊 Create Watch Poll
              </div>
              <button
                type="button"
                onClick={() => setIsPollModalOpen(false)}
                style={{
                  width: 30, height: 30, borderRadius: '9999px',
                  background: T.isLight ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.08)',
                  border: T.isLight ? '1px solid rgba(255, 255, 255, 0.92)' : '1px solid rgba(255, 255, 255, 0.14)',
                  color: T.isLight ? '#1D1D1F' : '#fafafa',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
                }}
              >
                <X size={14} />
              </button>
            </div>

            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 600, color: T.isLight ? '#515154' : '#a3a3a3', marginBottom: '5px' }}>
                Question
              </label>
              <input
                type="text"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="What should we watch next?"
                style={{
                  width: '100%', boxSizing: 'border-box',
                  padding: '9px 12px', borderRadius: '12px',
                  background: T.isLight ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.06)',
                  border: T.isLight ? '1px solid rgba(29, 29, 31, 0.12)' : '1px solid rgba(255, 255, 255, 0.14)',
                  color: T.isLight ? '#1D1D1F' : '#fafafa', fontSize: '13px', outline: 'none'
                }}
              />
            </div>

            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 600, color: T.isLight ? '#515154' : '#a3a3a3', marginBottom: '6px' }}>
                Options
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {pollOptions.map((opt, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => {
                        const next = [...pollOptions];
                        next[idx] = e.target.value;
                        setPollOptions(next);
                      }}
                      placeholder={`Option ${idx + 1}`}
                      style={{
                        flex: 1, padding: '8px 12px', borderRadius: '12px',
                        background: T.isLight ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.06)',
                        border: T.isLight ? '1px solid rgba(29, 29, 31, 0.12)' : '1px solid rgba(255, 255, 255, 0.14)',
                        color: T.isLight ? '#1D1D1F' : '#fafafa', fontSize: '12.5px', outline: 'none'
                      }}
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setPollOptions(pollOptions.filter((_, i) => i !== idx))}
                        style={{
                          width: 30, height: 30, borderRadius: '9999px',
                          background: 'transparent', border: 'none',
                          color: T.isLight ? '#515154' : '#a3a3a3', cursor: 'pointer',
                          display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {pollOptions.length < 4 && (
                <button
                  type="button"
                  onClick={() => setPollOptions([...pollOptions, ''])}
                  style={{
                    marginTop: '8px', padding: '6px 12px', borderRadius: '9999px',
                    background: T.isLight ? 'rgba(255, 255, 255, 0.72)' : 'rgba(255, 255, 255, 0.08)',
                    border: T.isLight ? '1px solid rgba(29, 29, 31, 0.1)' : '1px solid rgba(255, 255, 255, 0.14)',
                    color: T.isLight ? '#1D1D1F' : '#fafafa', fontSize: '11.5px', fontWeight: 600, cursor: 'pointer'
                  }}
                >
                  + Add option
                </button>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setIsPollModalOpen(false)}
                style={{
                  padding: '8px 16px', borderRadius: '9999px',
                  background: T.isLight ? 'rgba(255, 255, 255, 0.75)' : 'rgba(255, 255, 255, 0.08)',
                  border: T.isLight ? '1px solid rgba(29, 29, 31, 0.12)' : '1px solid rgba(255, 255, 255, 0.14)',
                  color: T.isLight ? '#1D1D1F' : '#fafafa', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer'
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const cleanQ = pollQuestion.trim() || 'What should we watch next?';
                  const cleanOpts = pollOptions.map(o => o.trim()).filter(Boolean);
                  if (cleanOpts.length < 2) return;
                  handleSendMessage({
                    type: 'poll',
                    text: cleanQ,
                    pollQuestion: cleanQ,
                    pollOptions: cleanOpts.map((label, idx) => ({ id: `opt_${idx}`, label, votes: [] }))
                  });
                  setIsPollModalOpen(false);
                }}
                style={{
                  padding: '8px 18px', borderRadius: '9999px',
                  background: T.isLight ? '#1D1D1F' : '#fafafa',
                  border: 'none',
                  color: T.isLight ? '#FFFFFF' : '#0a0a0a',
                  fontSize: '12.5px', fontWeight: 600, cursor: 'pointer'
                }}
              >
                Create Poll
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
