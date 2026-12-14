import React, { useState, useEffect, useRef } from 'react';
import {
  Activity, ArrowLeft, ArrowUpRight, User, Shield, Lock, Bell, Video, Mic,
  MessageSquare, HardDrive, Film, Crown, Trash2, Download, RefreshCw,
  Check, Key, Eye, EyeOff, Radio, Smartphone, AlertTriangle, X, Search, ChevronRight
} from 'lucide-react';
import AccountActivity from '../components/AccountActivity';
import { SERVER_URL } from '../utils/apiUrl';
import RoomServiceHeader from '../components/RoomServiceHeader';
import Footer from '../components/Footer';

  // Reusable ChaiUI Setting Row
  const SettingRow = ({ title, description, children }) => (
    <div className="sr">
      <div>
        <b>{title}</b>
        {description && <small>{description}</small>}
      </div>
      <div>{children}</div>
    </div>
  );

export default function ProfilePage(props) {
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const token = sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token');
    setError('');
    setProfile(null);
    fetch(SERVER_URL + '/api/auth/profile', { headers: { Authorization: 'Bearer ' + token }, signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (!response.ok) throw new Error('Could not load settings. Check your connection and sign-in session.');
        const data = await response.json();
        if (!controller.signal.aborted) setProfile(data.user);
      }).catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [props.userAccount?.email, attempt]);
  if (!profile) return (
    <div className="profile-page app-surface" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div className="bg" aria-hidden="true"><i className="g"></i><i className="h"></i></div>
      <main className="wrap" style={{ maxWidth: '520px', margin: '4rem auto', flex: 1 }}>
        <div className="card" style={{ textAlign: 'center', padding: '2rem' }}>
          <h1 style={{ fontFamily: 'var(--mont)', fontSize: '1.35rem', fontWeight: 600, margin: '0 0 0.5rem' }}>Settings</h1>
          <p role="status" style={{ color: 'var(--mut)', marginBottom: '1.5rem' }}>{error || 'Loading your settings...'}</p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            {error && <button type="button" className="btn solid sm" onClick={() => retry(value => value + 1)}>Retry</button>}
            <button type="button" className="btn outline sm" onClick={props.onBack}>Back to home</button>
          </div>
        </div>
      </main>
      <Footer onNavigate={props.onNavigate} />
    </div>
  );
  return <ProfileForm {...props} userAccount={profile} onSaved={user => { setProfile(user); props.onSaved?.(user); }} />;
}

function ProfileForm({
  userAccount,
  roomId,
  onSaved,
  onBack,
  onLogout,
  onNavigate,
  onToggleTheme,
  theme = 'light'
}) {
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [confirmDialog, setConfirmDialog] = useState(null); // { title, body, confirmLabel, requireText, onConfirm }
  const [confirmInput, setConfirmInput] = useState('');
  const cancelBtnRef = useRef(null);

  // Load existing user or defaults
  const savedUser = (() => {
    try {
      return userAccount || JSON.parse(localStorage.getItem('cypr_user_account')) || {};
    } catch {
      return {};
    }
  })();

  const defaultHandle = savedUser.handle || (savedUser.email ? '@' + savedUser.email.split('@')[0] : (savedUser.name ? '@' + savedUser.name.toLowerCase().replace(/\s+/g, '') : '@user'));
  const [name, setName] = useState(savedUser.name || localStorage.getItem('cypr_user_name') || 'User');
  const [handle, setHandle] = useState(defaultHandle);
  const [avatar, setAvatar] = useState(savedUser.avatar || '');
  const [about, setAbout] = useState(savedUser.about ?? savedUser.bio ?? '');

  // Room settings
  const [maxp, setMaxp] = useState(savedUser.maxp || '2');
  const [empty, setEmpty] = useState(savedUser.empty || '1h');
  const [ctl, setCtl] = useState(savedUser.ctl || 'everyone');
  const [appr, setAppr] = useState(savedUser.appr !== undefined ? !!savedUser.appr : true);
  const [pw, setPw] = useState(savedUser.pw !== undefined ? !!savedUser.pw : false);
  const [exp, setExp] = useState(savedUser.exp || '24h');

  // Chat settings
  const [enter, setEnter] = useState(savedUser.enter !== undefined ? !!savedUser.enter : true);
  const [tag, setTag] = useState(savedUser.tag !== undefined ? !!savedUser.tag : false);
  const [size, setSize] = useState(savedUser.size || 'md');

  // Audio and video
  const [echo, setEcho] = useState(savedUser.echo !== undefined ? !!savedUser.echo : true);
  const [coff, setCoff] = useState(savedUser.coff !== undefined ? !!savedUser.coff : false);
  const [moff, setMoff] = useState(savedUser.moff !== undefined ? !!savedUser.moff : false);

  // Notifications
  const [nm, setNm] = useState(savedUser.nm !== undefined ? !!savedUser.nm : true);
  const [ni, setNi] = useState(savedUser.ni !== undefined ? !!savedUser.ni : true);
  const [nj, setNj] = useState(savedUser.nj !== undefined ? !!savedUser.nj : true);
  const [ns, setNs] = useState(savedUser.ns !== undefined ? !!savedUser.ns : false);

  // Privacy
  const [preset, setPreset] = useState(savedUser.preset || 'balanced');
  const [findme, setFindme] = useState(savedUser.findme || 'friends');
  const [inviteme, setInviteme] = useState(savedUser.inviteme || 'friends');
  const [online, setOnline] = useState(savedUser.online !== undefined ? !!savedUser.online : true);
  const [act, setAct] = useState(savedUser.act !== undefined ? !!savedUser.act : true);
  const [typing, setTyping] = useState(savedUser.typing !== undefined ? !!savedUser.typing : true);
  const [relay, setRelay] = useState(savedUser.relay !== undefined ? !!savedUser.relay : false);
  const [hist, setHist] = useState(savedUser.hist || '30d');

  // Security
  const [twofa, setTwofa] = useState(savedUser.twofa !== undefined ? !!savedUser.twofa : false);
  const [lock, setLock] = useState(savedUser.lock !== undefined ? !!savedUser.lock : false);
  const [idle, setIdle] = useState(savedUser.idle || 'never');

  // Appearance
  const [motion, setMotion] = useState(savedUser.motion !== undefined ? !!savedUser.motion : false);

  const [activeSection, setActiveSection] = useState('profile');
  const [settingsSearch, setSettingsSearch] = useState('');

  // Focus cancel button on confirm dialog open
  useEffect(() => {
    if (confirmDialog && cancelBtnRef.current) {
      cancelBtnRef.current.focus();
    }
  }, [confirmDialog]);

  const applyPreset = (p) => {
    setPreset(p);
    if (p === 'strict') {
      setFindme('nobody');
      setInviteme('friends');
      setOnline(false);
      setAct(false);
      setTyping(false);
      setRelay(true);
      setHist('none');
      setAppr(true);
      showToast('Strict privacy preset applied');
    } else {
      setFindme('friends');
      setInviteme('friends');
      setOnline(true);
      setAct(true);
      setTyping(true);
      setRelay(false);
      setHist('30d');
      setAppr(true);
      showToast('Balanced privacy preset applied');
    }
  };

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2400);
  };

  const scrollToSec = (id) => {
    setActiveSection(id);
  };

  const handleSave = async () => {
    setSaving(true);
    const updated = {
      name: name.trim() || savedUser.name || 'User',
      handle: handle.trim(),
      avatar, about: about.trim(),
      maxp, empty, ctl, appr, pw, exp,
      enter, tag, size,
      echo, coff, moff,
      nm, ni, nj, ns,
      preset, findme, inviteme, online, act, typing, relay, hist,
      twofa, lock, idle,
      theme, motion
    };

    try {
      const token = sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token');
      const response = await fetch(SERVER_URL + '/api/auth/profile', {
        method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify(Object.fromEntries(Object.entries(updated).filter(([key, value]) => savedUser[key] !== value)))
      });
      const data = await response.json();
      if (!response.ok || !data.user) throw new Error(data.error || 'Could not save settings. Try again.');
      localStorage.setItem('cypr_user_account', JSON.stringify(data.user));
      localStorage.setItem('cypr_user_name', data.user.name);
      onSaved(data.user);
      showToast('Settings saved');
    } catch (error) {
      showToast(error.message || 'Could not save settings. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const accountAction = async (path, method, onSuccess) => {
    const token = sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token');
    try {
      const response = await fetch(SERVER_URL + '/api/auth/' + path, { method, headers: { Authorization: 'Bearer ' + token } });
      if (!response.ok) throw new Error();
      await onSuccess(response);
      setConfirmDialog(null);
    } catch { showToast('Could not finish this action. Check your connection and try again.'); }
  };

  const SECTIONS = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'rooms', label: 'Room settings', icon: Film },
    { id: 'account', label: 'Account', icon: Key },
    { id: 'privacy', label: 'Privacy & security', icon: Shield },
    { id: 'plan', label: 'Credits & plan', icon: Crown },
    { id: 'av', label: 'Audio & video', icon: Video },
    { id: 'chat', label: 'Chat', icon: MessageSquare },
    { id: 'notif', label: 'Notifications', icon: Bell },
    { id: 'appearance', label: 'Appearance', icon: Eye },
    { id: 'activity', label: 'Activity', icon: Activity },
    { id: 'data', label: 'Data & danger', icon: Trash2 }
  ];

  const filteredSections = settingsSearch.trim()
    ? SECTIONS.filter(s => s.label.toLowerCase().includes(settingsSearch.trim().toLowerCase()))
    : SECTIONS;

  return (
    <div className="profile-page app-surface" style={{ minHeight: '100vh', paddingBottom: '5rem' }}>
      {/* Background hexagon layer */}
      <div className="bg"><i className="g"></i><i className="h"></i></div>

      {/* Floating Pill Header */}
      <RoomServiceHeader
        activePage="profile"
        roomId={roomId}
        currentUser={userAccount}
        theme={theme}
        onNavigate={onNavigate}
        onOpenHome={onBack}
        onOpenProfile={() => onNavigate?.('profile')}
        onLeave={onLogout}
        onToggleTheme={onToggleTheme || (() => window.dispatchEvent(new CustomEvent('cypr-toggle-theme')))}
        pageAction={
          onBack ? (
            <button type="button" className="room-service-action" onClick={onBack}>
              <ArrowLeft size={14} strokeWidth={1.5} />
              <span>Back</span>
            </button>
          ) : null
        }
      />

      {/* Main Content Area: Apple System Settings Two-Column Layout */}
      <main className="settings-apple-wrap" style={{ paddingBottom: '2rem' }}>
        <div className="ph" style={{ textAlign: 'left', marginBottom: '1.5rem' }}>
          <h1 style={{ margin: '0 0 4px' }}>Settings</h1>
          <p style={{ margin: 0 }}>
            Your profile, your rooms and the platform,{' '}
            <span className="hl">all in one place you control</span>.
          </p>
        </div>

        <div className="settings-apple-grid">
          {/* Left Settings Navigation Sidebar */}
          <aside className="settings-apple-sidebar" aria-label="Settings sections">
            <div className="settings-apple-profile-mini">
              {avatar ? (
                <img
                  src={avatar}
                  alt={name}
                  style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover', flexShrink: 0, border: '1px solid rgba(255,255,255,0.9)' }}
                />
              ) : (
                <div style={{
                  width: 40, height: 40, borderRadius: '50%', flexShrink: 0,
                  background: 'rgba(255, 255, 255, 0.85)', border: '1px solid rgba(29,29,31,0.08)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontWeight: 700, fontSize: 15, color: '#1D1D1F'
                }}>
                  {(name || 'U')[0].toUpperCase()}
                </div>
              )}
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: theme === 'light' ? '#1D1D1F' : '#fafafa', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {name || 'User'}
                </div>
                <div style={{ fontSize: 11.5, color: theme === 'light' ? '#515154' : '#a3a3a3', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {handle || '@user'}
                </div>
              </div>
            </div>

            <div className="settings-apple-search">
              <Search size={13} strokeWidth={1.6} color={theme === 'light' ? '#515154' : '#a3a3a3'} />
              <input
                type="text"
                placeholder="Search settings..."
                value={settingsSearch}
                onChange={(e) => setSettingsSearch(e.target.value)}
                aria-label="Search settings"
              />
            </div>

            <nav className="settings-apple-nav-list">
              {filteredSections.map((s) => {
                const Icon = s.icon;
                const isActive = activeSection === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    className={`settings-apple-nav-btn ${isActive ? 'is-active' : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => scrollToSec(s.id)}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <span className="settings-apple-nav-icon">
                        <Icon size={14} strokeWidth={1.6} />
                      </span>
                      <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {s.label}
                      </span>
                    </span>
                    <ChevronRight size={14} strokeWidth={1.5} className="settings-apple-nav-chevron" style={{ opacity: isActive ? 0.85 : 0.35, flexShrink: 0 }} />
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Right Independent Section Stage */}
          <div className="settings-apple-stage" key={activeSection}>
        {/* 1. Profile Section */}
        {activeSection === 'profile' && (
        <section id="s-profile" className="card" style={{ marginBottom: '1.5rem' }}>
          <h3>Profile</h3>
          <p>Your display identity visible inside private lounges and cinema sessions.</p>

          <div style={{ marginTop: '1rem' }}>
            <SettingRow title="Profile avatar" description="Initials or custom photo shown to viewers.">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <span className="av" style={{ width: '42px', height: '42px', fontSize: '1rem' }}>
                  {avatar ? <img src={avatar} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} /> : name.charAt(0).toUpperCase()}
                </span>
                <label className="btn outline sm" style={{ cursor: 'pointer' }}>Change photo
                  <input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" onChange={event => {
                    const file = event.target.files[0];
                    if (!file) return;
                    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 256000) {
                      showToast('Choose a JPG, PNG or WebP smaller than 250 KB.'); return;
                    }
                    const reader = new FileReader();
                    reader.onload = () => setAvatar(reader.result);
                    reader.readAsDataURL(file);
                  }} />
                </label>
              </div>
            </SettingRow>

            <SettingRow title="Display name" description="Your identity shown inside lounges.">
              <input
                className="fld"
                style={{ maxWidth: '240px' }}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your display name"
              />
            </SettingRow>

            <SettingRow title="Unique handle" description="Others can find you via handle if privacy permits.">
              <input
                className="fld"
                style={{ maxWidth: '240px' }}
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="@yourname"
              />
            </SettingRow>

            <SettingRow title="About bio" description="A short line for people you watch with.">
              <textarea
                className="fld"
                style={{ minHeight: '70px', maxWidth: '320px' }}
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                placeholder="Movie enthusiast. Loves sci-fi and psychological thrillers."
              />
            </SettingRow>
          </div>
        </section>
        )}

        {/* 2. Room Settings Section */}
        {activeSection === 'rooms' && (
        <section id="s-rooms" className="card" style={{ marginBottom: '1.5rem' }}>
          <h3>Room settings</h3>
          <p>Configure default access, capacity limits, and permissions for rooms you host.</p>

          <div style={{ marginTop: '1rem' }}>
            <SettingRow title="Maximum people per room" description="Free tier supports 2 peers. Bigger lounges require Plus.">
              <select
                className="fld"
                style={{ maxWidth: '220px' }}
                value={maxp}
                onChange={(e) => setMaxp(e.target.value)}
              >
                <option value="2">2 people (Free)</option>
                <option value="4" disabled={savedUser.tier === 'FREE'}>4 people (Plus)</option>
                <option value="8" disabled={savedUser.tier === 'FREE'}>8 people (Plus)</option>
              </select>
            </SettingRow>

            <SettingRow title="Auto-close empty rooms" description="Duration after which an unoccupied room is closed.">
              <select
                className="fld"
                style={{ maxWidth: '220px' }}
                value={empty}
                onChange={(e) => setEmpty(e.target.value)}
              >
                <option value="now">Immediately</option>
                <option value="1h">After 1 hour</option>
                <option value="never">Never</option>
              </select>
            </SettingRow>

            <SettingRow title="Playback control permissions" description="Decide who can play, pause, and seek the movie.">
              <select
                className="fld"
                style={{ maxWidth: '220px' }}
                value={ctl}
                onChange={(e) => setCtl(e.target.value)}
              >
                <option value="everyone">Everyone in room</option>
                <option value="host">Host only</option>
              </select>
            </SettingRow>

            <SettingRow title="Approve people before they join" description="Host must explicitly approve knock requests before someone enters.">
              <button
                type="button"
                className="sw"
                role="switch"
                aria-checked={appr}
                aria-label="Approve knocks"
                onClick={() => setAppr(!appr)}
              />
            </SettingRow>

            <SettingRow title="Require room password" description="New rooms prompt guests for a passcode PIN.">
              <button
                type="button"
                className="sw"
                role="switch"
                aria-checked={pw}
                aria-label="Password protection"
                onClick={() => setPw(!pw)}
              />
            </SettingRow>

            <SettingRow title="Invite link expiration" description="Time before generated invite links become invalid.">
              <select
                className="fld"
                style={{ maxWidth: '220px' }}
                value={exp}
                onChange={(e) => setExp(e.target.value)}
              >
                <option value="1h">1 hour</option>
                <option value="24h">24 hours</option>
                <option value="never">Never</option>
              </select>
            </SettingRow>
          </div>
        </section>
        )}

        {/* 3. Account Settings Section */}
        {activeSection === 'account' && (
        <section id="s-account" className="card" style={{ marginBottom: '1.5rem' }}>
          <h3>Account settings</h3>
          <p>Manage active sessions, authentication, and login credentials.</p>

          <div style={{ marginTop: '1rem' }}>
            <SettingRow title="Registered email" description="Used for account recovery and receipt confirmations.">
              <span className="hl" style={{ fontSize: '0.92rem' }}>
                {savedUser.email || 'guest@cypr.local'}
              </span>
            </SettingRow>

            <SettingRow title="Active device sessions" description="Sign out all other browsers and phones currently signed into your account.">
              <button
                type="button"
                className="btn outline sm"
                onClick={() => {
                  setConfirmDialog({
                    title: 'Sign out other devices?',
                    body: 'Every device except this one is signed out and must sign in again.',
                    confirmLabel: 'Sign out devices',
                    onConfirm: () => accountAction('sessions/revoke', 'POST', async response => {
                      const { token } = await response.json();
                      sessionStorage.setItem('cypr_auth_token', token);
                      if (localStorage.getItem('cypr_auth_token')) localStorage.setItem('cypr_auth_token', token);
                      window.location.reload();
                    })
                  });
                }}
              >
                Sign out other devices
              </button>
            </SettingRow>

            <SettingRow title="Account logout" description="End your session on this current browser.">
              <button
                type="button"
                className="btn outline danger sm"
                onClick={onLogout}
              >
                Sign out
              </button>
            </SettingRow>
          </div>
        </section>
        )}

        {/* 4. Privacy & Security Section */}
        {activeSection === 'privacy' && (
        <section id="s-privacy" className="card" style={{ marginBottom: '1.5rem' }}>
          <h3>Privacy and security</h3>
          <p>Complete control over your visibility, data retention, and connection shields.</p>

          <div style={{ marginTop: '1rem' }}>
            <SettingRow title="Privacy preset" description="Apply recommended security presets instantly.">
              <div className="seg">
                <button
                  type="button"
                  aria-pressed={preset === 'balanced'}
                  onClick={() => applyPreset('balanced')}
                >
                  Balanced
                </button>
                <button
                  type="button"
                  aria-pressed={preset === 'strict'}
                  onClick={() => applyPreset('strict')}
                >
                  Strict
                </button>
              </div>
            </SettingRow>

            <SettingRow title="Who can search for my handle" description="Restrict who can find your profile through user search.">
              <select
                className="fld"
                style={{ maxWidth: '220px' }}
                value={findme}
                onChange={(e) => setFindme(e.target.value)}
              >
                <option value="everyone">Everyone</option>
                <option value="friends">People I have shared a room with</option>
                <option value="nobody">Nobody</option>
              </select>
            </SettingRow>

            <SettingRow title="Who can invite me to a lounge" description="Control incoming co-watching invites.">
              <select
                className="fld"
                style={{ maxWidth: '220px' }}
                value={inviteme}
                onChange={(e) => setInviteme(e.target.value)}
              >
                <option value="friends">People I have shared a room with</option>
                <option value="everyone">Anyone with my link</option>
              </select>
            </SettingRow>

            <SettingRow title="Show online presence" description="Display when you are actively inside the platform.">
              <button
                type="button"
                className="sw"
                role="switch"
                aria-checked={online}
                aria-label="Online status"
                onClick={() => setOnline(!online)}
              />
            </SettingRow>

            <SettingRow title="Show what I am watching" description="Friends can see current movie title while you co-watch.">
              <button
                type="button"
                className="sw"
                role="switch"
                aria-checked={act}
                aria-label="Watching activity"
                onClick={() => setAct(!act)}
              />
            </SettingRow>

            <SettingRow title="Typing and read receipts" description="Broadcast typing indicator and delivery receipts in chat.">
              <button
                type="button"
                className="sw"
                role="switch"
                aria-checked={typing}
                aria-label="Typing status"
                onClick={() => setTyping(!typing)}
              />
            </SettingRow>

            <SettingRow title="Route media through relay proxy" description="Forces TURN relay to hide your public IP address (adds slight delay).">
              <button
                type="button"
                className="sw"
                role="switch"
                aria-checked={relay}
                aria-label="Relay IP shield"
                onClick={() => setRelay(!relay)}
              />
            </SettingRow>

            <SettingRow title="Chat message history retention" description="Time before chat messages are automatically purged from database.">
              <select
                className="fld"
                style={{ maxWidth: '220px' }}
                value={hist}
                onChange={(e) => setHist(e.target.value)}
              >
                <option value="none">No retention (ephemeral)</option>
                <option value="7d">7 days</option>
                <option value="30d">30 days</option>
                <option value="forever">Forever</option>
              </select>
            </SettingRow>

            <SettingRow title="Two-step verification (2FA)" description="Require an email verification code when signing in.">
              <button
                type="button"
                className="sw"
                role="switch"
                aria-checked={twofa}
                aria-label="Two-factor auth"
                onClick={() => setTwofa(!twofa)}
              />
            </SettingRow>

            <SettingRow title="Sign in after reopening" description="Require a fresh sign-in when you reload or reopen the app.">
              <button
                type="button"
                className="sw"
                role="switch"
                aria-checked={lock}
                aria-label="Lock passcode"
                onClick={() => setLock(!lock)}
              />
            </SettingRow>

            <SettingRow title="Sign out when idle" description="Automatically lock account after inactivity.">
              <select
                className="fld"
                style={{ maxWidth: '220px' }}
                value={idle}
                onChange={(e) => setIdle(e.target.value)}
              >
                <option value="never">Never</option>
                <option value="15">After 15 minutes</option>
                <option value="60">After 1 hour</option>
              </select>
            </SettingRow>
          </div>
        </section>
        )}

        {/* 5. Credits & Space Quota Section (Credit System of Space and Size) */}
        {activeSection === 'plan' && (() => {
          const q = savedUser.quota;
          const rem = q?.remaining ?? 0;
          const max = q?.maxAllowed ?? 1;
          const pct = Math.min(100, Math.round((rem / Math.max(1, max)) * 100));
          const tierLabel = q?.plan === 'night_owl_pass'
            ? 'Night Owl Pass'
            : `${String(q?.tier || savedUser.tier || 'free').toUpperCase()} TIER`;

          return (
            <section id="s-plan" className="card" style={{ marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '16px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                  <span className="ib" style={{ width: '32px', height: '32px', borderRadius: '9999px', display: 'grid', placeItems: 'center' }}>
                    <Crown size={15} strokeWidth={1.6} />
                  </span>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Credits &amp; plan</h3>
                    <small style={{ color: 'var(--mut)' }}>Weekly upload allowance and active tier</small>
                  </div>
                </div>
                <span style={{
                  padding: '4px 12px',
                  borderRadius: '9999px',
                  background: 'var(--soft-bg)',
                  border: '1px solid var(--line)',
                  fontSize: '11px',
                  fontWeight: 700,
                  letterSpacing: '0.03em',
                  color: 'var(--fg)'
                }}>
                  {tierLabel}
                </span>
              </div>

              <div style={{
                padding: '14px 16px',
                borderRadius: '16px',
                background: 'var(--tint)',
                border: '1px solid var(--line)',
                marginBottom: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--fg)' }}>
                      Upload credits
                    </div>
                    <div style={{ fontSize: '12.5px', color: 'var(--mut)', marginTop: '2px' }}>
                      {q ? `${rem} of ${max} uploads available this week` : 'Usage is currently unavailable'}
                    </div>
                  </div>
                  <button
                    className="btn outline sm"
                    type="button"
                    onClick={() => onNavigate('usage')}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                  >
                    <span>Usage &amp; credits</span>
                    <ArrowUpRight size={13} strokeWidth={1.6} />
                  </button>
                </div>

                {q && (
                  <div style={{ width: '100%', height: '5px', borderRadius: '9999px', background: 'var(--line)', overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', borderRadius: '9999px', background: 'var(--fg)', transition: 'width 0.4s ease' }} />
                  </div>
                )}
              </div>

              <SettingRow
                title="Upgrade to Plus"
                description="View available plans, 10 weekly uploads, and extended lounge sessions."
              >
                <button
                  type="button"
                  className="btn solid sm"
                  onClick={() => {
                    if (onNavigate) {
                      onNavigate('upgrade');
                    } else {
                      window.dispatchEvent(new CustomEvent('open-upi-upgrade', { detail: { planId: 'plus' } }));
                    }
                  }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                >
                  <span>Manage plan</span>
                  <ArrowUpRight size={13} strokeWidth={1.7} />
                </button>
              </SettingRow>
            </section>
          );
        })()}

        {/* 6. Audio and Video Section */}
        {activeSection === 'av' && (
        <section id="s-av" className="card" style={{ marginBottom: '1.5rem' }}>
          <h3>Audio and video</h3>
          <p>Hardware constraints, acoustic echo cancellation, and startup states.</p>

          <div style={{ marginTop: '1rem' }}>
            <SettingRow title="Acoustic echo cancellation" description="Reduces microphone loopback when viewing without headphones.">
              <button
                type="button"
                className="sw"
                role="switch"
                aria-checked={echo}
                aria-label="Echo cancellation"
                onClick={() => setEcho(!echo)}
              />
            </SettingRow>

            <SettingRow title="Join rooms with camera off" description="Preserves your video privacy until explicitly enabled.">
              <button
                type="button"
                className="sw"
                role="switch"
                aria-checked={coff}
                aria-label="Join camera off"
                onClick={() => setCoff(!coff)}
              />
            </SettingRow>

            <SettingRow title="Join rooms muted" description="Microphone starts in disabled state upon connection.">
              <button
                type="button"
                className="sw"
                role="switch"
                aria-checked={moff}
                aria-label="Join muted"
                onClick={() => setMoff(!moff)}
              />
            </SettingRow>
          </div>
        </section>
        )}

        {/* 7. Chat Preferences */}
        {activeSection === 'chat' && (
        <section id="s-chat" className="card" style={{ marginBottom: '1.5rem' }}>
          <h3>Chat preferences</h3>
          <p>Customise message sending behaviours and timestamp tags.</p>

          <div style={{ marginTop: '1rem' }}>
            <SettingRow title="Enter key sends message" description="Disable to require Shift+Enter or tapping the send button.">
              <button
                type="button"
                className="sw"
                role="switch"
                aria-checked={enter}
                aria-label="Enter to send"
                onClick={() => setEnter(!enter)}
              />
            </SettingRow>

            <SettingRow title="Tag message with current movie timestamp" description="Attaches film playback time tag to chat bubbles.">
              <button
                type="button"
                className="sw"
                role="switch"
                aria-checked={tag}
                aria-label="Movie timestamp tag"
                onClick={() => setTag(!tag)}
              />
            </SettingRow>

            <SettingRow title="Message font size" description="Comfortable reading size for cinema lounge messaging.">
              <div className="seg">
                <button
                  type="button"
                  aria-pressed={size === 'sm'}
                  onClick={() => setSize('sm')}
                >
                  Small
                </button>
                <button
                  type="button"
                  aria-pressed={size === 'md'}
                  onClick={() => setSize('md')}
                >
                  Medium
                </button>
                <button
                  type="button"
                  aria-pressed={size === 'lg'}
                  onClick={() => setSize('lg')}
                >
                  Large
                </button>
              </div>
            </SettingRow>
          </div>
        </section>
        )}

        {/* 8. Notifications */}
        {activeSection === 'notif' && (
        <section id="s-notif" className="card" style={{ marginBottom: '1.5rem' }}>
          <h3>Notifications</h3>
          <p>Choose what alerts interrupt your cinema co-watching experience.</p>

          <div style={{ marginTop: '1rem' }}>
            <SettingRow title="New chat messages" description="Receive alert when a member speaks in lounge chat.">
              <button
                type="button"
                className="sw"
                role="switch"
                aria-checked={nm}
                aria-label="New messages"
                onClick={() => setNm(!nm)}
              />
            </SettingRow>

            <SettingRow title="Room invites" description="Receive alert when a contact invites you to watch.">
              <button
                type="button"
                className="sw"
                role="switch"
                aria-checked={ni}
                aria-label="Room invites"
                onClick={() => setNi(!ni)}
              />
            </SettingRow>

            <SettingRow title="Knock requests" description="Alert host when a guest knocks to join room.">
              <button
                type="button"
                className="sw"
                role="switch"
                aria-checked={nj}
                aria-label="Join requests"
                onClick={() => setNj(!nj)}
              />
            </SettingRow>

            <SettingRow title="Audio alert chime" description="Play a subtle sound effect for notifications.">
              <button
                type="button"
                className="sw"
                role="switch"
                aria-checked={ns}
                aria-label="Play sound"
                onClick={() => setNs(!ns)}
              />
            </SettingRow>
          </div>
        </section>
        )}

        {/* 9. Appearance */}
        {activeSection === 'appearance' && (
        <section id="s-appearance" className="card" style={{ marginBottom: '1.5rem' }}>
          <h3>Appearance</h3>
          <p>Interface colorway and motion preferences.</p>

          <div style={{ marginTop: '1rem' }}>
            <SettingRow title="Theme colorway" description="Dark is the calm cinema default. Light stays warm and glare-free.">
              <div className="seg">
                <button
                  type="button"
                  aria-pressed={theme === 'dark'}
                  onClick={() => {
                    if (theme !== 'dark' && onToggleTheme) onToggleTheme();
                  }}
                >
                  Dark
                </button>
                <button
                  type="button"
                  aria-pressed={theme === 'light'}
                  onClick={() => {
                    if (theme !== 'light' && onToggleTheme) onToggleTheme();
                  }}
                >
                  Warm light
                </button>
              </div>
            </SettingRow>

            <SettingRow title="Reduce motion" description="Disable animations across cards, dialogs, and video tiles.">
              <button
                type="button"
                className="sw"
                role="switch"
                aria-checked={motion}
                aria-label="Reduce motion"
                onClick={() => {
                  const next = !motion;
                  setMotion(next);
                  if (next) {
                    document.documentElement.setAttribute('data-calm', '');
                  } else {
                    document.documentElement.removeAttribute('data-calm');
                  }
                }}
              />
            </SettingRow>
          </div>
        </section>
        )}

        {activeSection === 'activity' && <AccountActivity />}
        {/* 10. Data, Privacy & Danger Zone */}
        {activeSection === 'data' && (
        <section id="s-data" className="card" style={{ marginBottom: '1.5rem' }}>
          <h3 className="bad">Account data and danger zone</h3>
          <p>Manage export copies of your data or permanently remove your profile.</p>

          <div style={{ marginTop: '1rem' }}>
            <SettingRow title="Download my data" description="Request a JSON export of your profile, watch rooms, and preferences.">
              <button
                type="button"
                className="btn outline sm"
                onClick={async () => {
                  const token = sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token');
                  let exportData;
                  try {
                    const [profile, watch, rooms] = await Promise.all(['profile','history/watch','history/room'].map(async path => {
                      const response = await fetch(SERVER_URL + '/api/auth/' + path, { headers: { Authorization: 'Bearer ' + token } });
                      if (!response.ok) throw new Error();
                      return response.json();
                    }));
                    exportData = { profile: profile.user, watchHistory: watch.history, roomHistory: rooms.history, exportedAt: new Date().toISOString() };
                  } catch { showToast('Could not download your data. Try again.'); return; }
                  const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `cypr-viam-data-${handle.replace('@', '')}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                  showToast('Data export downloaded');
                }}
              >
                <Download size={14} /> Request download
              </button>
            </SettingRow>

            <SettingRow title="Clear chat history" description="Removes messages from lounges on your account.">
              <button
                type="button"
                className="btn outline danger sm"
                onClick={() => {
                  setConfirmDialog({
                    title: 'Clear all chat history?',
                    body: 'This removes saved messages linked to your account. People you chatted with keep the messages they already received.',
                    confirmLabel: 'Clear history',
                    onConfirm: () => accountAction('history/chat', 'DELETE', () => showToast('Your saved messages were cleared.'))
                  });
                }}
              >
                Clear history
              </button>
            </SettingRow>

            <SettingRow title="Reset all settings" description="Every setting on this page returns to its default.">
              <button
                type="button"
                className="btn outline sm"
                onClick={() => {
                  setConfirmDialog({
                    title: 'Reset all settings?',
                    body: 'Every setting on this page, except your profile fields, returns to its default.',
                    confirmLabel: 'Reset settings',
                    onConfirm: () => {

                      setMaxp('2');
                      setEmpty('1h');
                      setCtl('everyone');
                      setAppr(true);
                      setPw(false);
                      setExp('24h');
                      applyPreset('balanced');
                      setEnter(true); setTag(false); setSize('md');
                      setEcho(true); setCoff(false); setMoff(false);
                      setNm(true); setNi(true); setNj(true); setNs(false);
                      setTwofa(false); setLock(false); setIdle('never'); setMotion(false);
                      document.documentElement.removeAttribute('data-calm');
                      if (theme !== 'dark') onToggleTheme?.();
                      setConfirmDialog(null);
                      showToast('Defaults restored. Save changes to apply them.');
                    }
                  });
                }}
              >
                Reset settings
              </button>
            </SettingRow>

            <SettingRow title="Delete account" description="Permanently deletes your profile, preferences, watch history and upload credits. This action cannot be undone.">
              <button
                type="button"
                className="btn outline danger sm"
                onClick={() => {
                  setConfirmInput('');
                  setConfirmDialog({
                    title: 'Delete your account?',
                    body: 'This permanently deletes your account, watch history and messages linked to your account. It cannot be undone. Type delete to confirm.',
                    confirmLabel: 'Delete account',
                    requireText: 'delete',
                    onConfirm: () => accountAction('profile', 'DELETE', onLogout)
                  });
                }}
              >
                Delete account
              </button>
            </SettingRow>
          </div>
        </section>
        )}

        {/* Primary Page Action: Solid Save Changes Button */}
        <div className="profile-save-bar" style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.25rem', marginBottom: '2rem' }}>
          <button
            type="button"
            className="btn solid"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save changes'}
            <ArrowUpRight size={16} />
          </button>
        </div>
          </div>
        </div>
      </main>

      <Footer onNavigate={onNavigate} />

      {/* Accessible Confirm Dialog */}
      {confirmDialog && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            display: 'grid',
            placeItems: 'center',
            padding: '1rem',
            background: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(4px)'
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmDialog(null);
          }}
        >
          <div
            className="card"
            style={{
              maxWidth: '26rem',
              width: '100%',
              padding: '1.5rem',
              background: 'var(--bg)',
              border: '1px solid var(--lineh)'
            }}
          >
            <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.15rem' }}>{confirmDialog.title}</h3>
            <p style={{ margin: '0 0 1rem', fontSize: '0.92rem', color: 'var(--mut)' }}>
              {confirmDialog.body}
            </p>

            {confirmDialog.requireText && (
              <div style={{ marginBottom: '1.25rem' }}>
                <label
                  htmlFor="confirm-delete-input"
                  style={{ display: 'block', fontSize: '0.85rem', color: 'var(--mut)', marginBottom: '0.4rem' }}
                >
                  Type <b>{confirmDialog.requireText}</b> to confirm
                </label>
                <input
                  id="confirm-delete-input"
                  className="fld"
                  value={confirmInput}
                  onChange={(e) => setConfirmInput(e.target.value)}
                  placeholder={confirmDialog.requireText}
                  autoFocus
                />
              </div>
            )}

            <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end' }}>
              <button
                ref={cancelBtnRef}
                type="button"
                className="btn outline sm"
                onClick={() => setConfirmDialog(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn fill-red sm"
                disabled={confirmDialog.requireText && confirmInput.trim().toLowerCase() !== confirmDialog.requireText}
                onClick={confirmDialog.onConfirm}
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ChaiUI Toast Notification */}
      <div
        className={`toast ${toastMsg ? 'on' : ''}`}
        role="status"
        aria-live="polite"
      >
        {toastMsg}
      </div>
    </div>
  );
}
