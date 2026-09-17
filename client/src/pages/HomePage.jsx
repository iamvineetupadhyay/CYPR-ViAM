import React, { useState } from 'react';
import {
  Film, MessageSquare, Bot, Phone, Video, Sparkles,
  Music, Gamepad2, Image, ShieldCheck, Users, Copy, Check,
  LogOut, ArrowRight, Play, Pause, Zap, Layers, Lock, Flame,
  Radio, Compass, ChevronRight, User, Tv, Wifi, Globe,
  Headphones, MonitorPlay, MessageCircle, Sliders, ExternalLink,
  Crown, Sun, Moon
} from 'lucide-react';
import HeaderProfileMenu from '../components/HeaderProfileMenu';
import VoiceAssistant from '../components/VoiceAssistant';

export default function HomePage({
  currentUser,
  roomId,
  roomUsers = [],
  mediaState,
  onNavigate,
  onOpenCinema,
  onOpenChat,
  onOpenAI,
  onOpenRooms,
  onOpenCall,
  onOpenProfile,
  onLeave,
  onGlobalVoiceAction,
  onToggleTheme,
  theme = 'dark'
}) {
  const [copied, setCopied] = useState(false);
  const [hoveredCard, setHoveredCard] = useState(null);

  const copyInvite = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isMediaActive = Boolean(mediaState?.url);
  const L = theme === 'light'; // shorthand: L = is Light mode

  // ═══════════════════════════════════════════════════════
  //  THEME TOKEN SYSTEM
  //  Every color is derived from L (isLight) toggle
  // ═══════════════════════════════════════════════════════
  const T = {
    // Page backgrounds
    pageBg: L ? '#FFEFEA' : '#07070E',
    pageRadials: L
      ? `radial-gradient(circle at 18% 28%, rgba(255, 161, 138, 0.18) 0%, transparent 45%),
         radial-gradient(circle at 82% 22%, rgba(255, 239, 234, 0.8) 0%, transparent 45%),
         radial-gradient(circle at 50% 85%, rgba(255, 161, 138, 0.12) 0%, transparent 50%)`
      : `radial-gradient(1000px 500px at 50% -40px, rgba(124,58,237,0.18) 0%, rgba(6,182,212,0.08) 50%, transparent 80%),
         radial-gradient(circle at 85% 30%, rgba(139,92,246,0.08) 0%, transparent 50%),
         radial-gradient(circle at 15% 70%, rgba(6,182,212,0.06) 0%, transparent 50%)`,
    pageColor: L ? '#000000' : '#F8FAFC',

    // Header
    headerBg: L ? 'rgba(255, 239, 234, 0.95)' : 'rgba(10, 10, 20, 0.88)',
    headerBorder: L ? '2px solid #000000' : '1px solid rgba(139, 92, 246, 0.22)',

    // Room pill / copy badge
    pillBg: L ? '#FFFFFF' : 'rgba(124, 58, 237, 0.12)',
    pillBorder: L ? '1.5px solid #000000' : '1px solid rgba(139, 92, 246, 0.25)',
    pillText: L ? '#000000' : '#F8FAFC',

    // Header nav pills
    navPillBg: L ? '#FFFFFF' : 'rgba(19, 19, 38, 0.7)',
    navPillBorder: L ? '1.5px solid #000000' : '1px solid rgba(139, 92, 246, 0.22)',
    navPillText: L ? '#000000' : '#F8FAFC',

    // Hero card
    heroBg: L ? '#FFFFFF' : 'linear-gradient(135deg, rgba(20, 16, 38, 0.85) 0%, rgba(12, 13, 26, 0.95) 100%)',
    heroBorder: L ? '2px solid #000000' : '1px solid rgba(139, 92, 246, 0.25)',
    heroShadow: L
      ? '0 12px 30px rgba(220, 110, 90, 0.16)'
      : '0 20px 48px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.06)',

    // Hero mini status badges (E2EE, 0ms sync)
    miniBadgeBg: L ? '#FFEFEA' : 'rgba(124, 58, 237, 0.12)',
    miniBadgeBorder: L ? '1.5px solid #000000' : '1px solid rgba(139, 92, 246, 0.25)',
    miniBadgeText: L ? '#000000' : '#C4B5FD',

    // Hero title
    heroTitle: L ? '#000000' : '#F8FAFC',
    heroDesc: L ? '#2A2A2A' : '#94A3B8',

    // Avatar ring
    avatarRing: L ? '#000000' : '#7C3AED',

    // Members text
    membersText: L ? '#4B5563' : '#94A3B8',

    // Right mini card (theater state)
    rightCardBg: L ? '#FFFFFF' : 'rgba(17, 16, 32, 0.88)',
    rightCardBorder: L ? '2px solid #000000' : '1px solid rgba(139, 92, 246, 0.25)',
    rightCardShadow: L ? '0 8px 24px rgba(220, 110, 90, 0.14)' : '0 12px 30px rgba(0,0,0,0.5)',
    theaterLabel: L ? '#000000' : '#38BDF8',
    theaterTitle: L ? '#000000' : '#F8FAFC',

    // Section headers
    sectionTitle: L ? '#000000' : '#F8FAFC',
    sectionSub: L ? '#4B5563' : '#94A3B8',

    // Feature cards (cinema / chat / ai)
    cardBgCinema: () => L ? '#FFFFFF' : 'linear-gradient(145deg, rgba(124,58,237,0.08) 0%, rgba(13,13,26,0.92) 100%)',
    cardBgChat: () => L ? '#FFFFFF' : 'linear-gradient(145deg, rgba(6,182,212,0.08) 0%, rgba(13,13,26,0.92) 100%)',
    cardBgAi: () => L ? '#FFFFFF' : 'linear-gradient(145deg, rgba(168,85,247,0.08) 0%, rgba(13,13,26,0.92) 100%)',

    cardBorderCinema: (hov) => L
      ? (hov ? '2px solid #000000' : '2px solid #000000')
      : (hov ? '1.5px solid rgba(139,92,246,0.7)' : '1px solid rgba(139,92,246,0.25)'),
    cardBorderChat: (hov) => L
      ? (hov ? '2px solid #000000' : '2px solid #000000')
      : (hov ? '1.5px solid rgba(6,182,212,0.7)' : '1px solid rgba(6,182,212,0.25)'),
    cardBorderAi: (hov) => L
      ? (hov ? '2px solid #000000' : '2px solid #000000')
      : (hov ? '1.5px solid rgba(168,85,247,0.7)' : '1px solid rgba(168,85,247,0.25)'),

    cardShadow: (accent, hov) => L
      ? (hov ? '0 16px 36px rgba(220, 110, 90, 0.25)' : '0 6px 20px rgba(0,0,0,0.06)')
      : (hov ? `0 20px 48px ${accent}38, inset 0 1px 0 rgba(255,255,255,0.1)` : '0 12px 32px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.05)'),

    cardTitle: L ? '#000000' : '#F8FAFC',
    cardDesc: L ? '#4B5563' : '#94A3B8',
    cardDivider: L ? 'rgba(0,0,0,0.08)' : 'rgba(139,92,246,0.18)',
    cardSubText: L ? '#4B5563' : '#94A3B8',

    // Station cards (smaller ones)
    stationBg: L ? '#FFFFFF' : 'rgba(17,16,32,0.85)',
    stationBorder: L ? '1.5px solid #000000' : '1px solid rgba(139,92,246,0.22)',
    stationTitle: L ? '#000000' : '#F8FAFC',
    stationDesc: L ? '#4B5563' : '#94A3B8',
    stationHoverBg: (color) => L ? '#FFEFEA' : `rgba(${color},0.15)`,
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: T.pageBg,
      backgroundImage: T.pageRadials,
      color: T.pageColor,
      fontFamily: 'Plus Jakarta Sans, Inter, sans-serif',
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
      overflowX: 'hidden',
      transition: 'background 0.4s ease, color 0.35s ease'
    }}>

      {/* ══ HEADER ══ */}
      <header style={{
        height: 64,
        padding: '0 clamp(12px, 3vw, 28px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: T.headerBg,
        backdropFilter: 'blur(20px)',
        borderBottom: `1px solid ${T.headerBorder}`,
        position: 'sticky',
        top: 0,
        zIndex: 100,
        transition: 'background 0.4s ease, border-color 0.35s ease'
      }}>
        {/* Logo + Room Badge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 'clamp(10px, 2vw, 20px)' }}>
          <div
            onClick={() => onNavigate?.('home')}
            style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}
            title="CYPR ViAM Home"
          >
            <img
              src="/viam_logo.png"
              alt="CYPR ViAM"
              style={{
                height: 32,
                width: 'auto',
                objectFit: 'contain'
              }}
            />
            <span className="mobile-brand-title" style={{ fontSize: '20px', fontWeight: 800, letterSpacing: '-0.035em', color: L ? '#000000' : '#FFFFFF' }}>
              CYPR ViAM
            </span>
          </div>

          <div
            onClick={copyInvite}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              background: L ? '#FFFFFF' : T.pillBg,
              border: L ? '1.5px solid #000000' : `1px solid ${T.pillBorder}`,
              borderRadius: 48, padding: '4px 11px',
              cursor: 'pointer', fontSize: 11.5,
              color: L ? '#000000' : T.pillText,
              fontWeight: 800, transition: 'all 0.2s ease',
              boxShadow: L ? '0 2px 8px rgba(0,0,0,0.06)' : 'none',
              whiteSpace: 'nowrap',
              flexShrink: 0
            }}
            title="Click to copy invite link"
            onMouseEnter={e => {
              e.currentTarget.style.transform = 'translateY(-1px)';
              e.currentTarget.style.boxShadow = L ? '0 4px 12px rgba(0,0,0,0.12)' : '0 4px 12px rgba(0,0,0,0.3)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = L ? '0 2px 8px rgba(0,0,0,0.06)' : 'none';
            }}
          >
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#22c55e', boxShadow: '0 0 8px #22c55e', flexShrink: 0 }} />
            <span style={{ color: L ? '#000000' : '#ff661a', fontFamily: 'monospace', fontWeight: 800, letterSpacing: '0.5px', whiteSpace: 'nowrap' }}>
              {roomId}
            </span>
            {copied ? <Check size={12} color="#22c55e" style={{ flexShrink: 0 }} /> : <Copy size={12} color={L ? '#000000' : '#71717a'} style={{ flexShrink: 0 }} />}
          </div>
        </div>

        {/* Nav Pills + Voice + Profile */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div className="desktop-only-nav" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {[
              { label: 'Cinema', icon: <Film size={15} color="#ff7733" />, onClick: onOpenCinema, accentRgb: '255,85,0' },
              { label: 'Lounge Chat', icon: <MessageSquare size={15} color="#22c55e" />, onClick: onOpenChat, accentRgb: '34,197,94' },
            ].map(({ label, icon, onClick, accentRgb }) => (
              <button
                key={label}
                onClick={onClick}
                className="cinema-header-pill"
                style={{
                  display: 'flex', alignItems: 'center', gap: 7,
                  background: T.navPillBg,
                  border: `1px solid ${T.navPillBorder}`,
                  color: T.navPillText,
                  padding: '7px 16px', borderRadius: 20,
                  fontSize: 12.5, fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s ease'
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.background = `rgba(${accentRgb},${L ? '0.1' : '0.15'})`;
                  e.currentTarget.style.borderColor = `rgba(${accentRgb},${L ? '0.35' : '0.4'})`;
                  e.currentTarget.style.color = L ? '#1a0f06' : '#fff';
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.background = T.navPillBg;
                  e.currentTarget.style.borderColor = T.navPillBorder;
                  e.currentTarget.style.color = T.navPillText;
                }}
              >
                {icon}
                <span className="mobile-text-hidden">{label}</span>
              </button>
            ))}

            <button
              onClick={onOpenAI}
              className="cinema-header-pill"
              style={{
                display: 'flex', alignItems: 'center', gap: 7,
                background: T.navPillBg,
                border: `1px solid ${T.navPillBorder}`,
                color: T.navPillText,
                padding: '7px 16px', borderRadius: 20,
                fontSize: 12.5, fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s ease'
              }}
              onMouseEnter={e => {
                e.currentTarget.style.background = `rgba(168,85,247,${L ? '0.1' : '0.15'})`;
                e.currentTarget.style.borderColor = `rgba(168,85,247,${L ? '0.35' : '0.4'})`;
                e.currentTarget.style.color = L ? '#1a0f06' : '#fff';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.background = T.navPillBg;
                e.currentTarget.style.borderColor = T.navPillBorder;
                e.currentTarget.style.color = T.navPillText;
              }}
            >
              <Sparkles size={15} color="#c084fc" />
              <span className="mobile-text-hidden">ViAM AI</span>
            </button>

            {onOpenRooms && (
              <button
                onClick={onOpenRooms}
                className="cinema-header-pill"
                style={{
                  display: 'flex', alignItems: 'center', gap: 7,
                  background: T.navPillBg,
                  border: `1px solid ${T.navPillBorder}`,
                  color: T.navPillText,
                  padding: '7px 16px', borderRadius: 20,
                  fontSize: 12.5, fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s ease'
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.background = `rgba(255,85,0,${L ? '0.1' : '0.15'})`;
                  e.currentTarget.style.borderColor = `rgba(255,85,0,${L ? '0.35' : '0.4'})`;
                  e.currentTarget.style.color = L ? '#1a0f06' : '#fff';
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.background = T.navPillBg;
                  e.currentTarget.style.borderColor = T.navPillBorder;
                  e.currentTarget.style.color = T.navPillText;
                }}
                title="Manage Lounges & Members"
              >
                <Users size={15} color="#ff5500" />
                <span className="mobile-text-hidden">Rooms</span>
              </button>
            )}
          </div>

          <VoiceAssistant onGlobalVoiceAction={onGlobalVoiceAction} theme={theme} />

          <div style={{ width: 1, height: 22, background: L ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.1)', margin: '0 2px' }} />

          <HeaderProfileMenu
            userAccount={currentUser}
            onOpenProfile={onOpenProfile}
            onOpenHistory={onOpenProfile}
            onOpenRooms={onOpenRooms}
            onLogout={onLeave}
            theme={theme}
          />
        </div>
      </header>

      {/* ══ MAIN CONTENT ══ */}
      <main className="page-mobile-padded" style={{
        maxWidth: 1280, width: '100%',
        margin: '0 auto',
        padding: 'clamp(20px, 3vw, 32px) clamp(16px, 3vw, 28px) 48px',
        boxSizing: 'border-box',
        display: 'flex', flexDirection: 'column', gap: 32
      }}>

        {/* ══ HERO CARD ══ */}
        <div className="home-hero-card" style={{
          background: T.heroBg,
          border: `1px solid ${T.heroBorder}`,
          borderRadius: 24,
          padding: '32px 36px',
          boxShadow: T.heroShadow,
          backdropFilter: 'blur(24px)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexWrap: 'wrap', gap: 28,
          position: 'relative', overflow: 'hidden',
          transition: 'background 0.4s ease, border-color 0.35s ease'
        }}>
          {/* Ambient backlight */}
          <div style={{
            position: 'absolute', top: -60, right: 120, width: 320, height: 240,
            background: L
              ? 'radial-gradient(circle, rgba(255,120,0,0.08) 0%, rgba(168,85,247,0.04) 50%, transparent 70%)'
              : 'radial-gradient(circle, rgba(255,85,0,0.15) 0%, rgba(168,85,247,0.08) 50%, transparent 70%)',
            pointerEvents: 'none', filter: 'blur(30px)'
          }} />

          {/* Left text block */}
          <div style={{ maxWidth: 660, zIndex: 2 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
              {/* Room active badge */}
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.3)',
                color: '#22c55e', fontSize: 11.5, fontWeight: 800,
                padding: '4px 12px', borderRadius: 20, letterSpacing: '0.4px'
              }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#22c55e', boxShadow: '0 0 6px #22c55e' }} />
                ROOM ACTIVE • {roomUsers.length} ONLINE
              </span>

              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 5,
                background: T.miniBadgeBg, border: `1px solid ${T.miniBadgeBorder}`,
                color: T.miniBadgeText, fontSize: 11.5, fontWeight: 600, padding: '4px 12px', borderRadius: 20
              }}>
                <ShieldCheck size={13} color="#22c55e" />
                <span>AES-256 E2EE Verified</span>
              </span>

              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 5,
                background: T.miniBadgeBg, border: `1px solid ${T.miniBadgeBorder}`,
                color: T.miniBadgeText, fontSize: 11.5, fontWeight: 600, padding: '4px 12px', borderRadius: 20
              }}>
                <Zap size={13} color="#eab308" />
                <span>0ms Sync Mesh</span>
              </span>
            </div>

            <h1 style={{
              fontSize: '34px', fontWeight: 900,
              fontFamily: 'Outfit, sans-serif',
              margin: '0 0 12px', lineHeight: 1.15,
              letterSpacing: '-0.5px', color: T.heroTitle,
              transition: 'color 0.35s ease'
            }}>
              Welcome to the{' '}
              <span style={{
                background: 'linear-gradient(135deg, #ff7733 0%, #ff5500 50%, #e04400 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                textShadow: 'none'
              }}>CYPR Lounge</span>{' '}Hub
            </h1>

            <p style={{
              fontSize: 14.5, color: T.heroDesc,
              margin: '0 0 20px', lineHeight: 1.6, maxWidth: 580,
              transition: 'color 0.35s ease'
            }}>
              Your centralized command deck for synchronized 4K co-watching, encrypted WhatsApp-style messaging, crystal clear WebRTC calls, and Groq 70B AI cinema intelligence.
            </p>

            {/* Member avatar strip */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', marginLeft: 4 }}>
                {roomUsers.slice(0, 5).map((user, idx) => (
                  <div
                    key={user.socketId || idx}
                    style={{
                      width: 32, height: 32, borderRadius: '50%',
                      background: user.avatar ? 'transparent' : 'linear-gradient(135deg, #ff5500, #9333ea)',
                      border: `2px solid ${T.avatarRing}`,
                      marginLeft: idx > 0 ? -8 : 0,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 12, fontWeight: 800, color: '#fff',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
                      overflow: 'hidden', transition: 'border-color 0.35s ease'
                    }}
                    title={user.name}
                  >
                    {user.avatar
                      ? <img src={user.avatar} alt={user.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      : user.name?.charAt(0)?.toUpperCase() || 'U'
                    }
                  </div>
                ))}
              </div>
              <span style={{ fontSize: 12, color: T.membersText, fontWeight: 600, transition: 'color 0.35s ease' }}>
                {roomUsers.length === 1
                  ? 'Solo Lounge (Share link with friends)'
                  : `${roomUsers.length} members connected in room`}
              </span>
            </div>
          </div>

          {/* Right mini theater-state card */}
          <div style={{
            minWidth: 280,
            background: T.rightCardBg,
            border: `1px solid ${T.rightCardBorder}`,
            borderRadius: 18, padding: 20,
            display: 'flex', flexDirection: 'column', gap: 14,
            boxShadow: T.rightCardShadow, zIndex: 2,
            transition: 'background 0.4s ease, border-color 0.35s ease'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: T.theaterLabel, textTransform: 'uppercase', letterSpacing: '0.5px', transition: 'color 0.35s ease' }}>
                Theater State
              </span>
              <span style={{
                fontSize: 11, fontWeight: 700,
                color: isMediaActive ? '#22c55e' : (L ? '#8a7060' : '#a1a1aa'),
                background: isMediaActive ? 'rgba(34,197,94,0.12)' : (L ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)'),
                padding: '2px 8px', borderRadius: 12,
                display: 'flex', alignItems: 'center', gap: 4,
                transition: 'all 0.35s ease'
              }}>
                {isMediaActive ? (
                  <>
                    <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#22c55e' }} />
                    {mediaState?.isPlaying ? 'PLAYING' : 'PAUSED'}
                  </>
                ) : 'IDLE / READY'}
              </span>
            </div>

            <div style={{
              fontSize: 13.5, fontWeight: 700, color: T.theaterTitle,
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 240,
              transition: 'color 0.35s ease'
            }}>
              {mediaState?.title && mediaState.title !== 'No movie selected' ? mediaState.title : 'No Media Playing'}
            </div>

            <button
              onClick={onOpenCinema}
              style={{
                background: L ? '#000000' : 'linear-gradient(135deg, #ff661a 0%, #ff5500 50%, #e04400 100%)',
                border: L ? '2px solid #000000' : 'none',
                color: '#fff',
                padding: '12px 20px', borderRadius: 999,
                fontSize: 13.5, fontWeight: 800, cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                boxShadow: L ? '0 6px 18px rgba(0,0,0,0.18)' : '0 8px 24px rgba(255,85,0,0.35)',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={e => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.boxShadow = L ? '0 10px 24px rgba(0,0,0,0.25)' : '0 12px 30px rgba(255,85,0,0.5)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.transform = '';
                e.currentTarget.style.boxShadow = L ? '0 6px 18px rgba(0,0,0,0.18)' : '0 8px 24px rgba(255,85,0,0.35)';
              }}
            >
              <Play size={15} fill="#fff" />
              <span>{isMediaActive ? 'Jump into Stream' : 'Launch Cinema Lounge'}</span>
            </button>
          </div>
        </div>

        {/* ══ FEATURE CARDS SECTION ══ */}
        <div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 20 }}>
            <h2 style={{
              fontSize: 18, fontWeight: 800, margin: 0,
              display: 'flex', alignItems: 'center', gap: 9, color: T.sectionTitle,
              transition: 'color 0.35s ease'
            }}>
              <Compass size={19} color="#ff661a" />
              <span>Lounge Facilities &amp; Command Hubs</span>
            </h2>
            <span style={{ fontSize: 12, color: T.sectionSub, transition: 'color 0.35s ease', paddingLeft: 28 }}>Select any station to enter</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 22 }}>

            {/* CARD 1: CINEMA */}
            <div
              onClick={onOpenCinema}
              onMouseEnter={() => setHoveredCard('cinema')}
              onMouseLeave={() => setHoveredCard(null)}
              style={{
                background: T.cardBgCinema(hoveredCard === 'cinema'),
                border: T.cardBorderCinema(hoveredCard === 'cinema'),
                borderRadius: 22, padding: '26px 28px',
                cursor: 'pointer',
                display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
                minHeight: 240,
                boxShadow: T.cardShadow('rgba(255,85,0)', hoveredCard === 'cinema'),
                transform: hoveredCard === 'cinema' ? 'translateY(-4px)' : 'none',
                transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
                position: 'relative', overflow: 'hidden'
              }}
            >
              <div style={{
                position: 'absolute', top: -30, right: -30, width: 140, height: 140,
                background: L
                  ? 'radial-gradient(circle, rgba(255,85,0,0.1) 0%, transparent 70%)'
                  : 'radial-gradient(circle, rgba(255,85,0,0.2) 0%, transparent 70%)',
                pointerEvents: 'none'
              }} />

              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
                  <div style={{
                    width: 50, height: 50, borderRadius: 15,
                    background: 'linear-gradient(135deg, #ff661a 0%, #b83200 100%)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: '#fff', boxShadow: '0 6px 18px rgba(255,85,0,0.45)'
                  }}>
                    <Film size={24} />
                  </div>
                  <span style={{
                    fontSize: 10.5, fontWeight: 800,
                    background: 'rgba(255,85,0,0.16)', border: '1px solid rgba(255,85,0,0.3)',
                    color: '#ff7733', padding: '4px 10px', borderRadius: 20,
                    letterSpacing: '0.5px', textTransform: 'uppercase'
                  }}>0ms Sync Stream</span>
                </div>

                <h3 style={{ fontSize: 20, fontWeight: 800, margin: '0 0 8px', color: T.cardTitle, letterSpacing: '-0.3px', transition: 'color 0.35s ease' }}>
                  Cinema Co-Watch Lounge
                </h3>
                <p style={{ fontSize: 13.5, color: T.cardDesc, margin: 0, lineHeight: 1.55, transition: 'color 0.35s ease' }}>
                  Synchronized 4K streaming player with YouTube, direct MP4, multiple servers, and in-sync timeline controls.
                </p>
              </div>

              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                marginTop: 22, paddingTop: 16, borderTop: `1px solid ${T.cardDivider}`,
                transition: 'border-color 0.35s ease'
              }}>
                <span style={{ fontSize: 13, fontWeight: 800, color: '#ff7733', display: 'flex', alignItems: 'center', gap: 7 }}>
                  Open Cinema Theater <ArrowRight size={15} />
                </span>
                <span style={{ fontSize: 11.5, color: T.cardSubText, fontWeight: 600, transition: 'color 0.35s ease' }}>Multi-Source 4K</span>
              </div>
            </div>

            {/* CARD 2: CHAT */}
            <div
              onClick={onOpenChat}
              onMouseEnter={() => setHoveredCard('chat')}
              onMouseLeave={() => setHoveredCard(null)}
              style={{
                background: T.cardBgChat(hoveredCard === 'chat'),
                border: T.cardBorderChat(hoveredCard === 'chat'),
                borderRadius: 22, padding: '26px 28px',
                cursor: 'pointer',
                display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
                minHeight: 240,
                boxShadow: T.cardShadow('rgba(34,197,94)', hoveredCard === 'chat'),
                transform: hoveredCard === 'chat' ? 'translateY(-4px)' : 'none',
                transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
                position: 'relative', overflow: 'hidden'
              }}
            >
              <div style={{
                position: 'absolute', top: -30, right: -30, width: 140, height: 140,
                background: L
                  ? 'radial-gradient(circle, rgba(34,197,94,0.1) 0%, transparent 70%)'
                  : 'radial-gradient(circle, rgba(34,197,94,0.18) 0%, transparent 70%)',
                pointerEvents: 'none'
              }} />

              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
                  <div style={{
                    width: 50, height: 50, borderRadius: 15,
                    background: 'linear-gradient(135deg, #22c55e 0%, #15803d 100%)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: '#fff', boxShadow: '0 6px 18px rgba(34,197,94,0.45)'
                  }}>
                    <MessageSquare size={24} />
                  </div>
                  <span style={{
                    fontSize: 10.5, fontWeight: 800,
                    background: 'rgba(34,197,94,0.16)', border: '1px solid rgba(34,197,94,0.3)',
                    color: '#22c55e', padding: '4px 10px', borderRadius: 20,
                    letterSpacing: '0.5px', textTransform: 'uppercase'
                  }}>WhatsApp E2EE</span>
                </div>

                <h3 style={{ fontSize: 20, fontWeight: 800, margin: '0 0 8px', color: T.cardTitle, letterSpacing: '-0.3px', transition: 'color 0.35s ease' }}>
                  Lounge &amp; Direct Chats
                </h3>
                <p style={{ fontSize: 13.5, color: T.cardDesc, margin: 0, lineHeight: 1.55, transition: 'color 0.35s ease' }}>
                  Real-time group lounge, 1-on-1 private encrypted direct messages, voice notes, stickers, and reactions.
                </p>
              </div>

              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                marginTop: 22, paddingTop: 16, borderTop: `1px solid ${T.cardDivider}`,
                transition: 'border-color 0.35s ease'
              }}>
                <span style={{ fontSize: 13, fontWeight: 800, color: '#22c55e', display: 'flex', alignItems: 'center', gap: 7 }}>
                  Open Lounge Messages <ArrowRight size={15} />
                </span>
                <span style={{ fontSize: 11.5, color: T.cardSubText, fontWeight: 600, transition: 'color 0.35s ease' }}>
                  {roomUsers.length} Online
                </span>
              </div>
            </div>

            {/* CARD 3: AI */}
            <div
              onClick={onOpenAI}
              onMouseEnter={() => setHoveredCard('ai')}
              onMouseLeave={() => setHoveredCard(null)}
              style={{
                background: T.cardBgAi(hoveredCard === 'ai'),
                border: T.cardBorderAi(hoveredCard === 'ai'),
                borderRadius: 22, padding: '26px 28px',
                cursor: 'pointer',
                display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
                minHeight: 240,
                boxShadow: T.cardShadow('rgba(168,85,247)', hoveredCard === 'ai'),
                transform: hoveredCard === 'ai' ? 'translateY(-4px)' : 'none',
                transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
                position: 'relative', overflow: 'hidden'
              }}
            >
              <div style={{
                position: 'absolute', top: -30, right: -30, width: 140, height: 140,
                background: L
                  ? 'radial-gradient(circle, rgba(168,85,247,0.1) 0%, transparent 70%)'
                  : 'radial-gradient(circle, rgba(168,85,247,0.2) 0%, transparent 70%)',
                pointerEvents: 'none'
              }} />

              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
                  <div style={{
                    width: 50, height: 50, borderRadius: 15,
                    background: 'linear-gradient(135deg, #a855f7 0%, #6b21a8 100%)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: '#fff', boxShadow: '0 6px 18px rgba(168,85,247,0.45)'
                  }}>
                    <Bot size={24} />
                  </div>
                  <span style={{
                    fontSize: 10.5, fontWeight: 800,
                    background: 'rgba(168,85,247,0.16)', border: '1px solid rgba(168,85,247,0.3)',
                    color: '#c084fc', padding: '4px 10px', borderRadius: 20,
                    letterSpacing: '0.5px', textTransform: 'uppercase'
                  }}>Groq 70B AI</span>
                </div>

                <h3 style={{ fontSize: 20, fontWeight: 800, margin: '0 0 8px', color: T.cardTitle, letterSpacing: '-0.3px', transition: 'color 0.35s ease' }}>
                  ViAM AI Cinema Genie
                </h3>
                <p style={{ fontSize: 13.5, color: T.cardDesc, margin: 0, lineHeight: 1.55, transition: 'color 0.35s ease' }}>
                  Ask ending explanations, movie plot trivia, neural search, and live movie recommendations with <code style={{ fontSize: 12, background: L ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.1)', padding: '1px 5px', borderRadius: 4 }}>/play &lt;movie&gt;</code>.
                </p>
              </div>

              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                marginTop: 22, paddingTop: 16, borderTop: `1px solid ${T.cardDivider}`,
                transition: 'border-color 0.35s ease'
              }}>
                <span style={{ fontSize: 13, fontWeight: 800, color: '#c084fc', display: 'flex', alignItems: 'center', gap: 7 }}>
                  Consult ViAM AI <ArrowRight size={15} />
                </span>
                <span style={{ fontSize: 11.5, color: T.cardSubText, fontWeight: 600, transition: 'color 0.35s ease' }}>Llama 3.3 70B</span>
              </div>
            </div>
          </div>
        </div>

        {/* ══ EXPANSION STATIONS ══ */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <h3 style={{
              fontSize: 16, fontWeight: 800, margin: 0,
              display: 'flex', alignItems: 'center', gap: 8, color: T.sectionTitle,
              transition: 'color 0.35s ease'
            }}>
              <Zap size={16} color="#eab308" />
              <span>Voice, Mesh &amp; Expansion Stations</span>
            </h3>
            <span style={{ fontSize: 11.5, color: T.sectionSub, transition: 'color 0.35s ease' }}>Modular suites for your lounge</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 16 }}>

            {/* Station: HD Call */}
            <div
              onClick={() => onOpenCall(true)}
              style={{
                background: T.stationBg,
                border: `1px solid ${T.stationBorder}`,
                borderRadius: 18, padding: '18px 20px',
                cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: 16,
                transition: 'all 0.2s ease',
                backdropFilter: 'blur(12px)'
              }}
              onMouseEnter={e => {
                e.currentTarget.style.borderColor = '#38bdf8';
                e.currentTarget.style.background = L ? 'rgba(56,189,248,0.08)' : 'rgba(56,189,248,0.1)';
                e.currentTarget.style.transform = 'translateY(-2px)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.borderColor = T.stationBorder;
                e.currentTarget.style.background = T.stationBg;
                e.currentTarget.style.transform = '';
              }}
            >
              <div style={{
                width: 44, height: 44, borderRadius: 13,
                background: 'linear-gradient(135deg, #0284c7, #0369a1)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#fff', boxShadow: '0 4px 12px rgba(2,132,199,0.35)'
              }}>
                <Video size={21} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14.5, fontWeight: 800, color: T.stationTitle, transition: 'color 0.35s ease' }}>WebRTC HD Call</div>
                <div style={{ fontSize: 12, color: T.stationDesc, marginTop: 2, transition: 'color 0.35s ease' }}>Direct peer-to-peer video &amp; audio</div>
              </div>
              <ChevronRight size={17} color={L ? '#8a7060' : '#64748b'} />
            </div>

            {/* Station: Audio Lounge */}
            <div style={{
              background: L ? 'rgba(255,255,255,0.65)' : 'rgba(17,20,30,0.45)',
              border: `1px solid ${L ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.06)'}`,
              borderRadius: 18, padding: '18px 20px',
              display: 'flex', alignItems: 'center', gap: 16,
              backdropFilter: 'blur(12px)',
              transition: 'background 0.4s ease, border-color 0.35s ease'
            }}>
              <div style={{
                width: 44, height: 44, borderRadius: 13,
                background: 'linear-gradient(135deg, #10b981, #047857)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#fff', boxShadow: '0 4px 12px rgba(16,185,129,0.25)'
              }}>
                <Music size={21} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 14.5, fontWeight: 800, color: T.stationTitle, transition: 'color 0.35s ease' }}>Audio Lounge</span>
                  <span style={{ fontSize: 9.5, fontWeight: 800, background: 'rgba(16,185,129,0.2)', color: '#10b981', padding: '1px 6px', borderRadius: 4 }}>BETA</span>
                </div>
                <div style={{ fontSize: 12, color: T.stationDesc, marginTop: 2, transition: 'color 0.35s ease' }}>Synchronized music &amp; lo-fi stations</div>
              </div>
            </div>

            {/* Station: Arcade */}
            <div style={{
              background: L ? 'rgba(255,255,255,0.65)' : 'rgba(17,20,30,0.45)',
              border: `1px solid ${L ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.06)'}`,
              borderRadius: 18, padding: '18px 20px',
              display: 'flex', alignItems: 'center', gap: 16,
              backdropFilter: 'blur(12px)',
              transition: 'background 0.4s ease, border-color 0.35s ease'
            }}>
              <div style={{
                width: 44, height: 44, borderRadius: 13,
                background: 'linear-gradient(135deg, #f59e0b, #b45309)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#fff', boxShadow: '0 4px 12px rgba(245,158,11,0.25)'
              }}>
                <Gamepad2 size={21} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 14.5, fontWeight: 800, color: T.stationTitle, transition: 'color 0.35s ease' }}>Couple Arcade</span>
                  <span style={{ fontSize: 9.5, fontWeight: 800, background: 'rgba(245,158,11,0.2)', color: '#f59e0b', padding: '1px 6px', borderRadius: 4 }}>SOON</span>
                </div>
                <div style={{ fontSize: 12, color: T.stationDesc, marginTop: 2, transition: 'color 0.35s ease' }}>Cinema trivia &amp; co-op guessing games</div>
              </div>
            </div>

            {/* Station: Memory Vault */}
            <div style={{
              background: L ? 'rgba(255,255,255,0.65)' : 'rgba(17,20,30,0.45)',
              border: `1px solid ${L ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.06)'}`,
              borderRadius: 18, padding: '18px 20px',
              display: 'flex', alignItems: 'center', gap: 16,
              backdropFilter: 'blur(12px)',
              transition: 'background 0.4s ease, border-color 0.35s ease'
            }}>
              <div style={{
                width: 44, height: 44, borderRadius: 13,
                background: 'linear-gradient(135deg, #ec4899, #be185d)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#fff', boxShadow: '0 4px 12px rgba(236,72,153,0.25)'
              }}>
                <Image size={21} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 14.5, fontWeight: 800, color: T.stationTitle, transition: 'color 0.35s ease' }}>Memory Vault</span>
                  <span style={{ fontSize: 9.5, fontWeight: 800, background: 'rgba(236,72,153,0.2)', color: '#ec4899', padding: '1px 6px', borderRadius: 4 }}>SOON</span>
                </div>
                <div style={{ fontSize: 12, color: T.stationDesc, marginTop: 2, transition: 'color 0.35s ease' }}>Private encrypted photos &amp; timeline</div>
              </div>
            </div>

          </div>
        </div>

        {/* ══ LUXURY RESPONSIVE FOOTER ══ */}
        <footer style={{
          marginTop: 20,
          paddingTop: 30,
          borderTop: `1px solid ${L ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)'}`,
          display: 'flex',
          flexDirection: 'column',
          gap: 20
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 16
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <img src="/viam_logo.png" alt="CYPR ViAM" style={{ height: 28, width: 'auto', objectFit: 'contain' }} />
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, color: L ? '#000000' : '#ffffff', letterSpacing: '-0.3px' }}>
                  CYPR ViAM Cinema Lounge
                </div>
                <div style={{ fontSize: 11.5, color: L ? '#64748b' : '#a1a1aa' }}>
                  Synchronized 4K streaming &amp; private encrypted communication deck
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 5,
                fontSize: 11, fontWeight: 700,
                color: '#22c55e', background: 'rgba(34,197,94,0.1)',
                padding: '4px 10px', borderRadius: 20, border: '1px solid rgba(34,197,94,0.25)'
              }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#22c55e', boxShadow: '0 0 6px #22c55e' }} />
                Sync Engine Online
              </span>
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 5,
                fontSize: 11, fontWeight: 700,
                color: '#a855f7', background: 'rgba(168,85,247,0.1)',
                padding: '4px 10px', borderRadius: 20, border: '1px solid rgba(168,85,247,0.25)'
              }}>
                Groq 70B AI Active
              </span>
            </div>
          </div>

          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            fontSize: 12,
            color: L ? '#64748b' : '#71717a',
            paddingBottom: '16px'
          }}>
            <div>&copy; {new Date().getFullYear()} CYPR ViAM. All rights reserved.</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <button
                type="button"
                onClick={onOpenCinema}
                style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: 'inherit', fontWeight: 600, padding: 0 }}
              >
                Cinema
              </button>
              <button
                type="button"
                onClick={onOpenChat}
                style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: 'inherit', fontWeight: 600, padding: 0 }}
              >
                Lounge
              </button>
              <button
                type="button"
                onClick={onOpenAI}
                style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: 'inherit', fontWeight: 600, padding: 0 }}
              >
                ViAM AI
              </button>
              {onOpenRooms && (
                <button
                  type="button"
                  onClick={onOpenRooms}
                  style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: 'inherit', fontWeight: 600, padding: 0 }}
                >
                  Rooms
                </button>
              )}
            </div>
          </div>
        </footer>

      </main>
    </div>
  );
}
