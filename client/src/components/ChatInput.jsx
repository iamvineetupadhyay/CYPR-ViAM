import React, { useState, useRef, useEffect } from 'react';
import { Send, Smile, Mic, X, Paperclip, Image, FileText, ArrowUp, BarChart2 } from 'lucide-react';
import { getT } from '../utils/themeTokens';

const EMOJIS = [
  '❤️', '😘', '🥺', '😍', '🔥', '😂', '🥰', '💕', '🍿', '🎬', '✨', '💋', '🥂', '🫂', '🎉',
  '😭', '🤣', '😊', '💖', '🌹', '🦋', '🌙', '⭐', '💫', '🎵', '😏', '🤍', '💜', '🩷', '👍', '👏', '🤝',
  '😎', '🤩', '🥳', '🫶', '💯', '🙌', '✌️', '🫰', '💪', '🌸', '🌺', '☕', '🧋', '🍰', '🎀', '💌', '💍'
];

export default function ChatInput({ onSendMessage, socket, partnerName, currentUser, activeChat, compact = false, onOpenPoll, theme = 'light' }) {
  const T = getT(theme);
  const [text, setText] = useState('');
  const [panel, setPanel] = useState(null); // null | 'emoji' | 'attach'
  const [localPollOpen, setLocalPollOpen] = useState(false);
  const [localPollQ, setLocalPollQ] = useState('What should we watch next?');
  const [localPollOpts, setLocalPollOpts] = useState(['Interstellar (4K)', 'Inception', 'Sintel']);
  const [isRecording, setIsRecording] = useState(false);
  const [recDur, setRecDur] = useState(0);
  const [replyTo, setReplyTo] = useState(null);

  const mediaRef = useRef(null);
  const chunksRef = useRef([]);
  const recTimerRef = useRef(null);
  const typingRef = useRef(null);
  const taRef = useRef(null);
  const fileRef = useRef(null);
  const docRef = useRef(null);
  const attachMenuRef = useRef(null);

  // Listen for reply-to and quick prefill from ChatWindow
  useEffect(() => {
    window._chatSetReplyTo = setReplyTo;
    window._chatPrefillInput = (val) => {
      setText(val);
      setTimeout(() => taRef.current?.focus(), 0);
    };
    return () => {
      delete window._chatSetReplyTo;
      delete window._chatPrefillInput;
    };
  }, []);

  // Close attachment menu on outside click
  useEffect(() => {
    if (panel !== 'attach') return;
    const handleClickOutside = (e) => {
      if (attachMenuRef.current && !attachMenuRef.current.contains(e.target)) {
        setPanel(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [panel]);

  const send = (msg) => {
    onSendMessage?.({ ...msg, replyTo: replyTo || undefined });
    setReplyTo(null);
  };

  const handleTextChange = (e) => {
    setText(e.target.value);
    const recipientSocketId = activeChat?.type === 'direct' ? activeChat.id : 'group';
    if (currentUser?.typing !== false) socket?.emit('typing-start', { recipientSocketId });
    clearTimeout(typingRef.current);
    typingRef.current = setTimeout(() => socket?.emit('typing-stop', { recipientSocketId }), 1500);

    const ta = taRef.current;
    if (ta) {
      ta.style.height = 'auto';
      ta.style.height = Math.min(ta.scrollHeight, compact ? 80 : 120) + 'px';
    }
  };

  const handleSendText = (e) => {
    e?.preventDefault();
    const t = text.trim();
    if (!t) return;
    send({ type: 'text', text: t });
    setText('');
    socket?.emit('typing-stop');
    if (taRef.current) taRef.current.style.height = 'auto';
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && currentUser?.enter !== false) {
      e.preventDefault();
      handleSendText();
    }
  };

  // Image / Gallery Picker -> Sends as type: 'image'
  const handleImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) { alert('Image must be under 15MB'); return; }
    const r = new FileReader();
    r.onload = ev => send({ type: 'image', content: ev.target.result, fileName: file.name });
    r.readAsDataURL(file);
    e.target.value = '';
    setPanel(null);
  };

  // Document Picker -> Sends as type: 'file' (unless user explicitly picks an image and wants photo)
  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) { alert('File must be under 20MB'); return; }
    const r = new FileReader();
    r.onload = ev => send({
      type: 'file', content: ev.target.result,
      fileName: file.name,
      fileSize: (file.size / 1024).toFixed(0) + ' KB'
    });
    r.readAsDataURL(file);
    e.target.value = '';
    setPanel(null);
  };

  // Clipboard Image Paste (e.g. screenshots, Ctrl+V images)
  const handlePaste = (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type && items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) {
          const r = new FileReader();
          r.onload = ev => send({ type: 'image', content: ev.target.result, fileName: 'Screenshot' });
          r.readAsDataURL(file);
          e.preventDefault();
          return;
        }
      }
    }
  };

  const startRec = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: currentUser?.echo !== false } });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = e => chunksRef.current.push(e.data);
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        const m = Math.floor(recDur / 60), s = recDur % 60;
        send({ type: 'voice', content: url, duration: `${m}:${s.toString().padStart(2, '0')}` });
        stream.getTracks().forEach(t => t.stop());
        setRecDur(0);
      };
      mr.start();
      mediaRef.current = mr;
      setIsRecording(true);
      recTimerRef.current = setInterval(() => setRecDur(d => d + 1), 1000);
    } catch { console.warn('Mic access required for voice notes'); }
  };

  const stopRec = () => {
    mediaRef.current?.stop();
    clearInterval(recTimerRef.current);
    setIsRecording(false);
  };

  const togglePanel = (name) => setPanel(p => p === name ? null : name);
  const fmt = s => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  const formatTextPlaceholder = () => {
    if (compact) return "Message or /play <movie>...";
    if (activeChat?.type === 'direct') {
      return `Message ${activeChat.name}...`;
    }
    return `Message Lounge or /play <movie>...`;
  };

  return (
    <div style={{
      background: compact ? 'transparent' : T.chatInputOuterBg,
      borderTop: compact ? 'none' : `1px solid ${T.border2}`,
      backdropFilter: 'blur(12px)',
      flexShrink: 0,
      position: 'relative',
      width: '100%',
      boxSizing: 'border-box',
      transition: 'background 0.35s ease'
    }}>
      {/* WhatsApp Reply-To Bar */}
      {replyTo && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          padding: '8px 16px', borderBottom: `1px solid ${T.border2}`,
          background: T.chatReplyBg
        }}>
          <div style={{ width: 3, height: 36, borderRadius: 2, background: 'var(--fg)', flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--fg)', marginBottom: 2 }}>
              Replying to {replyTo.senderName}
            </div>
            <div style={{ fontSize: 12, color: T.textPrimary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {replyTo.type === 'text' ? replyTo.text : `[${replyTo.type}]`}
            </div>
          </div>
          <button onClick={() => setReplyTo(null)}
            style={{ background: 'none', border: 'none', color: T.textMuted2, cursor: 'pointer', padding: 4 }}>
            <X size={15} />
          </button>
        </div>
      )}

      {/* Emoji Panel */}
      {panel === 'emoji' && (
        <div style={{ padding: 10, maxHeight: 160, overflowY: 'auto', borderBottom: `1px solid ${T.border2}`, display: 'flex', flexWrap: 'wrap', gap: 4, background: T.chatEmojiBg }}>
          {EMOJIS.map(em => (
            <button key={em} onClick={() => { setText(t => t + em); setPanel(null); }}
              style={{ fontSize: 20, background: 'none', border: 'none', cursor: 'pointer', padding: '4px 6px', borderRadius: 8 }}
              onMouseEnter={e => e.currentTarget.style.background = T.chipBg}
              onMouseLeave={e => e.currentTarget.style.background = 'none'}
            >{em}</button>
          ))}
        </div>
      )}

      {/* Frosted Attachment Menu Popup */}
      {panel === 'attach' && (
        <div ref={attachMenuRef} style={{
          position: 'absolute',
          bottom: compact ? 52 : 74,
          left: compact ? 34 : 58,
          zIndex: 80,
          background: T.isLight ? 'rgba(255, 255, 255, 0.88)' : '#1a1722',
          border: T.isLight ? '1px solid #FFFFFF' : '1px solid rgba(255,255,255,0.15)',
          borderRadius: 18,
          padding: '8px',
          boxShadow: T.isLight ? '0 12px 32px rgba(29, 29, 31, 0.10)' : '0 16px 40px rgba(0,0,0,0.7)',
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
          minWidth: 195,
          backdropFilter: 'blur(22px) saturate(180%)',
          WebkitBackdropFilter: 'blur(22px) saturate(180%)',
          animation: 'bubbleIn 0.18s cubic-bezier(0.16, 1, 0.3, 1)'
        }}>
          {/* Option 1: Photos & Media */}
          <button
            type="button"
            onClick={() => {
              setPanel(null);
              fileRef.current?.click();
            }}
            style={{
              display: 'flex', alignItems: 'center', gap: 12,
              background: 'transparent', border: 'none',
              padding: '8px 10px', borderRadius: 12,
              cursor: 'pointer', textAlign: 'left',
              color: T.isLight ? '#1D1D1F' : T.textPrimary, transition: 'background 0.15s'
            }}
            onMouseEnter={e => e.currentTarget.style.background = T.isLight ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.08)'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >
            <div style={{
              width: 34, height: 34, borderRadius: '50%',
              background: T.isLight ? 'rgba(255, 255, 255, 0.92)' : 'rgba(255,255,255,0.10)',
              border: T.isLight ? '1px solid rgba(29,29,31,0.08)' : '1px solid rgba(255,255,255,0.15)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: T.isLight ? '#1D1D1F' : '#fafafa', flexShrink: 0
            }}>
              <Image size={16} strokeWidth={1.6} />
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>Photos &amp; Media</div>
              <div style={{ fontSize: 10.5, color: T.isLight ? '#515154' : T.chatSubtext }}>Send as photo</div>
            </div>
          </button>

          {/* Option 2: Document */}
          <button
            type="button"
            onClick={() => {
              setPanel(null);
              docRef.current?.click();
            }}
            style={{
              display: 'flex', alignItems: 'center', gap: 12,
              background: 'transparent', border: 'none',
              padding: '8px 10px', borderRadius: 12,
              cursor: 'pointer', textAlign: 'left',
              color: T.isLight ? '#1D1D1F' : T.textPrimary, transition: 'background 0.15s'
            }}
            onMouseEnter={e => e.currentTarget.style.background = T.isLight ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.08)'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >
            <div style={{
              width: 34, height: 34, borderRadius: '50%',
              background: T.isLight ? 'rgba(255, 255, 255, 0.92)' : 'rgba(255,255,255,0.10)',
              border: T.isLight ? '1px solid rgba(29,29,31,0.08)' : '1px solid rgba(255,255,255,0.15)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: T.isLight ? '#1D1D1F' : '#fafafa', flexShrink: 0
            }}>
              <FileText size={16} strokeWidth={1.6} />
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>Document</div>
              <div style={{ fontSize: 10.5, color: T.isLight ? '#515154' : T.chatSubtext }}>PDF, Docs, ZIP</div>
            </div>
          </button>

          {/* Option 3: Watch Poll */}
          <button
            type="button"
            onClick={() => {
              setPanel(null);
              if (onOpenPoll) {
                onOpenPoll();
              } else {
                setLocalPollOpen(true);
              }
            }}
            style={{
              display: 'flex', alignItems: 'center', gap: 12,
              background: 'transparent', border: 'none',
              padding: '8px 10px', borderRadius: 12,
              cursor: 'pointer', textAlign: 'left',
              color: T.isLight ? '#1D1D1F' : T.textPrimary, transition: 'background 0.15s'
            }}
            onMouseEnter={e => e.currentTarget.style.background = T.isLight ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.08)'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >
            <div style={{
              width: 34, height: 34, borderRadius: '50%',
              background: T.isLight ? 'rgba(158, 239, 229, 0.45)' : 'rgba(158, 239, 229, 0.18)',
              border: T.isLight ? '1px solid rgba(29,29,31,0.08)' : '1px solid rgba(255,255,255,0.15)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: T.isLight ? '#1D1D1F' : '#fafafa', flexShrink: 0
            }}>
              <BarChart2 size={16} strokeWidth={1.6} />
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>Watch Poll</div>
              <div style={{ fontSize: 10.5, color: T.isLight ? '#515154' : T.chatSubtext }}>Vote on next film</div>
            </div>
          </button>
        </div>
      )}

      {/* Fallback Watch Poll Modal (when used outside ChatPage, e.g. Cinema Drawer) */}
      {localPollOpen && (
        <div
          onClick={() => setLocalPollOpen(false)}
          style={{
            position: 'fixed', inset: 0, zIndex: 1000,
            background: 'rgba(29, 29, 31, 0.24)',
            backdropFilter: 'blur(8px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: '16px'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%', maxWidth: '380px',
              borderRadius: '22px', padding: '20px',
              background: T.isLight ? 'rgba(255, 255, 255, 0.90)' : 'rgba(20, 20, 22, 0.94)',
              border: T.isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.16)',
              boxShadow: '0 20px 48px rgba(29, 29, 31, 0.16)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <span style={{ fontSize: '15px', fontWeight: 700, color: T.isLight ? '#1D1D1F' : '#fafafa' }}>
                📊 Create Watch Poll
              </span>
              <button
                type="button"
                onClick={() => setLocalPollOpen(false)}
                style={{
                  width: 28, height: 28, borderRadius: '9999px',
                  background: 'transparent', border: 'none',
                  color: T.isLight ? '#1D1D1F' : '#fafafa', cursor: 'pointer'
                }}
              >
                <X size={14} />
              </button>
            </div>
            <input
              type="text"
              value={localPollQ}
              onChange={(e) => setLocalPollQ(e.target.value)}
              placeholder="What should we watch next?"
              style={{
                width: '100%', boxSizing: 'border-box', marginBottom: '10px',
                padding: '8px 12px', borderRadius: '10px',
                background: T.isLight ? 'rgba(255, 255, 255, 0.8)' : 'rgba(255, 255, 255, 0.06)',
                border: T.isLight ? '1px solid rgba(29, 29, 31, 0.12)' : '1px solid rgba(255, 255, 255, 0.14)',
                color: T.isLight ? '#1D1D1F' : '#fafafa', fontSize: '13px', outline: 'none'
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', marginBottom: '12px' }}>
              {localPollOpts.map((opt, idx) => (
                <input
                  key={idx}
                  type="text"
                  value={opt}
                  onChange={(e) => {
                    const next = [...localPollOpts];
                    next[idx] = e.target.value;
                    setLocalPollOpts(next);
                  }}
                  placeholder={`Option ${idx + 1}`}
                  style={{
                    width: '100%', boxSizing: 'border-box',
                    padding: '7px 11px', borderRadius: '10px',
                    background: T.isLight ? 'rgba(255, 255, 255, 0.8)' : 'rgba(255, 255, 255, 0.06)',
                    border: T.isLight ? '1px solid rgba(29, 29, 31, 0.12)' : '1px solid rgba(255, 255, 255, 0.14)',
                    color: T.isLight ? '#1D1D1F' : '#fafafa', fontSize: '12.5px', outline: 'none'
                  }}
                />
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setLocalPollOpen(false)}
                style={{
                  padding: '7px 14px', borderRadius: '9999px',
                  background: 'transparent', border: T.isLight ? '1px solid rgba(29, 29, 31, 0.14)' : '1px solid rgba(255,255,255,0.16)',
                  color: T.isLight ? '#1D1D1F' : '#fafafa', fontSize: '12px', fontWeight: 600, cursor: 'pointer'
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const q = localPollQ.trim() || 'What should we watch next?';
                  const opts = localPollOpts.map(o => o.trim()).filter(Boolean);
                  if (opts.length < 2) return;
                  onSendMessage?.({
                    type: 'poll',
                    text: q,
                    pollQuestion: q,
                    pollOptions: opts.map((label, idx) => ({ id: `opt_${idx}`, label, votes: [] }))
                  });
                  setLocalPollOpen(false);
                }}
                style={{
                  padding: '7px 16px', borderRadius: '9999px',
                  background: T.isLight ? '#1D1D1F' : '#fafafa', border: 'none',
                  color: T.isLight ? '#FFFFFF' : '#0a0a0a', fontSize: '12px', fontWeight: 600, cursor: 'pointer'
                }}
              >
                Create Poll
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Pill Message Dock */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: compact ? 8 : 10,
        margin: compact ? 0 : '0 20px 18px',
        padding: compact ? '8px 10px' : '8px 12px',
        borderRadius: compact ? 0 : '9999px',
        background: compact
          ? (T.isLight ? '#ffffff' : 'rgba(12, 14, 20, 0.98)')
          : (T.isLight ? 'rgba(255, 255, 255, 0.82)' : 'rgba(255, 255, 255, 0.08)'),
        backdropFilter: compact ? 'none' : 'blur(24px) saturate(180%)',
        WebkitBackdropFilter: compact ? 'none' : 'blur(24px) saturate(180%)',
        border: compact ? undefined : (T.isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.16)'),
        borderTop: compact ? `1px solid ${T.border2}` : undefined,
        boxShadow: compact ? 'none' : (T.isLight ? '0 8px 28px rgba(0, 0, 0, 0.05)' : '0 8px 28px rgba(0, 0, 0, 0.3)'),
        boxSizing: 'border-box',
        width: compact ? '100%' : 'calc(100% - 40px)',
        transition: 'background 0.35s ease'
      }}>
        {/* Hidden inputs for Media and Documents */}
        <input ref={fileRef} type="file" accept="image/*,video/*" style={{ display: 'none' }} onChange={handleImage} />
        <input ref={docRef} type="file" style={{ display: 'none' }} onChange={handleFile} />

        {/* Action Icon: Emoji Picker */}
        <button
          onClick={() => togglePanel('emoji')}
          style={{
            background: 'transparent', border: 'none',
            color: panel === 'emoji' ? 'var(--fg)' : T.chatSubtext,
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: 4, transition: 'color 0.15s'
          }}
          title="Emojis"
          onMouseEnter={e => e.currentTarget.style.color = 'var(--fg)'}
          onMouseLeave={e => { if (panel !== 'emoji') e.currentTarget.style.color = T.chatSubtext; }}
        >
          <Smile size={compact ? 18 : 22} />
        </button>

        {/* Action Icon: Attachment with WhatsApp Menu */}
        <button
          onClick={() => togglePanel('attach')}
          style={{
            background: panel === 'attach' ? (T.isLight ? 'var(--tint)' : 'var(--tint)') : 'transparent',
            border: 'none',
            borderRadius: '50%',
            color: panel === 'attach' ? 'var(--fg)' : T.chatSubtext,
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: 6, transition: 'all 0.15s'
          }}
          title="Attach photos or documents (upload quota applies)"
          onMouseEnter={e => e.currentTarget.style.color = 'var(--fg)'}
          onMouseLeave={e => { if (panel !== 'attach') e.currentTarget.style.color = T.chatSubtext; }}
        >
          <Paperclip size={compact ? 18 : 20} strokeWidth={1.5} />
        </button>

        {/* Input Capsule */}
        <div style={{
          flex: 1, display: 'flex', alignItems: 'center', gap: 10,
          background: compact ? (T.isLight ? 'rgba(255, 255, 255, 0.72)' : T.chatInputBoxBg) : 'transparent',
          border: compact ? (T.isLight ? '1px solid rgba(255, 255, 255, 0.80)' : T.chatInputBoxBorder) : 'none',
          borderRadius: 9999, padding: compact ? '4px 14px' : '2px 6px',
          minWidth: 0,
          transition: 'background 0.3s ease, border-color 0.3s ease'
        }}>
          <textarea
            ref={taRef}
            rows={1}
            value={text}
            onChange={handleTextChange}
            onKeyDown={handleKey}
            onPaste={handlePaste}
            placeholder={compact ? formatTextPlaceholder() : (activeChat?.type === 'group' ? 'Message Lounge or /play <movie>...' : formatTextPlaceholder())}
            style={{
              flex: 1, minHeight: compact ? 26 : 28, maxHeight: compact ? 80 : 120,
              background: 'transparent', border: 'none',
              color: T.isLight ? '#1D1D1F' : T.textPrimary, fontSize: compact ? 13 : 14,
              fontFamily: 'inherit', resize: 'none', outline: 'none',
              lineHeight: 1.4, padding: '4px 0', minWidth: 0
            }}
          />

          {isRecording && (
            <span style={{ fontSize: 11, color: '#ef4444', fontWeight: '800', fontFamily: 'monospace' }}>
              🔴 {fmt(recDur)}
            </span>
          )}
        </div>

        {/* Action Button: Circular #1D1D1F Send or Voice Note Button */}
        {text.trim() ? (
          <button
            onClick={handleSendText}
            style={{
              width: compact ? 36 : 38, height: compact ? 36 : 38, borderRadius: '50%',
              background: T.isLight ? '#1D1D1F' : 'var(--fg)',
              border: 'none', color: T.isLight ? '#FFFFFF' : 'var(--bg)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer',
              transition: 'transform 0.15s ease', flexShrink: 0
            }}
            onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.06)'}
            onMouseLeave={e => e.currentTarget.style.transform = ''}
            title="Send Message"
          >
            {compact ? <Send size={15} strokeWidth={1.5} style={{ marginLeft: 1 }} /> : <ArrowUp size={17} strokeWidth={1.8} />}
          </button>
        ) : (
          <button
            onMouseDown={startRec} onMouseUp={stopRec}
            onTouchStart={startRec} onTouchEnd={stopRec}
            style={{
              width: compact ? 36 : 42, height: compact ? 36 : 42, borderRadius: '50%',
              background: isRecording ? '#ef4444' : 'transparent',
              border: 'none', color: isRecording ? '#fff' : T.chatSubtext,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', transition: 'all 0.15s', flexShrink: 0
            }}
            onMouseEnter={e => { if (!isRecording) e.currentTarget.style.color = 'var(--fg)'; }}
            onMouseLeave={e => { if (!isRecording) e.currentTarget.style.color = T.chatSubtext; }}
            title="Hold to Record Voice Note"
          >
            <Mic size={compact ? 18 : 22} />
          </button>
        )}
      </div>
    </div>
  );
}
