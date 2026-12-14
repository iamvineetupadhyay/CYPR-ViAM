/**
 * CYPR ViAM — ChaiUI Theme Token System
 * Matches the ChaiUI standard:
 * - Dark: Near-black #0a0a0c, warm cream highlight #ffedd5
 * - Light: Warm alabaster #fffdf9, warm amber highlight #854d0e
 * - Clean hairline borders, zero box-shadows, translucent cards
 */

export function getT(theme = 'dark') {
  const L = theme === 'light';

  return {
    isLight: L,
    theme: L ? 'light' : 'dark',

    // Core Brand
    colorBrand: '#1D1D1F',
    colorHighlight: L ? '#1D1D1F' : '#ffedd5',

    // Page Backgrounds & Canvas (allowing .bg pastel mesh to shine through)
    pageBg: 'transparent',
    pageColor: L ? '#1D1D1F' : '#F5F5F7',
    pageRadials: 'none',

    // Accents
    accentPrimary: L ? '#1D1D1F' : '#F5F5F7',
    accentSecondary: L ? '#515154' : '#A1A1A6',
    accentHighlight: L ? '#1D1D1F' : '#F2DFBA',
    accentGreen: L ? '#1D1D1F' : '#9EEFE5',
    accentRed: L ? '#1D1D1F' : '#E8C7CA',
    accentYellow: L ? '#515154' : '#F2DFBA',

    // Surfaces (macOS/visionOS milky frosted glassmorphism)
    surface1: L ? 'rgba(255, 255, 255, 0.75)' : 'rgba(28, 28, 34, 0.68)',
    surface2: L ? 'rgba(255, 255, 255, 0.48)' : 'rgba(28, 28, 34, 0.54)',
    surface3: L ? 'rgba(255, 255, 255, 0.48)' : 'rgba(255, 255, 255, 0.06)',
    surface4: L ? 'rgba(255, 255, 255, 0.75)' : 'rgba(255, 255, 255, 0.10)',
    surfaceHero: L ? 'rgba(255, 255, 255, 0.48)' : 'rgba(28, 28, 34, 0.56)',
    surfaceModal: L ? 'rgba(255, 255, 255, 0.75)' : 'rgba(24, 24, 30, 0.88)',
    surfaceSidebar: L ? 'rgba(255, 255, 255, 0.48)' : 'rgba(24, 24, 30, 0.62)',
    surfaceInput: L ? 'rgba(255, 255, 255, 0.48)' : 'rgba(255, 255, 255, 0.07)',
    surfaceRightCard: L ? 'rgba(255, 255, 255, 0.48)' : 'rgba(28, 28, 34, 0.54)',

    // Specular Hairline Borders
    border: L ? '1px solid rgba(255, 255, 255, 0.80)' : '1px solid rgba(255, 255, 255, 0.14)',
    border1: L ? 'rgba(255, 255, 255, 0.80)' : 'rgba(255, 255, 255, 0.14)',
    border2: L ? 'rgba(255, 255, 255, 0.80)' : 'rgba(255, 255, 255, 0.24)',
    border3: L ? 'rgba(255, 255, 255, 0.80)' : 'rgba(255, 255, 255, 0.32)',
    border4: L ? 'rgba(255, 255, 255, 0.80)' : 'rgba(255, 255, 255, 0.20)',
    borderInput: L ? 'rgba(255, 255, 255, 0.80)' : 'rgba(255, 255, 255, 0.18)',
    borderDivider: L ? 'rgba(255, 255, 255, 0.80)' : 'rgba(255, 255, 255, 0.10)',
    glassBorder: L ? 'rgba(255, 255, 255, 0.80)' : 'rgba(255, 255, 255, 0.14)',
    glassBorderHover: L ? 'rgba(255, 255, 255, 0.80)' : 'rgba(255, 255, 255, 0.26)',

    // Typography & Contrast
    textPrimary: L ? '#1D1D1F' : '#F5F5F7',
    textSecondary: L ? '#515154' : '#D1D1D6',
    textMuted1: L ? '#515154' : '#A1A1A6',
    textMuted2: L ? '#515154' : '#8E8E93',
    textMuted3: L ? '#515154' : '#636366',
    textMuted4: L ? '#515154' : '#8E8E93',

    // Header
    headerBg: L ? 'rgba(255, 255, 255, 0.75)' : 'rgba(24, 24, 30, 0.76)',
    headerBorder: L ? 'rgba(255, 255, 255, 0.80)' : 'rgba(255, 255, 255, 0.14)',

    // Navigation Pills
    pillBg: L ? 'rgba(255, 255, 255, 0.75)' : 'rgba(255, 255, 255, 0.09)',
    pillBorder: L ? '1px solid rgba(120, 53, 15, 0.15)' : '1px solid rgba(255, 255, 255, 0.16)',
    pillText: L ? '#1c1917' : '#F5F5F7',

    // Inputs
    inputBg: L ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.08)',
    inputBorder: L ? '1px solid rgba(120, 53, 15, 0.20)' : '1px solid rgba(255, 255, 255, 0.16)',
    inputText: L ? '#1c1917' : '#F5F5F7',
    inputPlaceholder: L ? '#a8a29e' : '#8E8E93',

    // Message Bubbles
    bubbleOwnBg: L ? '#1c1917' : '#F5F5F7',
    bubbleOwnBorder: L ? '1px solid #1c1917' : '1px solid rgba(255, 255, 255, 0.25)',
    bubbleOwnText: L ? '#fafaf9' : '#1D1D1F',
    bubbleOtherBg: L ? 'rgba(255, 255, 255, 0.85)' : 'rgba(38, 38, 46, 0.72)',
    bubbleOtherBorder: L ? '1px solid rgba(120, 53, 15, 0.15)' : '1px solid rgba(255, 255, 255, 0.14)',
    bubbleOtherText: L ? '#1c1917' : '#F5F5F7',

    // Avatar
    avatarRing: L ? 'rgba(120, 53, 15, 0.30)' : 'rgba(255, 255, 255, 0.24)',

    // Chat Page Specifics
    chatBg: 'transparent',
    chatSidebarBg: L ? 'rgba(255, 255, 255, 0.72)' : 'rgba(24, 24, 30, 0.62)',
    chatHeaderBg: L ? 'rgba(255, 255, 255, 0.75)' : 'rgba(28, 28, 34, 0.68)',
    chatSearchBg: L ? 'rgba(120, 53, 15, 0.04)' : 'rgba(255, 255, 255, 0.06)',
    chatSearchInputBg: L ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.08)',
    chatFooterBg: L ? 'rgba(255, 255, 255, 0.75)' : 'rgba(28, 28, 34, 0.68)',
    chatActiveItemBg: L ? 'rgba(180, 83, 9, 0.16)' : 'rgba(255, 255, 255, 0.16)',
    chatHoverItemBg: L ? 'rgba(120, 53, 15, 0.06)' : 'rgba(255, 255, 255, 0.08)',
    chatCardBorder: L ? '1px solid rgba(120, 53, 15, 0.15)' : '1px solid rgba(255, 255, 255, 0.14)',
    chatSubtext: L ? '#78716c' : '#A1A1A6',
    chatInputOuterBg: L ? 'rgba(255, 255, 255, 0.75)' : 'rgba(28, 28, 34, 0.72)',
    chatInputBarBg: L ? 'rgba(255, 255, 255, 0.85)' : 'rgba(38, 38, 46, 0.72)',
    chatInputBoxBg: L ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.08)',
    chatInputBoxBorder: L ? '1px solid rgba(120, 53, 15, 0.20)' : '1px solid rgba(255, 255, 255, 0.16)',
    chatReplyBg: L ? 'rgba(120, 53, 15, 0.06)' : 'rgba(255, 255, 255, 0.08)',
    chatEmojiBg: L ? 'rgba(255, 255, 255, 0.85)' : 'rgba(28, 28, 34, 0.94)',

    // AI Page Specifics
    aiBg: 'transparent',
    aiSidebarBg: L ? 'rgba(255, 255, 255, 0.72)' : 'rgba(28, 28, 34, 0.64)',
    aiSidebarBorder: L ? '1px solid rgba(120, 53, 15, 0.15)' : '1px solid rgba(255, 255, 255, 0.14)',
    aiSidebarSessionBg: L ? 'rgba(120, 53, 15, 0.05)' : 'rgba(255, 255, 255, 0.06)',
    aiSidebarSessionActive: L ? 'rgba(180, 83, 9, 0.16)' : 'rgba(255, 255, 255, 0.16)',
    aiSidebarSessionBorder: L ? 'rgba(120, 53, 15, 0.30)' : 'rgba(255, 247, 237, 0.30)',
    aiCardBg: L ? 'rgba(255, 255, 255, 0.72)' : 'rgba(0, 0, 0, 0.15)',
    aiCardBorder: L ? '1px solid rgba(120, 53, 15, 0.15)' : '1px solid rgba(255, 247, 237, 0.15)',
    aiUserBubbleBg: L ? '#1c1917' : '#fafafa',
    aiBubbleBg: L ? 'rgba(255, 255, 255, 0.72)' : 'rgba(255, 255, 255, 0.05)',
    aiBubbleBorder: L ? '1px solid rgba(120, 53, 15, 0.15)' : '1px solid rgba(255, 247, 237, 0.15)',
    aiOmnibarBg: L ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.05)',
    aiOmnibarBorder: L ? '1px solid rgba(120, 53, 15, 0.20)' : '1px solid rgba(255, 247, 237, 0.20)',
    aiOmnibarGradient: L
      ? 'linear-gradient(to top, rgba(255, 253, 249, 0.95) 60%, transparent 100%)'
      : 'linear-gradient(to top, rgba(10, 10, 12, 0.95) 60%, transparent 100%)',

    // Cinema Page Specifics
    cinemaBg: 'transparent',
    cinemaToolbarBg: L ? 'rgba(255, 255, 255, 0.75)' : 'rgba(28, 28, 34, 0.68)',
    cinemaSidebarBg: L ? 'rgba(255, 255, 255, 0.72)' : 'rgba(28, 28, 34, 0.62)',
    cinemaHeaderBg: L ? 'rgba(255, 253, 249, 0.85)' : 'rgba(22, 22, 28, 0.78)',

    // Connect Page
    connectBg: 'transparent',
    connectCardBg: L ? 'rgba(255, 255, 255, 0.72)' : 'rgba(28, 28, 34, 0.62)',

    // Profile Page
    profileBg: 'transparent',
    profileCardBg: L ? 'rgba(255, 255, 255, 0.72)' : 'rgba(28, 28, 34, 0.62)',
    profileHeaderBg: L ? 'rgba(255, 253, 249, 0.85)' : 'rgba(22, 22, 28, 0.78)',
    profileChipBg: L ? 'rgba(120, 53, 15, 0.08)' : 'rgba(255, 255, 255, 0.10)',
    profileChipBorder: L ? '1px solid rgba(120, 53, 15, 0.18)' : '1px solid rgba(255, 255, 255, 0.18)',

    // Dropdowns & Tooltips
    dropdownBg: L ? '#ffffff' : 'rgba(28, 28, 34, 0.92)',
    dropdownBorder: L ? '1px solid rgba(120, 53, 15, 0.15)' : '1px solid rgba(255, 255, 255, 0.16)',
    dropdownHover: L ? 'rgba(120, 53, 15, 0.06)' : 'rgba(255, 255, 255, 0.08)',
    chipBg: L ? 'rgba(120, 53, 15, 0.08)' : 'rgba(255, 255, 255, 0.10)',
    chipBorder: L ? '1px solid rgba(120, 53, 15, 0.18)' : '1px solid rgba(255, 255, 255, 0.18)',

    // No shadows - ChaiUI rule
    shadowSm: 'none',
    shadowMd: 'none',
    shadowLg: 'none',
    shadowGlow: 'none',
    shadowMossGlow: 'none',
    shadowButton: 'none',
    cardShadow: () => 'none',
    glowShadow: () => 'none'
  };
}

export const getThemeTokens = getT;
export default getT;
