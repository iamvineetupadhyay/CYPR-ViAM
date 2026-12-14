import React, { useState, useEffect } from 'react';
import { Lock, Globe, Copy, Check, RefreshCw, Share2, ArrowRight, Users, X, LogIn, Plus, Sparkles, Key, Heart, Film } from 'lucide-react';
import { getT } from '../utils/themeTokens';

function generateRandomRoomCode() {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `viam-${suffix}`;
}

export default function RoomModal({ isOpen, onClose, onJoinRoom, defaultRoomId, initialMode = 'create', userAccount, theme, pageMode = false }) {
  const currentTheme = theme || (typeof document !== 'undefined' && document.body.classList.contains('light-theme') ? 'light' : 'dark');
  const T = getT(currentTheme);

  const [userName, setUserName] = useState(() => userAccount?.name || localStorage.getItem('cypr_user_name') || '');
  const [mode, setMode] = useState(initialMode || (defaultRoomId ? 'join' : 'create'));
  const [roomType, setRoomType] = useState('private'); // 'private' | 'public'
  const [roomId, setRoomId] = useState(() => defaultRoomId || generateRandomRoomCode());
  const [maxCapacity, setMaxCapacity] = useState(2);
  const [passcode, setPasscode] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const saved = userAccount?.name || localStorage.getItem('cypr_user_name') || '';
      if (saved && !userName) {
        setUserName(saved);
      }
    }
  }, [isOpen, userAccount]);

  useEffect(() => {
    if (defaultRoomId) {
      setRoomId(defaultRoomId);
      setMode('join');
    } else if (initialMode) {
      setMode(initialMode);
      if (initialMode === 'create' && (!roomId || roomId === defaultRoomId)) {
        setRoomId(generateRandomRoomCode());
      }
    }
  }, [defaultRoomId, initialMode]);

  if (!isOpen) return null;

  const generateNewCode = () => {
    setRoomId(generateRandomRoomCode());
  };

  const handleCodeChange = (e) => {
    let val = e.target.value.toLowerCase().trim();
    if (val.includes('?room=')) {
      val = val.split('?room=')[1].split('&')[0];
    }
    if (!val.startsWith('viam-')) {
      const clean = val.replace(/[^a-z0-9]/g, '').slice(0, 8);
      setRoomId(`viam-${clean}`);
    } else {
      const clean = val.slice(5).replace(/[^a-z0-9]/g, '').slice(0, 8);
      setRoomId(`viam-${clean}`);
    }
  };

  const getEffectiveCapacity = () => {
    return roomType === 'public' ? 100 : maxCapacity;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const finalName = userName.trim() || userAccount?.name || localStorage.getItem('cypr_user_name') || 'Guest User';
    const finalRoomId = (roomId || generateRandomRoomCode()).trim().toLowerCase();

    localStorage.setItem('cypr_user_name', finalName);

    onJoinRoom({
      name: finalName,
      roomId: finalRoomId,
      passcode: passcode.trim(),
      maxCapacity: mode === 'join' ? 2 : getEffectiveCapacity(),
      isPublic: mode === 'join' ? false : roomType === 'public',
      isCreateMode: mode === 'create'
    });
  };

  const shareableLink = `${window.location.origin}/?room=${encodeURIComponent(roomId.trim().toLowerCase())}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(shareableLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const capacityList = [2, 4, 8, 16];

  return (
    <div className={pageMode ? 'room-modal-page' : undefined} style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: T.isLight ? 'rgba(30, 24, 18, 0.6)' : 'rgba(5, 5, 7, 0.88)', backdropFilter: 'blur(16px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px'
    }}>
      <div className={pageMode ? 'room-modal-card' : undefined} style={{
        maxWidth: '460px', width: '100%',
        background: T.isLight ? '#FFFFFF' : T.surfaceModal,
        border: '2px solid #000000',
        borderRadius: '32px', padding: '28px',
        boxShadow: T.isLight ? '0 25px 60px -12px rgba(220, 110, 90, 0.35)' : '0 25px 60px -12px rgba(0, 0, 0, 0.95)',
        position: 'relative', color: T.textPrimary
      }}>
        {onClose && (
          <button
            onClick={onClose}
            style={{
              position: 'absolute', top: '18px', right: '18px',
              background: 'var(--card)',
              border: '1px solid var(--line)',
              color: '#000000', borderRadius: '50%',
              width: '32px', height: '32px', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              transition: 'all 0.15s'
            }}
            onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.1)'; }}
            onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)'; }}
          >
            <X size={16} />
          </button>
        )}

        {/* Minimalist Logo & Title */}
        <div style={{ textAlign: 'center', marginBottom: '18px' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <img src="/viam_logo.png" alt="CYPR ViAM" style={{ height: '30px', width: 'auto', objectFit: 'contain' }} />
            <span style={{ fontSize: '18px', fontWeight: 800, letterSpacing: '-0.03em', color: T.isLight ? '#000000' : '#FFFFFF' }}>
              CYPR ViAM
            </span>
          </div>
          <h2 style={{ fontSize: '20px', fontWeight: '900', color: T.isLight ? '#000000' : T.textPrimary, margin: 0, letterSpacing: '-0.3px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
            {mode === 'create' ? <Film size={18} /> : <Key size={18} color="#000000" />}
            <span>{mode === 'create' ? 'Create Private Sanctuary' : 'Enter Lounge'}</span>
          </h2>
          <p style={{ fontSize: '12.5px', color: T.isLight ? '#443330' : T.textMuted2, margin: '6px 0 0 0', fontWeight: 600 }}>
            {mode === 'create' ? 'Your private sanctuary for late-night cinema' : 'Enter room code to connect with your partner'}
          </p>
        </div>

        {/* Mode Selector Tabs (Create vs Join) */}
        <div className={pageMode ? 'room-mode-tabs' : undefined} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', background: 'var(--card)', padding: '5px', borderRadius: '48px', border: '2px solid #000000', marginBottom: '18px' }}>
          <button
            type="button"
            onClick={() => {
              setMode('create');
              if (!roomId.startsWith('viam-')) generateNewCode();
            }}
            style={{
              height: '38px', borderRadius: '48px', border: mode === 'create' ? '1.5px solid #000000' : 'none', cursor: 'pointer',
              background: mode === 'create' ? '#000000' : 'transparent',
              color: mode === 'create' ? '#FFFFFF' : '#000000',
              fontSize: '13px', fontWeight: '800', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
              boxShadow: mode === 'create' ? '0 4px 12px rgba(0, 0, 0, 0.2)' : 'none',
              transition: 'all 0.2s ease'
            }}
          >
            <Plus size={15} /> Create Room
          </button>
          <button
            type="button"
            onClick={() => setMode('join')}
            style={{
              height: '38px', borderRadius: '48px', border: mode === 'join' ? '1.5px solid #000000' : 'none', cursor: 'pointer',
              background: mode === 'join' ? '#000000' : 'transparent',
              color: mode === 'join' ? '#FFFFFF' : '#000000',
              fontSize: '13px', fontWeight: '800', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
              boxShadow: mode === 'join' ? '0 4px 12px rgba(0, 0, 0, 0.2)' : 'none',
              transition: 'all 0.2s ease'
            }}
          >
            <LogIn size={15} /> Join Room
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Display Name Input */}
          <div>
            <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: T.isLight ? '#000000' : T.textMuted2, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '6px' }}>
              Your Name
            </label>
            <input
              type="text"
              required
              placeholder="Enter your name"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              style={{
                width: '100%', height: '42px', background: T.isLight ? '#FFFFFF' : T.inputBg,
                border: '1px solid var(--line)', borderRadius: '12px',
                padding: '0 14px', fontSize: '14px', color: T.textPrimary, outline: 'none',
                fontWeight: '600',
                transition: 'border-color 0.2s'
              }}
              onFocus={e => e.currentTarget.style.borderColor = '#000000'}
              onBlur={e => e.currentTarget.style.borderColor = '#000000'}
              autoFocus
            />
          </div>

          {/* Room Access Mode Selector — Only in Create Mode */}
          {mode === 'create' && (
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: T.isLight ? '#000000' : T.textMuted2, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '6px' }}>
                Access Type
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', background: 'var(--card)', padding: '4px', borderRadius: '12px', border: '1px solid var(--line)' }}>
                <button
                  type="button"
                  onClick={() => setRoomType('private')}
                  style={{
                    height: '36px', borderRadius: '8px', border: roomType === 'private' ? '1.5px solid #000000' : 'none', cursor: 'pointer',
                    background: roomType === 'private' ? '#000000' : 'transparent',
                    color: roomType === 'private' ? '#FFFFFF' : '#000000',
                    fontSize: '12px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                    transition: 'all 0.15s'
                  }}
                >
                  <Lock size={13} /> Private
                </button>
                <button
                  type="button"
                  onClick={() => setRoomType('public')}
                  style={{
                    height: '36px', borderRadius: '8px', border: roomType === 'public' ? '1.5px solid #000000' : 'none', cursor: 'pointer',
                    background: roomType === 'public' ? '#000000' : 'transparent',
                    color: roomType === 'public' ? '#FFFFFF' : '#000000',
                    fontSize: '12px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                    transition: 'all 0.15s'
                  }}
                >
                  <Globe size={13} /> Public (100)
                </button>
              </div>
            </div>
          )}

          {/* Capacity Selector (Private Mode) — Only in Create Mode */}
          {mode === 'create' && roomType === 'private' && (
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: T.isLight ? '#000000' : T.textMuted2, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '6px' }}>
                Max Capacity
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                {capacityList.map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setMaxCapacity(num)}
                    style={{
                      height: '38px', borderRadius: '10px', cursor: 'pointer',
                      background: maxCapacity === num ? '#000000' : '#FFEFEA',
                      border: '1px solid var(--line)',
                      color: maxCapacity === num ? '#FFFFFF' : '#000000', fontSize: '13px', fontWeight: '800',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px',
                      transition: 'all 0.15s'
                    }}
                  >
                    <Users size={12} /> {num}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Room Code Field */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
              <label style={{ fontSize: '11px', fontWeight: '700', color: T.isLight ? '#000000' : T.textMuted2, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Room Code
              </label>
              {mode === 'create' && (
                <button
                  type="button"
                  onClick={generateNewCode}
                  style={{
                    background: 'none', border: 'none', color: '#000000',
                    fontSize: '11px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px'
                  }}
                  onMouseEnter={e => e.currentTarget.style.textDecoration = 'underline'}
                  onMouseLeave={e => e.currentTarget.style.textDecoration = 'none'}
                >
                  <RefreshCw size={11} /> New Code
                </button>
              )}
            </div>
            <input
              type="text"
              required
              maxLength={11}
              placeholder="e.g. viam-x7k9p2"
              value={roomId}
              onChange={handleCodeChange}
              readOnly={mode === 'join' && !!defaultRoomId}
              style={{
                width: '100%', height: '42px', background: T.isLight ? '#FFEFEA' : T.inputBg,
                border: '1px solid var(--line)', borderRadius: '12px',
                padding: '0 14px', fontSize: '14px', color: '#000000', outline: 'none',
                fontFamily: 'monospace', fontWeight: '800', letterSpacing: '1px',
                opacity: mode === 'join' && !!defaultRoomId ? 0.9 : 1
              }}
            />
          </div>

          {/* Quick Copy Link Helper in Create Mode */}
          {mode === 'create' && (
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              background: 'var(--card)',
              border: '1px solid var(--line)',
              borderRadius: '12px', padding: '8px 12px', fontSize: '12px'
            }}>
              <span style={{ color: '#000000', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '280px', fontWeight: 600 }}>
                {shareableLink}
              </span>
              <button
                type="button"
                onClick={handleCopyLink}
                style={{
                  background: copied ? '#10B981' : '#000000', border: '1px solid var(--line)',
                  color: '#FFFFFF', padding: '6px 14px', borderRadius: '48px',
                  fontSize: '11px', fontWeight: '800', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0,
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.2)'
                }}
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                <span>{copied ? 'Copied!' : 'Copy Link'}</span>
              </button>
            </div>
          )}

          {/* Optional Room Secret PIN / Passcode */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
              <label style={{ fontSize: '11px', fontWeight: '700', color: T.isLight ? '#000000' : T.textMuted2, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Room Passcode / PIN {mode === 'create' ? '(Optional Security)' : '(If Locked)'}
              </label>
              <Lock size={12} color="#000000" />
            </div>
            <input
              type="password"
              maxLength={8}
              placeholder={mode === 'create' ? 'Set secret passcode (e.g. 1234)' : 'Enter room passcode if set'}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              style={{
                width: '100%', height: '42px', background: T.isLight ? '#FFFFFF' : T.inputBg,
                border: '1px solid var(--line)', borderRadius: '12px',
                padding: '0 14px', fontSize: '13px', color: T.textPrimary, outline: 'none',
                fontFamily: 'monospace', letterSpacing: '2px', fontWeight: '700'
              }}
              onFocus={e => e.currentTarget.style.borderColor = '#000000'}
              onBlur={e => e.currentTarget.style.borderColor = '#000000'}
            />
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            className="pof-btn-pill-primary"
            style={{
              width: '100%', height: '48px', borderRadius: '48px',
              fontSize: '15px', fontWeight: '800', color: '#FFFFFF',
              background: '#000000',
              border: '2px solid #000000', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
              marginTop: '8px', boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)', transition: 'all 0.25s ease'
            }}
          >
            {mode === 'create' ? <Sparkles size={16} color="#FFFFFF" /> : <ArrowRight size={16} />}
            <span>{mode === 'create' ? 'Launch Private Lounge' : 'Join Partner Lounge'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
