import React, { useState, useRef, useEffect } from 'react';
import { User, History, LogOut, ChevronDown, Users } from 'lucide-react';
import { getT } from '../utils/themeTokens';

export default function HeaderProfileMenu({ userAccount, onOpenProfile, onOpenHistory, onOpenRooms, onLogout, dropUp = false, theme }) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);

  const currentTheme = theme || (typeof document !== 'undefined' && document.body.classList.contains('light-theme') ? 'light' : 'dark');
  const T = getT(currentTheme);

  const user = userAccount || (() => {
    try {
      const saved = localStorage.getItem('cypr_user_account');
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  })();

  // Close on outside click or escape key
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  if (!user) return null;

  const defaultAvatar = "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80";

  return (
    <div ref={menuRef} className="header-profile-menu" style={{ position: 'relative', display: 'inline-block' }}>
      {/* Circular Thin-Stroke Profile Icon Button */}
      <button
        type="button"
        className="header-profile-trigger viam-pill-icon-btn"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label="User account and profile options"
        title={user.name ? `${user.name} — Account` : 'Account and profile'}
      >
        <User size={16} strokeWidth={1.5} />
      </button>

      {/* Detached Rounded Frosted Glass Profile Card */}
      {isOpen && (
        <div
          className="header-profile-panel viam-glass-dropdown"
          style={{
            position: 'absolute',
            left: dropUp ? 0 : 'auto',
            right: dropUp ? 'auto' : 0,
            bottom: dropUp ? 'calc(100% + 10px)' : 'auto',
            top: dropUp ? 'auto' : 'calc(100% + 10px)',
            width: '240px',
            zIndex: 9999
          }}
        >
          {/* User Profile Summary */}
          <div
            className="header-profile-summary"
            style={{
              padding: '10px 12px',
              background: 'var(--tint)',
              border: '1px solid var(--line)',
              borderRadius: '12px',
              marginBottom: '6px',
              display: 'flex',
              alignItems: 'center',
              gap: '10px'
            }}
          >
            <img
              src={user.avatar || defaultAvatar}
              alt={user.name}
              onError={e => { e.currentTarget.src = defaultAvatar; }}
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                objectFit: 'cover',
                border: '1px solid var(--line)',
                flexShrink: 0
              }}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{
                fontSize: '13.5px',
                fontWeight: '600',
                color: 'var(--fg)',
                fontFamily: 'Montserrat, sans-serif',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }}>
                {user.name}
              </div>
              <div style={{
                fontSize: '11px',
                color: 'var(--mut)',
                fontFamily: 'Manrope, sans-serif',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                marginTop: '1px'
              }}>
                {user.email || 'Verified account'}
              </div>
            </div>
          </div>

          {/* Option 1: Profile & settings */}
          <button
            type="button"
            className="header-profile-item"
            onClick={() => { setIsOpen(false); onOpenProfile?.(); }}
            style={{
              width: '100%',
              padding: '9px 12px',
              borderRadius: '8px',
              background: 'transparent',
              border: 'none',
              color: 'var(--fg)',
              fontSize: '13px',
              fontWeight: '500',
              fontFamily: 'Manrope, sans-serif',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              transition: 'background 0.12s ease',
              textAlign: 'left'
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'var(--tint)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
          >
            <User size={15} color="var(--mut)" />
            <span>Profile & settings</span>
          </button>

          {/* Option 2: Watch history */}
          <button
            type="button"
            className="header-profile-item"
            onClick={() => { setIsOpen(false); onOpenHistory?.(); }}
            style={{
              width: '100%',
              padding: '9px 12px',
              borderRadius: '8px',
              background: 'transparent',
              border: 'none',
              color: 'var(--fg)',
              fontSize: '13px',
              fontWeight: '500',
              fontFamily: 'Manrope, sans-serif',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              transition: 'background 0.12s ease',
              textAlign: 'left'
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'var(--tint)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
          >
            <History size={15} color="var(--mut)" />
            <span>Watch history</span>
          </button>

          {/* Option 3: Rooms & members (if provided) */}
          {onOpenRooms && (
            <button
              type="button"
              className="header-profile-item"
              onClick={() => { setIsOpen(false); onOpenRooms(); }}
              style={{
                width: '100%',
                padding: '9px 12px',
                borderRadius: '8px',
                background: 'transparent',
                border: 'none',
                color: 'var(--fg)',
                fontSize: '13px',
                fontWeight: '500',
                fontFamily: 'Manrope, sans-serif',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                transition: 'background 0.12s ease',
                textAlign: 'left'
              }}
              onMouseEnter={e => { e.currentTarget.style.background = 'var(--tint)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
            >
              <Users size={15} color="var(--mut)" />
              <span>Rooms & members</span>
            </button>
          )}

          {/* Hairline divider */}
          <div style={{
            height: '1px',
            background: 'var(--line)',
            margin: '6px 4px'
          }} />

          {/* Option 4: Sign out */}
          <button
            type="button"
            className="header-profile-item header-profile-logout"
            onClick={() => { setIsOpen(false); onLogout?.(); }}
            style={{
              width: '100%',
              padding: '9px 12px',
              borderRadius: '8px',
              background: 'transparent',
              border: 'none',
              color: 'var(--bad, #f87171)',
              fontSize: '13px',
              fontWeight: '500',
              fontFamily: 'Manrope, sans-serif',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              transition: 'background 0.12s ease',
              textAlign: 'left'
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'var(--tint)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
          >
            <LogOut size={15} color="var(--bad, #f87171)" />
            <span>Sign out / Leave</span>
          </button>
        </div>
      )}
    </div>
  );
}
