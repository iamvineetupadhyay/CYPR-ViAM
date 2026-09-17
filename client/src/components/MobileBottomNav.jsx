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
  theme = 'dark'
}) {
  const isLight = theme === 'light';
  const isMediaActive = Boolean(mediaState?.url);
  const isMediaPlaying = Boolean(mediaState?.isPlaying);

  const navItems = [
    {
      id: 'home',
      label: 'Home',
      icon: Home,
      accent: '#ff5500'
    },
    {
      id: 'cinema',
      label: 'Cinema',
      icon: Film,
      accent: '#ff5500',
      hasLivePulse: isMediaPlaying,
      isLiveActive: isMediaActive
    },
    {
      id: 'chat',
      label: 'Lounge',
      icon: MessageSquare,
      accent: '#22c55e',
      badge: unreadCount > 0 ? (unreadCount > 99 ? '99+' : unreadCount) : null
    },
    {
      id: 'ai',
      label: 'AI Vibe',
      icon: Sparkles,
      accent: '#a855f7'
    },
    {
      id: 'rooms',
      label: 'Lounges',
      icon: DoorOpen,
      accent: '#38bdf8'
    }
  ];

  return (
    <nav
      className="cypr-mobile-bottom-nav"
      aria-label="Mobile Navigation"
      style={{
        position: 'fixed',
        bottom: 'max(10px, env(safe-area-inset-bottom))',
        left: '12px',
        right: '12px',
        maxWidth: '460px',
        margin: '0 auto',
        zIndex: 9999,
        background: isLight ? 'rgba(255, 255, 255, 0.94)' : 'rgba(13, 14, 26, 0.88)',
        backdropFilter: 'blur(28px)',
        WebkitBackdropFilter: 'blur(28px)',
        border: isLight ? '1.5px solid rgba(0, 0, 0, 0.1)' : '1px solid rgba(255, 255, 255, 0.12)',
        borderRadius: '26px',
        padding: '6px 8px',
        boxShadow: isLight
          ? '0 12px 36px rgba(0, 0, 0, 0.12), 0 4px 12px rgba(255, 85, 0, 0.08)'
          : '0 20px 48px rgba(0, 0, 0, 0.75), 0 0 25px rgba(255, 85, 0, 0.15)',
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
              background: isActive
                ? (isLight ? 'rgba(255, 85, 0, 0.12)' : 'rgba(255, 85, 0, 0.18)')
                : 'transparent',
              border: isActive
                ? (isLight ? '1px solid rgba(255, 85, 0, 0.3)' : '1px solid rgba(255, 85, 0, 0.35)')
                : '1px solid transparent',
              borderRadius: '18px',
              cursor: 'pointer',
              color: isActive
                ? (isLight ? '#c2410c' : '#ff7733')
                : (isLight ? '#64748b' : '#94a3b8'),
              transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
              WebkitTapHighlightColor: 'transparent',
              transform: isActive ? 'scale(1.04)' : 'scale(1)'
            }}
            title={item.label}
          >
            {/* Icon with status badge / live indicator */}
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon
                size={20}
                color={isActive ? item.accent : (isLight ? '#64748b' : '#94a3b8')}
                strokeWidth={isActive ? 2.4 : 1.8}
              />

              {/* Live Cinema Pulse Dot */}
              {item.hasLivePulse && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-2px',
                    right: '-4px',
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    background: '#22c55e',
                    boxShadow: '0 0 10px #22c55e',
                    animation: 'cyprPulse 1.6s infinite'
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
                    background: '#ef4444',
                    color: '#ffffff',
                    fontSize: '9.5px',
                    fontWeight: '800',
                    lineHeight: '1',
                    padding: '2.5px 5px',
                    borderRadius: '10px',
                    border: '1.5px solid #0d0e1a',
                    boxShadow: '0 2px 8px rgba(239, 68, 68, 0.5)'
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
                fontWeight: isActive ? '800' : '600',
                marginTop: '3px',
                letterSpacing: '-0.2px',
                color: isActive
                  ? (isLight ? '#0f172a' : '#ffffff')
                  : (isLight ? '#64748b' : '#94a3b8'),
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
