import React, { useState } from 'react';
import { Copy, Check, Sun, Moon } from 'lucide-react';
import { getT } from '../utils/themeTokens';

/**
 * UniversalHeader
 * Universal responsive header across CYPR ViAM:
 * - Mobile (< 768px):
 *     Left: Logo only
 *     Center: Room Invite Link pill (• roomId [copy])
 *     Right: Theme toggle (Sun/Moon)
 * - Desktop (>= 769px):
 *     Left: Logo + "CYPR ViAM" + Room Invite Link pill
 *     Right: Desktop-specific controls (NO theme toggle in header)
 */
export default function UniversalHeader({
  roomId = '',
  theme = 'dark',
  onToggleTheme,
  onOpenHome,
  onNavigate,
  desktopRight = null,
  desktopLeftExtra = null,
  style = {}
}) {
  const [copied, setCopied] = useState(false);
  const isLight = theme === 'light';
  const T = getT(theme);

  const handleHomeClick = () => {
    if (onOpenHome) onOpenHome();
    else if (onNavigate) onNavigate('home');
  };

  const handleToggleTheme = () => {
    if (onToggleTheme) {
      onToggleTheme();
    } else {
      window.dispatchEvent(new CustomEvent('cypr-toggle-theme'));
    }
  };

  const copyInvite = (e) => {
    e?.stopPropagation?.();
    const url = `${window.location.origin}/?room=${encodeURIComponent(roomId || 'cinema')}`;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(url);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <header
      className="cypr-universal-header"
      style={{
        height: '56px',
        padding: '0 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: isLight ? 'rgba(250, 248, 244, 0.94)' : 'rgba(10, 14, 10, 0.94)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        borderBottom: `1px solid ${T.border2}`,
        position: 'sticky',
        top: 0,
        zIndex: 90,
        flexShrink: 0,
        boxSizing: 'border-box',
        transition: 'background 0.3s ease, border-color 0.3s ease',
        ...style
      }}
    >
      {/* ── MOBILE VIEW (<768px): Left Logo | Center Invite Link | Right Theme Toggle ── */}
      <div className="universal-header-mobile">
        {/* Left: Brand Logo */}
        <div
          onClick={handleHomeClick}
          style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', flexShrink: 0 }}
          title="Return to Home Hub"
        >
          <img
            src="/viam_luxury_logo.jpg"
            alt="CYPR ViAM"
            style={{
              height: '32px',
              width: '32px',
              borderRadius: '50%',
              border: '1.5px solid var(--moss-primary)',
              boxShadow: '0 0 10px rgba(92, 107, 74, 0.35)',
              objectFit: 'cover'
            }}
          />
        </div>

        {/* Center: Room Invite Link Pill */}
        <div
          onClick={copyInvite}
          className="universal-invite-pill"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '7px',
            background: isLight ? '#FFFFFF' : 'rgba(255, 255, 255, 0.06)',
            border: `1px solid ${T.border2}`,
            borderRadius: '48px',
            padding: '5px 14px',
            cursor: 'pointer',
            fontSize: '12px',
            fontWeight: '700',
            boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
            userSelect: 'none',
            transition: 'all 0.15s ease'
          }}
          title="Click to copy room invitation link"
        >
          <span
            style={{
              width: '7px',
              height: '7px',
              borderRadius: '50%',
              background: '#22c55e',
              boxShadow: '0 0 8px #22c55e',
              flexShrink: 0
            }}
          />
          <span
            style={{
              color: isLight ? '#1B2418' : '#FAF7F2',
              fontFamily: 'monospace',
              fontWeight: '800',
              letterSpacing: '0.5px'
            }}
          >
            {roomId || 'cinema'}
          </span>
          {copied ? (
            <Check size={12} color="#22c55e" style={{ flexShrink: 0 }} />
          ) : (
            <Copy size={12} color={isLight ? '#5C6B4A' : '#A99F94'} style={{ flexShrink: 0 }} />
          )}
        </div>

        {/* Right: Theme Toggle (Mobile Only) */}
        <button
          onClick={handleToggleTheme}
          className="ib"
          style={{
            width: '34px',
            height: '34px'
          }}
          aria-label="Switch theme"
          title="Switch theme"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16">
            <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 18a8 8 0 0 1 0-16z"/>
          </svg>
        </button>
      </div>

      {/* ── DESKTOP VIEW (>=769px): Left Logo + Title + Invite Link | Right Controls (NO theme toggle) ── */}
      <div className="universal-header-desktop">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexShrink: 0 }}>
          {desktopLeftExtra}

          <div
            onClick={handleHomeClick}
            style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}
            title="Return to Home Hub"
          >
            <img
              src="/viam_luxury_logo.jpg"
              alt="CYPR ViAM"
              style={{
                height: '34px',
                width: '34px',
                borderRadius: '50%',
                border: '1.5px solid var(--moss-primary)',
                boxShadow: '0 0 10px rgba(92, 107, 74, 0.35)',
                objectFit: 'cover'
              }}
            />
            <span
              style={{
                fontFamily: "var(--onest), 'Onest', sans-serif",
                fontSize: '1.05rem',
                fontWeight: 600,
                letterSpacing: '0.04em',
                color: 'var(--fg)'
              }}
            >
              CYPR VIAM
            </span>
          </div>

          {/* Invitation Link Pill */}
          <div
            onClick={copyInvite}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              background: isLight ? '#FFFFFF' : 'rgba(255, 255, 255, 0.05)',
              border: `1px solid ${T.border2}`,
              borderRadius: '48px',
              padding: '5px 14px',
              cursor: 'pointer',
              fontSize: '12px',
              color: isLight ? '#1B2418' : T.textMuted2,
              fontWeight: '700',
              transition: 'all 0.2s ease',
              boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
            }}
            title="Click to copy room invitation link"
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-1px)';
              e.currentTarget.style.borderColor = 'var(--moss-primary)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.borderColor = T.border2;
            }}
          >
            <span
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                background: '#22c55e',
                boxShadow: '0 0 8px #22c55e',
                flexShrink: 0
              }}
            />
            <span
              style={{
                color: isLight ? '#1B2418' : T.textPrimary,
                fontFamily: 'monospace',
                fontWeight: '800',
                letterSpacing: '0.5px'
              }}
            >
              {roomId || 'cinema'}
            </span>
            {copied ? (
              <Check size={12} color="#22c55e" style={{ flexShrink: 0 }} />
            ) : (
              <Copy size={12} color={isLight ? '#5C6B4A' : T.textMuted2} style={{ flexShrink: 0 }} />
            )}
          </div>
        </div>

        {/* Right Desktop Content (e.g. Choose Movie, Profile menu) — NO THEME TOGGLE */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
          {desktopRight}
        </div>
      </div>
    </header>
  );
}
