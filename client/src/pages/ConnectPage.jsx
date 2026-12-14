import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, ChevronDown, Copy, DoorOpen, Film, Gamepad2, LockKeyhole, Menu, MessageSquare, Moon, Music2, Plus, ShieldCheck, Sparkles, Sun, User, X } from 'lucide-react';
import ProfileModal from '../components/ProfileModal';
import { SERVER_URL } from '../utils/apiUrl';

const formatCount = (value) => new Intl.NumberFormat().format(Number(value) || 0);
const formatData = (value) => {
  const gb = (Number(value) || 0) / (1024 ** 3);
  return gb < 1 ? `${(gb * 1024).toFixed(1)} MB` : `${gb.toFixed(2)} GB`;
};

export default function ConnectPage({ onConnect, onOpenProfile, onToggleTheme, onGlobalVoiceAction, onAuthenticated, onLogout, currentUser, socket, onOpenAuthPage, onOpenCreateRoom, onNavigateService, theme = 'light' }) {
  const [userAccount, setUserAccount] = useState(() => {
    return currentUser || null;
  });
  const [quickRoomCode, setQuickRoomCode] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('room') || params.get('join') || '';
    } catch { return ''; }
  });
  const [joinError, setJoinError] = useState('');
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [analytics, setAnalytics] = useState(null);
  const [copied, setCopied] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef(null);
  const [username, setUsername] = useState('');
  const [usernameResult, setUsernameResult] = useState(null);
  const [usernameError, setUsernameError] = useState('');
  const [usernameBusy, setUsernameBusy] = useState(false);

  useEffect(() => setUserAccount(currentUser || null), [currentUser]);

  useEffect(() => {
    if (!socket) return undefined;
    const result = (data) => {
      setUsernameBusy(false);
      if (data?.success) setUsernameError(`Invitation sent to @${data.handle}.`);
      else setUsernameError(data?.error || 'Could not send the invitation.');
    };
    const invitation = (data) => {
      setQuickRoomCode(data?.roomId || '');
      setJoinError(`${data?.from || 'A member'} invited you to join ${data?.roomName || 'a room'}. Enter the room to accept.`);
    };
    socket.on('room-invitation-result', result);
    socket.on('room-invitation', invitation);
    return () => { socket.off('room-invitation-result', result); socket.off('room-invitation', invitation); };
  }, [socket]);

  const lookupUsername = async (event) => {
    event.preventDefault();
    setUsernameError(''); setUsernameResult(null);
    const clean = username.trim().replace(/^@/, '').toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(clean)) { setUsernameError('Use 3 to 20 letters, numbers or underscores.'); return; }
    const token = sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token');
    if (!userAccount || !token) { openAuth('login'); return; }
    setUsernameBusy(true);
    try {
      const response = await fetch(`${SERVER_URL}/api/auth/users/${encodeURIComponent(clean)}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not find that username.');
      setUsernameResult(data.user);
    } catch (error) { setUsernameError(error.message || 'Could not find that username.'); }
    finally { setUsernameBusy(false); }
  };

  const inviteUsername = () => {
    if (!sessionStorage.getItem('cypr_active_room')) { setUsernameError('Create or join a room before inviting someone.'); return; }
    if (!socket?.connected) { setUsernameError('Reconnect to the room to send an invitation.'); return; }
    setUsernameBusy(true);
    socket.emit('invite-user-by-handle', { handle: usernameResult?.handle });
  };

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 8);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleOutside = (e) => {
      if (headerRef.current && !headerRef.current.contains(e.target)) setExploreOpen(false);
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setExploreOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const response = await fetch(`${SERVER_URL}/api/analytics/public`, { cache: 'no-store' });
        if (!response.ok) return;
        const data = await response.json();
        if (active) setAnalytics(data);
      } catch { /* The dashboard shows unavailable values until the API responds. */ }
    };
    refresh();
    const timer = setInterval(refresh, 15000);
    return () => { active = false; clearInterval(timer); };
  }, []);

  const openAuth = (mode = 'login') => {
    if (!userAccount) {
      const params = new URLSearchParams(window.location.search);
      const invitedRoom = params.get('room') || params.get('join');
      if (invitedRoom) sessionStorage.setItem('cypr_pending_room', invitedRoom.trim().toLowerCase());
    }
    onOpenAuthPage?.(mode);
  };
  const joinRoom = (event) => {
    event.preventDefault();
    setJoinError('');
    const raw = quickRoomCode.trim();
    if (!raw) { setJoinError('Enter an invite link or room code.'); return; }
    let code = raw;
    try {
      const parsed = new URL(raw);
      code = parsed.searchParams.get('room') || parsed.searchParams.get('join') || parsed.pathname.split('/').filter(Boolean).pop() || raw;
    } catch { /* Treat it as a room code. */ }
    code = code.trim().toLowerCase();
    if (!/^[a-z0-9-]{4,40}$/.test(code)) { setJoinError('Check the invite link or room code and try again.'); return; }
    if (!userAccount) { sessionStorage.setItem('cypr_pending_room', code); openAuth('login'); return; }
    onConnect?.({ name: userAccount.name || localStorage.getItem('cypr_user_name') || 'User', roomId: code, maxCapacity: 2, isPublic: false, isCreateMode: false });
  };

  const handleLogout = () => {
    onLogout?.();
    localStorage.removeItem('cypr_user_account');
    sessionStorage.removeItem('cypr_auth_token');
    sessionStorage.removeItem('cypr_active_room');
    setUserAccount(null);
  };

  const copyInvite = async () => {
    const code = sessionStorage.getItem('cypr_active_room');
    if (!code) { onOpenCreateRoom?.(); return; }
    const link = `${window.location.origin}/?room=${encodeURIComponent(code)}`;
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1600); }
    catch { setJoinError('Copy is unavailable in this browser. Select and copy the invite link from your room settings.'); }
  };

  const services = [
    { title: 'Cinema', description: 'Watch supported video sources in sync with your room.', icon: Film, route: 'cinema', available: true },
    { title: 'Chat', description: 'Send messages and share reactions while you watch.', icon: MessageSquare, route: 'chat', available: true },
    { title: 'AI', description: 'Get film suggestions and use the available cinema assistant.', icon: Sparkles, route: 'ai', available: true },
    { title: 'Games', description: 'Open the room game features available in chat.', icon: Gamepad2, route: 'chat', available: true },
    { title: 'Songs', description: 'Music rooms are not available yet.', icon: Music2, route: '', available: false }
  ];

  return <div className={`pof-root-wrapper cypr-landing ${theme}`} style={{ position: 'relative' }}>
    <div className="bg" aria-hidden="true"><i className="g"></i><i className="h"></i></div>
    <div className="viam-pill-header-shell" ref={headerRef}>
      <header className={`viam-pill-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="viam-pill-left">
          <a className="viam-pill-brand" href="/" aria-label="CYPR VIAM home">
            <img src="/viam_logo.png" alt="CYPR VIAM" style={{ height: '26px', width: 'auto', objectFit: 'contain', display: 'block' }} />
            <span className="viam-pill-wordmark">CYPR VIAM</span>
          </a>
        </div>

        <nav className="viam-pill-center" aria-label="Main navigation">
          <div className="viam-pill-dropdown-wrap">
            <button
              type="button"
              className="viam-pill-link"
              aria-expanded={exploreOpen}
              aria-haspopup="true"
              onClick={() => setExploreOpen((v) => !v)}
            >
              <span>Services</span>
              <ChevronDown size={14} strokeWidth={1.5} className={`viam-pill-chevron ${exploreOpen ? 'is-open' : ''}`} />
            </button>
            {exploreOpen && (
              <div className="viam-glass-dropdown" role="menu">
                <button type="button" role="menuitem" onClick={() => { setExploreOpen(false); onNavigateService?.('cinema'); }}>
                  <Film size={16} strokeWidth={1.5} />
                  <span>Cinema theater</span>
                </button>
                <button type="button" role="menuitem" onClick={() => { setExploreOpen(false); onNavigateService?.('chat'); }}>
                  <MessageSquare size={16} strokeWidth={1.5} />
                  <span>Lounge chat</span>
                </button>
                <button type="button" role="menuitem" onClick={() => { setExploreOpen(false); onNavigateService?.('ai'); }}>
                  <Sparkles size={16} strokeWidth={1.5} />
                  <span>ViAM AI companion</span>
                </button>
                <div className="viam-glass-dropdown-sep" />
                <button type="button" role="menuitem" onClick={() => { setExploreOpen(false); onOpenCreateRoom?.(); }}>
                  <Plus size={16} strokeWidth={1.5} />
                  <span>Create a room</span>
                </button>
              </div>
            )}
          </div>
          <a className="viam-pill-link" href="#privacy">Privacy</a>
          <a className="viam-pill-link" href="#activity">Activity</a>
        </nav>

        <div className="viam-pill-right">
          <button
            type="button"
            className="viam-pill-cta"
            onClick={() => (userAccount ? onOpenCreateRoom?.() : openAuth('signup'))}
          >
            <span>{userAccount ? 'Create room' : 'Get started'}</span>
            <ArrowUpRight size={14} strokeWidth={1.5} />
          </button>

          <button className="viam-pill-icon-btn" type="button" aria-label="Switch theme" onClick={onToggleTheme}>
            {theme === 'dark' ? <Sun size={16} strokeWidth={1.5} /> : <Moon size={16} strokeWidth={1.5} />}
          </button>

          <button
            type="button"
            className="viam-pill-icon-btn"
            aria-label={userAccount ? 'Open account profile' : 'Sign in'}
            title={userAccount ? (userAccount.name || 'Account') : 'Sign in'}
            onClick={() => (userAccount ? (onOpenProfile ? onOpenProfile() : setIsProfileOpen(true)) : openAuth('login'))}
          >
            <User size={16} strokeWidth={1.5} />
          </button>

          <button
            type="button"
            className="viam-pill-icon-btn viam-pill-menu-toggle"
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMobileMenuOpen((v) => !v)}
          >
            {mobileMenuOpen ? <X size={17} strokeWidth={1.5} /> : <Menu size={17} strokeWidth={1.5} />}
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <nav className="viam-pill-mobile-menu" aria-label="Mobile navigation">
          <button type="button" onClick={() => { setMobileMenuOpen(false); onNavigateService?.('cinema'); }}>
            <Film size={16} strokeWidth={1.5} />
            <span>Cinema theater</span>
          </button>
          <button type="button" onClick={() => { setMobileMenuOpen(false); onNavigateService?.('chat'); }}>
            <MessageSquare size={16} strokeWidth={1.5} />
            <span>Lounge chat</span>
          </button>
          <button type="button" onClick={() => { setMobileMenuOpen(false); onNavigateService?.('ai'); }}>
            <Sparkles size={16} strokeWidth={1.5} />
            <span>ViAM AI companion</span>
          </button>
          <button type="button" onClick={() => { setMobileMenuOpen(false); onOpenCreateRoom?.(); }}>
            <Plus size={16} strokeWidth={1.5} />
            <span>Create a room</span>
          </button>
          {!userAccount && (
            <button type="button" onClick={() => { setMobileMenuOpen(false); openAuth('login'); }}>
              <User size={16} strokeWidth={1.5} />
              <span>Sign in</span>
            </button>
          )}
        </nav>
      )}
    </div>

    <main className="landing-main">
      <section className="landing-hero">
        <div className="landing-copy">
          <span className="landing-kicker"><span className="landing-live-dot" /> Private cinema for people apart</span>
          <h1>Make distance feel a little <span>smaller.</span></h1>
          <p>Open a private room, invite someone you trust, and watch supported films together. Chat and call while playback stays in sync.</p>
          <div className="landing-cta">
            <button className="btn solid" type="button" onClick={() => onOpenCreateRoom?.()}>Create a room <ArrowUpRight size={17} /></button>
            <button className="btn outline" type="button" onClick={() => document.getElementById('join-room')?.focus()}>Join with a code <DoorOpen size={16} /></button>
          </div>
          <div className="landing-promise"><span><LockKeyhole size={14} /> Private by default</span><span><ShieldCheck size={14} /> You control room access</span></div>
        </div>
      </section>

      <section id="join" className="landing-join card">
        <div className="landing-join-text">
          <span className="landing-eyebrow">Have an invitation?</span>
          <h2>Join a private room</h2>
          <p>Paste the invite link or enter the room code you received.</p>
        </div>
        <form className="landing-join-form" onSubmit={joinRoom}>
          <label className="sr-only" htmlFor="join-room">Invite link or room code</label>
          <div className="landing-join-input-wrap">
            <input
              id="join-room"
              type="text"
              value={quickRoomCode}
              onChange={(event) => {
                setQuickRoomCode(event.target.value);
                if (joinError) setJoinError('');
              }}
              placeholder="Paste invite link or room code (e.g. DEMO01)"
              aria-invalid={Boolean(joinError)}
              autoComplete="off"
              spellCheck="false"
            />
            <button className="btn soft" type="submit">
              Join room <ArrowUpRight size={16} />
            </button>
          </div>
          {joinError && <p className="landing-error" role="alert">{joinError}</p>}
        </form>
      </section>

      {userAccount && <section className="landing-join card" aria-labelledby="username-connect-title">
        <div className="landing-join-text"><h2 id="username-connect-title">Connect by username</h2><p>Find an account that allows discovery, then invite them to your current room.</p></div>
        <form className="landing-join-form" onSubmit={lookupUsername}><label className="sr-only" htmlFor="connect-username">Username</label><div className="landing-join-input-wrap"><input id="connect-username" value={username} onChange={(event) => { setUsername(event.target.value); setUsernameError(''); setUsernameResult(null); }} placeholder="@username" autoComplete="off" /><button className="btn outline" type="submit" disabled={usernameBusy}>{usernameBusy ? 'Searching' : 'Find account'}</button></div>
          {usernameResult && <div className="landing-username-result"><span>{usernameResult.name} <small>@{usernameResult.handle}</small></span><button className="btn soft" type="button" onClick={inviteUsername} disabled={usernameBusy}>Invite to room <ArrowUpRight size={16} /></button></div>}
          {usernameError && <p className="landing-error" role="status">{usernameError}</p>}
        </form>
      </section>}

      <section id="services" className="landing-section"><div className="landing-section-head"><div><span className="landing-eyebrow">Room services</span><h2>Everything for a shared movie night</h2></div><p>Sign in and create or join a room to unlock the services.</p></div>
        <div className="landing-services">{services.map(({ title, description, icon: Icon, route, available }) => <button key={title} type="button" className={`landing-service card ${available ? '' : 'is-unavailable'}`} disabled={!available} onClick={() => route && onNavigateService?.(route)}><span className="landing-service-icon"><Icon size={19} /></span><span className="landing-service-text"><b>{title}</b><small>{description}</small></span>{available ? <ArrowUpRight size={16} /> : <span className="landing-coming">Coming soon</span>}</button>)}</div>
      </section>

      <section id="activity" className="landing-activity"><div className="landing-section-head"><div><span className="landing-eyebrow">Live service activity</span><h2>Measured from real room activity</h2></div><p>Refreshes every 15 seconds. Counts begin when event tracking is enabled.</p></div><div className="landing-stats">
        <article className="landing-stat card"><span>Rooms created, 90 days</span><b>{analytics ? formatCount(analytics.roomsCreated) : 'Loading'}</b><small>Recorded room creation events</small></article>
        <article className="landing-stat card"><span>Movies played, 90 days</span><b>{analytics ? formatCount(analytics.moviesPlayed) : 'Loading'}</b><small>Recorded playback starts</small></article>
        <article className="landing-stat card"><span>Data streamed, 90 days</span><b>{analytics ? formatData(analytics.streamedBytes) : 'Loading'}</b><small>Video bytes delivered by this server</small></article>
        <article className="landing-stat card"><span>People online</span><b>{analytics ? formatCount(analytics.activeUsers) : 'Loading'}</b><small>{analytics ? `${formatCount(analytics.activeRooms)} active rooms` : 'Current connected room members'}</small></article>
      </div></section>

      <section id="privacy" className="landing-privacy"><div className="landing-privacy-icon"><ShieldCheck size={22} /></div><div><span className="landing-eyebrow">Privacy and access</span><h2>Invitations stay in your hands.</h2><p>Use private rooms, passcodes, and host approval where supported. Account controls and room options are available after sign in.</p></div><button className="btn outline" type="button" onClick={() => userAccount ? onOpenProfile?.() : openAuth('signup')}>{userAccount ? 'Open account settings' : 'Create an account'} <ArrowUpRight size={16} /></button></section>
    </main>

    <footer className="landing-footer"><a className="landing-brand" href="/" aria-label="CYPR VIAM home"><img src="/viam_logo.png" alt="CYPR VIAM" style={{ height: '24px', width: 'auto', objectFit: 'contain' }} /><span>CYPR VIAM</span></a><span>Private by default. In sync. No ads.</span><span>© {new Date().getFullYear()} CYPR VIAM</span></footer>
    <ProfileModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} userAccount={userAccount} theme={theme} onLogout={handleLogout} onRejoinRoom={(code) => onConnect?.({ name: userAccount?.name || 'User', roomId: code.toLowerCase() })} onPlayShow={() => onNavigateService?.('cinema')} />
  </div>;
}
