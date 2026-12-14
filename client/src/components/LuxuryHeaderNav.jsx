import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, Moon, Sun, Sparkles } from 'lucide-react';
import HeaderProfileMenu from './HeaderProfileMenu';
import { parseVoiceCommand } from '../utils/speechParser';
import { getT } from '../utils/themeTokens';

// --- Bespoke Top-Notch SVGs Matching the Desired Design ---

// Cinema / Movies: User uploaded Movies & TV Clapperboard SVG
export const CinemaNavIcon = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      fill={color}
      fillRule="nonzero"
      d="M19.7286477,3.91709009 L19.7796475,4.07673953 L20.3309222,5.99926292 C20.4355805,6.36424991 20.2508505,6.74366136 19.9126449,6.89230405 L19.8167039,6.92693721 L9.08979429,10.0020329 L20.2488588,10.0029698 C20.6285546,10.0029698 20.9423498,10.2851237 20.9920122,10.6511993 L20.9988588,10.7529698 L20.9988588,19.2509821 C20.9988588,20.713514 19.8571542,21.9093864 18.4163811,21.9959633 L18.2488588,22.0009821 L5.75,22.0009821 C4.28746816,22.0009821 3.09159572,20.8592775 3.00501879,19.4185045 L3,19.2509821 L2.99979429,10.8590329 L2.47803395,9.03789737 C2.07490554,7.63202154 2.84275532,6.16777873 4.20385145,5.68742476 L4.36350088,5.63642498 L16.3781751,2.19127259 C17.7840509,1.78814418 19.2482937,2.55599396 19.7286477,3.91709009 Z M19.498,11.502 L4.5,11.502 L4.5,19.2509821 C4.5,19.8550436 4.92847749,20.3590287 5.4980814,20.4755866 L5.62219476,20.4945285 L5.75,20.5009821 L18.2488588,20.5009821 C18.8960675,20.5009821 19.4283927,20.0091075 19.4924052,19.3787874 L19.4988588,19.2509821 L19.498,11.502 Z M6.27268011,6.6494258 L4.77695691,7.07831752 C4.15481999,7.25671241 3.7786565,7.8762725 3.89085867,8.49982068 L3.91988247,8.62445396 L4.26421826,9.82529556 L4.55930489,9.74043653 L6.27268011,6.6494258 Z M11.029003,5.28557216 L8.31151617,6.06479896 L6.59814094,9.15580969 L9.31562776,8.37658289 L11.029003,5.28557216 Z M15.7862871,3.92144289 L13.0688003,4.70066969 L11.3554251,7.79168042 L14.0719506,7.01272925 L15.7862871,3.92144289 Z M17.6334765,3.68788446 L16.1127092,6.42755115 L18.6812212,5.6912865 L18.3377549,4.49019556 C18.2305941,4.11648136 17.96425,3.83153666 17.6334765,3.68788446 Z"
    />
  </svg>
);

// Lounge Chat: User uploaded dual comment bubbles SVG
export const LoungeChatNavIcon = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      fill={color}
      d="M10.968 18.769C15.495 18.107 19 14.434 19 9.938a8.49 8.49 0 0 0-.216-1.912C20.718 9.178 22 11.188 22 13.475a6.1 6.1 0 0 1-1.113 3.506c.06.949.396 1.781 1.01 2.497a.43.43 0 0 1-.36.71c-1.367-.111-2.485-.426-3.354-.945A7.434 7.434 0 0 1 15 19.95a7.36 7.36 0 0 1-4.032-1.181z"
    />
    <path
      fill={color}
      d="M7.625 16.657c.6.142 1.228.218 1.875.218 4.142 0 7.5-3.106 7.5-6.938C17 6.107 13.642 3 9.5 3 5.358 3 2 6.106 2 9.938c0 1.946.866 3.705 2.262 4.965a4.406 4.406 0 0 1-1.045 2.29.46.46 0 0 0 .386.76c1.7-.138 3.041-.57 4.022-1.296z"
    />
  </svg>
);

// VIAM AI: 4-pointed radiant sparkle diamond star
export const ViamAiNavIcon = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z" />
  </svg>
);

// Rooms: Multi-user group silhouette
export const RoomsNavIcon = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

// Voice AI: Sleek studio microphone
export const VoiceAiNavIcon = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
    <line x1="12" y1="19" x2="12" y2="22" />
  </svg>
);

// Home: Minimal architectural roof/portal
export const HomeNavIcon = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 9.5L12 3l9 6.5V20a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </svg>
);

// Profile: User uploaded Profile Silhouette SVG
export const ProfileNavIcon = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      fill={color}
      fillRule="evenodd"
      clipRule="evenodd"
      d="M16.5 7.063C16.5 10.258 14.57 13 12 13c-2.572 0-4.5-2.742-4.5-5.938C7.5 3.868 9.16 2 12 2s4.5 1.867 4.5 5.063zM4.102 20.142C4.487 20.6 6.145 22 12 22c5.855 0 7.512-1.4 7.898-1.857a.416.416 0 0 0 .09-.317C19.9 18.944 19.106 15 12 15s-7.9 3.944-7.989 4.826a.416.416 0 0 0 .091.317z"
    />
  </svg>
);

/**
 * LuxuryHeaderNav
 * Renders the top navigation items stacked vertically: Icon on TOP, Label on BOTTOM.
 * Includes active orange glow, active bottom underline indicator, Voice AI speech assistant,
 * vertical divider, and user profile chip.
 */
export default function LuxuryHeaderNav({
  activePage = 'cinema',
  onNavigate,
  onOpenHome,
  onOpenCinema,
  onOpenChat,
  onOpenAI,
  onOpenRooms,
  onOpenProfile,
  currentUser,
  onLeave,
  onGlobalVoiceAction,
  theme = 'dark',
  onToggleTheme,
  unreadChatCount = 0,
  minimal = true
}) {
  const isDark = theme !== 'light';
  const T = getT(theme);

  // Voice AI speech state
  const [isListening, setIsListening] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState('');
  const recognitionRef = useRef(null);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      const text = event.results[0][0].transcript;
      if (text) {
        handleVoiceCommand(text);
      }
    };

    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
  }, []);

  const handleVoiceCommand = (text) => {
    const lower = text.toLowerCase();
    setVoiceFeedback(`"${text}"`);

    if (lower.includes('home')) {
      onOpenHome?.() || onNavigate?.('home');
    } else if (lower.includes('cinema') || lower.includes('movie')) {
      onOpenCinema?.() || onNavigate?.('cinema');
    } else if (lower.includes('chat') || lower.includes('message')) {
      onOpenChat?.() || onNavigate?.('chat');
    } else if (lower.includes('ai') || lower.includes('viam')) {
      onOpenAI?.() || onNavigate?.('ai');
    } else if (lower.includes('room')) {
      onOpenRooms?.() || onNavigate?.('rooms');
    } else if (onGlobalVoiceAction) {
      onGlobalVoiceAction(text);
    }

    setTimeout(() => setVoiceFeedback(''), 4000);
  };

  const toggleVoiceAssistant = () => {
    if (!recognitionRef.current) {
      alert('Speech Recognition is not supported in this browser. Please use Chrome or Edge.');
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      setVoiceFeedback('Listening... Speak now');
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch (err) {
        console.error('Speech recognition error:', err);
      }
    }
  };

  // ═══════════════════════════════════════════════════════════════════════
  // MINIMAL HEADER MODE: Voice AI + Theme Toggle + Profile Chip (Clean & Minimal)
  // ═══════════════════════════════════════════════════════════════════════
  if (minimal) {
    return (
      <nav
        className="luxury-header-nav minimal-mode"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          position: 'relative'
        }}
        aria-label="Cinema Lounge Minimal Header"
      >
        {/* Sleek Minimal Voice AI Assistant Button (Matching circular glass style) */}
        <button
          onClick={toggleVoiceAssistant}
          className="luxury-minimal-voice-btn"
          style={{
            width: 34,
            height: 34,
            borderRadius: '50%',
            background: isListening
              ? 'rgba(239, 68, 68, 0.22)'
              : (isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.04)'),
            border: isListening
              ? '1px solid rgba(239, 68, 68, 0.65)'
              : (isDark ? '1px solid rgba(255, 255, 255, 0.12)' : '1px solid rgba(0, 0, 0, 0.1)'),
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
            boxShadow: isListening ? '0 0 16px rgba(239, 68, 68, 0.45)' : 'none'
          }}
          title={isListening ? 'Listening... Speak now' : 'Voice AI Assistant (Click to talk)'}
        >
          <VoiceAiNavIcon
            size={16}
            color={isListening ? '#ef4444' : (isDark ? 'rgba(239, 234, 225, 0.85)' : '#1C2317')}
          />
        </button>

        {/* Floating Voice AI feedback toast */}
        {voiceFeedback && (
          <div
            style={{
              position: 'absolute',
              top: '44px',
              right: '90px',
              background: isDark ? 'rgba(15, 20, 14, 0.95)' : '#FFFFFF',
              border: `1px solid ${isDark ? 'var(--tint)' : 'rgba(92, 107, 74, 0.25)'}`,
              borderRadius: '12px',
              padding: '6px 14px',
              whiteSpace: 'nowrap',
              color: isDark ? '#EFEAE1' : '#1C2317',
              fontSize: '11.5px',
              fontWeight: 700,
              zIndex: 9999,
              boxShadow: '0 8px 30px rgba(0,0,0,0.6)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Sparkles size={13} color="#F97316" />
            <span>{voiceFeedback}</span>
          </div>
        )}



        {/* Profile Menu with Avatar, Name, and Chevron Down */}
        <HeaderProfileMenu
          userAccount={currentUser}
          onOpenProfile={onOpenProfile}
          onOpenHistory={onOpenProfile}
          onOpenRooms={onOpenRooms}
          onLogout={onLeave}
          theme={theme}
        />
      </nav>
    );
  }

  // Navigation Items definitions
  const navItems = [
    {
      id: 'cinema',
      label: 'Cinema',
      icon: CinemaNavIcon,
      onClick: () => (onOpenCinema ? onOpenCinema() : onNavigate?.('cinema')),
      badge: 0
    },
    {
      id: 'chat',
      label: 'Lounge Chat',
      icon: LoungeChatNavIcon,
      onClick: () => (onOpenChat ? onOpenChat() : onNavigate?.('chat')),
      badge: unreadChatCount
    },
    {
      id: 'ai',
      label: 'VIAM AI',
      icon: ViamAiNavIcon,
      onClick: () => (onOpenAI ? onOpenAI() : onNavigate?.('ai')),
      badge: 0
    },
    {
      id: 'rooms',
      label: 'Rooms',
      icon: RoomsNavIcon,
      onClick: () => (onOpenRooms ? onOpenRooms() : onNavigate?.('rooms')),
      badge: 0
    }
  ];

  if (minimal) {
    return (
      <nav
        className="luxury-header-nav minimal-mode"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          position: 'relative'
        }}
        aria-label="Cinema Lounge Minimal Navigation"
      >
        {/* Voice AI Assistant Button (Compact circular glass pill) */}
        <button
          onClick={toggleVoiceAssistant}
          className="luxury-minimal-voice-btn"
          style={{
            height: '36px',
            padding: '0 12px',
            borderRadius: '20px',
            background: isListening
              ? 'rgba(239, 68, 68, 0.2)'
              : (isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.05)'),
            border: isListening
              ? '1.5px solid #ef4444'
              : (isDark ? '1px solid var(--tint)' : '1px solid rgba(92, 107, 74, 0.22)'),
            color: isListening ? '#ef4444' : (isDark ? '#EFEAE1' : '#1C2317'),
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '7px',
            fontSize: '12px',
            fontWeight: 700,
            transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
            boxShadow: isListening ? '0 0 16px rgba(239, 68, 68, 0.5)' : 'none'
          }}
          title={isListening ? 'Listening... click to stop' : 'Click to talk to ViAM Voice AI'}
        >
          <VoiceAiNavIcon size={16} color={isListening ? '#ef4444' : '#F97316'} />
          <span>{isListening ? 'Listening...' : 'Voice AI'}</span>
          {isListening && (
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                background: '#ef4444',
                animation: 'cyprPulse 1.2s infinite'
              }}
            />
          )}
        </button>

        {/* Voice Feedback Tooltip */}
        {voiceFeedback && (
          <div
            style={{
              position: 'absolute',
              top: '46px',
              right: '120px',
              background: isDark ? 'rgba(15, 20, 14, 0.95)' : '#FFFFFF',
              border: `1px solid ${isDark ? 'var(--tint)' : 'rgba(92, 107, 74, 0.25)'}`,
              borderRadius: '12px',
              padding: '6px 14px',
              whiteSpace: 'nowrap',
              color: isDark ? '#EFEAE1' : '#1C2317',
              fontSize: '12px',
              fontWeight: 700,
              zIndex: 9999,
              boxShadow: '0 8px 30px rgba(0,0,0,0.6)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Sparkles size={13} color="#F97316" />
            <span>{voiceFeedback}</span>
          </div>
        )}

        {/* Vertical Divider */}
        <div
          style={{
            width: '1px',
            height: '24px',
            background: isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(0, 0, 0, 0.12)'
          }}
        />

        {/* User Profile Menu Chip */}
        <HeaderProfileMenu
          userAccount={currentUser}
          onOpenProfile={onOpenProfile}
          onOpenHistory={onOpenProfile}
          onOpenRooms={onOpenRooms}
          onLogout={onLeave}
          theme={theme}
        />


      </nav>
    );
  }

  return (
    <nav
      className="luxury-header-nav"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '4px',
        position: 'relative'
      }}
      aria-label="Cinema Lounge Navigation"
    >
      {/* Optional Home portal if not on home */}
      {onOpenHome && (
        <button
          onClick={onOpenHome}
          className="luxury-nav-tab"
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '4px 10px 6px',
            position: 'relative',
            transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
            minWidth: '52px'
          }}
          title="Return to Home Hub"
        >
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 12,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: activePage === 'home'
                ? (isDark ? 'radial-gradient(circle, rgba(234, 88, 12, 0.28) 0%, var(--tint) 100%)' : 'var(--tint)')
                : 'transparent',
              boxShadow: activePage === 'home'
                ? (isDark ? '0 0 16px rgba(234, 88, 12, 0.35)' : '0 2px 8px var(--tint)')
                : 'none',
              border: activePage === 'home'
                ? (isDark ? '1px solid rgba(234, 88, 12, 0.4)' : '1px solid var(--tint)')
                : '1px solid transparent',
              transition: 'all 0.2s ease'
            }}
          >
            <HomeNavIcon
              size={19}
              color={activePage === 'home'
                ? '#F97316'
                : (isDark ? 'rgba(239, 234, 225, 0.72)' : 'rgba(28, 35, 23, 0.72)')}
            />
          </div>
          <span
            style={{
              fontSize: '11px',
              fontWeight: activePage === 'home' ? 700 : 500,
              color: activePage === 'home'
                ? '#F97316'
                : (isDark ? 'rgba(239, 234, 225, 0.68)' : 'rgba(28, 35, 23, 0.68)'),
              marginTop: '3px',
              letterSpacing: '0.01em',
              transition: 'color 0.15s ease'
            }}
          >
            Home
          </span>
          {activePage === 'home' && (
            <div
              style={{
                position: 'absolute',
                bottom: 0,
                left: '50%',
                transform: 'translateX(-50%)',
                width: '28px',
                height: '2.5px',
                borderRadius: '3px',
                background: 'linear-gradient(90deg, #F97316, var(--fg))',
                boxShadow: '0 0 8px rgba(249, 115, 22, 0.85)'
              }}
            />
          )}
        </button>
      )}

      {/* Primary Stacked Nav Items (Cinema, Lounge Chat, VIAM AI, Rooms) */}
      {navItems.map((item) => {
        const isActive = activePage === item.id;
        const IconComponent = item.icon;

        return (
          <button
            key={item.id}
            onClick={item.onClick}
            className={`luxury-nav-tab ${isActive ? 'active' : ''}`}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '4px 12px 6px',
              position: 'relative',
              transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
              minWidth: '60px'
            }}
            title={item.label}
          >
            {/* Top Icon with Active Ambient Halo / Hover State */}
            <div
              className="luxury-nav-icon-container"
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                background: isActive
                  ? (isDark
                    ? 'radial-gradient(circle, rgba(234, 88, 12, 0.32) 0%, var(--tint) 100%)'
                    : 'var(--tint)')
                  : 'transparent',
                boxShadow: isActive
                  ? (isDark ? '0 0 18px rgba(234, 88, 12, 0.4)' : '0 2px 10px var(--tint)')
                  : 'none',
                border: isActive
                  ? (isDark ? '1px solid rgba(234, 88, 12, 0.45)' : '1px solid var(--tint)')
                  : '1px solid transparent',
                transition: 'all 0.2s ease'
              }}
            >
              <IconComponent
                size={20}
                color={isActive
                  ? '#F97316'
                  : (isDark ? 'rgba(239, 234, 225, 0.72)' : 'rgba(28, 35, 23, 0.72)')}
              />

              {/* Unread Message Counter Badge */}
              {item.badge > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: -2,
                    right: -2,
                    background: '#22c55e',
                    color: '#fff',
                    fontSize: '9.5px',
                    fontWeight: 800,
                    padding: '1px 5px',
                    borderRadius: '10px',
                    boxShadow: '0 0 8px rgba(34, 197, 94, 0.7)'
                  }}
                >
                  {item.badge}
                </span>
              )}
            </div>

            {/* Bottom Text Label */}
            <span
              className="luxury-nav-label"
              style={{
                fontSize: '11px',
                fontWeight: isActive ? 700 : 500,
                color: isActive
                  ? '#F97316'
                  : (isDark ? 'rgba(239, 234, 225, 0.68)' : 'rgba(28, 35, 23, 0.68)'),
                marginTop: '3px',
                letterSpacing: '0.01em',
                whiteSpace: 'nowrap',
                transition: 'color 0.15s ease'
              }}
            >
              {item.label}
            </span>

            {/* Glowing Active Underline Indicator Bar */}
            {isActive && (
              <div
                style={{
                  position: 'absolute',
                  bottom: 0,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  width: '30px',
                  height: '2.5px',
                  borderRadius: '3px',
                  background: 'linear-gradient(90deg, #F97316, var(--fg))',
                  boxShadow: '0 0 10px rgba(249, 115, 22, 0.9)'
                }}
              />
            )}
          </button>
        );
      })}

      {/* Voice AI Stacked Item */}
      <button
        onClick={toggleVoiceAssistant}
        className="luxury-nav-tab"
        style={{
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '4px 12px 6px',
          position: 'relative',
          transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
          minWidth: '60px'
        }}
        title="Voice AI Assistant (Click to talk)"
      >
        <div
          className="luxury-nav-icon-container"
          style={{
            width: 36,
            height: 36,
            borderRadius: 12,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: isListening
              ? 'rgba(239, 68, 68, 0.22)'
              : 'transparent',
            boxShadow: isListening
              ? '0 0 20px rgba(239, 68, 68, 0.6)'
              : 'none',
            border: isListening
              ? '1px solid rgba(239, 68, 68, 0.6)'
              : '1px solid transparent',
            transition: 'all 0.2s ease',
            animation: isListening ? 'pulse 1.2s infinite' : 'none'
          }}
        >
          <VoiceAiNavIcon
            size={20}
            color={isListening
              ? '#ef4444'
              : (isDark ? 'rgba(239, 234, 225, 0.72)' : 'rgba(28, 35, 23, 0.72)')}
          />
        </div>
        <span
          className="luxury-nav-label"
          style={{
            fontSize: '11px',
            fontWeight: isListening ? 700 : 500,
            color: isListening
              ? '#ef4444'
              : (isDark ? 'rgba(239, 234, 225, 0.68)' : 'rgba(28, 35, 23, 0.68)'),
            marginTop: '3px',
            letterSpacing: '0.01em',
            whiteSpace: 'nowrap'
          }}
        >
          {isListening ? 'Listening...' : 'Voice AI'}
        </span>
      </button>

      {/* Floating Feedback Notification for Voice AI */}
      {voiceFeedback && (
        <div
          style={{
            position: 'absolute',
            top: '48px',
            right: '120px',
            background: isDark ? 'rgba(15, 20, 14, 0.95)' : '#FFFFFF',
            border: `1px solid ${isDark ? 'var(--tint)' : 'rgba(92, 107, 74, 0.25)'}`,
            borderRadius: '12px',
            padding: '7px 14px',
            whiteSpace: 'nowrap',
            color: isDark ? '#EFEAE1' : '#1C2317',
            fontSize: '12px',
            fontWeight: 700,
            zIndex: 9999,
            boxShadow: '0 8px 30px rgba(0,0,0,0.6)',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <Sparkles size={13} color="#F97316" />
          <span>{voiceFeedback}</span>
        </div>
      )}

      {/* Vertical Sleek Separator Line */}
      <div
        style={{
          width: '1px',
          height: '28px',
          background: isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(0, 0, 0, 0.14)',
          margin: '0 6px'
        }}
      />

      {/* Profile Menu with Avatar, Name, and Chevron Down */}
      <HeaderProfileMenu
        userAccount={currentUser}
        onOpenProfile={onOpenProfile}
        onOpenHistory={onOpenProfile}
        onOpenRooms={onOpenRooms}
        onLogout={onLeave}
        theme={theme}
      />

      {/* Theme Sun/Moon Toggle */}

    </nav>
  );
}
