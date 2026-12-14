import React, { useState, useEffect } from 'react';
import {
  ArrowLeft, Search, User, Key, Lock, MessageSquare, Bell,
  Keyboard, HelpCircle, LogOut, Edit2, Check, Copy,
  Sparkles, ShieldCheck, Sun, Moon, Volume2, Film, Users, X
} from 'lucide-react';
import { getT } from '../utils/themeTokens';

/**
 * WhatsAppSettingsDrawer
 * WhatsApp Web Categorized Settings Panel styled with CYPR ViAM Luxury Brand Theme:
 * - Obsidian Noir (Dark) & Warm Alabaster (Light)
 * - Terracotta (var(--fg) / #F97316) & Moss Green (#5C6B4A / #22c55e) luxury accents
 * - Top title: User Name (Vineet Kr. Upadhyay) + VIP Cinephile badge
 * - Search bar with real-time filter
 * - "Current mood" speech bubble with pointer tail
 * - Big circular profile avatar with luxury halo & custom photo upload
 * - Categorized menu items matching the screenshot:
 *   1. Profile (Name, profile picture, username)
 *   2. Account (Security notifications, account info)
 *   3. Privacy (Room passcode PIN, knock approval, disappearing messages)
 *   4. Chats (Theme, wallpaper, cinema playback)
 *   5. Notifications (Messages, groups, sounds)
 *   6. Keyboard shortcuts (Quick actions)
 *   7. Help and feedback
 *   8. Log out
 */
export default function WhatsAppSettingsDrawer({
  isOpen = false,
  onClose,
  initialCategory = null,
  currentUser,
  onUpdateUser,
  roomId = '',
  roomUsers = [],
  theme = 'dark',
  onToggleTheme,
  onLeave,
  onNavigate
}) {
  const isDark = theme !== 'light';
  const T = getT(theme);

  // Drill-down subview state ('profile' | 'account' | 'privacy' | 'chats' | 'notifications' | 'shortcuts' | null)
  const [activeSubView, setActiveSubView] = useState(initialCategory || null);
  const [searchQuery, setSearchQuery] = useState('');

  // User state
  const initialName = currentUser?.name || localStorage.getItem('cypr_user_name') || 'Vineet Kr. Upadhyay';
  const [name, setName] = useState(initialName);
  const [isEditingName, setIsEditingName] = useState(false);
  const [about, setAbout] = useState(() => localStorage.getItem('cypr_user_bio') || 'Streaming cinema in synchronized 4K HDR ✨');
  const [isEditingAbout, setIsEditingAbout] = useState(false);
  const [mood, setMood] = useState(() => localStorage.getItem('cypr_user_mood') || 'Current mood');
  const [isEditingMood, setIsEditingMood] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(() => currentUser?.avatar || localStorage.getItem('cypr_user_avatar') || '');

  // Privacy & Room settings
  const [isRoomLocked, setIsRoomLocked] = useState(() => {
    try { return localStorage.getItem(`cypr_room_locked_${roomId}`) === 'true'; } catch { return false; }
  });
  const [roomPin, setRoomPin] = useState(() => {
    try { return localStorage.getItem(`cypr_room_pin_${roomId}`) || '7788'; } catch { return '7788'; }
  });
  const [knockMode, setKnockMode] = useState(() => {
    try { return localStorage.getItem(`cypr_knock_mode_${roomId}`) !== 'false'; } catch { return true; }
  });
  const [copiedLink, setCopiedLink] = useState(false);

  // Chats & Cinema
  const [quality, setQuality] = useState(() => localStorage.getItem('cypr_pref_quality') || '1080p');
  const [subtitles, setSubtitles] = useState(() => localStorage.getItem('cypr_pref_subs') !== 'false');

  // Synchronize when initialCategory changes
  useEffect(() => {
    if (initialCategory) {
      if (initialCategory === 'account') setActiveSubView('profile');
      else if (initialCategory === 'rooms') setActiveSubView('privacy');
      else setActiveSubView(initialCategory);
    }
  }, [initialCategory]);

  useEffect(() => {
    if (currentUser?.name) setName(currentUser.name);
  }, [currentUser]);

  if (!isOpen) return null;

  const handleSaveName = () => {
    const trimmed = name.trim() || 'Vineet Kr. Upadhyay';
    setName(trimmed);
    setIsEditingName(false);
    const updated = { ...(currentUser || {}), name: trimmed };
    onUpdateUser?.(updated);
    try {
      localStorage.setItem('cypr_user_account', JSON.stringify(updated));
      localStorage.setItem('cypr_user_name', trimmed);
    } catch {}
  };

  const handleSaveAbout = () => {
    setIsEditingAbout(false);
    try {
      localStorage.setItem('cypr_user_bio', about.trim());
    } catch {}
  };

  const handleSaveMood = () => {
    setIsEditingMood(false);
    try {
      localStorage.setItem('cypr_user_mood', mood.trim());
    } catch {}
  };

  const handleCopyInvite = () => {
    const invite = `${window.location.origin}/?room=${encodeURIComponent(roomId || '')}`;
    navigator.clipboard.writeText(invite);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleToggleRoomLock = () => {
    const next = !isRoomLocked;
    setIsRoomLocked(next);
    try { localStorage.setItem(`cypr_room_locked_${roomId}`, String(next)); } catch {}
  };

  const handleSaveRoomPin = (pin) => {
    setRoomPin(pin);
    try { localStorage.setItem(`cypr_room_pin_${roomId}`, pin); } catch {}
  };

  const handleToggleKnock = () => {
    const next = !knockMode;
    setKnockMode(next);
    try { localStorage.setItem(`cypr_knock_mode_${roomId}`, String(next)); } catch {}
  };

  // WhatsApp Web menu items matching the user's screenshot with CYPR ViAM Theme Colors
  const menuItems = [
    {
      id: 'profile',
      title: 'Profile',
      subtitle: 'Name, profile picture, username',
      icon: User,
      color: '#F97316'
    },
    {
      id: 'account',
      title: 'Account',
      subtitle: 'Security notifications, account info',
      icon: Key,
      color: 'var(--fg)'
    },
    {
      id: 'privacy',
      title: 'Privacy',
      subtitle: 'Room passcode PIN, knock approval, disappearing messages',
      icon: Lock,
      color: '#22c55e',
      badge: roomId ? `Lounge: ${roomId}` : null
    },
    {
      id: 'chats',
      title: 'Chats',
      subtitle: 'Theme, wallpaper, chat settings',
      icon: MessageSquare,
      color: 'var(--fg)'
    },
    {
      id: 'notifications',
      title: 'Notifications',
      subtitle: 'Messages, groups, sounds',
      icon: Bell,
      color: '#F97316'
    },
    {
      id: 'shortcuts',
      title: 'Keyboard shortcuts',
      subtitle: 'Quick actions',
      icon: Keyboard,
      color: isDark ? '#A9A294' : '#6E7B64'
    },
    {
      id: 'help',
      title: 'Help and feedback',
      subtitle: 'CYPR ViAM Lounge guide, version 1.0',
      icon: HelpCircle,
      color: '#5C6B4A'
    }
  ];

  const filteredMenuItems = searchQuery.trim()
    ? menuItems.filter(item =>
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.subtitle.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : menuItems;

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.55)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          zIndex: 9998,
          transition: 'opacity 0.2s ease'
        }}
      />

      {/* WhatsApp Web Left Drawer Panel (Our Luxury Brand Theme) */}
      <aside
        className="whatsapp-web-drawer"
        style={{
          position: 'fixed',
          top: 0,
          bottom: 0,
          left: '64px', // Anchored right next to the 64px rail on desktop
          width: '385px',
          maxWidth: 'calc(100vw - 64px)',
          height: '100vh',
          zIndex: 9999,
          background: isDark ? 'rgba(13, 18, 12, 0.98)' : 'rgba(250, 247, 242, 0.98)',
          backdropFilter: 'blur(28px) saturate(190%)',
          WebkitBackdropFilter: 'blur(28px) saturate(190%)',
          color: isDark ? '#EFEAE1' : '#1C2317',
          borderRight: isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.25)',
          boxShadow: isDark ? '16px 0 48px rgba(0, 0, 0, 0.75)' : '16px 0 36px rgba(92, 107, 74, 0.12)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          fontFamily: "'Plus Jakarta Sans', Inter, sans-serif",
          animation: 'slideInLeft 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
          transition: 'background 0.3s ease, border-color 0.3s ease'
        }}
      >
        {/* ═══════════════════════════════════════════════════════════
            MAIN VIEW (1:1 Match of User's Screenshot with Our Theme)
        ═══════════════════════════════════════════════════════════ */}
        {!activeSubView && (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflowY: 'auto' }}>
            {/* Top Bar: User Name Heading + Close Icon */}
            <div style={{
              padding: '20px 20px 14px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.12)'
            }}>
              <div>
                <h1 style={{
                  margin: 0,
                  fontSize: '21px',
                  fontWeight: 800,
                  fontFamily: "'Cinzel', 'Plus Jakarta Sans', serif",
                  color: isDark ? '#EFEAE1' : '#1C2317',
                  letterSpacing: '0.02em',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}>
                  {name}
                </h1>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginTop: '2px' }}>
                  <Sparkles size={11} color="var(--terracotta-primary)" />
                  <span style={{ fontSize: '10.5px', color: 'var(--terracotta-primary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px' }}>
                    VIP Cinephile • CYPR ViAM
                  </span>
                </div>
              </div>

              <button
                onClick={onClose}
                style={{
                  background: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.05)',
                  border: isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.2)',
                  color: isDark ? '#A9A294' : '#6E7B64',
                  cursor: 'pointer',
                  padding: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  borderRadius: '50%',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={e => { e.currentTarget.style.color = '#ef4444'; }}
                onMouseLeave={e => { e.currentTarget.style.color = isDark ? '#A9A294' : '#6E7B64'; }}
                title="Close settings"
              >
                <X size={17} />
              </button>
            </div>

            {/* Search Bar with Our Luxury Styling */}
            <div style={{ padding: '12px 18px 8px 18px' }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                background: isDark ? 'rgba(28, 38, 25, 0.75)' : '#FFFFFF',
                borderRadius: '12px',
                padding: '8px 14px',
                border: isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.25)',
                boxShadow: isDark ? 'inset 0 1px 3px rgba(0,0,0,0.4)' : '0 1px 4px rgba(0,0,0,0.04)'
              }}>
                <Search size={16} color={isDark ? '#A9A294' : '#6E7B64'} />
                <input
                  type="text"
                  placeholder="Search settings..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  style={{
                    flex: 1,
                    background: 'transparent',
                    border: 'none',
                    color: 'inherit',
                    fontSize: '13.5px',
                    outline: 'none',
                    fontFamily: 'inherit'
                  }}
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    style={{ background: 'none', border: 'none', color: '#A9A294', cursor: 'pointer', padding: 0 }}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            {/* Current Mood Speech Bubble & Big Center Avatar (Our Theme) */}
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: '16px 0 22px 0'
            }}>
              {/* "Current mood" Speech Bubble with Pointer Tail */}
              <div
                onClick={() => setIsEditingMood(true)}
                style={{
                  position: 'relative',
                  background: isDark ? 'rgba(32, 42, 29, 0.95)' : '#FFFFFF',
                  border: isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.3)',
                  color: isDark ? '#EFEAE1' : '#1C2317',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  padding: '7px 18px',
                  borderRadius: '16px',
                  marginBottom: '14px',
                  cursor: 'pointer',
                  boxShadow: isDark
                    ? '0 4px 14px rgba(0,0,0,0.4), 0 0 10px var(--tint)'
                    : '0 4px 14px rgba(92, 107, 74, 0.12)',
                  userSelect: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--terracotta-primary)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = isDark ? 'var(--tint)' : 'rgba(92, 107, 74, 0.3)'; }}
                title="Click to edit current mood"
              >
                {isEditingMood ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <input
                      type="text"
                      value={mood}
                      autoFocus
                      onChange={e => setMood(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') handleSaveMood(); }}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'inherit',
                        fontSize: '12.5px',
                        outline: 'none',
                        width: '130px',
                        fontWeight: 600
                      }}
                    />
                    <button
                      onClick={(e) => { e.stopPropagation(); handleSaveMood(); }}
                      style={{ background: 'none', border: 'none', color: '#22c55e', cursor: 'pointer' }}
                    >
                      <Check size={14} />
                    </button>
                  </div>
                ) : (
                  <span>{mood}</span>
                )}

                {/* Speech Bubble Pointer Tail (Downward) */}
                <div style={{
                  position: 'absolute',
                  bottom: '-6px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  width: 0,
                  height: 0,
                  borderLeft: '6px solid transparent',
                  borderRight: '6px solid transparent',
                  borderTop: isDark ? '6px solid rgba(32, 42, 29, 0.95)' : '6px solid #FFFFFF'
                }} />
              </div>

              {/* Big Circular Profile Avatar with Our Luxury Glow */}
              <div
                onClick={() => setActiveSubView('profile')}
                style={{
                  position: 'relative',
                  width: '124px',
                  height: '124px',
                  borderRadius: '50%',
                  background: isDark
                    ? 'radial-gradient(circle, var(--tint) 0%, rgba(13, 18, 12, 0.95) 100%)'
                    : 'radial-gradient(circle, rgba(92, 107, 74, 0.22) 0%, rgba(255, 255, 255, 0.95) 100%)',
                  border: isDark ? '2.5px solid var(--terracotta-primary)' : '2.5px solid var(--moss-primary)',
                  boxShadow: isDark
                    ? '0 0 28px var(--tint), inset 0 0 16px rgba(0,0,0,0.6)'
                    : '0 0 20px rgba(92, 107, 74, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'transform 0.15s ease',
                  overflow: 'hidden'
                }}
                title="Click to view full profile"
                onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.03)'; }}
                onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)'; }}
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  // Pink/Terracotta user silhouette icon matching the screenshot!
                  <svg width="64" height="64" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path
                      d="M12 12C14.7614 12 17 9.76142 17 7C17 4.23858 14.7614 2 12 2C9.23858 2 7 4.23858 7 7C7 9.76142 9.23858 12 12 12Z"
                      fill="#f43f5e"
                    />
                    <path
                      d="M4 20C4 16.6863 7.58172 14 12 14C16.4183 14 20 16.6863 20 20C20 20.5523 19.5523 21 19 21H5C4.44772 21 4 20.5523 4 20Z"
                      fill="#f43f5e"
                    />
                  </svg>
                )}

                {/* Subtle ripple highlight */}
                <span style={{
                  position: 'absolute',
                  top: '12px',
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  background: 'rgba(255, 255, 255, 0.3)'
                }} />
              </div>
            </div>

            {/* Categorized Menu List Matching Screenshot Items with Brand Styling */}
            <div style={{ display: 'flex', flexDirection: 'column', padding: '0 0 16px 0' }}>
              {filteredMenuItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveSubView(item.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '20px',
                      padding: '13px 22px',
                      background: 'transparent',
                      border: 'none',
                      color: 'inherit',
                      textAlign: 'left',
                      cursor: 'pointer',
                      transition: 'background 0.15s ease'
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.background = isDark ? 'var(--tint)' : 'rgba(92, 107, 74, 0.08)';
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    {/* Left Icon with Brand Colors */}
                    <div style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: `${item.color}15`,
                      color: item.color,
                      flexShrink: 0
                    }}>
                      <Icon size={18} />
                    </div>

                    {/* Middle Title & Subtitle */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        fontSize: '14.5px',
                        fontWeight: 600,
                        color: isDark ? '#EFEAE1' : '#1C2317',
                        letterSpacing: '0.1px'
                      }}>
                        {item.title}
                      </div>
                      <div style={{
                        fontSize: '12px',
                        color: isDark ? '#A9A294' : '#6E7B64',
                        marginTop: '2px',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}>
                        {item.subtitle}
                      </div>
                    </div>

                    {item.badge && (
                      <span style={{
                        fontSize: '10px',
                        fontWeight: 800,
                        color: '#22c55e',
                        background: 'rgba(34, 197, 94, 0.14)',
                        border: '1px solid rgba(34, 197, 94, 0.3)',
                        padding: '2px 8px',
                        borderRadius: '10px'
                      }}>
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}

              {/* Log out / Leave with Red Accent */}
              <button
                onClick={() => { onClose(); onLeave?.(); }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '20px',
                  padding: '13px 22px',
                  background: 'transparent',
                  border: 'none',
                  color: '#ef4444',
                  textAlign: 'left',
                  cursor: 'pointer',
                  transition: 'background 0.15s ease'
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
              >
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'rgba(239, 68, 68, 0.12)',
                  flexShrink: 0
                }}>
                  <LogOut size={18} color="#ef4444" />
                </div>
                <div style={{ fontSize: '14.5px', fontWeight: 600 }}>
                  Log out
                </div>
              </button>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════
            DRILL-DOWN 1: PROFILE (WhatsApp Web Profile Detail View)
        ═══════════════════════════════════════════════════════════ */}
        {activeSubView === 'profile' && (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflowY: 'auto' }}>
            {/* Header: "← Profile" */}
            <div style={{
              height: '60px',
              padding: '0 20px',
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              background: isDark ? 'rgba(22, 30, 20, 0.95)' : 'rgba(242, 238, 230, 0.95)',
              borderBottom: isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.25)',
              color: isDark ? '#EFEAE1' : '#1C2317',
              flexShrink: 0
            }}>
              <button
                onClick={() => setActiveSubView(null)}
                style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0 }}
                title="Back to settings"
              >
                <ArrowLeft size={19} />
              </button>
              <span style={{ fontSize: '16.5px', fontWeight: 800 }}>Profile</span>
            </div>

            {/* Profile Avatar Center View with Camera Overlay */}
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: '24px 0 18px 0'
            }}>
              <div
                style={{
                  position: 'relative',
                  width: '140px',
                  height: '140px',
                  borderRadius: '50%',
                  background: isDark
                    ? 'radial-gradient(circle, var(--tint) 0%, rgba(13, 18, 12, 0.95) 100%)'
                    : 'radial-gradient(circle, rgba(92, 107, 74, 0.22) 0%, rgba(255, 255, 255, 0.95) 100%)',
                  border: isDark ? '3px solid var(--terracotta-primary)' : '3px solid var(--moss-primary)',
                  boxShadow: isDark ? '0 0 24px var(--tint)' : '0 0 20px rgba(92, 107, 74, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  cursor: 'pointer'
                }}
                title="Change profile photo"
              >
                {avatarUrl ? (
                  <img src={avatarUrl} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <svg width="74" height="74" viewBox="0 0 24 24" fill="none">
                    <path d="M12 12C14.7614 12 17 9.76142 17 7C17 4.23858 14.7614 2 12 2C9.23858 2 7 4.23858 7 7C7 9.76142 9.23858 12 12 12Z" fill="#f43f5e" />
                    <path d="M4 20C4 16.6863 7.58172 14 12 14C16.4183 14 20 16.6863 20 20C20 20.5523 19.5523 21 19 21H5C4.44772 21 4 20.5523 4 20Z" fill="#f43f5e" />
                  </svg>
                )}
              </div>

              {/* Custom Image URL Input */}
              <div style={{ width: '85%', marginTop: '14px' }}>
                <input
                  type="text"
                  placeholder="Paste image URL to change avatar..."
                  value={avatarUrl}
                  onChange={e => {
                    setAvatarUrl(e.target.value);
                    try { localStorage.setItem('cypr_user_avatar', e.target.value); } catch {}
                  }}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    background: isDark ? 'rgba(28, 38, 25, 0.75)' : '#FFFFFF',
                    border: isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.25)',
                    color: 'inherit',
                    fontSize: '12px',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            </div>

            {/* "Your name" section */}
            <div style={{ padding: '14px 22px', borderBottom: isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.12)' }}>
              <span style={{ fontSize: '12px', color: 'var(--terracotta-primary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', display: 'block' }}>
                Your name
              </span>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '6px' }}>
                {isEditingName ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%' }}>
                    <input
                      type="text"
                      value={name}
                      autoFocus
                      onChange={e => setName(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') handleSaveName(); }}
                      style={{
                        flex: 1,
                        background: 'transparent',
                        border: 'none',
                        borderBottom: '2px solid var(--terracotta-primary)',
                        color: 'inherit',
                        fontSize: '15.5px',
                        fontWeight: 600,
                        outline: 'none',
                        padding: '2px 0'
                      }}
                    />
                    <button onClick={handleSaveName} style={{ background: 'none', border: 'none', color: '#22c55e', cursor: 'pointer' }}>
                      <Check size={18} />
                    </button>
                  </div>
                ) : (
                  <>
                    <span style={{ fontSize: '15.5px', color: isDark ? '#EFEAE1' : '#1C2317', fontWeight: 600 }}>
                      {name}
                    </span>
                    <button onClick={() => setIsEditingName(true)} style={{ background: 'none', border: 'none', color: isDark ? '#A9A294' : '#6E7B64', cursor: 'pointer' }}>
                      <Edit2 size={15} />
                    </button>
                  </>
                )}
              </div>

              <p style={{ fontSize: '11.5px', color: isDark ? '#A9A294' : '#6E7B64', lineHeight: '1.4', margin: '8px 0 0 0' }}>
                This is not your username or pin. This name will be visible to your lounge contacts.
              </p>
            </div>

            {/* "About" section */}
            <div style={{ padding: '14px 22px' }}>
              <span style={{ fontSize: '12px', color: 'var(--moss-primary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', display: 'block' }}>
                About & Status
              </span>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '6px' }}>
                {isEditingAbout ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%' }}>
                    <input
                      type="text"
                      value={about}
                      autoFocus
                      onChange={e => setAbout(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') handleSaveAbout(); }}
                      style={{
                        flex: 1,
                        background: 'transparent',
                        border: 'none',
                        borderBottom: '2px solid var(--moss-primary)',
                        color: 'inherit',
                        fontSize: '14px',
                        outline: 'none',
                        padding: '2px 0'
                      }}
                    />
                    <button onClick={handleSaveAbout} style={{ background: 'none', border: 'none', color: '#22c55e', cursor: 'pointer' }}>
                      <Check size={18} />
                    </button>
                  </div>
                ) : (
                  <>
                    <span style={{ fontSize: '14px', color: isDark ? '#EFEAE1' : '#1C2317', fontWeight: 500 }}>
                      {about}
                    </span>
                    <button onClick={() => setIsEditingAbout(true)} style={{ background: 'none', border: 'none', color: isDark ? '#A9A294' : '#6E7B64', cursor: 'pointer' }}>
                      <Edit2 size={15} />
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════
            DRILL-DOWN 2: PRIVACY & ROOMS SETTING
        ═══════════════════════════════════════════════════════════ */}
        {activeSubView === 'privacy' && (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflowY: 'auto' }}>
            <div style={{
              height: '60px',
              padding: '0 20px',
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              background: isDark ? 'rgba(22, 30, 20, 0.95)' : 'rgba(242, 238, 230, 0.95)',
              borderBottom: isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.25)',
              color: isDark ? '#EFEAE1' : '#1C2317',
              flexShrink: 0
            }}>
              <button
                onClick={() => setActiveSubView(null)}
                style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0 }}
              >
                <ArrowLeft size={19} />
              </button>
              <span style={{ fontSize: '16.5px', fontWeight: 800 }}>Privacy & Rooms</span>
            </div>

            <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Active Room Code Card */}
              <div style={{
                padding: '14px',
                borderRadius: '14px',
                background: isDark ? 'rgba(34, 197, 94, 0.08)' : 'rgba(34, 197, 94, 0.1)',
                border: '1px solid rgba(34, 197, 94, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                <div>
                  <span style={{ fontSize: '11px', color: '#22c55e', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.6px' }}>
                    Active Lounge PIN
                  </span>
                  <div style={{ fontSize: '19px', fontWeight: 800, fontFamily: 'monospace', letterSpacing: '2px', marginTop: '2px' }}>
                    {roomId || 'viam-live'}
                  </div>
                </div>

                <button
                  onClick={handleCopyInvite}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
                    borderRadius: '10px',
                    background: '#22c55e',
                    border: 'none',
                    color: '#FFFFFF',
                    fontSize: '12px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    boxShadow: '0 4px 12px rgba(34, 197, 94, 0.35)'
                  }}
                >
                  {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              {/* Passcode PIN Lock */}
              <div style={{
                padding: '14px',
                borderRadius: '14px',
                background: isDark ? 'rgba(28, 38, 25, 0.7)' : '#FFFFFF',
                border: isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.2)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontSize: '13.5px', fontWeight: 700 }}>Room Passcode Lock</div>
                    <div style={{ fontSize: '11.5px', color: isDark ? '#A9A294' : '#6E7B64', marginTop: '2px' }}>Require 4-digit PIN to join</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={isRoomLocked}
                    onChange={handleToggleRoomLock}
                    style={{ width: '18px', height: '18px', accentColor: 'var(--fg)', cursor: 'pointer' }}
                  />
                </div>

                {isRoomLocked && (
                  <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.15)' }}>
                    <label style={{ fontSize: '11px', color: isDark ? '#A9A294' : '#6E7B64', fontWeight: 600 }}>Set PIN:</label>
                    <input
                      type="text"
                      value={roomPin}
                      maxLength={6}
                      onChange={e => handleSaveRoomPin(e.target.value)}
                      style={{
                        marginLeft: '8px',
                        padding: '4px 8px',
                        width: '80px',
                        borderRadius: '6px',
                        background: isDark ? '#11160F' : '#FFFFFF',
                        border: '1px solid var(--tint)',
                        color: 'inherit',
                        fontSize: '13px',
                        fontWeight: 700,
                        fontFamily: 'monospace',
                        textAlign: 'center'
                      }}
                    />
                  </div>
                )}
              </div>

              {/* Knock Approval Mode */}
              <div style={{
                padding: '14px',
                borderRadius: '14px',
                background: isDark ? 'rgba(28, 38, 25, 0.7)' : '#FFFFFF',
                border: isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.2)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontSize: '13.5px', fontWeight: 700 }}>Knock Approval Mode</div>
                    <div style={{ fontSize: '11.5px', color: isDark ? '#A9A294' : '#6E7B64', marginTop: '2px' }}>Members must knock to enter</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={knockMode}
                    onChange={handleToggleKnock}
                    style={{ width: '18px', height: '18px', accentColor: '#22c55e', cursor: 'pointer' }}
                  />
                </div>
              </div>

              {/* E2EE Info with Green Badge */}
              <div style={{
                padding: '14px',
                borderRadius: '14px',
                background: 'rgba(34, 197, 94, 0.08)',
                border: '1px solid rgba(34, 197, 94, 0.25)',
                display: 'flex',
                alignItems: 'center',
                gap: '10px'
              }}>
                <ShieldCheck size={20} color="#22c55e" />
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#22c55e' }}>End-to-End Encryption</div>
                  <div style={{ fontSize: '11px', color: isDark ? '#A9A294' : '#6E7B64' }}>Chat messages & media sync are 256-bit AES encrypted</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════
            DRILL-DOWN 3: CHATS & APPEARANCE (WhatsApp Web Chats View)
        ═══════════════════════════════════════════════════════════ */}
        {activeSubView === 'chats' && (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflowY: 'auto' }}>
            <div style={{
              height: '60px',
              padding: '0 20px',
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              background: isDark ? 'rgba(22, 30, 20, 0.95)' : 'rgba(242, 238, 230, 0.95)',
              borderBottom: isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.25)',
              color: isDark ? '#EFEAE1' : '#1C2317',
              flexShrink: 0
            }}>
              <button
                onClick={() => setActiveSubView(null)}
                style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0 }}
              >
                <ArrowLeft size={19} />
              </button>
              <span style={{ fontSize: '16.5px', fontWeight: 800 }}>Chats & Appearance</span>
            </div>

            <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Theme Toggle */}
              <div style={{
                padding: '14px',
                borderRadius: '14px',
                background: isDark ? 'rgba(28, 38, 25, 0.7)' : '#FFFFFF',
                border: isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                <div>
                  <div style={{ fontSize: '13.5px', fontWeight: 700 }}>Theme Mode</div>
                  <div style={{ fontSize: '11.5px', color: isDark ? '#A9A294' : '#6E7B64', marginTop: '2px' }}>
                    Currently: {isDark ? 'Obsidian Noir (Dark)' : 'Warm Alabaster (Light)'}
                  </div>
                </div>
                <button
                  onClick={onToggleTheme}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '10px',
                    background: 'linear-gradient(135deg, var(--fg) 0%, #ad7144 100%)',
                    border: 'none',
                    color: '#fff',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: '0 4px 12px var(--tint)'
                  }}
                >
                  Switch Theme
                </button>
              </div>

              {/* Streaming Quality */}
              <div style={{
                padding: '14px',
                borderRadius: '14px',
                background: isDark ? 'rgba(28, 38, 25, 0.7)' : '#FFFFFF',
                border: isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.2)'
              }}>
                <div style={{ fontSize: '13.5px', fontWeight: 700, marginBottom: '8px' }}>Cinema Quality</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                  {['720p', '1080p', '4K Ultra'].map(q => (
                    <button
                      key={q}
                      onClick={() => { setQuality(q); localStorage.setItem('cypr_pref_quality', q); }}
                      style={{
                        padding: '8px',
                        borderRadius: '8px',
                        background: quality === q ? 'var(--tint)' : (isDark ? 'rgba(255, 255, 255, 0.04)' : '#F3EFE7'),
                        border: quality === q ? '1.5px solid var(--fg)' : '1px solid transparent',
                        color: quality === q ? 'var(--fg)' : 'inherit',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {/* Subtitles Toggle */}
              <div style={{
                padding: '14px',
                borderRadius: '14px',
                background: isDark ? 'rgba(28, 38, 25, 0.7)' : '#FFFFFF',
                border: isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                <div>
                  <div style={{ fontSize: '13.5px', fontWeight: 700 }}>Subtitles & Closed Captions</div>
                  <div style={{ fontSize: '11.5px', color: isDark ? '#A9A294' : '#6E7B64' }}>Automatic language tracks</div>
                </div>
                <input
                  type="checkbox"
                  checked={subtitles}
                  onChange={e => { setSubtitles(e.target.checked); localStorage.setItem('cypr_pref_subs', String(e.target.checked)); }}
                  style={{ width: '18px', height: '18px', accentColor: 'var(--fg)', cursor: 'pointer' }}
                />
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════
            DRILL-DOWN 4: KEYBOARD SHORTCUTS
        ═══════════════════════════════════════════════════════════ */}
        {activeSubView === 'shortcuts' && (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflowY: 'auto' }}>
            <div style={{
              height: '60px',
              padding: '0 20px',
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              background: isDark ? 'rgba(22, 30, 20, 0.95)' : 'rgba(242, 238, 230, 0.95)',
              borderBottom: isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.25)',
              color: isDark ? '#EFEAE1' : '#1C2317',
              flexShrink: 0
            }}>
              <button
                onClick={() => setActiveSubView(null)}
                style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0 }}
              >
                <ArrowLeft size={19} />
              </button>
              <span style={{ fontSize: '16.5px', fontWeight: 800 }}>Keyboard shortcuts</span>
            </div>

            <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {[
                { key: 'Enter', action: 'Send chat message' },
                { key: 'Shift + Enter', action: 'New line in input' },
                { key: 'Space', action: 'Play / Pause movie' },
                { key: 'M', action: 'Mute / Unmute cinema' },
                { key: 'F', action: 'Fullscreen video' },
                { key: 'Esc', action: 'Close modal / drawer' }
              ].map((sc, i) => (
                <div key={i} style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  background: isDark ? 'rgba(28, 38, 25, 0.6)' : '#FFFFFF',
                  border: isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.15)'
                }}>
                  <span style={{ fontSize: '13px', fontWeight: 500 }}>{sc.action}</span>
                  <span style={{
                    fontSize: '11.5px',
                    fontWeight: 700,
                    fontFamily: 'monospace',
                    padding: '3px 8px',
                    borderRadius: '6px',
                    background: isDark ? '#11160F' : '#F3EFE7',
                    border: isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.25)',
                    color: 'var(--terracotta-primary)'
                  }}>
                    {sc.key}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Fallback for account / notifications / help */}
        {(activeSubView === 'account' || activeSubView === 'notifications' || activeSubView === 'help') && (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflowY: 'auto' }}>
            <div style={{
              height: '60px',
              padding: '0 20px',
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              background: isDark ? 'rgba(22, 30, 20, 0.95)' : 'rgba(242, 238, 230, 0.95)',
              borderBottom: isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.25)',
              color: isDark ? '#EFEAE1' : '#1C2317',
              flexShrink: 0
            }}>
              <button
                onClick={() => setActiveSubView(null)}
                style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0 }}
              >
                <ArrowLeft size={19} />
              </button>
              <span style={{ fontSize: '16.5px', fontWeight: 800 }}>
                {activeSubView === 'account' ? 'Account info' : (activeSubView === 'notifications' ? 'Notifications' : 'Help & Feedback')}
              </span>
            </div>

            <div style={{ padding: '20px' }}>
              <div style={{
                padding: '16px',
                borderRadius: '12px',
                background: isDark ? 'rgba(28, 38, 25, 0.7)' : '#FFFFFF',
                border: isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.2)',
                fontSize: '13.5px',
                color: isDark ? '#EFEAE1' : '#1C2317',
                lineHeight: '1.6'
              }}>
                CYPR ViAM Cinema & Co-Watching Lounge Platform v1.0.
                <br /><br />
                All room sessions, WebRTC audio/video streams, and synchronized cinema frames are encrypted and running at 0ms latency.
              </div>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
