/**
 * CYPR ViAM — Centralized Theme Token Utility
 * Palette: Authentic Plenty of Fish (POF.com)
 * Warm Blush Cream (#FFEFEA), Signature Coral Peach (#FFA18A), Contrast Black (#000000)
 */

export function getT(theme = 'light') {
  const L = theme === 'light';

  return {
    // ── Is Light ──
    isLight: L,
    theme: L ? 'light' : 'dark',

    // ── PAGE BACKGROUNDS ──
    pageBg: L ? '#FFEFEA' : '#0E0B0A',
    pageColor: L ? '#000000' : '#FFFFFF',
    pageRadials: L
      ? `radial-gradient(circle at 18% 28%, rgba(255, 240, 235, 0.85) 0%, transparent 45%),
         radial-gradient(circle at 82% 22%, rgba(255, 161, 138, 0.35) 0%, transparent 45%),
         radial-gradient(circle at 50% 85%, rgba(255, 245, 240, 0.65) 0%, transparent 50%)`
      : `radial-gradient(1100px 550px at 50% -40px, rgba(255, 161, 138, 0.18) 0%, rgba(255, 85, 0, 0.06) 45%, transparent 80%),
         radial-gradient(circle at 85% 25%, rgba(255, 161, 138, 0.12) 0%, transparent 45%),
         radial-gradient(circle at 15% 75%, rgba(255, 127, 102, 0.1) 0%, transparent 50%)`,

    // ── BRAND & POF SIGNATURE ACCENTS ──
    accentPrimary: '#FFA18A',
    accentPeach: '#FFA18A',
    accentBlush: '#FFEFEA',
    accentCoral: '#FF7F66',
    accentSecondary: L ? '#000000' : '#FFA18A',
    accentViolet: '#FFA18A',
    accentCyan: '#FFA18A',
    accentRose: '#FFA18A',
    accentRoseGlow: 'rgba(255, 161, 138, 0.45)',
    accentWine: L ? '#000000' : '#140E0D',
    accentBlushBorder: L ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 161, 138, 0.3)',

    // ── SURFACES ──
    // ── SURFACES ──
    surface1: L ? 'rgba(255, 255, 255, 0.95)' : 'rgba(24, 16, 14, 0.95)',          // Header / Top Bar
    surface2: L ? '#FFFFFF' : 'rgba(30, 20, 18, 0.92)',          // Primary Cards
    surface3: L ? '#FFEFEA' : 'rgba(40, 26, 23, 0.85)',          // Secondary Tiles / Bento
    surface4: L ? 'rgba(255, 239, 234, 0.75)' : 'rgba(20, 14, 12, 0.65)',
    surfaceHero: L
      ? 'linear-gradient(135deg, #FFFFFF 0%, #FFEFEA 100%)'
      : 'linear-gradient(135deg, rgba(32, 20, 18, 0.95) 0%, rgba(14, 10, 9, 0.98) 100%)',
    surfaceModal: L ? '#FFFFFF' : '#160F0E',
    surfaceSidebar: L ? '#FFFFFF' : '#120D0C',
    surfaceInput: L ? '#FFFFFF' : 'rgba(36, 24, 21, 0.85)',
    surfaceRightCard: L ? '#FFFFFF' : 'rgba(26, 17, 15, 0.92)',

    // ── BORDERS ──
    border: L ? '1.5px solid #000000' : '1px solid rgba(255, 161, 138, 0.25)',
    border1: L ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 161, 138, 0.18)',
    border2: L ? '#000000' : 'rgba(255, 161, 138, 0.35)',
    border3: L ? '#000000' : '#FFA18A',
    border4: L ? '#FFA18A' : '#FFA18A',
    borderInput: L ? '#000000' : 'rgba(255, 161, 138, 0.3)',
    borderDivider: L ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 161, 138, 0.15)',
    glassBorder: L ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 161, 138, 0.25)',
    glassBorderHover: L ? '#000000' : '#FFA18A',

    // ── TEXT ──
    textPrimary: L ? '#000000' : '#FFFFFF',
    textSecondary: L ? '#1F1F1F' : '#F5D0C5',
    textMuted1: L ? '#333333' : '#C7A89F',   // Body / description
    textMuted2: L ? '#555555' : '#A88981',   // Labels
    textMuted3: L ? '#777777' : '#8A6D66',   // Faint / subtitles
    textMuted4: L ? '#555555' : '#A88981',

    // ── HEADER ──
    headerBg: L ? 'rgba(255, 255, 255, 0.92)' : 'rgba(18, 12, 11, 0.95)',
    headerBorder: L ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 161, 138, 0.22)',

    // ── PILL / NAV BUTTONS ──
    pillBg: L ? '#FFFFFF' : 'rgba(255, 161, 138, 0.12)',
    pillBorder: L ? '1.5px solid #000000' : '1px solid rgba(255, 161, 138, 0.25)',
    pillText: L ? '#000000' : '#FFA18A',

    // ── INPUTS ──
    inputBg: L ? '#FFFFFF' : 'rgba(34, 23, 20, 0.85)',
    inputBorder: L ? '1.5px solid #000000' : '1.5px solid rgba(255, 161, 138, 0.3)',
    inputText: L ? '#000000' : '#FFFFFF',
    inputPlaceholder: L ? '#777777' : '#8A6D66',

    // ── MESSAGE BUBBLES ──
    bubbleOwnBg: '#000000',
    bubbleOwnBorder: '#000000',
    bubbleOwnText: '#FFFFFF',
    bubbleOtherBg: L ? '#FFFFFF' : 'rgba(38, 26, 23, 0.9)',
    bubbleOtherBorder: L ? '1.5px solid #000000' : '1px solid rgba(255, 161, 138, 0.25)',
    bubbleOtherText: L ? '#000000' : '#FFFFFF',

    // ── AVATAR ──
    avatarRing: '#FFA18A',

    // ── CHAT PAGE SPECIFICS ──
    chatBg: L ? '#FFEFEA' : '#0E0B0A',
    chatSidebarBg: L ? '#FFFFFF' : 'rgba(18, 12, 11, 0.98)',
    chatHeaderBg: L ? 'rgba(255, 255, 255, 0.92)' : 'rgba(24, 16, 14, 0.95)',
    chatSearchBg: L ? '#FFEFEA' : 'rgba(34, 23, 20, 0.75)',
    chatSearchInputBg: L ? '#FFFFFF' : 'rgba(40, 27, 24, 0.85)',
    chatFooterBg: L ? '#FFFFFF' : 'rgba(20, 14, 12, 0.95)',
    chatActiveItemBg: L ? '#FFEFEA' : 'rgba(255, 161, 138, 0.18)',
    chatHoverItemBg: L ? 'rgba(255, 161, 138, 0.12)' : 'rgba(255, 161, 138, 0.08)',
    chatCardBorder: L ? '1.5px solid #000000' : '1px solid rgba(255, 161, 138, 0.2)',
    chatSubtext: L ? '#555555' : '#A88981',
    chatInputOuterBg: L ? '#FFFFFF' : 'rgba(18, 12, 11, 0.95)',
    chatInputBarBg: L ? '#FFFFFF' : 'rgba(28, 18, 16, 0.95)',
    chatInputBoxBg: L ? '#FFEFEA' : 'rgba(38, 25, 22, 0.85)',
    chatInputBoxBorder: L ? '1.5px solid #000000' : '1px solid rgba(255, 161, 138, 0.35)',
    chatReplyBg: L ? '#FFEFEA' : 'rgba(36, 24, 21, 0.85)',
    chatEmojiBg: L ? '#FFEFEA' : 'rgba(36, 24, 21, 0.85)',

    // ── AI PAGE SPECIFICS ──
    aiBg: L ? '#FFEFEA' : '#0E0B0A',
    aiSidebarBg: L ? '#FFFFFF' : 'rgba(18, 12, 11, 0.95)',
    aiSidebarBorder: L ? '1.5px solid rgba(0, 0, 0, 0.1)' : '1px solid rgba(255, 161, 138, 0.2)',
    aiSidebarSessionBg: L ? '#FFEFEA' : 'rgba(36, 24, 21, 0.65)',
    aiSidebarSessionActive: L ? '#FFA18A' : 'rgba(255, 161, 138, 0.25)',
    aiSidebarSessionBorder: L ? '1.5px solid #000000' : 'rgba(255, 161, 138, 0.5)',
    aiCardBg: L ? '#FFFFFF' : 'rgba(28, 18, 16, 0.75)',
    aiCardBorder: L ? '1.5px solid #000000' : '1px solid rgba(255, 161, 138, 0.25)',
    aiUserBubbleBg: '#000000',
    aiBubbleBg: L ? '#FFFFFF' : 'rgba(34, 23, 20, 0.8)',
    aiBubbleBorder: L ? '1.5px solid #000000' : '1px solid rgba(255, 161, 138, 0.22)',
    aiOmnibarBg: L ? '#FFFFFF' : 'rgba(26, 17, 15, 0.9)',
    aiOmnibarBorder: L ? '2px solid #000000' : '1px solid rgba(255, 161, 138, 0.35)',
    aiOmnibarGradient: L
      ? 'linear-gradient(to top, #FFEFEA 60%, transparent 100%)'
      : 'linear-gradient(to top, #0E0B0A 60%, transparent 100%)',

    // ── CINEMA PAGE SPECIFICS ──
    cinemaBg: L ? '#FFEFEA' : '#0E0B0A',
    cinemaToolbarBg: L ? '#FFFFFF' : 'rgba(22, 15, 13, 0.92)',
    cinemaSidebarBg: L ? '#FFFFFF' : 'rgba(22, 15, 13, 0.95)',
    cinemaHeaderBg: L ? 'rgba(255, 255, 255, 0.92)' : 'rgba(22, 15, 13, 0.95)',

    // ── CONNECT PAGE ──
    connectBg: L ? '#FFEFEA' : 'linear-gradient(145deg, #0E0B0A 0%, #1A1210 100%)',
    connectCardBg: L ? '#FFFFFF' : 'rgba(28, 18, 16, 0.75)',

    // ── PROFILE PAGE ──
    profileBg: L ? '#FFEFEA' : '#0E0B0A',
    profileCardBg: L ? '#FFFFFF' : 'rgba(28, 18, 16, 0.85)',
    profileHeaderBg: L ? 'rgba(255, 255, 255, 0.92)' : 'rgba(32, 21, 18, 0.95)',
    profileChipBg: L ? '#FFEFEA' : 'rgba(255, 161, 138, 0.15)',
    profileChipBorder: L ? '1.5px solid #000000' : 'rgba(255, 161, 138, 0.3)',

    // ── DROPDOWNS & TOOLTIPS ──
    dropdownBg: L ? '#FFFFFF' : '#1A1210',
    dropdownBorder: L ? '#000000' : 'rgba(255, 161, 138, 0.35)',
    dropdownHover: L ? '#FFEFEA' : 'rgba(255, 161, 138, 0.15)',
    chipBg: L ? '#FFEFEA' : 'rgba(255, 161, 138, 0.15)',
    chipBorder: L ? '1.5px solid #000000' : 'rgba(255, 161, 138, 0.3)',

    // ── SHADOWS ──
    shadowSm: L ? '0 2px 8px rgba(220, 110, 90, 0.15)' : '0 2px 8px rgba(0, 0, 0, 0.6)',
    shadowMd: L ? '0 8px 24px rgba(220, 110, 90, 0.2)' : '0 8px 24px rgba(0, 0, 0, 0.75)',
    shadowLg: L ? '0 16px 45px rgba(220, 110, 90, 0.25)' : '0 16px 45px rgba(0, 0, 0, 0.85)',
    shadowButton: L ? '0 4px 14px rgba(0, 0, 0, 0.25)' : '0 4px 14px rgba(0, 0, 0, 0.8)'
  };
}

export const getThemeTokens = getT;
export default getT;
