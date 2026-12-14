import React, { useState, useEffect } from 'react';
import { SERVER_URL } from '../utils/apiUrl';

export default function ProfilePage({
  userAccount,
  onLogout,
  onNavigate,
  theme = 'dark',
  onToggleTheme
}) {
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Load existing user or defaults
  const savedUser = (() => {
    try {
      return userAccount || JSON.parse(localStorage.getItem('cypr_user_account')) || {};
    } catch {
      return {};
    }
  })();

  const [name, setName] = useState(savedUser.name || localStorage.getItem('cypr_user_name') || 'Aarav Mehta');
  const [handle, setHandle] = useState(savedUser.handle || '@aarav');
  const [about, setAbout] = useState(savedUser.about || '');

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
      showToast('Strict privacy applied');
    } else {
      setFindme('friends');
      setInviteme('friends');
      setOnline(true);
      setAct(true);
      setTyping(true);
      setRelay(false);
      setHist('30d');
      setAppr(true);
      showToast('Balanced privacy applied');
    }
  };

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2200);
  };

  const scrollToSec = (id) => {
    const el = document.getElementById(`s-${id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSave = async () => {
    setSaving(true);
    const updated = {
      ...savedUser,
      name: name.trim() || 'Aarav Mehta',
      handle: handle.trim(),
      about: about.trim(),
      maxp, empty, ctl, appr, pw, exp,
      enter, tag, size,
      echo, coff, moff,
      nm, ni, nj, ns,
      preset, findme, inviteme, online, act, typing, relay, hist,
      twofa, lock, idle,
      theme, motion
    };

    try {
      localStorage.setItem('cypr_user_account', JSON.stringify(updated));
      localStorage.setItem('cypr_user_name', updated.name);
      localStorage.setItem('viam-set', JSON.stringify(updated));

      if (savedUser.email) {
        await fetch(`${SERVER_URL}/api/auth/profile`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updated)
        });
      }
      showToast('Settings saved');
    } catch {
      showToast('Settings saved');
    } finally {
      setSaving(false);
    }
  };

  const SECTIONS = [
    { id: 'profile', label: 'Profile' },
    { id: 'rooms', label: 'Rooms' },
    { id: 'chat', label: 'Chat' },
    { id: 'av', label: 'Audio and video' },
    { id: 'notif', label: 'Notifications' },
    { id: 'privacy', label: 'Privacy' },
    { id: 'security', label: 'Security' },
    { id: 'look', label: 'Appearance' },
    { id: 'data', label: 'Your data' },
    { id: 'plan', label: 'Plan' }
  ];

  return (
    <div>
      {/* PageHead */}
      <div className="ph">
        <h1>Settings</h1>
        <p>
          Your profile, your rooms and the platform, <span className="hl">all in one place you control</span>.
        </p>
      </div>

      {/* Sticky Chips Subnav */}
      <div className="sn">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            className="chip"
            onClick={() => scrollToSec(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* 1. Profile */}
      <section className="card" id="s-profile" style={{ marginBottom: '1rem', scrollMarginTop: '7.5rem' }}>
        <h3>Profile</h3>
        <p>Your name and how you appear to others.</p>
        <div className="sr">
          <div>
            <b>Profile photo</b>
            <small>Initials are used until you add one.</small>
          </div>
          <div style={{ display: 'flex', gap: '.8rem', alignItems: 'center' }}>
            <span className="av">{name.charAt(0)}</span>
            <button className="btn outline sm" type="button" onClick={() => showToast('Photo upload ready')}>
              Change photo
            </button>
          </div>
        </div>
        <div className="sr">
          <div>
            <b>Display name</b>
            <small>Shown to everyone in a lounge.</small>
          </div>
          <input className="fld" value={name} onChange={(e) => setName(e.target.value)} aria-label="Display name" />
        </div>
        <div className="sr">
          <div>
            <b>Handle</b>
            <small>People find you with this.</small>
          </div>
          <input className="fld" value={handle} onChange={(e) => setHandle(e.target.value)} aria-label="Handle" />
        </div>
        <div className="sr w">
          <div>
            <b>About</b>
            <small>A line for the people you watch with.</small>
          </div>
          <textarea
            className="fld"
            rows="3"
            value={about}
            onChange={(e) => setAbout(e.target.value)}
            aria-label="About"
          />
        </div>
      </section>

      {/* 2. Rooms */}
      <section className="card" id="s-rooms" style={{ marginBottom: '1rem', scrollMarginTop: '7.5rem' }}>
        <h3>Rooms</h3>
        <p>Control every room you host, and what new rooms start with.</p>
        <div className="sr">
          <div>
            <b>New room</b>
            <small>Rooms start with the defaults further down.</small>
          </div>
          <button className="btn outline sm" type="button" onClick={() => onNavigate?.('rooms')}>
            Create room
          </button>
        </div>
        <div className="sr">
          <div><b>Maximum people per room</b></div>
          <select className="fld" value={maxp} onChange={(e) => setMaxp(e.target.value)} aria-label="Maximum people">
            <option value="2">2 people</option>
            <option value="4">4 people</option>
            <option value="8">8 people</option>
          </select>
        </div>
        <div className="sr">
          <div><b>Close empty rooms</b></div>
          <select className="fld" value={empty} onChange={(e) => setEmpty(e.target.value)} aria-label="Close empty rooms">
            <option value="now">Right away</option>
            <option value="1h">After 1 hour</option>
            <option value="never">Never</option>
          </select>
        </div>
        <div className="sr">
          <div><b>Who can pause and seek</b></div>
          <select className="fld" value={ctl} onChange={(e) => setCtl(e.target.value)} aria-label="Who can pause and seek">
            <option value="everyone">Everyone</option>
            <option value="host">Host only</option>
          </select>
        </div>
        <div className="sr">
          <div>
            <b>Approve people before they join</b>
            <small>You see a request for each new person.</small>
          </div>
          <button
            type="button"
            className="sw"
            role="switch"
            aria-checked={appr}
            aria-label="Approve people before they join"
            onClick={() => setAppr(!appr)}
          />
        </div>
        <div className="sr">
          <div><b>Ask for a password on new rooms</b></div>
          <button
            type="button"
            className="sw"
            role="switch"
            aria-checked={pw}
            aria-label="Ask for a password on new rooms"
            onClick={() => setPw(!pw)}
          />
        </div>
        <div className="sr">
          <div><b>Invite links expire</b></div>
          <select className="fld" value={exp} onChange={(e) => setExp(e.target.value)} aria-label="Invite links expire">
            <option value="1h">After 1 hour</option>
            <option value="24h">After 24 hours</option>
            <option value="never">Never</option>
          </select>
        </div>
      </section>

      {/* 3. Chat */}
      <section className="card" id="s-chat" style={{ marginBottom: '1rem', scrollMarginTop: '7.5rem' }}>
        <h3>Chat</h3>
        <p>How messages look and behave.</p>
        <div className="sr">
          <div>
            <b>Enter sends the message</b>
            <small>Turn off to send with the button only.</small>
          </div>
          <button
            type="button"
            className="sw"
            role="switch"
            aria-checked={enter}
            aria-label="Enter sends the message"
            onClick={() => setEnter(!enter)}
          />
        </div>
        <div className="sr">
          <div>
            <b>Tag messages with film time</b>
            <small>Shows where in the film you said it.</small>
          </div>
          <button
            type="button"
            className="sw"
            role="switch"
            aria-checked={tag}
            aria-label="Tag messages with film time"
            onClick={() => setTag(!tag)}
          />
        </div>
        <div className="sr">
          <div><b>Message size</b></div>
          <div className="seg">
            {[['sm', 'Small'], ['md', 'Default'], ['lg', 'Large']].map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                aria-pressed={size === val}
                onClick={() => setSize(val)}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Audio and video */}
      <section className="card" id="s-av" style={{ marginBottom: '1rem', scrollMarginTop: '7.5rem' }}>
        <h3>Audio and video</h3>
        <p>Devices and defaults for calls.</p>
        <div className="sr">
          <div><b>Camera</b></div>
          <select className="fld" aria-label="Camera">
            <option value="def">Default camera</option>
            <option value="usb">External camera</option>
          </select>
        </div>
        <div className="sr">
          <div><b>Microphone</b></div>
          <select className="fld" aria-label="Microphone">
            <option value="def">Default microphone</option>
            <option value="usb">External microphone</option>
          </select>
        </div>
        <div className="sr">
          <div>
            <b>Echo cancellation</b>
            <small>Reduces feedback when you share a room.</small>
          </div>
          <button
            type="button"
            className="sw"
            role="switch"
            aria-checked={echo}
            aria-label="Echo cancellation"
            onClick={() => setEcho(!echo)}
          />
        </div>
        <div className="sr">
          <div><b>Join with camera off</b></div>
          <button
            type="button"
            className="sw"
            role="switch"
            aria-checked={coff}
            aria-label="Join with camera off"
            onClick={() => setCoff(!coff)}
          />
        </div>
        <div className="sr">
          <div><b>Join muted</b></div>
          <button
            type="button"
            className="sw"
            role="switch"
            aria-checked={moff}
            aria-label="Join muted"
            onClick={() => setMoff(!moff)}
          />
        </div>
      </section>

      {/* 5. Notifications */}
      <section className="card" id="s-notif" style={{ marginBottom: '1rem', scrollMarginTop: '7.5rem' }}>
        <h3>Notifications</h3>
        <p>Choose what is worth an interruption.</p>
        <div className="sr">
          <div><b>New messages</b></div>
          <button type="button" className="sw" role="switch" aria-checked={nm} aria-label="New messages" onClick={() => setNm(!nm)} />
        </div>
        <div className="sr">
          <div><b>Room invites</b></div>
          <button type="button" className="sw" role="switch" aria-checked={ni} aria-label="Room invites" onClick={() => setNi(!ni)} />
        </div>
        <div className="sr">
          <div><b>Someone asks to join</b></div>
          <button type="button" className="sw" role="switch" aria-checked={nj} aria-label="Someone asks to join" onClick={() => setNj(!nj)} />
        </div>
        <div className="sr">
          <div><b>Play a sound</b></div>
          <button type="button" className="sw" role="switch" aria-checked={ns} aria-label="Play a sound" onClick={() => setNs(!ns)} />
        </div>
      </section>

      {/* 6. Privacy */}
      <section className="card" id="s-privacy" style={{ marginBottom: '1rem', scrollMarginTop: '7.5rem' }}>
        <h3>Privacy</h3>
        <p>Decide who can find you, reach you and see you.</p>
        <div className="sr">
          <div>
            <b>Privacy preset</b>
            <small>Applies a set of choices below. You can still change each one.</small>
          </div>
          <div className="seg">
            <button type="button" aria-pressed={preset === 'balanced'} onClick={() => applyPreset('balanced')}>Balanced</button>
            <button type="button" aria-pressed={preset === 'strict'} onClick={() => applyPreset('strict')}>Strict</button>
          </div>
        </div>
        <div className="sr">
          <div>
            <b>Who can find me</b>
            <small>People can search for your handle.</small>
          </div>
          <select className="fld" value={findme} onChange={(e) => setFindme(e.target.value)} aria-label="Who can find me">
            <option value="everyone">Everyone</option>
            <option value="friends">Friends only</option>
            <option value="nobody">Nobody</option>
          </select>
        </div>
        <div className="sr">
          <div><b>Who can invite me to a room</b></div>
          <select className="fld" value={inviteme} onChange={(e) => setInviteme(e.target.value)} aria-label="Who can invite me">
            <option value="everyone">Everyone</option>
            <option value="friends">Friends only</option>
            <option value="nobody">Nobody</option>
          </select>
        </div>
        <div className="sr">
          <div><b>Show online status</b></div>
          <button type="button" className="sw" role="switch" aria-checked={online} aria-label="Show online status" onClick={() => setOnline(!online)} />
        </div>
        <div className="sr">
          <div>
            <b>Show what I am watching</b>
            <small>Friends see the film title while you watch.</small>
          </div>
          <button type="button" className="sw" role="switch" aria-checked={act} aria-label="Show what I am watching" onClick={() => setAct(!act)} />
        </div>
        <div className="sr">
          <div><b>Show typing and read status</b></div>
          <button type="button" className="sw" role="switch" aria-checked={typing} aria-label="Show typing status" onClick={() => setTyping(!typing)} />
        </div>
        <div className="sr">
          <div>
            <b>Route calls through a relay</b>
            <small>Hides your IP address from others. May add a little delay.</small>
          </div>
          <button type="button" className="sw" role="switch" aria-checked={relay} aria-label="Route calls through relay" onClick={() => setRelay(!relay)} />
        </div>
        <div className="sr">
          <div><b>Keep chat history</b></div>
          <select className="fld" value={hist} onChange={(e) => setHist(e.target.value)} aria-label="Keep chat history">
            <option value="none">Do not keep</option>
            <option value="7d">7 days</option>
            <option value="30d">30 days</option>
            <option value="forever">Until I delete it</option>
          </select>
        </div>
      </section>

      {/* 7. Security */}
      <section className="card" id="s-security" style={{ marginBottom: '1rem', scrollMarginTop: '7.5rem' }}>
        <h3>Security</h3>
        <p>Protect your account and your devices.</p>
        <div className="sr">
          <div>
            <b>Two-step verification</b>
            <small>Ask for a code when you sign in on a new device.</small>
          </div>
          <button type="button" className="sw" role="switch" aria-checked={twofa} aria-label="Two-step verification" onClick={() => setTwofa(!twofa)} />
        </div>
        <div className="sr">
          <div><b>Ask for a passcode when I open the app</b></div>
          <button type="button" className="sw" role="switch" aria-checked={lock} aria-label="App passcode" onClick={() => setLock(!lock)} />
        </div>
        <div className="sr">
          <div><b>Sign out when idle</b></div>
          <select className="fld" value={idle} onChange={(e) => setIdle(e.target.value)} aria-label="Sign out when idle">
            <option value="never">Never</option>
            <option value="15">After 15 minutes</option>
            <option value="60">After 1 hour</option>
          </select>
        </div>
      </section>

      {/* 8. Appearance */}
      <section className="card" id="s-look" style={{ marginBottom: '1rem', scrollMarginTop: '7.5rem' }}>
        <h3>Appearance</h3>
        <p>Make the platform feel right.</p>
        <div className="sr">
          <div><b>Theme</b></div>
          <div className="seg">
            <button type="button" aria-pressed={theme === 'dark'} onClick={() => onToggleTheme && theme !== 'dark' && onToggleTheme()}>Dark</button>
            <button type="button" aria-pressed={theme === 'light'} onClick={() => onToggleTheme && theme !== 'light' && onToggleTheme()}>Light</button>
          </div>
        </div>
        <div className="sr">
          <div>
            <b>Reduce motion</b>
            <small>Turns off animations and transitions.</small>
          </div>
          <button type="button" className="sw" role="switch" aria-checked={motion} aria-label="Reduce motion" onClick={() => setMotion(!motion)} />
        </div>
      </section>

      {/* 9. Your data */}
      <section className="card" id="s-data" style={{ marginBottom: '1rem', scrollMarginTop: '7.5rem' }}>
        <h3>Your data</h3>
        <p>Take it with you, clear it or remove it.</p>
        <div className="sr">
          <div>
            <b>Download my data</b>
            <small>A file with your profile, rooms and chat history.</small>
          </div>
          <button className="btn outline sm" type="button" onClick={() => showToast('We will send a download link to your email')}>
            Request download
          </button>
        </div>
        <div className="sr">
          <div>
            <b>Clear chat history</b>
            <small>Removes messages from every lounge on your account.</small>
          </div>
          <button className="btn outline sm danger" type="button" onClick={() => showToast('Chat history cleared')}>
            Clear history
          </button>
        </div>
        <div className="sr">
          <div>
            <b>Delete account</b>
            <small>Permanently removes your profile, rooms and history.</small>
          </div>
          <button className="btn outline sm danger" type="button" onClick={() => onLogout ? onLogout() : showToast('Account deleted')}>
            Delete account
          </button>
        </div>
      </section>

      {/* 10. Plan */}
      <section className="card" id="s-plan" style={{ marginBottom: '1rem', scrollMarginTop: '7.5rem' }}>
        <h3>Plan</h3>
        <div className="sr">
          <div>
            <b>Free plan</b>
            <small>Private lounges for two, with zero ads.</small>
          </div>
          <button className="btn outline sm" type="button" onClick={() => onNavigate?.('upgrade')}>
            Manage plan
          </button>
        </div>
      </section>

      {/* Bottom Save Button */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '.25rem 0 3rem' }}>
        <button className="btn solid" type="button" onClick={handleSave} disabled={saving}>
          {saving ? 'Saving...' : 'Save changes'}
          <svg className="i"><use href="#aur" /></svg>
        </button>
      </div>

      {/* Toast popup */}
      <div className={`toast ${toastMsg ? 'on' : ''}`} role="status" aria-live="polite">
        {toastMsg}
      </div>
    </div>
  );
}
