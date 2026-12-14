import React, { useEffect, useState } from 'react';
import {
  Check, ArrowUpRight, Video, Lock, Zap, MonitorPlay,
  Sparkles, Upload, Clock, Link as LinkIcon, Play, Film, MessageSquare
} from 'lucide-react';
import RoomServiceHeader from '../components/RoomServiceHeader';
import VoiceAssistant from '../components/VoiceAssistant';
import Footer from '../components/Footer';
import { SERVER_URL } from '../utils/apiUrl';

const formatSyncClock = (sec) => {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
};

function QuotaRing({ percent = 0, centerText, id, startColor = '#9EEFE5', endColor = '#F2DFBA' }) {
  const [fillPct, setFillPct] = useState(0);
  const size = 46;
  const stroke = 4.5;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;

  useEffect(() => {
    const t = setTimeout(() => setFillPct(Math.max(0, Math.min(100, percent))), 60);
    return () => clearTimeout(t);
  }, [percent]);

  const offset = circ - (fillPct / 100) * circ;

  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)', display: 'block' }}>
        <defs>
          <linearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={startColor} />
            <stop offset="100%" stopColor={endColor} />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--line)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.9s cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <span style={{
        position: 'absolute', inset: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: '11px', fontWeight: 700, color: 'var(--fg)', letterSpacing: '-0.02em'
      }}>
        {centerText}
      </span>
    </div>
  );
}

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
  theme = 'light'
}) {
  const [copied, setCopied] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [quota, setQuota] = useState(null);
  const isMediaActive = Boolean(mediaState?.url);

  useEffect(() => {
    const token = sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token');
    let controller;
    const refresh = async () => {
      controller?.abort();
      controller = new AbortController();
      const signal = controller.signal;
      if (!token) return;
      try {
        const response = await fetch(SERVER_URL + '/api/stream/quota', { cache: 'no-store', signal, headers: { Authorization: 'Bearer ' + token } });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!signal.aborted) setQuota(data);
      } catch { if (!signal.aborted) setQuota(null); }
    };
    setQuota(null);
    refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('user-quota-updated', refresh);
    const timer = setInterval(refresh, 30000);
    return () => {
      controller?.abort();
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('user-quota-updated', refresh);
    };
  }, [currentUser?.email]);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2400);
  };

  const copyInvite = () => {
    if (!roomId) return;
    const url = `${window.location.origin}/?room=${encodeURIComponent(roomId)}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    showToast('Lounge invite link copied');
    setTimeout(() => setCopied(false), 2000);
  };

  const memberNames = roomUsers.length > 0
    ? roomUsers.slice(0, 3).map((u) => u.name || 'Member').join(', ') + (roomUsers.length > 3 ? ` + ${roomUsers.length - 3} more` : '')
    : (currentUser?.name || 'You');

  const isLight = theme === 'light';
  const fg = isLight ? '#1D1D1F' : '#F5F5F7';
  const mut = isLight ? '#515154' : '#A1A1A6';
  const glassPill = isLight ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.10)';
  const glassBorder = isLight ? 'rgba(255, 255, 255, 0.90)' : 'rgba(255, 255, 255, 0.16)';
  const glassTile = isLight ? 'rgba(255, 255, 255, 0.72)' : 'rgba(28, 28, 34, 0.62)';
  const solidBg = isLight ? '#1D1D1F' : '#F5F5F7';
  const solidFg = isLight ? '#FFFFFF' : '#1D1D1F';
  const trackBg = isLight ? 'rgba(29, 29, 31, 0.06)' : 'rgba(255, 255, 255, 0.10)';
  const uploadPct = quota?.maxAllowed > 0 ? Math.min(100, Math.round((quota.used / quota.maxAllowed) * 100)) : 0;

  return (
    <div className="home-page" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', paddingBottom: '1.5rem', background: 'transparent', color: 'var(--fg)', position: 'relative' }}>
      <RoomServiceHeader
        activePage="home"
        roomId={roomId}
        currentUser={currentUser}
        theme={theme}
        onNavigate={onNavigate}
        onOpenHome={() => onNavigate?.('home')}
        onOpenProfile={onOpenProfile}
        onLeave={onLeave}
        onToggleTheme={onToggleTheme}
        tools={<VoiceAssistant onGlobalVoiceAction={onGlobalVoiceAction} theme={theme} showLabel={false} />}
      />

      {toastMsg && (
        <div className="toast on" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}

      {/* Wide Main Container (max-width: 1180px) */}
      <main className="home-bento-main">
        {/* Centered Hero Header */}
        <div className="ph" style={{ marginTop: '0.5rem', marginBottom: '0.25rem', textAlign: 'center' }}>
          <h1 style={{ fontFamily: 'var(--sans)', fontSize: 'clamp(1.85rem, 3vw, 2.5rem)', fontWeight: 700, letterSpacing: '-0.025em', margin: '0 0 0.4rem', color: fg }}>
            Welcome to your lounge
          </h1>
          <p style={{ color: mut, fontSize: '1rem', maxWidth: '40rem', margin: '0 auto', lineHeight: 1.55 }}>
            Watch synchronized video together with Zero Lag And Private Lounges.
          </p>
        </div>

        {/* ══ WIDE CO-WATCHING LOUNGE COMMAND HUB ══ */}
        <section className="card home-command-hub" aria-label="Live room command hub">
          {/* Mobile-Only Compact Room Header Row */}
          <div className="home-mobile-room-header">
            <div style={{ minWidth: 0 }}>
              <h2 style={{ margin: 0, fontSize: '21px', fontWeight: 700, lineHeight: 1.15, color: fg, letterSpacing: '-0.025em' }}>
                Main Lounge
              </h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px', fontSize: '11.5px', fontWeight: 500, color: mut, letterSpacing: '0.02em' }}>
                <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#9EEFE5', flexShrink: 0 }} />
                <span>ID: #{(roomId || 'LOUNGE').toUpperCase()}</span>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '3px', flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                {(roomUsers.length > 0 ? roomUsers : [{ name: currentUser?.name || 'You', avatar: currentUser?.avatar }]).slice(0, 3).map((user, idx) => (
                  <div
                    key={user.socketId || idx}
                    style={{
                      width: '34px', height: '34px', borderRadius: '50%',
                      background: glassPill,
                      border: `2px solid ${glassBorder}`,
                      marginLeft: idx > 0 ? '-10px' : 0,
                      display: 'grid', placeItems: 'center',
                      fontSize: '12px', fontWeight: 700, color: fg,
                      overflow: 'hidden', boxShadow: '0 2px 8px rgba(29, 29, 31, 0.06)'
                    }}
                    title={user.name}
                  >
                    {user.avatar
                      ? <img src={user.avatar} alt={user.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      : (user.name || 'U').charAt(0).toUpperCase()}
                  </div>
                ))}
              </div>
              <span style={{ fontSize: '11px', color: mut, fontWeight: 500 }}>
                {roomUsers.length || 1} online
              </span>
            </div>
          </div>

          {/* Tier A: Two-Column Split */}
          <div className="home-hub-tier-a">
            {/* Left Column: Room Info & Online Members */}
            <div className="home-hub-left">
              <div className="home-desktop-room-meta">
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '5px 12px',
                  borderRadius: '9999px',
                  background: glassPill,
                  border: `1px solid ${glassBorder}`,
                  fontSize: '12px',
                  fontWeight: 600,
                  color: fg
                }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#9EEFE5', border: '1px solid rgba(29, 29, 31, 0.16)' }} />
                  <span>Room Active &bull; ID: #{(roomId || 'LOUNGE').toUpperCase()}</span>
                </span>
              </div>

              <h2 className="home-desktop-room-meta" style={{ fontFamily: 'var(--mont)', fontSize: '1.65rem', fontWeight: 700, letterSpacing: '-0.02em', margin: 0, color: fg }}>
                Co-watching lounge hub
              </h2>

              <p className="home-desktop-room-meta" style={{ fontSize: '0.92rem', color: mut, margin: 0, lineHeight: 1.55, maxWidth: '540px' }}>
                Your centralized command deck for synchronized co-watching, encrypted lounge messaging, peer-to-peer calls, and AI cinema picks.
              </p>

              {/* Members Online Row */}
              <div className="home-desktop-room-meta" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '12px', color: mut, fontWeight: 500 }}>
                  Members Online ({roomUsers.length || 1})
                </span>
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  {(roomUsers.length > 0 ? roomUsers : [{ name: currentUser?.name || 'You', avatar: currentUser?.avatar }]).slice(0, 4).map((user, idx) => (
                    <div
                      key={user.socketId || idx}
                      style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '50%',
                        background: glassPill,
                        border: `1.5px solid ${glassBorder}`,
                        marginLeft: idx > 0 ? '-8px' : 0,
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        color: fg,
                        overflow: 'hidden'
                      }}
                      title={user.name}
                    >
                      {user.avatar
                        ? <img src={user.avatar} alt={user.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        : (user.name || 'U').charAt(0).toUpperCase()}
                    </div>
                  ))}
                </div>
                <span style={{
                  padding: '4px 11px',
                  borderRadius: '9999px',
                  background: glassPill,
                  border: `1px solid ${glassBorder}`,
                  fontSize: '12px',
                  fontWeight: 500,
                  color: fg
                }}>
                  {memberNames}
                </span>
              </div>

              {/* Primary Navigation CTAs */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginTop: '4px' }}>
                <button
                  type="button"
                  onClick={onOpenCinema}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    padding: '10px 22px',
                    borderRadius: '9999px',
                    background: solidBg,
                    color: solidFg,
                    border: 'none',
                    fontSize: '0.9rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  <span>Go to Cinema</span>
                  <ArrowUpRight size={15} strokeWidth={1.5} />
                </button>

                <button
                  type="button"
                  onClick={copyInvite}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    padding: '10px 18px',
                    borderRadius: '9999px',
                    background: glassPill,
                    border: `1px solid ${glassBorder}`,
                    color: fg,
                    fontSize: '0.9rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  <LinkIcon size={14} strokeWidth={1.5} />
                  <span>{copied ? 'Copied' : 'Invite'}</span>
                </button>
              </div>
            </div>

            {/* Right Column: Live "Now Streaming" Preview Card */}
            <div className="home-hub-right">
              {isMediaActive ? (
                <>
                  {mediaState.poster && (
                    <img
                      src={mediaState.poster}
                      alt=""
                      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
                      onError={(e) => { e.currentTarget.hidden = true; }}
                    />
                  )}
                  <div style={{ position: 'relative', zIndex: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px' }}>
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '4px 10px',
                      borderRadius: '9999px',
                      background: 'rgba(255, 255, 255, 0.85)',
                      color: '#1D1D1F',
                      fontSize: '11px',
                      fontWeight: 600
                    }}>
                      <Zap size={11} strokeWidth={1.5} />
                      <span>NOW STREAMING</span>
                    </span>
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '4px 10px',
                      borderRadius: '9999px',
                      background: 'rgba(29, 29, 31, 0.70)',
                      color: '#FFFFFF',
                      fontSize: '11px',
                      fontWeight: 500
                    }}>
                      <span>&bull; {mediaState.sourceType === 'hls' ? 'HLS Stream' : '1080p Stream'}</span>
                    </span>
                  </div>

                  <div style={{
                    position: 'relative',
                    zIndex: 2,
                    marginTop: 'auto',
                    padding: '28px 14px 14px',
                    background: 'linear-gradient(to top, rgba(29, 29, 31, 0.86) 0%, rgba(29, 29, 31, 0.45) 60%, transparent 100%)',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'flex-end',
                    justifyContent: 'space-between',
                    gap: '10px'
                  }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.98rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {mediaState.title || 'Active Stream'}
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'rgba(255, 255, 255, 0.78)' }}>
                        {mediaState.sourceType ? mediaState.sourceType.toUpperCase() : 'Synced Lounge'}
                      </div>
                    </div>
                    <div style={{ fontSize: '11px', fontWeight: 600, whiteSpace: 'nowrap', color: 'rgba(255, 255, 255, 0.92)' }}>
                      Sync: {formatSyncClock(mediaState.currentTime)} &bull; {mediaState.isPlaying ? 'Active' : 'Paused'}
                    </div>
                  </div>
                </>
              ) : (
                <div style={{
                  flex: 1,
                  padding: '24px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  gap: '12px'
                }}>
                  <div style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '9999px',
                    background: glassPill,
                    border: `1px solid ${glassBorder}`,
                    display: 'grid',
                    placeItems: 'center',
                    color: fg
                  }}>
                    <Play size={18} strokeWidth={1.5} />
                  </div>
                  <div>
                    <div style={{ fontSize: '1rem', fontWeight: 600, color: fg }}>
                      No active stream
                    </div>
                    <div style={{ fontSize: '0.82rem', color: mut, marginTop: '2px' }}>
                      Select a film, paste a link, or upload a file to begin.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenCinema}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '8px 16px',
                      borderRadius: '9999px',
                      background: glassPill,
                      border: `1px solid ${glassBorder}`,
                      color: fg,
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    <span>Pick a Movie</span>
                    <ArrowUpRight size={14} strokeWidth={1.5} />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Tier B: Nested Credits, Upload Quota & Session Limit Strip */}
          <div className="home-hub-tier-b">
            {/* 1. AI Chat Credits */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '11px' }}>
              <QuotaRing
                id="viam-ai-ring"
                percent={currentUser?.quota?.aiCredits != null ? Math.min(100, Math.round((currentUser.quota.aiCredits / 70) * 100)) : 0}
                centerText={currentUser?.quota?.aiCredits != null ? `${currentUser.quota.aiCredits}` : 'AI'}
                startColor="#9EEFE5"
                endColor="#F2DFBA"
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', color: mut }}>
                  <Sparkles size={12} strokeWidth={1.5} />
                  <span>AI Chat Credits</span>
                </div>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: fg }}>
                  {currentUser?.quota?.aiCredits != null ? `${currentUser.quota.aiCredits} / 70 this week` : 'Included'}
                </div>
                <div style={{ fontSize: '11px', color: mut }}>
                  {currentUser?.quota?.aiCredits != null ?  `${currentUser.quota.aiTodayRemaining ?? 0} of 10 available today` : 'See plan details'}
                </div>
              </div>
            </div>

            {/* 2. Upload Quota Used */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '11px' }}>
              <QuotaRing
                id="viam-upload-ring"
                percent={uploadPct > 0 ? uploadPct : (quota ? 10 : 0)}
                centerText={quota ? `${quota.used}/${quota.maxAllowed}` : '0/0'}
                startColor="#F2DFBA"
                endColor="#E8C7CA"
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', color: mut }}>
                  <Upload size={12} strokeWidth={1.5} />
                  <span>Upload Quota</span>
                </div>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: fg }}>
                  {quota ? `${quota.remaining} left of ${quota.maxAllowed}` : 'Unavailable'}
                </div>
                <div style={{ fontSize: '11px', color: mut }}>
                  {quota ? `${quota.used} used this week` : 'Check connection'}
                </div>
              </div>
            </div>

            {/* 3. Session Limit */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: mut }}>
                <Clock size={13} strokeWidth={1.5} />
                <span>Session Limit</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.9rem', fontWeight: 600, color: fg }}>5h Continuous Lounge</span>
                <span style={{
                  padding: '2px 8px',
                  borderRadius: '9999px',
                  background: glassPill,
                  border: `1px solid ${glassBorder}`,
                  fontSize: '11px',
                  fontWeight: 500,
                  color: mut
                }}>
                  {quota ? (quota.plan === 'night_owl_pass' ? 'Night Owl Pass' : quota.tier + ' tier') : 'Plan unavailable'}
                </span>
              </div>
            </div>

            {/* 4. Action Link */}
            <button
              type="button"
              onClick={() => onNavigate?.('upgrade')}
              style={{
                padding: '9px 16px',
                borderRadius: '9999px',
                background: glassPill,
                border: `1px solid ${glassBorder}`,
                color: fg,
                fontSize: '0.84rem',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              <span>Top Up / View Plan</span>
              <ArrowUpRight size={14} strokeWidth={1.5} />
            </button>
          </div>
        </section>

        {/* Mobile-Only 2-Row Bento Credits, Quota & Session Limit */}
        <section className="home-mobile-bento-stats" aria-label="Credits and quota">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            {/* Left Tile: AI Credits */}
            <div style={{
              background: glassTile,
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              borderRadius: '18px',
              padding: '14px',
              border: `1px solid ${glassBorder}`,
              display: 'flex', flexDirection: 'column', gap: '4px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', color: mut }}>
                <Sparkles size={12} strokeWidth={1.5} />
                <span>AI Credits</span>
              </div>
              <div style={{ fontSize: '17px', fontWeight: 700, color: fg, marginTop: '2px' }}>
                {currentUser?.quota?.aiCredits != null ? `${currentUser.quota.aiCredits} / 70 this week` : 'Included'}
              </div>
              <div style={{ fontSize: '11px', color: mut, marginBottom: '6px' }}>
                {currentUser?.quota?.aiCredits != null ?  `${currentUser.quota.aiTodayRemaining ?? 0} of 10 available today` : 'See plan details'}
              </div>
              <div style={{ width: '100%', height: '3px', borderRadius: '9999px', background: trackBg, overflow: 'hidden', marginTop: 'auto' }}>
                <div style={{ width: '84%', height: '100%', background: '#9EEFE5', borderRadius: '9999px' }} />
              </div>
            </div>

            {/* Right Tile: Upload Quota */}
            <div style={{
              background: glassTile,
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              borderRadius: '18px',
              padding: '14px',
              border: `1px solid ${glassBorder}`,
              display: 'flex', flexDirection: 'column', gap: '4px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', color: mut }}>
                <Upload size={12} strokeWidth={1.5} />
                <span>Upload Quota</span>
              </div>
              <div style={{ fontSize: '17px', fontWeight: 700, color: fg, marginTop: '2px' }}>
                {quota ? `${quota.remaining} left of ${quota.maxAllowed}` : 'Unavailable'}
              </div>
              <div style={{ fontSize: '11px', color: mut, marginBottom: '6px' }}>
                {quota ? `${quota.used} used this week` : 'Check connection'}
              </div>
              <div style={{ width: '100%', height: '3px', borderRadius: '9999px', background: trackBg, overflow: 'hidden', marginTop: 'auto' }}>
                <div style={{ width: `${quota ? (quota.used > 0 ? uploadPct : 100) : 0}%`, height: '100%', background: 'linear-gradient(90deg, #9EEFE5, #F2DFBA)', borderRadius: '9999px', transition: 'width 0.5s ease' }} />
              </div>
            </div>
          </div>

          {/* Row 2: Full-Width Session & Plan Strip */}
          <div
            onClick={() => onNavigate?.('upgrade')}
            role="button"
            tabIndex={0}
            style={{
              background: glassTile,
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              borderRadius: '18px',
              padding: '12px 14px',
              border: `1px solid ${glassBorder}`,
              display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px',
              cursor: 'pointer'
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: mut }}>
                <Clock size={12} strokeWidth={1.5} />
                <span>Session Limit</span>
              </div>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: fg, marginTop: '2px' }}>
                5h Continuous Lounge
              </div>
            </div>
            <span style={{
              background: glassPill,
              border: `1px solid ${glassBorder}`,
              borderRadius: '9999px',
              padding: '4px 10px',
              fontSize: '10px',
              fontWeight: 700,
              color: fg,
              textTransform: 'uppercase',
              letterSpacing: '0.03em',
              flexShrink: 0
            }}>
              {quota ? (quota.plan === 'night_owl_pass' ? 'NIGHT OWL PASS' : `${String(quota.tier || 'FREE').toUpperCase()} TIER`) : 'FREE TIER'}
            </span>
          </div>
        </section>

        {/* ══ MOBILE-ONLY 2+1 BENTO LOUNGE FACILITIES & HUBS ══ */}
        <section className="home-mobile-facilities" aria-label="Lounge facilities">
          <div style={{ margin: '10px 0 12px', padding: '0 2px' }}>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: fg, lineHeight: 1.2 }}>
              Lounge Facilities &amp; Hubs
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '12.5px', color: mut }}>
              Select a facility to open
            </p>
          </div>

          <div className="home-mobile-bento-2plus1">
            {/* Top-Left: Cinema Lounge */}
            <div
              className="home-mobile-bento-card"
              role="button"
              tabIndex={0}
              onClick={onOpenCinema}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
                <Film size={20} strokeWidth={1.5} color={fg} />
                <span className="home-mobile-arrow-btn">
                  <ArrowUpRight size={14} strokeWidth={2} color={solidFg} />
                </span>
              </div>
              <div>
                <div style={{ fontSize: '15px', fontWeight: 700, color: fg }}>Cinema Lounge</div>
                <div style={{ fontSize: '11.5px', color: mut, marginTop: '3px' }}>4K sync watch &amp; links</div>
              </div>
            </div>

            {/* Top-Right: Lounge Chat */}
            <div
              className="home-mobile-bento-card"
              role="button"
              tabIndex={0}
              onClick={onOpenChat}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
                <MessageSquare size={20} strokeWidth={1.5} color={fg} />
                <span className="home-mobile-arrow-btn">
                  <ArrowUpRight size={14} strokeWidth={2} color={solidFg} />
                </span>
              </div>
              <div>
                <div style={{ fontSize: '15px', fontWeight: 700, color: fg }}>Lounge Chat</div>
                <div style={{ fontSize: '11.5px', color: mut, marginTop: '3px' }}>Encrypted DMs &amp; reactions</div>
              </div>
            </div>

            {/* Bottom Full-Width: ViAM AI Companion */}
            <div
              className="home-mobile-bento-card"
              role="button"
              tabIndex={0}
              onClick={onOpenAI}
              style={{
                gridColumn: 'span 2',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px'
              }}
            >
              <Sparkles size={22} strokeWidth={1.5} color={fg} style={{ flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '15px', fontWeight: 700, color: fg }}>ViAM AI Companion</div>
                <div style={{ fontSize: '11.5px', color: mut, marginTop: '2px' }}>
                  Scene search, plot insights &amp; movie picks
                </div>
              </div>
              <span className="home-mobile-arrow-btn">
                <ArrowUpRight size={14} strokeWidth={1.8} />
              </span>
            </div>
          </div>
        </section>

        {/* ══ SYMMETRICAL 3-COLUMN LOUNGE FACILITIES & HUBS (DESKTOP) ══ */}
        <section className="home-desktop-facilities">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '8px' }}>
            <h2 style={{ fontFamily: 'var(--mont)', fontSize: '1.3rem', fontWeight: 600, margin: 0, color: fg }}>
              Lounge Facilities &amp; Hubs
            </h2>
            <span style={{ fontSize: '0.85rem', color: mut }}>
              Select a facility to open
            </span>
          </div>

          <div className="home-facilities-grid">
            {/* Card 1: Cinema Co-Watch Lounge */}
            <article className="card home-facility-card">
              <div>
                <span style={{
                  display: 'inline-block',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  padding: '3px 10px',
                  borderRadius: '9999px',
                  background: glassPill,
                  border: `1px solid ${glassBorder}`,
                  color: fg,
                  marginBottom: '12px'
                }}>
                  &bull; CINEMA LOUNGE
                </span>
                <h3 style={{ fontFamily: 'var(--mont)', fontSize: '1.25rem', fontWeight: 600, margin: '0 0 0.4rem', color: fg }}>
                  Cinema Co-Watch Lounge
                </h3>
                <p style={{ fontSize: '0.88rem', color: mut, margin: '0 0 1.25rem', lineHeight: 1.55 }}>
                  Synchronized streaming player with YouTube, direct MP4, multiple servers, and in-sync timeline controls.
                </p>
                <div style={{ borderTop: '1px solid var(--line)', paddingTop: '1rem', marginBottom: '1.5rem' }}>
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    {['Zero-drift sync mesh', 'YouTube and direct links', 'Face-cam live overlay'].map((item) => (
                      <li key={item} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem', color: fg }}>
                        <Check size={15} strokeWidth={1.5} style={{ color: fg, flexShrink: 0 }} />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <button type="button" className="home-facility-cta" onClick={onOpenCinema}>
                <span>Open cinema theater</span>
                <ArrowUpRight size={15} strokeWidth={1.5} />
              </button>
            </article>

            {/* Card 2: Lounge Chat & Reactions */}
            <article className="card home-facility-card">
              <div>
                <span style={{
                  display: 'inline-block',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  padding: '3px 10px',
                  borderRadius: '9999px',
                  background: glassPill,
                  border: `1px solid ${glassBorder}`,
                  color: fg,
                  marginBottom: '12px'
                }}>
                  &bull; CHAT
                </span>
                <h3 style={{ fontFamily: 'var(--mont)', fontSize: '1.25rem', fontWeight: 600, margin: '0 0 0.4rem', color: fg }}>
                  Lounge Chat &amp; Reactions
                </h3>
                <p style={{ fontSize: '0.88rem', color: mut, margin: '0 0 1.25rem', lineHeight: 1.55 }}>
                  Real-time encrypted messages, direct 1-on-1 member threads, voice notes, and floating reactions.
                </p>
                <div style={{ borderTop: '1px solid var(--line)', paddingTop: '1rem', marginBottom: '1.5rem' }}>
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    {['Encrypted group thread', '1-on-1 direct member DM', 'Cinema floating reactions'].map((item) => (
                      <li key={item} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem', color: fg }}>
                        <Check size={15} strokeWidth={1.5} style={{ color: fg, flexShrink: 0 }} />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <button type="button" className="home-facility-cta" onClick={onOpenChat}>
                <span>Open Lounge Chat</span>
                <ArrowUpRight size={15} strokeWidth={1.5} />
              </button>
            </article>

            {/* Card 3: ViAM AI Cinema Companion */}
            <article className="card home-facility-card">
              <div>
                <span style={{
                  display: 'inline-block',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  padding: '3px 10px',
                  borderRadius: '9999px',
                  background: glassPill,
                  border: `1px solid ${glassBorder}`,
                  color: fg,
                  marginBottom: '12px'
                }}>
                  &bull; VIAM AI
                </span>
                <h3 style={{ fontFamily: 'var(--mont)', fontSize: '1.25rem', fontWeight: 600, margin: '0 0 0.4rem', color: fg }}>
                  ViAM AI Cinema Companion
                </h3>
                <p style={{ fontSize: '0.88rem', color: mut, margin: '0 0 1.25rem', lineHeight: 1.55 }}>
                  Film recommendations, actor trivia, scene explanations, and intelligent subtitle analysis by ViAM AI.
                </p>
                <div style={{ borderTop: '1px solid var(--line)', paddingTop: '1rem', marginBottom: '1.5rem' }}>
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    {['Personalized movie picks', 'Deep scene & plot insight', 'Conversational history drawer'].map((item) => (
                      <li key={item} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem', color: fg }}>
                        <Check size={15} strokeWidth={1.5} style={{ color: fg, flexShrink: 0 }} />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <button type="button" className="home-facility-cta" onClick={onOpenAI}>
                <span>Open ViAM AI</span>
                <ArrowUpRight size={15} strokeWidth={1.5} />
              </button>
            </article>
          </div>
        </section>

        {/* ══ COMPACT 4-COLUMN QUICK ACTIONS & STATIONS ROW (DESKTOP) ══ */}
        <section className="home-desktop-stations">
          <h2 style={{ fontFamily: 'var(--mont)', fontSize: '1.2rem', fontWeight: 600, marginBottom: '1rem', color: fg }}>
            Quick Actions &amp; Stations
          </h2>

          <div className="home-stations-grid">
            <div className="card" onClick={() => (onOpenCall ? onOpenCall(true, true) : onOpenCinema())} style={{ padding: '1.25rem', cursor: 'pointer' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <Video size={19} strokeWidth={1.5} style={{ color: fg }} />
                <span className="st" style={{ color: mut }}>Online</span>
              </div>
              <h4 style={{ fontFamily: 'var(--mont)', fontSize: '1rem', fontWeight: 600, margin: '0 0 0.25rem', color: fg }}>
                Duo Video Call
              </h4>
              <p style={{ fontSize: '0.82rem', color: mut, margin: 0 }}>
                HD peer-to-peer WebRTC video and audio channel with camera toggle.
              </p>
            </div>

            <div className="card" onClick={onOpenCinema} style={{ padding: '1.25rem', cursor: 'pointer' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <MonitorPlay size={19} strokeWidth={1.5} style={{ color: fg }} />
                <span className="st" style={{ color: mut }}>1080p</span>
              </div>
              <h4 style={{ fontFamily: 'var(--mont)', fontSize: '1rem', fontWeight: 600, margin: '0 0 0.25rem', color: fg }}>
                Screen Share
              </h4>
              <p style={{ fontSize: '0.82rem', color: mut, margin: 0 }}>
                Stream your desktop tab, window, or local player directly to viewers.
              </p>
            </div>

            <div className="card" onClick={() => (onOpenProfile ? onOpenProfile() : onNavigate?.('profile'))} style={{ padding: '1.25rem', cursor: 'pointer' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <Lock size={19} strokeWidth={1.5} style={{ color: fg }} />
                <span className="st" style={{ color: mut }}>Secured</span>
              </div>
              <h4 style={{ fontFamily: 'var(--mont)', fontSize: '1rem', fontWeight: 600, margin: '0 0 0.25rem', color: fg }}>
                Room Security
              </h4>
              <p style={{ fontSize: '0.82rem', color: mut, margin: 0 }}>
                Set room passcodes, host approval, and guest invite permissions.
              </p>
            </div>

            <div className="card" onClick={() => onNavigate?.('upgrade')} style={{ padding: '1.25rem', cursor: 'pointer' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <Zap size={19} strokeWidth={1.5} style={{ color: fg }} />
                <span className="st" style={{ color: mut }}>From ₹9</span>
              </div>
              <h4 style={{ fontFamily: 'var(--mont)', fontSize: '1rem', fontWeight: 600, margin: '0 0 0.25rem', color: fg }}>
                Upgrade Lounge Pass
              </h4>
              <p style={{ fontSize: '0.82rem', color: mut, margin: 0 }}>
                Unlock 10 uploaded movies, 5-hour continuous lounges, and VIP badge.
              </p>
            </div>
          </div>
        </section>
      </main>

      <Footer onNavigate={onNavigate} />
    </div>
  );
}
