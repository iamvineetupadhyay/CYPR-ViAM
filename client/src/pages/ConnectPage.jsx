import React, { useState, useEffect, useRef } from 'react';
import {
  Heart,
  Sparkles,
  Copy,
  Check,
  ArrowRight,
  Play,
  Pause,
  Video,
  Shield,
  Zap,
  MessageSquare,
  Film,
  Users,
  ChevronDown,
  Lock,
  Tv,
  Mic,
  Volume2,
  VolumeX,
  Star,
  Flame,
  Radio,
  ExternalLink,
  User,
  LogOut,
  ShieldCheck,
  Clock,
  Phone,
  Moon,
  Sun,
  Send,
  HelpCircle,
  TrendingUp,
  Cpu,
  Monitor,
  Maximize2
} from 'lucide-react';
import AuthModal from '../components/AuthModal';
import ProfileModal from '../components/ProfileModal';
import HeaderProfileMenu from '../components/HeaderProfileMenu';
import RoomModal from '../components/RoomModal';
import VoiceAssistant from '../components/VoiceAssistant';
import { getT } from '../utils/themeTokens';

// POF-inspired rotating word cycler list
const CYCLER_WORDS = ['intimate', 'synchronized', 'magical', 'seamless', 'romantic', 'fun'];

export default function ConnectPage({
  onConnect,
  onOpenProfile,
  onToggleTheme,
  onGlobalVoiceAction,
  theme = 'light'
}) {
  const L = theme === 'light';
  const isDark = theme === 'dark' || !L;
  const T = getT(theme);

  // POF Word Cycler index
  const [wordIndex, setWordIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setWordIndex((prev) => (prev + 1) % CYCLER_WORDS.length);
    }, 2400);
    return () => clearInterval(timer);
  }, []);

  // User account from localStorage
  const [userAccount, setUserAccount] = useState(() => {
    try {
      const saved = localStorage.getItem('cypr_user_account');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [name, setName] = useState(userAccount?.name || localStorage.getItem('cypr_user_name') || '');
  const [quickRoomCode, setQuickRoomCode] = useState('');
  const [codeCopied, setCodeCopied] = useState(false);
  const [openFaq, setOpenFaq] = useState(null);

  // Invite room detection from URL query (?room=... or ?join=...)
  const [inviteRoom] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return (params.get('room') || params.get('join') || '').trim().toLowerCase();
    } catch {
      return '';
    }
  });

  // Modals state
  const [authModalOpen, setAuthModalOpen] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlRoom = (params.get('room') || params.get('join') || '').trim().toLowerCase();
      const saved = localStorage.getItem('cypr_user_account');
      return Boolean(urlRoom && !saved);
    } catch {
      return false;
    }
  });
  const [authTab, setAuthTab] = useState('signup');
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [roomModalMode, setRoomModalMode] = useState('create');
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  // Interactive Live Cinema Sandbox States
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [progress, setProgress] = useState(38);
  const [activePreset, setActivePreset] = useState(0);
  const [burstParticles, setBurstParticles] = useState([]);
  const videoRef = useRef(null);

  const presets = [
    {
      title: 'Midnight Romance & Stolen Glances',
      time: '01:24:18',
      tag: '4K HDR Master',
      mood: 'Electric Flame'
    },
    {
      title: 'Late Night Tokyo Date & Rain',
      time: '02:08:45',
      tag: 'Ultra-Low 8ms Sync',
      mood: 'Neon Violet'
    },
    {
      title: 'Candlelight Whispers Lounge',
      time: '00:54:12',
      tag: 'Spatial Audio 3D',
      mood: 'Ocean Cyan'
    }
  ];

  // Video playback sync loop for simulated sandbox
  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setProgress((prev) => (prev >= 99 ? 2 : prev + 0.35));
    }, 300);
    return () => clearInterval(interval);
  }, [isPlaying]);

  // Modal Triggers
  const openCreateRoom = () => {
    if (!userAccount) {
      setAuthTab('signup');
      setAuthModalOpen(true);
      return;
    }
    setRoomModalMode('create');
    setRoomModalOpen(true);
  };

  const openJoinRoom = () => {
    if (!userAccount) {
      setAuthTab('signup');
      setAuthModalOpen(true);
      return;
    }
    setRoomModalMode('join');
    setRoomModalOpen(true);
  };

  const handleQuickJoin = (e) => {
    e.preventDefault();
    const code = quickRoomCode.trim().toLowerCase();
    if (!code) return;
    if (!userAccount) {
      setAuthTab('signup');
      setAuthModalOpen(true);
      return;
    }
    const finalName = name.trim() || userAccount?.name || 'Guest User';
    onConnect?.({
      name: finalName,
      roomId: code,
      passcode: '',
      maxCapacity: 2,
      isPublic: false,
      isCreateMode: false
    });
  };

  const handleAuthSuccess = (user) => {
    if (!user) return;
    setUserAccount(user);
    setName(user.name);
    localStorage.setItem('cypr_user_name', user.name);
    localStorage.setItem('cypr_user_account', JSON.stringify(user));
    setAuthModalOpen(false);

    if (inviteRoom) {
      onConnect?.({
        name: user.name,
        roomId: inviteRoom,
        passcode: sessionStorage.getItem(`cypr_passcode_${inviteRoom}`) || '',
        maxCapacity: 2,
        isPublic: false,
        isCreateMode: false
      });
      return;
    }

    setRoomModalMode('create');
    setRoomModalOpen(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('cypr_user_account');
    setUserAccount(null);
  };

  // Trigger floating glass emoji physics
  const triggerEmojiBurst = (emojiStr) => {
    const newParticles = Array.from({ length: 18 }).map((_, i) => ({
      id: Date.now() + i + Math.random(),
      emoji: emojiStr,
      left: Math.random() * 85 + 7,
      startBottom: Math.random() * 20 + 5,
      size: Math.floor(Math.random() * 22 + 24),
      duration: (Math.random() * 1.5 + 2.2).toFixed(2),
      delay: (Math.random() * 0.3).toFixed(2),
      driftX: Math.floor(Math.random() * 120 - 60)
    }));
    setBurstParticles((prev) => [...prev.slice(-35), ...newParticles]);
  };

  const toggleFaq = (idx) => {
    setOpenFaq(openFaq === idx ? null : idx);
  };

  const faqs = [
    {
      q: 'How does CYPR ViAM achieve instant 0ms synchronized playback?',
      a: 'CYPR ViAM runs a dedicated microsecond WebSocket clock engine between partners. Every play, pause, seek, and buffer adjustment triggers a sub-millisecond atomic broadcast, guaranteeing you and your partner stay synchronized to the exact same audio-video frame.'
    },
    {
      q: 'Is our video call and private messaging end-to-end encrypted?',
      a: 'Yes, 100%. Video and voice calls travel directly peer-to-peer via native WebRTC pipelines with DTLS/SRTP encryption. Messages are encrypted inside your browser with AES-GCM-256 before hitting the wire. No recording, no snooping, zero surveillance.'
    },
    {
      q: 'What video sources can we co-watch together?',
      a: 'Virtually everything! Stream direct MP4/WebM video links, HLS (.m3u8) adaptive streams, YouTube videos, or use our Neural AI Command /play <movie title> to resolve high-definition cinema sources automatically.'
    },
    {
      q: 'How does the 2-Hour Inactivity Auto-Purge rule work?',
      a: 'When both members leave a room (0 people online), a 2-hour privacy countdown initiates. If either partner rejoins within that window, the timer resets and your lounge persists. If 2 continuous hours elapse with zero activity, the room and its chats are permanently erased for total privacy.'
    },
    {
      q: 'Can the Lounge Host kick or evict unwanted guests?',
      a: 'Absolutely. The creator of the room has exclusive Host privileges. The Host can set a private entrance passcode, approve or reject knock requests at the door, and instantly throw out any unauthorized user with one click.'
    },
    {
      q: 'Is CYPR ViAM completely free with no subscriptions?',
      a: 'Yes, CYPR ViAM is built for couples and loved ones to stay connected across the miles with zero paywalls, zero ads, and unlimited watching time.'
    }
  ];

  return (
    <div
      className={`pof-root-wrapper ${L ? 'light' : 'dark'}`}
      style={{
        backgroundColor: L ? '#FFEFEA' : '#0E0B0A',
        backgroundImage: T.pageRadials,
        color: L ? '#000000' : '#FFFFFF',
        minHeight: '100vh',
        transition: 'background-color 0.3s ease, color 0.3s ease'
      }}
    >
      {/* ── Fullscreen Interactive Floating Emoji Particles ── */}
      {burstParticles.map((p) => (
        <span
          key={p.id}
          className="fullscreen-emoji-particle"
          style={{
            left: `${p.left}%`,
            bottom: `${p.startBottom}%`,
            fontSize: `${p.size}px`,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`,
            '--drift-x': `${p.driftX}px`
          }}
        >
          {p.emoji}
        </span>
      ))}

      {/* ========================================================================= */}
      {/* 1. LUXURY MIDNIGHT HEADER */}
      {/* ========================================================================= */}
      <header className="pof-header">
        <div
          style={{
            maxWidth: '1280px',
            margin: '0 auto',
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 32px'
          }}
        >
          {/* Minimalist Wordmark */}
          <div
            style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <img
              src="/viam_logo.png"
              alt="CYPR ViAM"
              style={{
                height: '32px',
                width: 'auto',
                objectFit: 'contain'
              }}
            />
            <span style={{ fontSize: '20px', fontWeight: 900, letterSpacing: '-0.035em', color: T.textPrimary }}>
              CYPR ViAM
            </span>
          </div>

          {/* Reduced, Mature Navigation Links (Only 3 essential links) */}
          <nav
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
            className="hidden-on-mobile"
          >
            <a href="#features" className="pof-nav-link">Features</a>
            <a href="#how-it-works" className="pof-nav-link">How It Works</a>
            <a href="#faq" className="pof-nav-link">FAQ</a>
          </nav>

          {/* Streamlined Right Actions (Minimalist Sign In + Black Pill CTA + Theme) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            {/* Auth / Profile State */}
            {userAccount ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div
                  onClick={() => setIsProfileOpen(true)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '5px 14px',
                    borderRadius: '48px',
                    background: '#FFFFFF',
                    border: '2px solid #000000',
                    cursor: 'pointer'
                  }}
                >
                  <div
                    style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '50%',
                      background: '#000000',
                      color: '#FFFFFF',
                      fontSize: '11px',
                      fontWeight: '800',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    {userAccount.name?.charAt(0).toUpperCase() || 'U'}
                  </div>
                  <span style={{ fontSize: '13px', fontWeight: '800', color: '#000000' }}>
                    {userAccount.name}
                  </span>
                </div>
                <button
                  onClick={openCreateRoom}
                  className="pof-btn-pill-primary"
                  style={{ padding: '9px 20px', fontSize: '13px' }}
                >
                  <Sparkles size={14} /> Create Lounge
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  onClick={() => {
                    setAuthTab('login');
                    setAuthModalOpen(true);
                  }}
                  className="pof-signin-link"
                >
                  Sign In
                </button>
                <button
                  onClick={() => {
                    setAuthTab('signup');
                    setAuthModalOpen(true);
                  }}
                  className="pof-btn-pill-primary"
                  style={{ padding: '9px 22px', fontSize: '13.5px' }}
                >
                  Start Free
                </button>
              </div>
            )}

            {/* Subtle Theme Toggle */}
            <button
              onClick={onToggleTheme}
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                background: '#FFFFFF',
                border: '2px solid #000000',
                color: '#000000',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
              title={`Switch to ${L ? 'Dark' : 'Light'} Mode`}
            >
              {L ? <Moon size={15} color="#000000" /> : <Sun size={15} color="#000000" />}
            </button>
          </div>
        </div>
      </header>

      {/* ========================================================================= */}
      {/* 2. AUTHENTIC POF HERO SECTION */}
      {/* ========================================================================= */}
      <section className="pof-hero-section">
        {/* Ambient Floating Micro-Stickers */}
        <div className="pof-hero-sticker pof-hero-sticker-left">
          <span style={{ fontSize: '16px' }}>🍿</span>
          <span>1,420 couples watching live</span>
        </div>
        <div className="pof-hero-sticker pof-hero-sticker-right">
          <span style={{ fontSize: '16px' }}>⚡</span>
          <span>0.00ms Audio-Video Lock</span>
        </div>

        <div style={{ maxWidth: '880px', margin: '0 auto', position: 'relative', zIndex: 2 }}>
          {/* Top Pill Announcement */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 18px',
              borderRadius: '48px',
              background: L ? '#FFFFFF' : 'rgba(30, 20, 18, 0.92)',
              border: '2px solid #000000',
              boxShadow: '0 6px 18px rgba(220, 110, 90, 0.25)',
              marginBottom: '26px'
            }}
          >
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#FFA18A', border: '1px solid #000000' }} />
            <span style={{ color: L ? '#000000' : '#FFFFFF', fontWeight: 900, fontSize: '12px', letterSpacing: '0.6px' }}>
              REINVENTING LONG-DISTANCE MOVIE NIGHTS
            </span>
          </div>

          {/* SIGNATURE HEADLINE WITH POF WORD CYCLER */}
          <h1 className="pof-hero-headline">
            The most{' '}
            <span className="pof-cycler-wrap">
              <span key={wordIndex} className="pof-cycler-word">
                {CYCLER_WORDS[wordIndex]}
              </span>
            </span>{' '}
            <br />
            way to watch together.
          </h1>

          {/* Warm, Clear Subtitle */}
          <p
            style={{
              fontSize: 'clamp(17px, 1.9vw, 21px)',
              lineHeight: 1.6,
              color: L ? '#332220' : '#E2D5D0',
              margin: '0 auto 40px',
              maxWidth: '720px',
              fontWeight: 600
            }}
          >
            Don't let miles get between you and your favorite person. Stream 4K cinema, anime, and YouTube in <strong style={{ color: L ? '#000000' : '#FFA18A' }}>sub-millisecond lockstep</strong> with crystal-clear face-to-face video and private spatial voice.
          </p>

          {/* Action Dock with Iconic Solid Black Pill Button */}
          <div className="pof-action-dock">
            <button
              onClick={openCreateRoom}
              className="pof-btn-pill-primary"
              style={{ padding: '16px 36px', fontSize: '16px' }}
            >
              <Flame size={19} /> Start Watching Free
            </button>

            <div style={{ width: '1.5px', height: '32px', background: 'rgba(0, 0, 0, 0.2)', margin: '0 4px' }} className="hidden-on-mobile" />

            {/* Quick Room Code Input */}
            <form onSubmit={handleQuickJoin} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <input
                type="text"
                placeholder="Enter Room Code..."
                value={quickRoomCode}
                onChange={(e) => setQuickRoomCode(e.target.value.toUpperCase())}
                maxLength={8}
                style={{
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: L ? '#000000' : '#FFFFFF',
                  fontSize: '15px',
                  fontWeight: '700',
                  width: '150px',
                  padding: '8px 12px',
                  letterSpacing: '0.8px'
                }}
              />
              <button
                type="submit"
                className="pof-btn-pill-primary"
                style={{ padding: '12px 22px', fontSize: '13px' }}
              >
                Join <ArrowRight size={15} />
              </button>
            </form>
          </div>

          {/* Minimalist Trust Row */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '20px',
              fontSize: '14px',
              color: L ? '#000000' : '#F5D0C5',
              fontWeight: 700,
              flexWrap: 'wrap',
              marginTop: '10px'
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Zap size={15} color={L ? '#000000' : '#FFA18A'} /> 0ms Playback Lock
            </span>
            <span>•</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <ShieldCheck size={15} color={L ? '#000000' : '#FFA18A'} /> 256-Bit E2EE P2P
            </span>
            <span>•</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Video size={15} color={L ? '#000000' : '#FFA18A'} /> 4K WebRTC Video
            </span>
            <span>•</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Clock size={15} color={L ? '#000000' : '#FFA18A'} /> 2-Hour Auto-Purge
            </span>
            <span>•</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Heart size={15} color="#FFA18A" fill="#FFA18A" /> 100% Free Forever
            </span>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 3. MIDNIGHT VELVET & NEON ACCENTS BODY SECTION */}
      {/* ========================================================================= */}
      <main style={{ maxWidth: '1280px', margin: '0 auto', padding: '60px 24px 100px' }}>
        {/* ========================================================================= */}
        {/* 3A. POF STAGGERED REAL HUMANS CONNECTION GALLERY STRIP */}
        {/* ========================================================================= */}
        <section style={{ marginBottom: '90px' }}>
          <div className="pof-staggered-grid">
            {/* CARD 1: Sarah & Liam (New York ↔ London) - REAL HUMANS */}
            <div
              className="pof-card pof-float-card-1"
              style={{
                height: '450px',
                position: 'relative',
                borderRadius: '32px',
                overflow: 'hidden'
              }}
            >
              <img
                src="/real_couple_1.jpg"
                alt="Sarah & Liam co-watching on sofa"
                className="pof-card-img"
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  display: 'block'
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.25) 45%, rgba(0,0,0,0.55) 100%)'
                }}
              />

              {/* Top Tags */}
              <div style={{ position: 'absolute', top: '18px', left: '18px', right: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="pof-tag-chip">
                  <span className="live-beacon-green" style={{ width: '6px', height: '6px' }} /> In Sync (0ms)
                </span>
                <span className="pof-tag-chip pof-tag-chip-peach">
                  🗽 NYC ↔ 🎡 LDN
                </span>
              </div>

              {/* Floating Quote Bubble */}
              <div
                style={{
                  position: 'absolute',
                  top: '42%',
                  left: '18px',
                  right: '18px',
                  background: L ? '#FFFFFF' : 'rgba(28, 20, 18, 0.95)',
                  backdropFilter: 'blur(16px)',
                  color: L ? '#000000' : '#FFFFFF',
                  padding: '12px 16px',
                  borderRadius: '20px',
                  border: '2px solid #000000',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
                  animation: 'floatSlow 4s ease-in-out infinite alternate'
                }}
              >
                <div style={{ fontSize: '11px', color: '#D95338', fontWeight: 900 }}>Sarah (London):</div>
                <div style={{ fontSize: '13.5px', color: L ? '#000000' : '#FFFFFF', fontWeight: 700, lineHeight: 1.35 }}>"Don't cry yet! The docking scene is next 🚀"</div>
              </div>

              {/* Bottom Card Footer */}
              <div style={{ position: 'absolute', bottom: '20px', left: '20px', right: '20px', color: '#FFFFFF' }}>
                <h4 style={{ margin: '0 0 4px', fontSize: '20px', fontWeight: 900, color: '#FFFFFF', letterSpacing: '-0.02em' }}>
                  Sarah & Liam
                </h4>
                <div style={{ fontSize: '13px', color: '#f3f4f6', fontWeight: 600 }}>
                  Watching <strong>Interstellar (4K HDR)</strong>
                </div>
                <div style={{ marginTop: '10px', display: 'flex', gap: '6px' }}>
                  <span className="pof-tag-chip" style={{ fontSize: '10.5px' }}>3,459 miles away</span>
                  <span className="pof-tag-chip" style={{ fontSize: '10.5px' }}>2 hr 45 min in lounge</span>
                </div>
              </div>
            </div>

            {/* CARD 2 (STAGGERED): INTERACTIVE LIVE CINEMA SANDBOX */}
            <div
              className="pof-card pof-stagger-offset pof-float-card-2"
              style={{
                minHeight: '450px',
                padding: '22px',
                border: '2px solid #000000',
                borderRadius: '32px',
                background: L ? '#FFFFFF' : 'rgba(28, 20, 18, 0.95)',
                boxShadow: '0 12px 35px rgba(220, 110, 90, 0.18)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span className="live-beacon-green" style={{ width: '8px', height: '8px' }} />
                  <span style={{ fontSize: '13px', fontWeight: 900, color: L ? '#000000' : '#FFFFFF' }}>
                    LIVE SANDBOX
                  </span>
                </div>
                <span className="pof-tag-chip pof-tag-chip-peach">
                  {presets[activePreset].tag}
                </span>
              </div>

              {/* Video Player Box */}
              <div
                style={{
                  position: 'relative',
                  borderRadius: '18px',
                  overflow: 'hidden',
                  aspectRatio: '16/9',
                  background: '#000000',
                  border: '2px solid #000000',
                  boxShadow: 'inset 0 0 25px rgba(0,0,0,0.8)'
                }}
              >
                <video
                  ref={videoRef}
                  src="/hero_story.mp4"
                  autoPlay
                  loop
                  muted={isMuted}
                  playsInline
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />

                {/* Real Human PIP Webcam Reaction Bubble */}
                <div
                  style={{
                    position: 'absolute',
                    top: '10px',
                    right: '10px',
                    zIndex: 20,
                    padding: '5px 10px',
                    borderRadius: '48px',
                    background: '#000000',
                    border: '1.5px solid #000000',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '7px'
                  }}
                >
                  <img
                    src="/real_couple_2.jpg"
                    alt="Ananya webcam"
                    style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '50%',
                      objectFit: 'cover',
                      border: '1.5px solid #FFA18A'
                    }}
                  />
                  <span style={{ fontSize: '11px', fontWeight: '800', color: '#fff' }}>Ananya</span>
                  <div style={{ display: 'flex', gap: '2px', marginLeft: '2px' }}>
                    {[1, 2, 3].map((i) => (
                      <span
                        key={i}
                        style={{
                          width: '2px',
                          height: '8px',
                          background: '#FFA18A',
                          borderRadius: '1px',
                          animation: 'soundBarWave 0.8s ease-in-out infinite alternate',
                          animationDelay: `${i * 0.15}s`
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div
                  style={{
                    position: 'absolute',
                    bottom: '10px',
                    left: '10px',
                    padding: '4px 10px',
                    borderRadius: '8px',
                    background: 'rgba(0,0,0,0.85)',
                    border: '1px solid rgba(255,255,255,0.2)',
                    fontSize: '11px',
                    fontWeight: '700',
                    color: '#fff'
                  }}
                >
                  {presets[activePreset].title}
                </div>

                {/* Real-Time Floating Emoji Reaction Physics */}
                {burstParticles.map((p) => (
                  <div
                    key={p.id}
                    style={{
                      position: 'absolute',
                      left: `${p.left}%`,
                      bottom: `${p.startBottom}%`,
                      fontSize: `${p.size}px`,
                      pointerEvents: 'none',
                      zIndex: 35,
                      animation: `burstFloat ${p.duration}s cubic-bezier(0.16, 1, 0.3, 1) forwards`,
                      animationDelay: `${p.delay}s`,
                      filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.6))'
                    }}
                  >
                    {p.emoji}
                  </div>
                ))}
              </div>

              {/* Scrubber Controls */}
              <div style={{ marginTop: '14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <button
                  onClick={() => {
                    if (videoRef.current) {
                      if (isPlaying) videoRef.current.pause();
                      else videoRef.current.play();
                    }
                    setIsPlaying(!isPlaying);
                  }}
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '50%',
                    background: '#000000',
                    color: '#FFFFFF',
                    border: '2px solid #000000',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    boxShadow: '0 4px 14px rgba(0, 0, 0, 0.2)'
                  }}
                >
                  {isPlaying ? <Pause size={15} /> : <Play size={15} style={{ marginLeft: '1px' }} />}
                </button>

                <div style={{ flex: 1, position: 'relative', cursor: 'pointer' }}>
                  <div
                    style={{
                      height: '8px',
                      borderRadius: '4px',
                      background: L ? '#FFEFEA' : 'rgba(255, 255, 255, 0.12)',
                      border: '1px solid #000000',
                      overflow: 'hidden'
                    }}
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const clickX = e.clientX - rect.left;
                      setProgress((clickX / rect.width) * 100);
                    }}
                  >
                    <div
                      style={{
                        height: '100%',
                        width: `${progress}%`,
                        background: '#000000',
                        borderRadius: '3px'
                      }}
                    />
                  </div>
                </div>

                <button
                  onClick={() => {
                    if (videoRef.current) videoRef.current.muted = !isMuted;
                    setIsMuted(!isMuted);
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: isMuted ? '#888' : (L ? '#000000' : '#FFA18A'),
                    cursor: 'pointer'
                  }}
                >
                  {isMuted ? <VolumeX size={17} /> : <Volume2 size={17} />}
                </button>
              </div>

              {/* Interactive Emoji Burst Tray */}
              <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1.5px solid #000000' }}>
                <div style={{ fontSize: '11px', color: L ? '#000000' : '#FFA18A', marginBottom: '8px', fontWeight: '900', letterSpacing: '0.4px' }}>
                  SEND REACTION TO SCREEN:
                </div>
                <div style={{ display: 'flex', gap: '6px', justifyContent: 'space-between' }}>
                  {['❤️', '🔥', '🥰', '🍿', '✨', '🥺'].map((emoji) => (
                    <button
                      key={emoji}
                      onClick={() => triggerEmojiBurst(emoji)}
                      style={{
                        background: '#FFEFEA',
                        border: '1.5px solid #000000',
                        fontSize: '17px',
                        cursor: 'pointer',
                        padding: '6px 9px',
                        borderRadius: '12px',
                        transition: 'transform 0.15s ease'
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.25)')}
                      onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
                      title={`Send ${emoji}`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* CARD 3: Rohan & Ananya (Anime Marathon) - REAL HUMANS */}
            <div
              className="pof-card pof-float-card-3"
              style={{
                height: '450px',
                position: 'relative',
                borderRadius: '32px',
                overflow: 'hidden'
              }}
            >
              <img
                src="/real_couple_2.jpg"
                alt="Rohan & Ananya cozy movie date"
                className="pof-card-img"
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  display: 'block'
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.25) 45%, rgba(0,0,0,0.55) 100%)'
                }}
              />

              <div style={{ position: 'absolute', top: '18px', left: '18px', right: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="pof-tag-chip">
                  <span className="live-beacon-green" style={{ width: '6px', height: '6px' }} /> Locked (8ms)
                </span>
                <span className="pof-tag-chip pof-tag-chip-peach">
                  Mumbai ↔ BLR
                </span>
              </div>

              <div
                style={{
                  position: 'absolute',
                  top: '42%',
                  left: '18px',
                  right: '18px',
                  background: L ? '#FFFFFF' : 'rgba(28, 20, 18, 0.95)',
                  backdropFilter: 'blur(16px)',
                  color: L ? '#000000' : '#FFFFFF',
                  padding: '12px 16px',
                  borderRadius: '20px',
                  border: '2px solid #000000',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
                  animation: 'floatSlow 3.8s ease-in-out infinite alternate'
                }}
              >
                <div style={{ fontSize: '11px', color: '#D95338', fontWeight: 900 }}>Rohan (Mumbai):</div>
                <div style={{ fontSize: '13.5px', color: L ? '#000000' : '#FFFFFF', fontWeight: 700, lineHeight: 1.35 }}>"Ghibli soundtracks hit different when we hear it together ✨"</div>
              </div>

              <div style={{ position: 'absolute', bottom: '20px', left: '20px', right: '20px', color: '#FFFFFF' }}>
                <h4 style={{ margin: '0 0 4px', fontSize: '20px', fontWeight: 900, color: '#FFFFFF', letterSpacing: '-0.02em' }}>
                  Rohan & Ananya
                </h4>
                <div style={{ fontSize: '13px', color: '#f3f4f6', fontWeight: 600 }}>
                  Watching <strong>Spirited Away (Ghibli)</strong>
                </div>
                <div style={{ marginTop: '10px', display: 'flex', gap: '6px' }}>
                  <span className="pof-tag-chip" style={{ fontSize: '10.5px' }}>612 miles away</span>
                  <span className="pof-tag-chip" style={{ fontSize: '10.5px' }}>4th date this week</span>
                </div>
              </div>
            </div>

            {/* CARD 4 (STAGGERED): Elena & Mateo (Madrid ↔ Berlin) - REAL HUMANS */}
            <div
              className="pof-card pof-stagger-offset pof-float-card-4"
              style={{
                height: '450px',
                position: 'relative',
                borderRadius: '32px',
                overflow: 'hidden'
              }}
            >
              <img
                src="/real_couple_3.jpg"
                alt="Elena & Mateo late night TV"
                className="pof-card-img"
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  display: 'block'
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.25) 45%, rgba(0,0,0,0.55) 100%)'
                }}
              />

              <div style={{ position: 'absolute', top: '18px', left: '18px', right: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="pof-tag-chip">
                  <span className="live-beacon-green" style={{ width: '6px', height: '6px' }} /> Spatial Audio ON
                </span>
                <span className="pof-tag-chip pof-tag-chip-peach">
                  Madrid ↔ Berlin
                </span>
              </div>

              <div
                style={{
                  position: 'absolute',
                  top: '42%',
                  left: '18px',
                  right: '18px',
                  background: L ? '#FFFFFF' : 'rgba(28, 20, 18, 0.95)',
                  backdropFilter: 'blur(16px)',
                  color: L ? '#000000' : '#FFFFFF',
                  padding: '12px 16px',
                  borderRadius: '20px',
                  border: '2px solid #000000',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
                  animation: 'floatSlow 4.3s ease-in-out infinite alternate'
                }}
              >
                <div style={{ fontSize: '11px', color: '#D95338', fontWeight: 900 }}>Elena (Berlin):</div>
                <div style={{ fontSize: '13.5px', color: L ? '#000000' : '#FFFFFF', fontWeight: 700, lineHeight: 1.35 }}>"Wait pause for 1 min, let me grab the blanket! 😂"</div>
              </div>

              <div style={{ position: 'absolute', bottom: '20px', left: '20px', right: '20px', color: '#FFFFFF' }}>
                <h4 style={{ margin: '0 0 4px', fontSize: '20px', fontWeight: 900, color: '#FFFFFF', letterSpacing: '-0.02em' }}>
                  Elena & Mateo
                </h4>
                <div style={{ fontSize: '13px', color: '#f3f4f6', fontWeight: 600 }}>
                  Watching <strong>Stranger Things (Season 5)</strong>
                </div>
                <div style={{ marginTop: '10px', display: 'flex', gap: '6px' }}>
                  <span className="pof-tag-chip" style={{ fontSize: '10.5px' }}>1,160 miles away</span>
                  <span className="pof-tag-chip" style={{ fontSize: '10.5px' }}>Popcorn ready 🍿</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* 3B. EDITORIAL NARRATIVE: "WHY CYPR VIAM" */}
        {/* ========================================================================= */}
        <section id="why-viam" style={{ marginBottom: '80px' }}>
          <div
            style={{
              background: L
                ? '#FFA18A'
                : 'linear-gradient(135deg, rgba(40, 20, 18, 0.95), rgba(20, 12, 10, 0.98))',
              borderRadius: '36px',
              padding: '60px 40px',
              border: '2px solid #000000',
              boxShadow: '0 20px 60px rgba(220, 110, 90, 0.35)',
              color: L ? '#000000' : '#FFFFFF'
            }}
          >
            <div style={{ textAlign: 'center', maxWidth: '760px', margin: '0 auto 50px' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 18px',
                  borderRadius: '48px',
                  background: '#FFEFEA',
                  border: '2px solid #000000',
                  color: '#000000',
                  fontWeight: 800,
                  fontSize: '12px',
                  letterSpacing: '0.5px',
                  marginBottom: '16px'
                }}
              >
                <Heart size={13} fill="#000000" color="#000000" /> CO-WATCHING ON CYPR VIAM
              </div>
              <h2
                style={{
                  fontSize: 'clamp(30px, 4.4vw, 48px)',
                  fontWeight: 900,
                  letterSpacing: '-1.5px',
                  margin: '0 0 18px',
                  color: L ? '#000000' : '#FFFFFF'
                }}
              >
                Because the Best Cinema is Meant to Be Shared.
              </h2>
              <p style={{ fontSize: '18px', color: L ? '#1A1A1A' : '#E2D5D0', lineHeight: 1.7, margin: 0, fontWeight: 600 }}>
                Whether you’re across continents, oceans, or opposite sides of the city, your movie nights shouldn't have to deal with awkward counted-down play buttons, audio echo, and annoying lag. CYPR ViAM was designed from the ground up to recreate the intimacy of sharing the exact same couch.
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: '24px'
              }}
            >
              {[
                {
                  icon: <Zap size={26} color="#000000" />,
                  title: 'Microsecond Sync, Zero Guesswork',
                  desc: 'Never count down "3, 2, 1, press play" over the phone again. When either partner pauses, scrubs, or buffers, both screens instantly sync to the exact same millisecond audio-video frame.'
                },
                {
                  icon: <Video size={26} color="#000000" />,
                  title: 'Face-to-Face Video Reactions',
                  desc: 'See their jaw drop when the plot twist hits. Crystal-clear WebRTC video overlay and spatial audio allow you to laugh, whisper, and react without interrupting the movie audio.'
                },
                {
                  icon: <ShieldCheck size={26} color="#000000" />,
                  title: 'Your Private Cinema Sanctuary',
                  desc: 'Your lounge is strictly your space. Optional entrance passcodes, Host knock approval, zero ads, and an automatic 2-hour inactivity purge ensure complete intimacy and safety.'
                }
              ].map((pillar) => (
                <div
                  key={pillar.title}
                  className="pof-card"
                  style={{
                    padding: '30px 24px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px',
                    background: L ? '#FFFFFF' : 'rgba(30, 20, 18, 0.95)',
                    border: '2px solid #000000',
                    borderRadius: '24px',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.1)'
                  }}
                >
                  <div
                    style={{
                      width: '52px',
                      height: '52px',
                      borderRadius: '16px',
                      backgroundColor: '#FFEFEA',
                      border: '1.5px solid #000000',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    {pillar.icon}
                  </div>
                  <h3 style={{ fontSize: '20px', fontWeight: 800, margin: 0, color: L ? '#000000' : '#FFFFFF' }}>
                    {pillar.title}
                  </h3>
                  <p style={{ fontSize: '14px', color: L ? '#443330' : '#D0C4C0', lineHeight: 1.65, margin: 0, fontWeight: 500 }}>
                    {pillar.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* 3C. REAL-TIME PERFORMANCE METRICS */}
        {/* ========================================================================= */}
        <section style={{ marginBottom: '80px' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '20px'
            }}
          >
            {[
              {
                num: '< 12ms',
                label: 'Sync Precision Latency',
                desc: 'Zero noticeable drift across continents',
                icon: <Zap size={22} color={L ? '#000000' : '#FFA18A'} />
              },
              {
                num: '100% P2P',
                label: 'WebRTC Direct Stream',
                desc: 'Crystal HD video without middleman servers',
                icon: <Video size={22} color={L ? '#000000' : '#FFA18A'} />
              },
              {
                num: '256-Bit',
                label: 'AES-GCM Cryptography',
                desc: 'End-to-end encrypted chat & call signals',
                icon: <Lock size={22} color={L ? '#000000' : '#FFA18A'} />
              },
              {
                num: '2-Hour',
                label: 'Inactivity Auto-Purge',
                desc: 'Automatic clean wiping for idle rooms',
                icon: <Clock size={22} color={L ? '#000000' : '#FFA18A'} />
              }
            ].map((stat) => (
              <div
                key={stat.label}
                className="pof-card"
                style={{
                  padding: '26px 22px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  background: L ? '#FFFFFF' : 'rgba(30, 20, 18, 0.95)',
                  border: L ? '2px solid #000000' : '1.5px solid rgba(255, 161, 138, 0.25)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span
                    style={{
                      fontSize: '32px',
                      fontWeight: 900,
                      letterSpacing: '-0.5px',
                      color: L ? '#000000' : '#FFA18A'
                    }}
                  >
                    {stat.num}
                  </span>
                  <div
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '14px',
                      backgroundColor: L ? '#FFA18A' : 'rgba(255, 161, 138, 0.15)',
                      border: L ? '1.5px solid #000000' : '1.5px solid rgba(255, 161, 138, 0.35)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    {stat.icon}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '15px', fontWeight: 800, color: L ? '#000000' : '#FFFFFF' }}>{stat.label}</div>
                  <div style={{ fontSize: '13px', color: L ? '#443330' : '#F5D0C5', marginTop: '2px', fontWeight: 500 }}>{stat.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ========================================================================= */}
        {/* 3D. BENTO FEATURE SUITE */}
        {/* ========================================================================= */}
        <section id="features" style={{ marginBottom: '90px' }}>
          <div style={{ textAlign: 'center', maxWidth: '640px', margin: '0 auto 50px' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 18px',
                borderRadius: '48px',
                background: L ? '#FFEFEA' : 'rgba(30, 20, 18, 0.85)',
                border: L ? '1.5px solid #000000' : '1.5px solid rgba(255, 161, 138, 0.35)',
                color: L ? '#000000' : '#FFA18A',
                fontWeight: 800,
                fontSize: '11px',
                marginBottom: '14px'
              }}
            >
              <Sparkles size={13} color={L ? '#000000' : '#FFA18A'} /> COMPLETE THEATER TOOLKIT
            </div>
            <h2 style={{ fontSize: 'clamp(28px, 4vw, 44px)', fontWeight: 900, letterSpacing: '-1px', margin: '0 0 14px', color: L ? '#000000' : '#FFFFFF' }}>
              Engineered for Intimacy & Raw Fidelity
            </h2>
            <p style={{ fontSize: '16px', color: L ? '#332220' : '#F5D0C5', margin: 0, fontWeight: 500 }}>
              Every feature is built around the feeling of physically sitting together on the couch, sharing snacks and laughter.
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: '24px'
            }}
          >
            {/* Bento 1: Microsecond Sync Engine (Wide) */}
            <div
              className="pof-card"
              style={{
                gridColumn: 'span 2',
                padding: '36px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minHeight: '320px',
                background: L ? '#FFFFFF' : 'rgba(30, 20, 18, 0.95)',
                border: L ? '2px solid #000000' : '1.5px solid rgba(255, 161, 138, 0.25)'
              }}
            >
              <div>
                <div
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '14px',
                    backgroundColor: L ? '#FFA18A' : 'rgba(255, 161, 138, 0.15)',
                    border: L ? '1.5px solid #000000' : '1.5px solid rgba(255, 161, 138, 0.35)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '20px'
                  }}
                >
                  <Zap size={24} color={L ? '#000000' : '#FFA18A'} />
                </div>
                <h3 style={{ fontSize: '24px', fontWeight: 800, margin: '0 0 10px', color: L ? '#000000' : '#FFFFFF' }}>
                  Microsecond Atomic Playback Engine
                </h3>
                <p style={{ fontSize: '15px', color: L ? '#332220' : '#F5D0C5', lineHeight: 1.6, maxWidth: '560px', fontWeight: 500 }}>
                  Never count down <em>"3, 2, 1, play"</em> again. When either partner clicks play, seeks through a movie, or buffers, our real-time WebSocket state machine locks both screens to the exact same audio-video millisecond.
                </p>
              </div>

              <div
                style={{
                  marginTop: '28px',
                  padding: '16px 20px',
                  borderRadius: '16px',
                  background: L ? '#FFEFEA' : 'rgba(40, 24, 21, 0.8)',
                  border: L ? '1.5px solid #000000' : '1px solid rgba(255, 161, 138, 0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div className="live-beacon-green" style={{ width: '8px', height: '8px' }} />
                  <span style={{ fontSize: '13px', fontWeight: 800, color: L ? '#000000' : '#FFFFFF' }}>Host & Guest Clocks: In Absolute Phase</span>
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <span style={{ fontSize: '11px', padding: '5px 12px', borderRadius: '48px', background: '#000000', color: '#FFFFFF', fontWeight: 800, border: '1px solid #000000' }}>
                    Drift: 0.00ms
                  </span>
                  <span style={{ fontSize: '11px', padding: '5px 12px', borderRadius: '48px', background: L ? '#FFEFEA' : 'rgba(255, 161, 138, 0.15)', color: L ? '#000000' : '#FFA18A', fontWeight: 800, border: L ? '1px solid #000000' : '1px solid rgba(255, 161, 138, 0.35)' }}>
                    120 FPS Lock
                  </span>
                </div>
              </div>
            </div>

            {/* Bento 2: WebRTC Face-to-Face Calling */}
            <div className="pof-card" style={{ padding: '36px', minHeight: '320px', background: L ? '#FFFFFF' : 'rgba(30, 20, 18, 0.95)', border: L ? '2px solid #000000' : '1.5px solid rgba(255, 161, 138, 0.25)' }}>
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '14px',
                  backgroundColor: L ? '#FFA18A' : 'rgba(255, 161, 138, 0.15)',
                  border: L ? '1.5px solid #000000' : '1.5px solid rgba(255, 161, 138, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '20px'
                }}
              >
                <Video size={24} color={L ? '#000000' : '#FFA18A'} />
              </div>
              <h3 style={{ fontSize: '22px', fontWeight: 800, margin: '0 0 10px', color: L ? '#000000' : '#FFFFFF' }}>
                Face-to-Face Video Calling
              </h3>
              <p style={{ fontSize: '14px', color: L ? '#332220' : '#F5D0C5', lineHeight: 1.6, fontWeight: 500 }}>
                Watch reactions in real time. Ultra-crisp HD video and clear spatial audio overlay right beside the theater screen with zero lag and picture-in-picture mode.
              </p>
            </div>

            {/* Bento 3: Passcode Vault & Knock Approval */}
            <div className="pof-card" style={{ padding: '36px', minHeight: '320px', background: L ? '#FFFFFF' : 'rgba(30, 20, 18, 0.95)', border: L ? '2px solid #000000' : '1.5px solid rgba(255, 161, 138, 0.25)' }}>
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '14px',
                  backgroundColor: L ? '#FFA18A' : 'rgba(255, 161, 138, 0.15)',
                  border: L ? '1.5px solid #000000' : '1.5px solid rgba(255, 161, 138, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '20px'
                }}
              >
                <Lock size={24} color={L ? '#000000' : '#FFA18A'} />
              </div>
              <h3 style={{ fontSize: '22px', fontWeight: 800, margin: '0 0 10px', color: L ? '#000000' : '#FFFFFF' }}>
                Passcode Lock & Knock Control
              </h3>
              <p style={{ fontSize: '14px', color: L ? '#332220' : '#F5D0C5', lineHeight: 1.6, fontWeight: 500 }}>
                Full host control. Protect your lounge with custom PIN codes. If someone knocks at your door, the Host gets a live prompt to approve or decline entrance.
              </p>
            </div>

            {/* Bento 4: Universal Streaming Resolver */}
            <div className="pof-card" style={{ padding: '36px', minHeight: '320px', background: L ? '#FFFFFF' : 'rgba(30, 20, 18, 0.95)', border: L ? '2px solid #000000' : '1.5px solid rgba(255, 161, 138, 0.25)' }}>
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '14px',
                  backgroundColor: L ? '#FFA18A' : 'rgba(255, 161, 138, 0.15)',
                  border: L ? '1.5px solid #000000' : '1.5px solid rgba(255, 161, 138, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '20px'
                }}
              >
                <Tv size={24} color={L ? '#000000' : '#FFA18A'} />
              </div>
              <h3 style={{ fontSize: '22px', fontWeight: 800, margin: '0 0 10px', color: L ? '#000000' : '#FFFFFF' }}>
                Universal Video Pipeline
              </h3>
              <p style={{ fontSize: '14px', color: L ? '#332220' : '#F5D0C5', lineHeight: 1.6, fontWeight: 500 }}>
                Paste YouTube links, direct MP4 URLs, cloud HLS streams, or use our Neural AI Command <code>/play &lt;title&gt;</code> to load cinema shows instantly.
              </p>
            </div>

            {/* Bento 5: Neural AI Assistant */}
            <div className="pof-card" style={{ padding: '36px', minHeight: '320px', background: L ? '#FFFFFF' : 'rgba(30, 20, 18, 0.95)', border: L ? '2px solid #000000' : '1.5px solid rgba(255, 161, 138, 0.25)' }}>
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '14px',
                  backgroundColor: L ? '#FFA18A' : 'rgba(255, 161, 138, 0.15)',
                  border: L ? '1.5px solid #000000' : '1.5px solid rgba(255, 161, 138, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '20px'
                }}
              >
                <Sparkles size={24} color={L ? '#000000' : '#FFA18A'} />
              </div>
              <h3 style={{ fontSize: '22px', fontWeight: 800, margin: '0 0 10px', color: L ? '#000000' : '#FFFFFF' }}>
                Neural Voice AI Companion
              </h3>
              <p style={{ fontSize: '14px', color: L ? '#332220' : '#F5D0C5', lineHeight: 1.6, fontWeight: 500 }}>
                Control your movie night hands-free. Speak commands to switch themes, search cinema releases, trigger volume, or ask for recommendations effortlessly.
              </p>
            </div>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* 3E. HOW IT WORKS: 3 SIMPLE STEPS */}
        {/* ========================================================================= */}
        <section id="how-it-works" style={{ marginBottom: '90px' }}>
          <div style={{ textAlign: 'center', maxWidth: '640px', margin: '0 auto 50px' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 18px',
                borderRadius: '48px',
                background: L ? '#FFEFEA' : 'rgba(30, 20, 18, 0.85)',
                border: L ? '1.5px solid #000000' : '1.5px solid rgba(255, 161, 138, 0.35)',
                color: L ? '#000000' : '#FFA18A',
                fontWeight: 800,
                fontSize: '11px',
                marginBottom: '14px'
              }}
            >
              <Radio size={13} color={L ? '#000000' : '#FFA18A'} /> 3 SIMPLE STEPS
            </div>
            <h2 style={{ fontSize: 'clamp(28px, 4vw, 44px)', fontWeight: 900, letterSpacing: '-1px', margin: '0 0 14px', color: L ? '#000000' : '#FFFFFF' }}>
              Ready in Under 10 Seconds
            </h2>
            <p style={{ fontSize: '16px', color: L ? '#332220' : '#F5D0C5', margin: 0, fontWeight: 500 }}>
              No complicated setups, no app installations, no credit cards required.
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '24px'
            }}
          >
            {[
              {
                step: '01',
                title: 'Create Your Private Lounge',
                desc: 'Click "Start Watching Free" to create an instant encrypted lounge with an optional passcode.'
              },
              {
                step: '02',
                title: 'Send the Link to Your Partner',
                desc: 'Copy your unique private invitation link or give them your 6-character room code.'
              },
              {
                step: '03',
                title: 'Stream, Laugh & React',
                desc: 'Queue up your movie, YouTube video, or show. Both screens lock in 0ms sync with HD webcam audio.'
              }
            ].map((s) => (
              <div
                key={s.step}
                className="pof-card"
                style={{
                  padding: '36px 28px',
                  position: 'relative',
                  background: L ? '#FFFFFF' : 'rgba(30, 20, 18, 0.95)',
                  border: L ? '2px solid #000000' : '1.5px solid rgba(255, 161, 138, 0.25)'
                }}
              >
                <div
                  style={{
                    fontSize: '48px',
                    fontWeight: 900,
                    color: '#FFA18A',
                    WebkitTextStroke: L ? '1.5px #000000' : '1.5px rgba(255, 161, 138, 0.5)',
                    marginBottom: '14px',
                    fontFamily: 'monospace'
                  }}
                >
                  {s.step}
                </div>
                <h4 style={{ fontSize: '20px', fontWeight: 800, margin: '0 0 10px', color: L ? '#000000' : '#FFFFFF' }}>
                  {s.title}
                </h4>
                <p style={{ fontSize: '14px', color: L ? '#443330' : '#F5D0C5', lineHeight: 1.6, margin: 0, fontWeight: 500 }}>
                  {s.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* ========================================================================= */}
        {/* 3F. REAL STORIES FROM COUPLES & FRIENDS */}
        {/* ========================================================================= */}
        <section id="stories" style={{ marginBottom: '90px' }}>
          <div style={{ textAlign: 'center', maxWidth: '640px', margin: '0 auto 50px' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 18px',
                borderRadius: '48px',
                background: L ? '#FFEFEA' : 'rgba(30, 20, 18, 0.85)',
                border: L ? '1.5px solid #000000' : '1.5px solid rgba(255, 161, 138, 0.35)',
                color: L ? '#000000' : '#FFA18A',
                fontWeight: 800,
                fontSize: '11px',
                marginBottom: '14px'
              }}
            >
              <Heart size={13} fill={L ? '#000000' : '#FFA18A'} color={L ? '#000000' : '#FFA18A'} /> REAL CONNECTIONS
            </div>
            <h2 style={{ fontSize: 'clamp(28px, 4vw, 44px)', fontWeight: 900, letterSpacing: '-1px', margin: '0 0 14px', color: L ? '#000000' : '#FFFFFF' }}>
              Loved by Long-Distance Couples
            </h2>
            <p style={{ fontSize: '16px', color: L ? '#332220' : '#F5D0C5', margin: 0, fontWeight: 500 }}>
              Connecting hearts across cities, continents, and time zones every single night.
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '24px'
            }}
          >
            {[
              {
                quote: 'Being in New York while my fiancé is in London used to make movie nights so frustrating with manual syncing. CYPR ViAM made it feel like we are in the same living room.',
                names: 'Sarah & Liam',
                city: 'New York ↔ London',
                distance: '3,459 mi',
                avatar: 'SL'
              },
              {
                quote: 'The video call alongside the synchronized 4K stream is mind-blowing. We can see each other laughing and crying at the exact same moment with zero lag.',
                names: 'Rohan & Ananya',
                city: 'Mumbai ↔ Bengaluru',
                distance: '612 mi',
                avatar: 'RA'
              },
              {
                quote: 'The private passcode and auto-purge privacy features give us total peace of mind. It’s our dedicated sanctuary for late night conversations and shows.',
                names: 'Elena & Mateo',
                city: 'Madrid ↔ Berlin',
                distance: '1,160 mi',
                avatar: 'EM'
              }
            ].map((t) => (
              <div
                key={t.names}
                className="pof-card"
                style={{
                  padding: '32px 26px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  background: L ? '#FFFFFF' : 'rgba(30, 20, 18, 0.95)',
                  border: L ? '2px solid #000000' : '1.5px solid rgba(255, 161, 138, 0.25)'
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star key={s} size={16} fill={L ? '#000000' : '#FFA18A'} color={L ? '#000000' : '#FFA18A'} />
                      ))}
                    </div>
                    <span className="pof-tag-chip" style={{ fontSize: '10.5px' }}>{t.distance}</span>
                  </div>
                  <p style={{ fontSize: '15px', color: L ? '#000000' : '#FFFFFF', lineHeight: 1.7, fontStyle: 'italic', margin: '0 0 20px', fontWeight: 600 }}>
                    "{t.quote}"
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div
                    style={{
                      width: '42px',
                      height: '42px',
                      borderRadius: '50%',
                      background: L ? '#000000' : '#FFA18A',
                      border: L ? '2px solid #000000' : '2px solid #FFA18A',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 800,
                      color: L ? '#FFFFFF' : '#000000',
                      fontSize: '13px'
                    }}
                  >
                    {t.avatar}
                  </div>
                  <div>
                    <div style={{ fontSize: '15px', fontWeight: 800, color: L ? '#000000' : '#FFFFFF' }}>{t.names}</div>
                    <div style={{ fontSize: '12px', color: L ? '#554440' : '#F5D0C5', fontWeight: 600 }}>{t.city}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ========================================================================= */}
        {/* 3G. FAQ ACCORDION */}
        {/* ========================================================================= */}
        <section id="faq" style={{ marginBottom: '90px' }}>
          <div style={{ textAlign: 'center', maxWidth: '640px', margin: '0 auto 50px' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 18px',
                borderRadius: '48px',
                background: L ? '#FFEFEA' : 'rgba(30, 20, 18, 0.85)',
                border: L ? '1.5px solid #000000' : '1.5px solid rgba(255, 161, 138, 0.35)',
                color: L ? '#000000' : '#FFA18A',
                fontWeight: 800,
                fontSize: '11px',
                marginBottom: '14px'
              }}
            >
              <HelpCircle size={13} color={L ? '#000000' : '#FFA18A'} /> COMMON QUESTIONS
            </div>
            <h2 style={{ fontSize: 'clamp(28px, 4vw, 44px)', fontWeight: 900, letterSpacing: '-1px', margin: '0 0 14px', color: L ? '#000000' : '#FFFFFF' }}>
              Frequently Asked Questions
            </h2>
            <p style={{ fontSize: '16px', color: L ? '#332220' : '#F5D0C5', margin: 0, fontWeight: 500 }}>
              Everything you need to know about our synchronization, video calling, and privacy.
            </p>
          </div>

          <div style={{ maxWidth: '800px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className="pof-card"
                  style={{
                    padding: '22px 26px',
                    cursor: 'pointer',
                    borderRadius: '24px',
                    background: L ? '#FFFFFF' : 'rgba(30, 20, 18, 0.95)',
                    border: L ? '2px solid #000000' : '1.5px solid rgba(255, 161, 138, 0.25)'
                  }}
                  onClick={() => toggleFaq(idx)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '14px' }}>
                    <span style={{ fontSize: '16px', fontWeight: 800, color: L ? '#000000' : '#FFFFFF' }}>
                      {faq.q}
                    </span>
                    <ChevronDown
                      size={18}
                      color={L ? '#000000' : '#FFA18A'}
                      style={{
                        transform: isOpen ? 'rotate(180deg)' : 'rotate(0)',
                        transition: 'transform 0.25s ease'
                      }}
                    />
                  </div>

                  {isOpen && (
                    <div style={{ marginTop: '14px', paddingTop: '14px', borderTop: L ? '1.5px solid #000000' : '1px solid rgba(255, 161, 138, 0.25)' }}>
                      <p style={{ fontSize: '14px', color: L ? '#332220' : '#F5D0C5', lineHeight: 1.7, margin: 0, fontWeight: 500 }}>
                        {faq.a}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* ========================================================================= */}
        {/* 3H. AUTHENTIC POF CALLOUT BANNER */}
        {/* ========================================================================= */}
        <section style={{ marginBottom: '80px' }}>
          <div className="pof-banner-coral" style={{ padding: '64px 36px', textAlign: 'center' }}>
            <div style={{ maxWidth: '640px', margin: '0 auto' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 18px',
                  borderRadius: '48px',
                  backgroundColor: '#000000',
                  border: '2px solid #000000',
                  color: '#FFFFFF',
                  fontWeight: 800,
                  fontSize: '11px',
                  marginBottom: '20px'
                }}
              >
                <Flame size={14} color="#FFA18A" /> START YOUR DATE TONIGHT
              </div>
              <h3 style={{ fontSize: 'clamp(32px, 4.4vw, 50px)', fontWeight: 900, letterSpacing: '-1.5px', margin: '0 0 16px', color: L ? '#000000' : '#FFFFFF' }}>
                Ready for Tonight's Movie Date?
              </h3>
              <p style={{ fontSize: '18px', color: L ? '#1A1A1A' : '#E2D5D0', lineHeight: 1.65, margin: '0 auto 34px', fontWeight: 600 }}>
                Create your lounge in seconds, send the link to your special someone, and lose yourselves in great cinema together.
              </p>
              <button
                onClick={openCreateRoom}
                className="pof-btn-pill-primary"
                style={{ padding: '16px 44px', fontSize: '16px', border: '2px solid #000000' }}
              >
                <Sparkles size={20} /> Launch Private Lounge
              </button>
            </div>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* 4. CLEAN MODERN FOOTER */}
        {/* ========================================================================= */}
        <footer
          style={{
            paddingTop: '36px',
            borderTop: L ? '2px solid #000000' : '1px solid rgba(255, 161, 138, 0.25)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '20px',
            fontSize: '13px',
            color: L ? '#000000' : '#D0C4C0',
            fontWeight: 700
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <img src="/viam_logo.png" alt="CYPR ViAM" style={{ height: '36px', width: 'auto', objectFit: 'contain' }} />
            <span>© 2026 CYPR ViAM Inc. Made with love for couples everywhere.</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="live-beacon-green" style={{ width: '8px', height: '8px' }} />
            <span style={{ color: L ? '#000000' : '#FFFFFF', fontWeight: 800, fontSize: '12px' }}>
              All Relay & Signaling Nodes Operational
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
            <a href="#why-viam" style={{ color: L ? '#000000' : '#D0C4C0', textDecoration: 'none' }}>Why ViAM</a>
            <a href="#sandbox" style={{ color: L ? '#000000' : '#D0C4C0', textDecoration: 'none' }}>Sandbox</a>
            <a href="#features" style={{ color: L ? '#000000' : '#D0C4C0', textDecoration: 'none' }}>Features</a>
            <a href="#how-it-works" style={{ color: L ? '#000000' : '#D0C4C0', textDecoration: 'none' }}>Guide</a>
            <a href="#stories" style={{ color: L ? '#000000' : '#D0C4C0', textDecoration: 'none' }}>Stories</a>
            <a href="#faq" style={{ color: L ? '#000000' : '#D0C4C0', textDecoration: 'none' }}>FAQ</a>
          </div>
        </footer>
      </main>

      {/* Floating Corner Fast-Action Button */}
      <div
        onClick={openCreateRoom}
        style={{
          position: 'fixed',
          bottom: '28px',
          right: '28px',
          zIndex: 999,
          width: '58px',
          height: '58px',
          borderRadius: '50%',
          background: '#000000',
          border: '2px solid #000000',
          color: '#FFA18A',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          boxShadow: '0 8px 30px rgba(0, 0, 0, 0.35)',
          transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
        }}
        onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.1) rotate(8deg)')}
        onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1) rotate(0deg)')}
        title="Create CYPR Private Lounge"
      >
        <Sparkles size={24} color="#FFA18A" />
      </div>

      {/* ========================================================================= */}
      {/* 5. MODAL SUITE PRESERVATION */}
      {/* ========================================================================= */}

      {/* Auth Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
        onSuccess={handleAuthSuccess}
        initialTab={authTab}
        inviteRoom={inviteRoom}
        theme={theme}
      />

      {/* Room Setup Modal */}
      <RoomModal
        isOpen={roomModalOpen}
        onClose={() => setRoomModalOpen(false)}
        userAccount={userAccount}
        theme={theme}
        defaultRoomId={
          new URLSearchParams(window.location.search).get('room') ||
          new URLSearchParams(window.location.search).get('join') ||
          ''
        }
        initialMode={roomModalMode}
        onJoinRoom={(roomData) => {
          setRoomModalOpen(false);
          onConnect?.(roomData);
        }}
      />

      {/* Profile Modal */}
      <ProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        userAccount={userAccount}
        theme={theme}
        onLogout={handleLogout}
        onRejoinRoom={(code) => {
          const finalName = name.trim() || userAccount?.name || 'Guest User';
          onConnect?.({ name: finalName, roomId: code.toLowerCase() });
        }}
        onPlayShow={() => {
          const finalName = name.trim() || userAccount?.name || 'Guest User';
          onConnect?.({ name: finalName, roomId: 'cinema' });
        }}
      />
    </div>
  );
}
