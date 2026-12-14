import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Film, MessageSquare, Sparkles, Upload, Users } from 'lucide-react';
import RoomServiceHeader from '../components/RoomServiceHeader';
import Footer from '../components/Footer';
import { SERVER_URL } from '../utils/apiUrl';

function PlatformFeedback() {
  const [status, setStatus] = useState('');
  const [sending, setSending] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const token = sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token');
    setSending(true);
    try {
      const response = await fetch(SERVER_URL + '/api/feedback', {
        method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: data.get('category'), rating: Number(data.get('rating')) })
      });
      setStatus(response.ok ? 'Feedback sent.' : 'Could not send feedback. Try again.');
    } catch {
      setStatus('Could not send feedback. Try again.');
    } finally { setSending(false); }
  }
  return <form className="card usage-history" onSubmit={submit}>
    <h2>Platform feedback</h2>
    <label>Category <select className="fld" name="category"><option value="general">General</option><option value="playback">Playback</option><option value="rooms">Rooms</option><option value="ai">AI</option></select></label>
    <label>Rating <select className="fld" name="rating" defaultValue="5">{[1, 2, 3, 4, 5].map(rating => <option key={rating}>{rating}</option>)}</select></label>
    <button className="btn outline" disabled={sending}>Send feedback</button>
    <p role="status">{status}</p>
  </form>;
}
const historyMeta = {
  ai_credit_used: { label: 'AI credits used', category: 'AI', icon: 'ai' },
  ai_request_used: { label: 'AI request', category: 'AI', icon: 'ai' },
  upload_credit_used: { label: 'Upload credit used', category: 'Upload', icon: 'upload' },
  room_created: { label: 'Room created', category: 'Room', icon: 'room' },
  room_deleted: { label: 'Room deleted', category: 'Room', icon: 'room' }
};

function formatTierLabel(quota) {
  if (!quota) return 'Free Tier';
  if (quota.plan === 'night_owl_pass') return 'Night Owl Pass';
  const raw = String(quota.tier || 'free').trim();
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase() + ' Tier';
}

function AllowanceBar({ label, remaining, limit, resetAt, fallbackResetText, isLight }) {
  const safeLimit = Math.max(1, Number(limit) || 1);
  const safeRem = Math.max(0, Math.min(safeLimit, Number(remaining) || 0));
  const pct = Math.round((safeRem / safeLimit) * 100);
  const fg = isLight ? '#1D1D1F' : '#F5F5F7';
  const mut = isLight ? '#515154' : '#A1A1A6';
  const track = isLight ? 'rgba(29, 29, 31, 0.07)' : 'rgba(255, 255, 255, 0.10)';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px', fontSize: '13px' }}>
        <span style={{ color: mut, fontWeight: 500 }}>{label}</span>
        <strong style={{ color: fg, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
          {remaining ?? 0} of {limit ?? 0} available
        </strong>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={safeLimit}
        aria-valuenow={safeRem}
        style={{ width: '100%', height: '5px', borderRadius: '9999px', background: track, overflow: 'hidden' }}
      >
        <div
          style={{
            width: `${pct}%`,
            height: '100%',
            borderRadius: '9999px',
            background: fg,
            transition: 'width 0.45s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
        />
      </div>
      <small style={{ fontSize: '11.5px', color: mut }}>
        {resetAt
          ? `Resets ${new Date(resetAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`
          : (fallbackResetText || 'Timer starts when credits are used')}
      </small>
    </div>
  );
}

export default function UsagePage({ currentUser, roomId, theme, onNavigate, onOpenProfile, onLeave, onGlobalVoiceAction, onToggleTheme }) {
  const [quota, setQuota] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  const isLight = theme === 'light';
  const fg = isLight ? '#1D1D1F' : '#F5F5F7';
  const mut = isLight ? '#515154' : '#A1A1A6';
  const cardGlass = {
    background: isLight ? 'rgba(255, 255, 255, 0.62)' : 'rgba(28, 28, 34, 0.56)',
    backdropFilter: 'blur(24px) saturate(180%)',
    WebkitBackdropFilter: 'blur(24px) saturate(180%)',
    border: isLight ? '1px solid rgba(255, 255, 255, 0.88)' : '1px solid rgba(255, 255, 255, 0.14)',
    boxShadow: isLight ? '0 12px 36px rgba(0, 0, 0, 0.04)' : '0 12px 36px rgba(0, 0, 0, 0.35)'
  };
  const pillGlass = {
    background: isLight ? 'rgba(255, 255, 255, 0.72)' : 'rgba(255, 255, 255, 0.09)',
    backdropFilter: 'blur(20px) saturate(180%)',
    WebkitBackdropFilter: 'blur(20px) saturate(180%)',
    border: isLight ? '1px solid rgba(255, 255, 255, 0.88)' : '1px solid rgba(255, 255, 255, 0.16)'
  };

  useEffect(() => {
    const controller = new AbortController();
    const token = sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token');
    setError('');
    fetch(SERVER_URL + '/api/stream/quota?history=1', {
      headers: { Authorization: 'Bearer ' + (token || '') },
      cache: 'no-store',
      signal: controller.signal
    }).then(async response => {
      if (!response.ok) throw new Error('Could not load usage. Check your sign-in and try again.');
      setQuota(await response.json());
    }).catch(err => {
      if (!controller.signal.aborted) setError(err.message);
    });
    return () => controller.abort();
  }, [attempt, currentUser?.id]);

  const dailyRemaining = quota ? (quota.aiDailyRemaining ?? quota.aiTodayRemaining ?? 0) : 0;
  const weeklyRemaining = quota?.aiCredits ?? 0;
  const uploadRemaining = quota?.remaining ?? 0;
  const uploadMax = quota?.maxAllowed ?? 1;
  const ownedRooms = quota?.ownedRooms ?? 0;
  const roomLimit = quota?.roomLimit ?? 2;
  const roomPct = Math.min(100, Math.round((ownedRooms / Math.max(1, roomLimit)) * 100));
  const roomsAvailable = Math.max(0, roomLimit - ownedRooms);

  return (
    <div className="app-surface" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', position: 'relative', background: 'transparent' }}>
      <div className="bg" aria-hidden="true"><i className="g"></i><i className="h"></i></div>

      <RoomServiceHeader
        activePage="profile"
        currentUser={currentUser}
        roomId={roomId}
        theme={theme}
        onNavigate={onNavigate}
        onOpenHome={() => onNavigate?.('home')}
        onOpenProfile={onOpenProfile}
        onLeave={onLeave}
        onGlobalVoiceAction={onGlobalVoiceAction}
        onToggleTheme={onToggleTheme}
      />

      <main className="usage-apple-main">
        {/* Top Back Pill */}
        <div style={{ marginBottom: '16px' }}>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            style={{
              ...pillGlass,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '8px 16px',
              borderRadius: '9999px',
              color: fg,
              fontSize: '13.5px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <ArrowLeft size={14} strokeWidth={1.6} />
            <span>Back to settings</span>
          </button>
        </div>

        {/* Clean Borderless Display Header Row */}
        <div className="usage-apple-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px', marginBottom: '24px', background: 'transparent' }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '30px', fontWeight: 800, color: fg, lineHeight: 1.15, letterSpacing: '-0.025em' }}>
              Usage &amp; credits
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: '14px', color: mut }}>
              Check what you have left, allowance limits, and when your quotas reset.
            </p>
          </div>

          {quota && !error && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span style={{
                ...pillGlass,
                padding: '9px 16px',
                borderRadius: '9999px',
                fontSize: '13px',
                fontWeight: 600,
                color: mut
              }}>
                Current: {formatTierLabel(quota)}
              </span>
              <button
                type="button"
                onClick={() => onNavigate('upgrade')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '10px 20px',
                  borderRadius: '9999px',
                  background: isLight ? '#1D1D1F' : '#F5F5F7',
                  color: isLight ? '#FFFFFF' : '#1D1D1F',
                  border: 'none',
                  fontSize: '13.5px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <span>View plans</span>
                <ArrowUpRight size={15} strokeWidth={1.7} />
              </button>
            </div>
          )}
        </div>

        {error && (
          <div style={{ ...cardGlass, borderRadius: '20px', padding: '18px 22px', marginBottom: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }} role="alert">
            <span style={{ color: fg, fontSize: '14px' }}>{error}</span>
            <button type="button" className="btn outline sm" onClick={() => setAttempt(v => v + 1)}>Retry</button>
          </div>
        )}

        {!quota && !error && (
          <div style={{ ...cardGlass, borderRadius: '24px', padding: '28px', textAlign: 'center', color: mut, fontSize: '14px' }} role="status">
            Loading usage &amp; credits...
          </div>
        )}

        {quota && !error && (
          <>
            {/* 3-Column Equal-Height Bento Grid */}
            <div className="usage-apple-grid">
              {/* Card 1: AI Credits */}
              <section className="usage-apple-card" style={cardGlass}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '18px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Sparkles size={18} strokeWidth={1.5} color={fg} />
                      <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: fg }}>AI credits</h2>
                    </div>
                    <span style={{
                      padding: '4px 10px',
                      borderRadius: '9999px',
                      fontSize: '11px',
                      fontWeight: 600,
                      background: dailyRemaining === 0
                        ? (isLight ? 'rgba(232, 199, 202, 0.45)' : 'rgba(232, 199, 202, 0.18)')
                        : (isLight ? 'rgba(158, 239, 229, 0.45)' : 'rgba(158, 239, 229, 0.18)'),
                      color: dailyRemaining === 0
                        ? (isLight ? '#8F3D3D' : '#E8C7CA')
                        : (isLight ? '#1D1D1F' : '#9EEFE5')
                    }}>
                      {quota.aiCredits == null ? 'Unlimited' : `${dailyRemaining} left today`}
                    </span>
                  </div>

                  {quota.aiCredits == null ? (
                    <p style={{ margin: 0, fontSize: '13.5px', color: mut, lineHeight: 1.5 }}>
                      AI access is included with your current plan.
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <AllowanceBar
                        label="Daily messages"
                        remaining={dailyRemaining}
                        limit={10}
                        resetAt={quota.aiDailyResetAt}
                        isLight={isLight}
                      />
                      <AllowanceBar
                        label="Weekly messages"
                        remaining={weeklyRemaining}
                        limit={70}
                        resetAt={quota.aiWeeklyResetAt}
                        isLight={isLight}
                      />
                    </div>
                  )}
                </div>

                <div style={{
                  marginTop: '18px',
                  paddingTop: '12px',
                  borderTop: isLight ? '1px solid rgba(255, 255, 255, 0.7)' : '1px solid rgba(255, 255, 255, 0.10)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '8px',
                  fontSize: '12px',
                  color: mut
                }}>
                  <span>Active Model: <strong style={{ color: fg, fontWeight: 600 }}>Groq 70B Fast</strong></span>
                  <span>Lounge Co-Watch AI: <strong style={{ color: fg, fontWeight: 600 }}>Unlimited</strong></span>
                </div>
              </section>

              {/* Card 2: Video Uploads */}
              <section className="usage-apple-card" style={cardGlass}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '18px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Film size={18} strokeWidth={1.5} color={fg} />
                      <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: fg }}>Video uploads</h2>
                    </div>
                    <span style={{
                      padding: '4px 10px',
                      borderRadius: '9999px',
                      fontSize: '11px',
                      fontWeight: 600,
                      background: isLight ? 'rgba(242, 223, 186, 0.65)' : 'rgba(242, 223, 186, 0.16)',
                      color: isLight ? '#1D1D1F' : '#F2DFBA'
                    }}>
                      {uploadRemaining} of {uploadMax} {uploadMax === 1 ? 'slot' : 'slots'}
                    </span>
                  </div>

                  <AllowanceBar
                    label="Weekly uploads"
                    remaining={uploadRemaining}
                    limit={uploadMax}
                    resetAt={quota.resetAt}
                    fallbackResetText="Resets weekly after upload"
                    isLight={isLight}
                  />
                </div>

                <div style={{
                  marginTop: '18px',
                  background: isLight ? 'rgba(255, 255, 255, 0.55)' : 'rgba(255, 255, 255, 0.05)',
                  border: isLight ? '1px solid rgba(255, 255, 255, 0.85)' : '1px solid rgba(255, 255, 255, 0.10)',
                  borderRadius: '14px',
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  fontSize: '12px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ color: mut }}>Max File Size</span>
                    <strong style={{ color: fg, fontWeight: 600 }}>2.0 GB per video</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ color: mut }}>Supported Formats</span>
                    <strong style={{ color: fg, fontWeight: 600 }}>MP4, MKV, WebM</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ color: mut }}>Storage Retention</span>
                    <span style={{ color: mut }}>Auto-clears after 24h</span>
                  </div>
                </div>
              </section>

              {/* Card 3: Rooms & Lounge */}
              <section className="usage-apple-card" style={cardGlass}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '18px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Users size={18} strokeWidth={1.5} color={fg} />
                      <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: fg }}>Rooms</h2>
                    </div>
                    <span style={{
                      padding: '4px 10px',
                      borderRadius: '9999px',
                      fontSize: '11px',
                      fontWeight: 600,
                      background: isLight ? 'rgba(158, 239, 229, 0.55)' : 'rgba(158, 239, 229, 0.16)',
                      color: isLight ? '#1D1D1F' : '#9EEFE5'
                    }}>
                      {ownedRooms} Active
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px', fontSize: '13px' }}>
                      <span style={{ color: mut, fontWeight: 500 }}>Rooms in use</span>
                      <strong style={{ color: fg, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                        {ownedRooms}{quota.roomLimit != null ? ` of ${quota.roomLimit}` : ''} rooms in use
                      </strong>
                    </div>
                    <div style={{ width: '100%', height: '5px', borderRadius: '9999px', background: isLight ? 'rgba(29, 29, 31, 0.07)' : 'rgba(255, 255, 255, 0.10)', overflow: 'hidden' }}>
                      <div style={{ width: `${roomPct}%`, height: '100%', borderRadius: '9999px', background: fg, transition: 'width 0.45s cubic-bezier(0.16, 1, 0.3, 1)' }} />
                    </div>
                    <small style={{ fontSize: '11.5px', color: mut }}>
                      {quota.roomLimit == null
                        ? 'Unlimited room creation'
                        : `${roomsAvailable} ${roomsAvailable === 1 ? 'slot' : 'slots'} available to create`}
                    </small>
                  </div>

                  <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                      <span style={{ color: mut }}>Session Duration</span>
                      <strong style={{ color: fg, fontWeight: 600 }}>Up to 5 hours / session</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                      <span style={{ color: mut }}>Room Capacity</span>
                      <strong style={{ color: fg, fontWeight: 600 }}>Up to 4 members / room</strong>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  className="usage-manage-rooms-btn"
                  onClick={() => onNavigate('rooms')}
                  style={{ marginTop: '18px' }}
                >
                  <span>Manage rooms</span>
                  <ArrowUpRight size={14} strokeWidth={1.7} />
                </button>
              </section>
            </div>

            {/* Enriched Usage History Activity Log Card */}
            <section style={{ ...cardGlass, borderRadius: '24px', padding: '24px', marginBottom: '32px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '16px' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: fg }}>Usage history</h2>
                  <p style={{ margin: '2px 0 0', fontSize: '12.5px', color: mut }}>
                    {quota.history?.length ? `Latest ${quota.history.length} recorded activities` : 'Recent account activity'}
                  </p>
                </div>
                <span style={{
                  ...pillGlass,
                  padding: '6px 14px',
                  borderRadius: '9999px',
                  fontSize: '12px',
                  fontWeight: 500,
                  color: mut
                }}>
                  Last 7 days
                </span>
              </div>

              {quota.history?.length ? (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {quota.history.map((entry, index) => {
                    const date = new Date(entry.createdAt);
                    const label = entry.action.replaceAll('_', ' ');
                    const meta = historyMeta[entry.action] || { label: label[0].toUpperCase() + label.slice(1), category: entry.category, icon: 'ai' };
                    const IconComp = meta.icon === 'upload' ? Upload : meta.icon === 'room' ? Users : MessageSquare;

                    return (
                      <div
                        key={index}
                        style={{
                          padding: '14px 8px',
                          borderBottom: index < quota.history.length - 1
                            ? (isLight ? '1px solid rgba(255, 255, 255, 0.7)' : '1px solid rgba(255, 255, 255, 0.08)')
                            : 'none',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '12px',
                          flexWrap: 'wrap'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                          <span style={{
                            width: '34px',
                            height: '34px',
                            borderRadius: '9999px',
                            background: isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.10)',
                            border: isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.16)',
                            display: 'grid',
                            placeItems: 'center',
                            color: fg,
                            flexShrink: 0
                          }}>
                            <IconComp size={15} strokeWidth={1.6} />
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', minWidth: 0 }}>
                            <strong style={{ fontSize: '14px', fontWeight: 600, color: fg }}>{meta.label}</strong>
                            <span style={{
                              padding: '2px 9px',
                              borderRadius: '9999px',
                              fontSize: '11px',
                              fontWeight: 600,
                              background: isLight ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.09)',
                              border: isLight ? '1px solid rgba(255, 255, 255, 0.9)' : '1px solid rgba(255, 255, 255, 0.14)',
                              color: mut
                            }}>
                              {meta.category}
                            </span>
                            {entry.detail && (
                              <span style={{ fontSize: '12px', color: mut }}>{entry.detail}</span>
                            )}
                          </div>
                        </div>

                        <time
                          dateTime={date.toISOString()}
                          style={{ fontSize: '12.5px', color: mut, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}
                        >
                          {date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                        </time>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p style={{ margin: '8px 0 0', fontSize: '13.5px', color: mut }}>No usage recorded yet.</p>
              )}
            </section>
          </>
        )}
        <PlatformFeedback />
      </main>

      <Footer onNavigate={onNavigate} />
    </div>
  );
}
