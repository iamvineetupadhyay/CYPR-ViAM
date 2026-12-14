import React from 'react';
import { Home, Film, MessageSquare, Sparkles, DoorOpen } from 'lucide-react';

/**
 * MobileBottomNav — Luxury Floating Glassmorphic Mobile Navigation Dock
 * Compliant with UI/UX Pro Max guidelines:
 * - Touch targets >= 48px
 * - Safe-area inset compliance for notches / home indicators
 * - Live cinema playback pulse indicator
 * - Real-time unread chat badge
 * - Hidden on desktop (> 768px), primary navigation on mobile
 */
export default function MobileBottomNav({
  activePage,
  onNavigate,
  mediaState,
  unreadCount = 0,
  theme = 'light'
}) {
  const isMediaActive = Boolean(mediaState?.url);
  const isMediaPlaying = Boolean(mediaState?.isPlaying);

  const navItems = [
    {
      id: 'home',
      label: 'Home',
      icon: Home
    },
    {
      id: 'cinema',
      label: 'Cinema',
      icon: Film,
      hasLivePulse: isMediaPlaying,
      isLiveActive: isMediaActive
    },
    {
      id: 'chat',
      label: 'Chat',
      icon: MessageSquare,
      badge: unreadCount > 0 ? (unreadCount > 99 ? '99+' : unreadCount) : null
    },
    {
      id: 'ai',
      label: 'AI',
      icon: Sparkles
    },
    {
      id: 'rooms',
      label: 'Lounges',
      icon: DoorOpen
    }
  ];

  return (
    <nav
      className="cypr-mobile-bottom-nav"
      aria-label="Mobile navigation"
      style={{
        position: 'fixed',
        bottom: 'max(10px, env(safe-area-inset-bottom))',
        left: '12px',
        right: '12px',
        maxWidth: '460px',
        margin: '0 auto',
        zIndex: 9999,
        background: 'var(--card)', backdropFilter: 'blur(28px)', WebkitBackdropFilter: 'blur(28px)', border: '1px solid var(--line)', borderRadius: '1.25rem', boxShadow: 'none', color: 'var(--fg)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-around',
        transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
      }}
    >
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = activePage === item.id;

        return (
          <button
            key={item.id}
            onClick={() => onNavigate?.(item.id)}
            style={{
              position: 'relative',
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '6px 4px',
              minHeight: '48px',
              minWidth: '48px',
              background: isActive ? 'var(--tint)' : 'transparent',
              border: isActive ? '1px solid var(--line)' : '1px solid transparent',
              borderRadius: '14px',
              cursor: 'pointer',
              color: isActive ? 'var(--fg)' : 'var(--mut)',
              transition: 'background 0.2s ease, border-color 0.2s ease, color 0.2s ease',
              WebkitTapHighlightColor: 'transparent'
            }}
            title={item.label}
          >
            {/* Icon with status badge / live indicator */}
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon
                size={19}
                color={isActive ? 'var(--fg)' : 'var(--mut)'}
                strokeWidth={isActive ? 2.1 : 1.7}
              />

              {/* Live Cinema Pulse Dot */}
              {item.hasLivePulse && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-2px',
                    right: '-4px',
                    width: '7px',
                    height: '7px',
                    borderRadius: '50%',
                    background: 'var(--ok)',
                    border: '1.5px solid var(--bg)'
                  }}
                />
              )}

              {/* Chat Unread Badge */}
              {item.badge && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-4px',
                    right: '-8px',
                    background: 'var(--bad)',
                    color: '#ffffff',
                    fontSize: '9.5px',
                    fontWeight: '700',
                    lineHeight: '1',
                    padding: '2.5px 5px',
                    borderRadius: '10px',
                    border: '1.5px solid var(--bg)'
                  }}
                >
                  {item.badge}
                </span>
              )}
            </div>

            {/* Micro-label for thumb comfort */}
            <span
              style={{
                fontSize: '10.5px',
                fontWeight: isActive ? '600' : '500',
                marginTop: '3px',
                letterSpacing: '-0.1px',
                color: isActive ? 'var(--fg)' : 'var(--mut)',
                transition: 'color 0.2s ease'
              }}
            >
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
