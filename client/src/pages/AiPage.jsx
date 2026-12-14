import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles, Bot, Send, Mic, MicOff, Copy, Check, RotateCcw,
  Volume2, VolumeX, Trash2, Plus, MessageSquare, Film, Home,
  Menu, X, Play, Compass, Lightbulb, HelpCircle, Film as MovieIcon,
  Flame, Clapperboard, ChevronRight, Share2, ExternalLink, Zap,
  ThumbsUp, ThumbsDown, RefreshCw, MessageCircle, Sun, Moon,
  PanelLeftClose, PanelLeftOpen, PanelLeft
} from 'lucide-react';
import RoomServiceHeader from '../components/RoomServiceHeader';
import FormattedAiResponse from '../components/FormattedAiResponse';
import VoiceAssistant from '../components/VoiceAssistant';
import { SERVER_URL } from '../utils/apiUrl';
import { getT } from '../utils/themeTokens';


export default function AiPage({
  currentUser,
  roomId,
  roomUsers = [],
  mediaState,
  onNavigate,
  onOpenHome,
  onOpenCinema,
  onOpenChat,
  onOpenRooms,
  onOpenProfile,
  onLeave,
  onToggleTheme,
  onGlobalVoiceAction,
  theme = 'light'
}) {
  const T = getT(theme);

  // Multi-Session Chat State (Gemini History Model)
  const [sessions, setSessions] = useState(() => {
    try {
      const saved = localStorage.getItem(`cypr_ai_sessions_${roomId || 'default'}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      // Migrate legacy single history if available
      const oldHistory = localStorage.getItem(`cypr_ai_history_${roomId || 'default'}`);
      const oldMsgs = oldHistory ? JSON.parse(oldHistory) : [];
      return [{
        id: 'session_init',
        title: oldMsgs.length > 0 ? (oldMsgs[0].text.slice(0, 30) + '...') : 'New Cinema Chat',
        timestamp: Date.now(),
        messages: oldMsgs
      }];
    } catch {
      return [{ id: 'session_init', title: 'New Cinema Chat', timestamp: Date.now(), messages: [] }];
    }
  });

  const [activeSessionId, setActiveSessionId] = useState(() => {
    try {
      const saved = localStorage.getItem(`cypr_ai_sessions_${roomId || 'default'}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed[0].id;
      }
    } catch { }
    return 'session_init';
  });

  const activeSession = sessions.find(s => s.id === activeSessionId) || sessions[0] || {
    id: 'session_init',
    title: 'New Cinema Chat',
    timestamp: Date.now(),
    messages: []
  };

  const messages = activeSession.messages || [];

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' ? window.innerWidth < 768 : false);
  const [sidebarOpen, setSidebarOpen] = useState(() => typeof window !== 'undefined' ? window.innerWidth >= 768 : false);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (mobile) setSidebarOpen(false);
      else setSidebarOpen(true);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  const [copiedId, setCopiedId] = useState(null);
  const [speakingId, setSpeakingId] = useState(null);
  const [isListening, setIsListening] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [streamingMsgId, setStreamingMsgId] = useState(null);

  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const recognitionRef = useRef(null);

  // Auto-scroll to bottom only when messages or streaming are active
  useEffect(() => {
    if ((messages && messages.length > 0) || isLoading || streamingText) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, streamingText]);

  // Persist sessions to local storage
  useEffect(() => {
    try {
      localStorage.setItem(`cypr_ai_sessions_${roomId || 'default'}`, JSON.stringify(sessions));
    } catch (e) {
      console.error('Failed to save AI sessions:', e);
    }
  }, [sessions, roomId]);

  // Speech Recognition Setup
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        setIsListening(false);
      };

      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);
      recognitionRef.current = recognition;
    }
  }, []);

  const toggleSpeechRecognition = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition is not supported in this browser.');
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  // Text-to-Speech (TTS)
  const handleSpeak = (text, msgId) => {
    if (!('speechSynthesis' in window)) return;
    if (speakingId === msgId) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.replace(/[*_#`]/g, ''));
    utterance.rate = 1.05;
    utterance.pitch = 1.0;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(msgId);
    window.speechSynthesis.speak(utterance);
  };

  // Copy to clipboard
  const handleCopy = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Stream Typewriter Effect for newly arrived messages
  const streamResponse = (fullText, msgId) => {
    setStreamingMsgId(msgId);
    setStreamingText('');
    let idx = 0;
    const speed = Math.max(10, Math.min(22, Math.floor(1600 / fullText.length)));

    const interval = setInterval(() => {
      idx += 3;
      if (idx >= fullText.length) {
        setStreamingText(fullText);
        setStreamingMsgId(null);
        clearInterval(interval);
      } else {
        setStreamingText(fullText.substring(0, idx));
      }
    }, speed);
  };

  // 1. Create a Fresh New Chat (Preserving all previous sessions!)
  const handleCreateNewChat = () => {
    // If current session is already empty, just stay on it
    if (activeSession.messages.length === 0) {
      return;
    }

    const newId = `session_${Date.now()}`;
    const newSession = {
      id: newId,
      title: 'New Cinema Chat',
      timestamp: Date.now(),
      messages: []
    };

    setSessions(prev => [newSession, ...prev]);
    setActiveSessionId(newId);
    setStreamingMsgId(null);
    setStreamingText('');
    setInput('');
  };

  // 2. Delete Single Session
  const handleDeleteSession = (e, sessionId) => {
    e.stopPropagation();
    setSessions(prev => {
      const filtered = prev.filter(s => s.id !== sessionId);
      if (filtered.length === 0) {
        const blank = { id: `session_${Date.now()}`, title: 'New Cinema Chat', timestamp: Date.now(), messages: [] };
        setActiveSessionId(blank.id);
        return [blank];
      }
      if (activeSessionId === sessionId) {
        setActiveSessionId(filtered[0].id);
      }
      return filtered;
    });
  };

  // 3. Clear All History
  const handleClearAllHistory = () => {
    const blank = { id: `session_${Date.now()}`, title: 'New Cinema Chat', timestamp: Date.now(), messages: [] };
    setSessions([blank]);
    setActiveSessionId(blank.id);
    localStorage.removeItem(`cypr_ai_sessions_${roomId || 'default'}`);
    localStorage.removeItem(`cypr_ai_history_${roomId || 'default'}`);
  };

  // 4. Send message to backend Groq AI
  const handleSendMessage = async (customPrompt = null, isRegenerate = false) => {
    let textToSend = (customPrompt || input).trim();

    if (isRegenerate) {
      const lastUser = [...messages].reverse().find(m => m.role === 'user');
      if (lastUser) textToSend = lastUser.text;
    }

    if (!textToSend || isLoading) return;

    const userMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: textToSend,
      timestamp: Date.now()
    };

    // Update active session with user message and compute dynamic title
    setSessions(prev => prev.map(s => {
      if (s.id === activeSessionId) {
        const isFirstMessage = s.messages.length === 0;
        const newTitle = isFirstMessage ? (textToSend.slice(0, 30) + (textToSend.length > 30 ? '...' : '')) : s.title;
        return {
          ...s,
          title: newTitle,
          messages: isRegenerate ? s.messages : [...s.messages, userMessage]
        };
      }
      return s;
    }));

    if (!isRegenerate) setInput('');
    setIsLoading(true);

    try {
      const convHistory = messages.slice(-8).map(m => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: m.text
      }));

      const token = sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token');
      if (!token) throw new Error('Sign in again to use ViAM AI.');
      const res = await fetch(`${SERVER_URL}/api/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          message: textToSend,
          conversationHistory: convHistory,
          currentMovie: mediaState?.title && mediaState.title !== 'No movie selected' ? mediaState.title : null
        })
      });

      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        if (res.status === 401 || res.status === 403) throw new Error('Sign in again to use ViAM AI.');
        if (res.status === 429 && (error.code === 'AI_CREDITS_EXHAUSTED' || error.error?.startsWith?.('Free plan limit reached'))) {
          const limitNotice = {
            id: `ai-limit-${Date.now()}`, role: 'assistant', kind: 'quota',
            text: error.error, timestamp: Date.now()
          };
          setSessions(previous => previous.map(session => session.id === activeSessionId
            ? { ...session, messages: [...session.messages, limitNotice] } : session));
          return;
        }
        throw new Error(error.error || 'ViAM AI could not reply. Try again in a moment.');
      }
      const data = await res.json();

      const aiReply = data.reply || 'I am having trouble processing that right now. Please try again!';
      const aiMsgId = `ai-${Date.now()}`;

      const aiMessage = {
        id: aiMsgId,
        role: 'assistant',
        text: aiReply,
        timestamp: Date.now()
      };

      // Append AI response to the active session
      setSessions(prev => prev.map(s => {
        if (s.id === activeSessionId) {
          return {
            ...s,
            messages: [...s.messages, aiMessage]
          };
        }
        return s;
      }));

      streamResponse(aiReply, aiMsgId);
    } catch (err) {
      console.error('[AI Chat Error]:', err);
      const errorMessage = {
        id: `ai-err-${Date.now()}`,
        role: 'assistant',
        text: err instanceof TypeError ? 'Could not reach the CYPR server. Check your connection and try again.' : err.message,
        timestamp: Date.now()
      };
      setSessions(prev => prev.map(s => {
        if (s.id === activeSessionId) {
          return { ...s, messages: [...s.messages, errorMessage] };
        }
        return s;
      }));
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const starterPrompts = [
    {
      title: 'Mind-Bending Plot Analysis',
      subtitle: 'Explain the timeline and ending of Inception or Interstellar',
      prompt: 'Can you explain the ending and timeline of Christopher Nolan\'s Inception? Was Cobb still in a dream in the final scene?'
    },
    {
      title: 'Date Night Cinema Matcher',
      subtitle: 'Suggest romantic comedy or mystery movies for two',
      prompt: 'Suggest 4 great movies for a date night watch party. A mix of heartwarming romantic comedy and a light mystery!'
    },
    {
      title: 'Movie Trivia & Easter Eggs',
      subtitle: 'Behind-the-scenes secrets from legendary Hollywood films',
      prompt: 'Tell me 4 mind-blowing behind-the-scenes Easter eggs and trivia facts from The Dark Knight trilogy.'
    },
    {
      title: 'Live Cinema /play Launcher',
      subtitle: 'Ask how to launch movies directly in your synchronized room',
      prompt: 'How do I use the /play command to watch movies with my partner in the Cinema Lounge?'
    }
  ];

  return (
    <div className="ai-page app-surface" style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100dvh',
      minHeight: '100vh',
      width: '100vw',
      maxWidth: '100%',
      background: 'transparent',
      color: T.textPrimary,
      fontFamily: "var(--sans)",
      overflow: 'hidden',
      position: 'relative',
      transition: 'background 0.4s ease, color 0.35s ease'
    }}>
      {/* Persistent Pastel Tricolor Mesh Background */}
      <div className="bg" aria-hidden="true"><i className="g"></i><i className="h"></i></div>

      {/* Global Top Floating Pill Header (No Duplicate Sidebar Toggle) */}
      <RoomServiceHeader
        activePage="ai"
        roomId={roomId}
        currentUser={currentUser}
        theme={theme}
        onOpenHome={onOpenHome}
        onOpenProfile={onOpenProfile}
        onLeave={onLeave}
        onToggleTheme={onToggleTheme}
        onNavigate={(target) => target === 'home' ? onOpenHome?.() : target === 'cinema' ? onOpenCinema?.() : target === 'chat' ? onOpenChat?.() : target === 'rooms' ? onOpenRooms?.() : target === 'friends' ? onOpenHome?.() : null}
        tools={<VoiceAssistant onGlobalVoiceAction={onGlobalVoiceAction} theme={theme} showLabel={false} />}
      />

      {/* Workspace Body Below Header */}
      <div style={{ flex: 1, display: 'flex', minHeight: 0, position: 'relative', overflow: 'hidden', zIndex: 2 }}>

        {/* Mobile Backdrop */}
        {sidebarOpen && isMobile && (
          <div
            onClick={() => setSidebarOpen(false)}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(29, 29, 31, 0.25)',
              backdropFilter: 'blur(6px)',
              zIndex: 25
            }}
          />
        )}

        {/* STATE A: Collapsed Sidebar (Single Floating Top-Left Pill) */}
        {!sidebarOpen && (
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="ai-floating-sidebar-toggle"
            style={{
              position: 'absolute',
              top: '14px',
              left: '20px',
              zIndex: 30,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 14px',
              borderRadius: '9999px',
              background: T.isLight ? 'rgba(255, 255, 255, 0.72)' : 'rgba(22, 22, 24, 0.82)',
              backdropFilter: 'blur(20px) saturate(180%)',
              WebkitBackdropFilter: 'blur(20px) saturate(180%)',
              border: T.isLight ? '1px solid rgba(255, 255, 255, 0.90)' : '1px solid rgba(255, 255, 255, 0.16)',
              boxShadow: '0 6px 20px rgba(0, 0, 0, 0.04)',
              cursor: 'pointer',
              color: T.isLight ? '#1D1D1F' : '#fafafa'
            }}
            title="Open Conversations"
            aria-label="Open Conversations"
          >
            <PanelLeftOpen size={16} strokeWidth={1.6} />
            <span style={{ fontSize: '13.5px', fontWeight: 600 }}>Conversations</span>
            <span style={{
              width: '20px', height: '20px', borderRadius: '9999px',
              background: T.isLight ? 'rgba(255, 255, 255, 0.9)' : 'rgba(255, 255, 255, 0.12)',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '11px', fontWeight: 600,
              color: T.isLight ? '#515154' : '#d4d4d8'
            }}>
              {sessions.length}
            </span>
          </button>
        )}

        {/* STATE B: Expanded Sidebar (Detached Floating Frosted Glass Card) */}
        {sidebarOpen && (
          <aside style={{
            position: isMobile ? 'fixed' : 'relative',
            top: isMobile ? '12px' : undefined,
            left: isMobile ? '12px' : undefined,
            bottom: isMobile ? '12px' : undefined,
            width: isMobile ? 'min(82vw, 290px)' : '276px',
            minWidth: isMobile ? undefined : '276px',
            height: isMobile ? 'calc(100dvh - 24px)' : 'calc(100% - 28px)',
            margin: isMobile ? 0 : '12px 0 16px 16px',
            borderRadius: '26px',
            background: T.isLight ? 'rgba(255, 255, 255, 0.62)' : 'rgba(18, 18, 20, 0.78)',
            backdropFilter: 'blur(24px) saturate(180%)',
            WebkitBackdropFilter: 'blur(24px) saturate(180%)',
            border: T.isLight ? '1px solid rgba(255, 255, 255, 0.88)' : '1px solid rgba(255, 255, 255, 0.14)',
            boxShadow: '0 12px 36px rgba(0, 0, 0, 0.05)',
            padding: '18px 14px',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            zIndex: 30,
            boxSizing: 'border-box'
          }}>
            {/* Sidebar Header Row */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 4px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '15px', fontWeight: 700, color: T.isLight ? '#1D1D1F' : '#fafafa' }}>
                  Conversations
                </span>
                <span style={{
                  fontSize: '11px', fontWeight: 600,
                  color: T.isLight ? '#515154' : '#d4d4d8',
                  background: T.isLight ? 'rgba(255, 255, 255, 0.88)' : 'rgba(255, 255, 255, 0.12)',
                  padding: '2px 8px', borderRadius: '9999px'
                }}>
                  {sessions.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                style={{
                  width: '32px', height: '32px', borderRadius: '9999px',
                  background: T.isLight ? 'rgba(255, 255, 255, 0.82)' : 'rgba(255, 255, 255, 0.08)',
                  border: T.isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.14)',
                  color: T.isLight ? '#1D1D1F' : '#fafafa',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer'
                }}
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose size={15} strokeWidth={1.6} />
              </button>
            </div>

            {/* Primary New Chat Button */}
            <button
              onClick={handleCreateNewChat}
              type="button"
              style={{
                width: '100%',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px',
                background: T.isLight ? '#1D1D1F' : '#fafafa',
                color: T.isLight ? '#FFFFFF' : '#0a0a0a',
                border: 'none',
                padding: '11px 16px',
                borderRadius: '9999px',
                fontSize: '13.5px',
                fontWeight: 600,
                margin: '16px 0 20px',
                cursor: 'pointer'
              }}
            >
              <Plus size={15} strokeWidth={1.8} />
              <span>New cinema chat</span>
            </button>

            {/* Recent Chat Sessions List */}
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{
                fontSize: '10.5px',
                fontWeight: 600,
                color: T.isLight ? '#515154' : '#a3a3a3',
                padding: '0 8px',
                marginBottom: '4px',
                textTransform: 'uppercase',
                letterSpacing: '0.06em'
              }}>
                RECENT CHATS
              </div>

              {sessions.map((session) => {
                const isActive = session.id === activeSessionId;
                return (
                  <div
                    key={session.id}
                    onClick={() => {
                      setActiveSessionId(session.id);
                      setStreamingMsgId(null);
                      setStreamingText('');
                      if (isMobile) setSidebarOpen(false);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      padding: '10px 12px',
                      borderRadius: '14px',
                      background: isActive
                        ? (T.isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.14)')
                        : 'transparent',
                      border: isActive
                        ? (T.isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.2)')
                        : '1px solid transparent',
                      color: T.isLight ? (isActive ? '#1D1D1F' : '#515154') : '#fafafa',
                      fontSize: '13px',
                      fontWeight: isActive ? 600 : 500,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                      <MessageSquare size={14} strokeWidth={1.5} color={T.isLight ? '#1D1D1F' : '#fafafa'} style={{ flexShrink: 0 }} />
                      <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {session.title || 'New Cinema Chat'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => handleDeleteSession(e, session.id)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: T.isLight ? '#515154' : '#a3a3a3',
                        cursor: 'pointer',
                        padding: '4px',
                        borderRadius: '6px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}
                      title="Delete chat"
                    >
                      <Trash2 size={13} strokeWidth={1.5} />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Anchored Sidebar Footer */}
            <div style={{ marginTop: 'auto', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                fontSize: '11px', color: T.isLight ? '#515154' : '#a3a3a3', padding: '0 6px'
              }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Zap size={11} strokeWidth={1.6} color={T.isLight ? '#1D1D1F' : '#9EEFE5'} /> Groq 70B Fast
                </span>
                <span>Room: {roomId}</span>
              </div>

              <button
                type="button"
                onClick={handleClearAllHistory}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                  background: T.isLight ? 'rgba(232, 199, 202, 0.35)' : 'rgba(232, 199, 202, 0.15)',
                  border: T.isLight ? '1px solid rgba(255, 255, 255, 0.80)' : '1px solid rgba(232, 199, 202, 0.3)',
                  color: T.isLight ? '#8F3D3D' : '#f5b8bc',
                  padding: '9px 12px',
                  borderRadius: '14px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <Trash2 size={13} strokeWidth={1.6} />
                <span>Clear all chats</span>
              </button>
            </div>
          </aside>
        )}

        {/* ══════════════════════════════════════════════════════════════
          2. CENTERED MAIN AI STAGE
      ══════════════════════════════════════════════════════════════ */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', minWidth: 0, position: 'relative' }}>
          {/* Chat Scrollable / Centered Area */}
          <div className="ai-messages-scroll-area" style={{
            flex: 1,
            overflowY: 'auto',
            padding: messages.length === 0 ? '24px' : '24px 24px 120px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: messages.length === 0 && !isMobile ? 'center' : 'flex-start'
          }}>
            <div style={{ maxWidth: messages.length === 0 ? 680 : 860, width: '100%', display: 'flex', flexDirection: 'column', gap: messages.length === 0 ? 0 : 28 }}>

              {/* Welcome Screen with Symmetrical 2x2 Bento Grid */}
              {messages.length === 0 && (
                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <div className="ph" style={{ marginBottom: '28px', marginTop: 0, textAlign: 'center', width: '100%' }}>
                    <h1 style={{ fontFamily: 'var(--sans)', fontSize: 'clamp(26px, 2.8vw, 36px)', fontWeight: 800, margin: '0 0 8px', color: T.isLight ? '#1D1D1F' : '#fafafa', letterSpacing: '-0.025em' }}>
                      Hello, {currentUser?.name || 'Cinephile'}
                    </h1>
                    <p style={{ fontSize: '14px', color: T.isLight ? '#515154' : '#a3a3a3', maxWidth: '520px', margin: '0 auto', lineHeight: 1.5 }}>
                      Your private cinema AI companion for recommendations, trivia, and <span className="hl">Synchronized Viewing</span>.
                    </p>
                  </div>

                  {/* 2x2 Symmetrical Bento Grid */}
                  <div className="ai-starter-grid" style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, 1fr)',
                    gap: '14px',
                    width: '100%',
                    maxWidth: '680px'
                  }}>
                    {starterPrompts.map((item, idx) => (
                      <article
                        key={idx}
                        className="ai-starter-card"
                        onClick={() => handleSendMessage(item.prompt)}
                        style={{
                          padding: '18px 20px',
                          borderRadius: '20px',
                          background: T.isLight ? 'rgba(255, 255, 255, 0.65)' : 'rgba(255, 255, 255, 0.06)',
                          backdropFilter: 'blur(20px)',
                          WebkitBackdropFilter: 'blur(20px)',
                          border: T.isLight ? '1px solid rgba(255, 255, 255, 0.88)' : '1px solid rgba(255, 255, 255, 0.14)',
                          boxShadow: '0 6px 24px rgba(0, 0, 0, 0.03)',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: '6px',
                          transition: 'transform 0.16s ease, background 0.16s ease'
                        }}
                      >
                        <div style={{ fontSize: '14.5px', fontWeight: 700, color: T.isLight ? '#1D1D1F' : '#fafafa' }}>
                          {item.title}
                        </div>
                        <div style={{ fontSize: '12.5px', color: T.isLight ? '#515154' : '#a3a3a3', lineHeight: 1.4 }}>
                          {item.subtitle}
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              {/* 💬 Conversation Stream */}
              {messages.map((msg) => {
                if (msg.kind === 'quota' || (msg.role === 'assistant' && msg.text?.startsWith('Free plan limit reached'))) {
                  return (
                    <section key={msg.id} className="ai-quota-card" role="status">
                      <MessageSquare size={20} aria-hidden="true" />
                      <div>
                        <h3>Free plan limit reached</h3>
                        <p>You can send up to 10 AI messages per day and 70 per week.</p>
                        <p>Try again when your credits reset.</p>
                        <button type="button" className="btn solid ai-quota-recharge" onClick={() => onNavigate('upgrade')}>
                          Add Credits
                        </button>
                        <button type="button" className="btn outline" onClick={() => onNavigate('usage')}>View usage</button>
                      </div>
                    </section>
                  );
                }
                const isUser = msg.role === 'user';
                const isStreamingThis = streamingMsgId === msg.id;
                const displayText = isStreamingThis ? streamingText : msg.text;

                return (
                  <div
                    key={msg.id}
                    style={{
                      display: 'flex',
                      flexDirection: isUser ? 'row-reverse' : 'row',
                      gap: 16,
                      alignItems: 'flex-start',
                      width: '100%'
                    }}
                  >
                    {/* Gemini Sparkle / User Avatar Icon */}
                    <div style={{
                      width: 36,
                      height: 36,
                      borderRadius: '50%',
                      background: isUser
                        ? 'var(--fg)'
                        : 'var(--soft-bg)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: isUser ? 'var(--bg)' : 'var(--soft-fg)',
                      flexShrink: 0,
                      boxShadow: isUser ? '0 4px 12px rgba(2, 132, 199, 0.3)' : '0 4px 18px var(--line)',
                      marginTop: 4
                    }}>
                      {isUser ? (
                        currentUser?.avatar ? (
                          <img src={currentUser.avatar} alt="User" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                        ) : (
                          currentUser?.name?.charAt(0)?.toUpperCase() || 'U'
                        )
                      ) : (
                        <Sparkles size={18} />
                      )}
                    </div>

                    {/* Message Content Bubble / Markdown Canvas */}
                    <div style={{
                      maxWidth: isUser ? '72%' : '90%',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      flex: isUser ? 'none' : 1
                    }}>
                      {isUser ? (
                        <div style={{
                          background: T.aiUserBubbleBg,
                          border: `1px solid ${T.border3}`,
                          borderRadius: '20px 20px 4px 20px',
                          padding: '12px 18px',
                          color: '#ffffff',
                          fontSize: '14px',
                          lineHeight: 1.55,
                          boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
                          backdropFilter: 'blur(16px)'
                        }}>
                          {msg.text}
                        </div>
                      ) : (
                        <div style={{
                          background: T.aiBubbleBg,
                          border: `1px solid ${T.aiBubbleBorder}`,
                          borderRadius: '20px 20px 20px 4px',
                          padding: '18px 22px',
                          color: T.textPrimary,
                          boxShadow: T.isLight ? '0 4px 16px rgba(0, 0, 0, 0.05)' : '0 10px 30px rgba(0, 0, 0, 0.45)',
                          backdropFilter: 'blur(20px)',
                          position: 'relative'
                        }}>
                          <FormattedAiResponse text={displayText} onPlayMovie={onOpenCinema} theme={theme} />

                          {/* Animated Typewriter Cursor */}
                          {isStreamingThis && (
                            <span style={{
                              display: 'inline-block',
                              width: 3,
                              height: 16,
                              background: '#c084fc',
                              marginLeft: 4,
                              animation: 'pulse 0.8s infinite',
                              verticalAlign: 'middle'
                            }} />
                          )}
                        </div>
                      )}

                      {/* Gemini Action Toolbar for AI responses */}
                      {!isUser && !isStreamingThis && (
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          paddingLeft: 4,
                          flexWrap: 'wrap'
                        }}>
                          <button
                            onClick={() => handleCopy(msg.text, msg.id)}
                            style={{
                              background: T.pillBg,
                              border: `1px solid ${T.pillBorder}`,
                              color: copiedId === msg.id ? '#22c55e' : T.textMuted1,
                              cursor: 'pointer',
                              padding: '4px 10px',
                              borderRadius: 12,
                              display: 'flex',
                              alignItems: 'center',
                              gap: 5,
                              fontSize: '11.5px',
                              fontWeight: 600,
                              transition: 'all 0.15s ease'
                            }}
                            title="Copy response"
                          >
                            {copiedId === msg.id ? <Check size={12} color="#22c55e" /> : <Copy size={12} />}
                            <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                          </button>

                          <button
                            onClick={() => handleSpeak(msg.text, msg.id)}
                            style={{
                              background: T.pillBg,
                              border: `1px solid ${T.pillBorder}`,
                              color: speakingId === msg.id ? '#38bdf8' : T.textMuted1,
                              cursor: 'pointer',
                              padding: '4px 10px',
                              borderRadius: 12,
                              display: 'flex',
                              alignItems: 'center',
                              gap: 5,
                              fontSize: '11.5px',
                              fontWeight: 600,
                              transition: 'all 0.15s ease'
                            }}
                            title={speakingId === msg.id ? 'Stop Speaking' : 'Read Aloud'}
                          >
                            {speakingId === msg.id ? <VolumeX size={13} color="#38bdf8" /> : <Volume2 size={13} />}
                            <span>{speakingId === msg.id ? 'Listening...' : 'Listen'}</span>
                          </button>

                          <button
                            onClick={() => handleSendMessage(null, true)}
                            style={{
                              background: T.pillBg,
                              border: `1px solid ${T.pillBorder}`,
                              color: T.textMuted1,
                              cursor: 'pointer',
                              padding: '4px 10px',
                              borderRadius: 12,
                              display: 'flex',
                              alignItems: 'center',
                              gap: 5,
                              fontSize: '11.5px',
                              fontWeight: 600,
                              transition: 'all 0.15s ease'
                            }}
                            title="Regenerate answer"
                          >
                            <RefreshCw size={12} />
                            <span>Regenerate</span>
                          </button>

                          {/* Quick Cinema Jump if message mentions /play */}
                          {msg.text.includes('/play') && (
                            <button
                              onClick={onOpenCinema}
                              style={{
                                background: 'linear-gradient(135deg, var(--tint) 0%, var(--tint) 100%)',
                                border: '1px solid var(--tint)',
                                color: 'var(--fg)',
                                padding: '4px 12px',
                                borderRadius: 12,
                                fontSize: '11.5px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 5
                              }}
                            >
                              <Play size={11} fill="var(--fg)" />
                              <span>Launch Player in Cinema</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* 🌌 Gemini Shimmering Thinking Waves Animation */}
              {isLoading && (
                <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                  <div style={{
                    width: 36,
                    height: 36,
                    borderRadius: '50%',
                    background: 'var(--soft-bg)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--soft-fg)',
                    boxShadow: 'none', border: '1px solid var(--line)',
                    marginTop: 4
                  }}>
                    <Sparkles size={18} />
                  </div>

                  <div style={{
                    background: T.aiBubbleBg,
                    border: `1px solid ${T.aiBubbleBorder}`,
                    borderRadius: '20px 20px 20px 4px',
                    padding: '16px 20px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    minWidth: 260
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '13px', color: '#c084fc', fontWeight: 700 }}>
                      <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#c084fc', animation: 'pulse 1s infinite' }} />
                      ViAM AI is thinking...
                    </div>

                    {/* Gemini Shimmering Wave Skeleton */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{
                        height: 10,
                        borderRadius: 6,
                        background: 'linear-gradient(90deg, var(--line) 0%, rgba(56,189,248,0.25) 50%, var(--line) 100%)',
                        backgroundSize: '200% 100%',
                        animation: 'shimmer 1.5s infinite linear',
                        width: '90%'
                      }} />
                      <div style={{
                        height: 10,
                        borderRadius: 6,
                        background: 'linear-gradient(90deg, var(--line) 0%, rgba(56,189,248,0.25) 50%, var(--line) 100%)',
                        backgroundSize: '200% 100%',
                        animation: 'shimmer 1.5s infinite linear',
                        width: '65%'
                      }} />
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* ══════════════════════════════════════════════════════════════
            3. GEMINI FLOATING OMNIBAR INPUT CAPSULE
        ══════════════════════════════════════════════════════════════ */}
          {/* Floating Bottom Input Pill */}
          <div className="ai-omnibar-container ai-composer-wrap" style={{
            position: messages.length === 0 && !isMobile ? 'relative' : 'absolute',
            bottom: messages.length === 0 && !isMobile ? undefined : 0,
            left: 0,
            right: 0,
            marginTop: messages.length === 0 && !isMobile ? '0' : undefined,
            padding: messages.length === 0 && !isMobile ? '4px 24px 24px' : '12px clamp(12px, 3vw, 24px) max(14px, env(safe-area-inset-bottom))',
            background: 'transparent',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '8px'
          }}>
            <div className="ai-composer-pill" style={{
              maxWidth: 680,
              width: '100%',
              background: T.isLight ? 'rgba(255, 255, 255, 0.82)' : 'rgba(255, 255, 255, 0.08)',
              border: T.isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.16)',
              borderRadius: '9999px',
              padding: '7px 9px 7px 20px',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              boxShadow: '0 8px 28px rgba(0, 0, 0, 0.05)',
              backdropFilter: 'blur(24px)',
              WebkitBackdropFilter: 'blur(24px)',
              transition: 'all 0.2s ease'
            }}>
              <textarea
                ref={textareaRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask ViAM AI"
                rows={1}
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  color: T.isLight ? '#1D1D1F' : '#fafafa',
                  fontSize: '14px',
                  outline: 'none',
                  resize: 'none',
                  maxHeight: 120,
                  fontFamily: 'inherit',
                  lineHeight: 1.4
                }}
              />

              <button
                className="ai-composer-mic"
                onClick={toggleSpeechRecognition}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  background: isListening ? '#dc2626' : (T.isLight ? 'rgba(255, 255, 255, 0.88)' : 'rgba(255, 255, 255, 0.1)'),
                  border: T.isLight ? '1px solid rgba(29, 29, 31, 0.08)' : '1px solid rgba(255, 255, 255, 0.14)',
                  color: isListening ? '#fff' : (T.isLight ? '#1D1D1F' : '#fafafa'),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  flexShrink: 0
                }}
                title={isListening ? 'Stop Listening' : 'Voice Input'}
              >
                {isListening ? <MicOff size={16} strokeWidth={1.6} /> : <Mic size={16} strokeWidth={1.6} />}
              </button>

              <button
                onClick={() => handleSendMessage()}
                disabled={!input.trim() || isLoading}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  background: T.isLight ? '#1D1D1F' : '#fafafa',
                  border: 'none',
                  color: T.isLight ? '#FFFFFF' : '#0a0a0a',
                  opacity: (!input.trim() || isLoading) ? 0.55 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: input.trim() && !isLoading ? 'pointer' : 'default',
                  transition: 'all 0.2s ease',
                  flexShrink: 0
                }}
                title="Send to ViAM AI"
              >
                <Send size={15} strokeWidth={1.6} />
              </button>
            </div>

            <span className="ai-omnibar-disclaimer" style={{ fontSize: 11, color: T.isLight ? '#515154' : '#a3a3a3' }}>
              VIAM AI May Give Wrong Answers...
            </span>
          </div>

        </div>

      </div>
    </div>
  );
}
