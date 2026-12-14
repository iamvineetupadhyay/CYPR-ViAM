import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowUpRight, Check, Clock, Copy, Film, Folder,
  Hourglass, Link2, Lock, Monitor, Plus, Users, X, Zap
} from 'lucide-react';
import RoomServiceHeader from '../components/RoomServiceHeader';
import Footer from '../components/Footer';

export default function CreateRoomPage({
  currentUser,
  roomId,
  onJoinRoom,
  socket,
  onNavigate,
  onLogout,
  onToggleTheme,
  theme = 'light'
}) {
  const [hostName, setHostName] = useState(() => currentUser?.name || localStorage.getItem('cypr_user_name') || '');
  const [roomName, setRoomName] = useState('Friday film night');
  const [photo, setPhoto] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [readingPhoto, setReadingPhoto] = useState(false);
  const [sourceType, setSourceType] = useState('share'); // 'share' | 'link' | 'file'
  const [videoUrl, setVideoUrl] = useState('');
  const [accessType, setAccessType] = useState(currentUser?.pw ? 'pass' : currentUser?.appr !== false ? 'approve' : 'invite'); // 'invite' | 'approve' | 'pass'
  const [password, setPassword] = useState('');
  const [maxCapacity, setMaxCapacity] = useState(currentUser?.tier && currentUser.tier !== 'FREE' ? currentUser.maxp || '2' : '2');
  const [whenType, setWhenType] = useState('now'); // 'now' | 'later'
  const [scheduledTime, setScheduledTime] = useState('');
  const [invitee, setInvitee] = useState('');
  const [creationError, setCreationError] = useState('');
  const [expiresIn, setExpiresIn] = useState(currentUser?.exp || '24h');

  const [chatEnabled, setChatEnabled] = useState(true);
  const [avEnabled, setAvEnabled] = useState(true);
  const [hostOnlySeek, setHostOnlySeek] = useState(currentUser?.ctl === 'host');

  const [errors, setErrors] = useState({});
  const [createdRoom, setCreatedRoom] = useState(null);
  useEffect(() => {
    if (!socket) return;
    const updateDelivery = ({ roomId, delivery }) => {
      setCreatedRoom(room => room?.roomId === roomId ? { ...room, delivery } : room);
    };
    socket.on('room-create-delivery', updateDelivery);
    return () => socket.off('room-create-delivery', updateDelivery);
  }, [socket]);
  const [copied, setCopied] = useState(false);
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    const update = () => setConnected(Boolean(socket?.connected));
    const failed = () => setCreationError(socket.active
      ? 'Connection interrupted. Reconnecting to the room service.'
      : 'Your session could not be verified. Sign in again.');
    const restored = () => {
      update();
      setCreationError('');
    };
    update();
    socket?.on('connect_error', failed);
    socket?.on('connect', restored);
    socket?.on('disconnect', update);
    return () => {
      socket?.off('connect_error', failed);
      socket?.off('connect', restored);
      socket?.off('disconnect', update);
    };
  }, [socket]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const pending = useRef(null);
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    if (!createdRoom?.startsAt) return;
    let timer;
    const check = () => {
      const remaining = createdRoom.startsAt - Date.now();
      setWaiting(remaining > 0);
      if (remaining > 0) timer = setTimeout(check, Math.min(remaining, 60000));
    };
    check();
    return () => clearTimeout(timer);
  }, [createdRoom?.startsAt]);

  const fileInputRef = useRef(null);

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
  const inputSurface = {
    width: '100%',
    background: isLight ? 'rgba(255, 255, 255, 0.82)' : 'rgba(255, 255, 255, 0.08)',
    border: isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.16)',
    borderRadius: '14px',
    padding: '11px 14px',
    fontSize: '14px',
    color: fg,
    outline: 'none'
  };
  const segTrack = {
    background: isLight ? 'rgba(255, 255, 255, 0.45)' : 'rgba(255, 255, 255, 0.07)',
    padding: '4px',
    borderRadius: '16px',
    border: isLight ? '1px solid rgba(255, 255, 255, 0.8)' : '1px solid rgba(255, 255, 255, 0.12)',
    display: 'grid',
    gap: '4px'
  };
  const segBtnStyle = (active) => ({
    border: 'none',
    borderRadius: '12px',
    padding: '8px 10px',
    fontSize: '13px',
    fontWeight: active ? 600 : 500,
    color: active ? fg : mut,
    background: active ? (isLight ? '#FFFFFF' : 'rgba(255, 255, 255, 0.18)') : 'transparent',
    boxShadow: active ? (isLight ? '0 2px 8px rgba(29, 29, 31, 0.06)' : '0 2px 8px rgba(0, 0, 0, 0.25)') : 'none',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    cursor: 'pointer',
    transition: 'all 0.18s ease',
    minHeight: '44px',
    whiteSpace: 'normal',
    lineHeight: 1.25,
    paddingInline: '4px'
  });

  const validate = () => {
    const errs = {};
    if (accessType === 'invite' && !/^@?[a-z0-9_]{3,20}$/i.test(invitee.trim())) errs.invitee = 'Enter the username of the person you want to invite.';
    if (!roomName.trim() || roomName.trim().length < 3) {
      errs.roomName = 'Give the room a name of at least 3 characters.';
    }
    if (sourceType === 'link') {
      if (!videoUrl.trim() || !/^https?:\/\/\S+\.\S+/i.test(videoUrl.trim())) {
        errs.videoUrl = 'Paste a full link that starts with https://.';
      }
    }
    if (accessType === 'pass') {
      if (!password || password.trim().length < 4) {
        errs.password = 'Use at least 4 characters for the room password.';
      }
    }
    if (whenType === 'later') {
      if (!scheduledTime || new Date(scheduledTime) <= new Date()) {
        errs.scheduledTime = 'Pick a start time in the future.';
      }
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleCreate = (e) => {
    e?.preventDefault();
    if (isSubmitting || readingPhoto || photoError) return;
    if (!validate()) return;
    setCreationError('');
    if (!socket?.connected) { setCreationError('Connection unavailable. Reconnect and try again.'); return; }

    setIsSubmitting(true);
    const startsAt = whenType === 'later' ? new Date(scheduledTime).getTime() : null;
    const payload = {
      isCreateMode: true,
      passcode: accessType === 'pass' ? password.trim() : '',
      maxCapacity: Number(maxCapacity),
      options: { createOnly: true, chatEnabled, avEnabled, name: roomName.trim(), photo, accessType, expiresIn, hostOnlySeek, startsAt, invitee: invitee.trim() }
    };
    const key = JSON.stringify(payload);
    if (pending.current?.key !== key) {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      pending.current = { key, requestId: Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('') };
    }
    payload.options.requestId = pending.current.requestId;
    socket.timeout(30000).emit('join-room', payload, (error, result) => {
      setIsSubmitting(false);
      if (error || !result?.roomId) {
        setCreationError(result?.error || 'The connection was interrupted. Retry with the same details to recover your room.');
        return;
      }
      pending.current = null;
      setPassword('');
      setWaiting(result.startsAt > Date.now());
      setCreatedRoom({ ...payload.options, roomId: result.roomId, startsAt: result.startsAt, delivery: result.delivery });
    });
  };

  const handlePhotoSelect = (file) => {
    if (!file) return;
    if (file.size > 256 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPhotoError('Choose a JPG, PNG or WebP image up to 256 KB.');
      return;
    }
    setPhotoError('');
    setReadingPhoto(true);
    const reader = new FileReader();
    reader.onload = () => setPhoto(reader.result);
    reader.onerror = () => setPhotoError('Could not read this image. Choose it again.');
    reader.onloadend = () => setReadingPhoto(false);
    reader.readAsDataURL(file);
  };

  const handleCopyLink = () => {
    if (!createdRoom) return;
    const inviteLink = `${window.location.origin}/?room=${encodeURIComponent(createdRoom.roomId)}`;
    navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleEnterRoom = () => {
    if (!createdRoom) return;
    const userName = hostName.trim() || currentUser?.name || localStorage.getItem('cypr_user_name') || 'Host';
    localStorage.setItem('cypr_user_name', userName);
    onJoinRoom?.({
      name: userName,
      roomId: createdRoom.roomId,
      isCreateMode: false
    });
  };

  const watchingLabel = {
    share: 'Screen share',
    link: 'Video link',
    file: 'Local file'
  }[sourceType];

  const accessLabel = {
    invite: 'Invite only',
    approve: 'Link with approval',
    pass: 'Password protected'
  }[accessType];

  const startsLabel = whenType === 'now'
    ? 'Right away'
    : (scheduledTime ? scheduledTime.replace('T', ' at ') : 'Pick a time');

  const expiresLabel = {
    '1h': 'After 1 hour',
    '24h': 'After 24 hours',
    never: 'Never'
  }[expiresIn];

  const includesLabel = [
    chatEnabled ? 'Chat' : null,
    avEnabled ? 'Voice & video' : null
  ].filter(Boolean).join(', ') || 'Film only';

  const switchStyle = (checked) => ({
    width: '44px',
    height: '26px',
    borderRadius: '9999px',
    border: 'none',
    padding: '3px',
    cursor: 'pointer',
    background: checked
      ? (isLight ? '#1D1D1F' : '#F5F5F7')
      : (isLight ? 'rgba(29, 29, 31, 0.14)' : 'rgba(255, 255, 255, 0.18)'),
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: checked ? 'flex-end' : 'flex-start',
    transition: 'background 0.2s ease',
    flexShrink: 0
  });

  const switchThumbStyle = (checked) => ({
    width: '20px',
    height: '20px',
    borderRadius: '9999px',
    background: checked ? (isLight ? '#FFFFFF' : '#1D1D1F') : '#FFFFFF',
    boxShadow: '0 2px 6px rgba(0, 0, 0, 0.18)',
    transition: 'transform 0.2s ease'
  });

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'transparent', color: fg, position: 'relative' }}>
      <div className="bg" aria-hidden="true"><i className="g"></i><i className="h"></i></div>

      <RoomServiceHeader
        activePage="create-room"
        roomId={roomId}
        currentUser={currentUser}
        theme={theme}
        onNavigate={onNavigate}
        onOpenHome={() => onNavigate?.(currentUser ? 'home' : 'connect')}
        onOpenProfile={() => onNavigate?.('profile')}
        onLeave={onLogout}
        onToggleTheme={onToggleTheme}
      />

      <main className="cr-studio-main">
        {/* Top-Left Back Pill */}
        <div style={{ marginBottom: '8px' }}>
          <button
            type="button"
            onClick={() => onNavigate?.(currentUser ? 'rooms' : 'connect')}
            style={{
              ...pillGlass,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '8px 16px',
              borderRadius: '9999px',
              fontSize: '13px',
              fontWeight: 600,
              color: fg,
              cursor: 'pointer'
            }}
          >
            <ArrowLeft size={14} strokeWidth={1.6} />
            <span>{currentUser ? 'Back to rooms' : 'Back'}</span>
          </button>
        </div>

        {/* Centered Title Block */}
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <h1 style={{ margin: 0, fontSize: '32px', fontWeight: 800, color: fg, lineHeight: 1.15, letterSpacing: '-0.025em' }}>
            New room
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '14px', color: mut }}>
            Name it, choose how people get in, and send the invite.
          </p>
        </div>

        {createdRoom ? (
          <div className="card room-invite-card">
            {createdRoom.photo && <img className="room-invite-cover" src={createdRoom.photo} alt="" />}
            <h2>{createdRoom.name}</h2>
            <p className="room-invite-time">{waiting ? 'Opens ' + new Date(createdRoom.startsAt).toLocaleString() : 'Ready to enter'}</p>
            <p className="room-invite-delivery" role="status">
              {createdRoom.delivery === 'unknown' && 'Room recovered. Share the link if your guest did not receive an invitation.'}
              {createdRoom.delivery === 'pending' && 'Room created. Sending the invitation…'}
              {createdRoom.delivery === 'notification' && ' Invitation sent in-app.'}
              {createdRoom.delivery === 'email' && ' Invitation sent by email.'}
              {createdRoom.delivery === 'failed' && ' Email delivery failed. Share the invite link with your guest.'}
            </p>

            <label htmlFor="created-room-invite">Invite link</label>
            <input id="created-room-invite"
              readOnly
              value={`${window.location.origin}/?room=${encodeURIComponent(createdRoom.roomId)}`}
              aria-label="Invite link"
              style={{ ...inputSurface, textAlign: 'center', fontFamily: 'monospace', fontWeight: 600, marginBottom: '16px' }}
            />

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn solid"
                disabled={waiting}
                onClick={handleEnterRoom}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <span>{waiting ? 'Scheduled' : 'Enter room'}</span>
                <ArrowUpRight size={15} strokeWidth={1.7} />
              </button>
              <button
                type="button"
                className="btn outline"
                onClick={handleCopyLink}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <span>{copied ? 'Copied' : 'Copy invite link'}</span>
                {copied ? <Check size={15} strokeWidth={1.7} /> : <Copy size={15} strokeWidth={1.6} />}
              </button>
            </div>

            <p style={{ fontSize: '13px', color: mut, margin: '16px 0 0' }}>
              Room code <b style={{ color: fg, letterSpacing: '0.06em' }}>{createdRoom.roomId.toUpperCase()}</b>
            </p>
          </div>
        ) : (
          <div className="cr-studio-grid">
            {/* Left Column: Compact Frosted Glass Configuration Card */}
            <form id="cr-studio-form" noValidate onSubmit={handleCreate} style={{ ...cardGlass, borderRadius: '26px', padding: '24px' }}>
              {!currentUser && (
                <div style={{ marginBottom: '16px' }}>
                  <label htmlFor="cr-hn" style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: fg, marginBottom: '6px' }}>
                    Your name
                  </label>
                  <input
                    id="cr-hn"
                    type="text"
                    placeholder="Your name"
                    value={hostName}
                    onChange={(e) => setHostName(e.target.value)}
                    style={inputSurface}
                  />
                </div>
              )}

              {/* Row 1: Room Name + Custom Cover Dropzone */}
              <div className="cr-studio-row1">
                <div>
                  <label htmlFor="cr-rn" style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: fg, marginBottom: '6px' }}>
                    Room name
                  </label>
                  <input
                    id="cr-rn"
                    type="text"
                    placeholder="Friday film night"
                    value={roomName}
                    maxLength={60}
                    onChange={(e) => setRoomName(e.target.value)}
                    aria-invalid={!!errors.roomName}
                    aria-describedby={errors.roomName ? 'e-rn' : undefined}
                    style={inputSurface}
                  />
                  {errors.roomName && (
                    <small id="e-rn" role="alert" style={{ display: 'block', marginTop: '4px', fontSize: '11.5px', color: '#C95B5B' }}>
                      {errors.roomName}
                    </small>
                  )}
                </div>

                <div>
                  <span style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: fg, marginBottom: '6px' }}>
                    Room photo (optional)
                  </span>
                  <input
                    ref={fileInputRef}
                    id="cr-photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={readingPhoto}
                    style={{ display: 'none' }}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = '';
                      handlePhotoSelect(file);
                    }}
                  />
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => !readingPhoto && fileInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && !readingPhoto) {
                        e.preventDefault();
                        fileInputRef.current?.click();
                      }
                    }}
                    style={{
                      background: isLight ? 'rgba(255, 255, 255, 0.55)' : 'rgba(255, 255, 255, 0.06)',
                      border: isLight ? '1.5px dashed rgba(29, 29, 31, 0.2)' : '1.5px dashed rgba(255, 255, 255, 0.22)',
                      borderRadius: '14px',
                      padding: '11px 14px',
                      textAlign: 'center',
                      fontSize: '13px',
                      color: mut,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      minHeight: '42px'
                    }}
                  >
                    {photo ? (
                      <>
                        <Check size={14} strokeWidth={1.7} color={fg} />
                        <span style={{ color: fg, fontWeight: 600 }}>Cover added</span>
                        <button
                          type="button"
                          aria-label="Clear room photo"
                          onClick={(e) => { e.stopPropagation(); setPhoto(''); setPhotoError(''); }}
                          style={{ border: 'none', background: 'transparent', color: mut, cursor: 'pointer', padding: '0 2px', display: 'grid', placeItems: 'center' }}
                        >
                          <X size={13} strokeWidth={1.8} />
                        </button>
                      </>
                    ) : (
                      <>
                        <Plus size={14} strokeWidth={1.6} />
                        <span>{readingPhoto ? 'Reading image...' : 'Upload cover image • Optional'}</span>
                      </>
                    )}
                  </div>
                  {photoError && (
                    <small role="alert" style={{ display: 'block', marginTop: '4px', fontSize: '11.5px', color: '#C95B5B' }}>
                      {photoError}
                    </small>
                  )}
                </div>
              </div>

              {/* Row 2: What will you watch? */}
              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: fg, marginBottom: '6px' }}>
                  What will you watch?
                </label>
                <div style={{ ...segTrack, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }} role="group" aria-label="Playback source">
                  <button type="button" aria-pressed={sourceType === 'share'} onClick={() => setSourceType('share')} style={segBtnStyle(sourceType === 'share')}>
                    <Monitor size={14} strokeWidth={1.6} />
                    <span>Share a screen</span>
                  </button>
                  <button type="button" aria-pressed={sourceType === 'link'} onClick={() => setSourceType('link')} style={segBtnStyle(sourceType === 'link')}>
                    <Link2 size={14} strokeWidth={1.6} />
                    <span>Video link</span>
                  </button>
                  <button type="button" aria-pressed={sourceType === 'file'} onClick={() => setSourceType('file')} style={segBtnStyle(sourceType === 'file')}>
                    <Folder size={14} strokeWidth={1.6} />
                    <span>Local file</span>
                  </button>
                </div>

                <div style={{ fontSize: '11.5px', color: mut, marginTop: '6px' }}>
                  {sourceType === 'share' && 'You pick a tab or window to share once the room opens.'}
                  {sourceType === 'file' && 'Everyone loads the same file on their own device. Playback stays in sync.'}
                  {sourceType === 'link' && (
                    <div style={{ marginTop: '8px' }}>
                      <input
                        type="url"
                        placeholder="https://example.com/video.mp4 or YouTube link"
                        value={videoUrl}
                        onChange={(e) => setVideoUrl(e.target.value)}
                        aria-label="Video link"
                        aria-invalid={!!errors.videoUrl}
                        style={inputSurface}
                      />
                      {errors.videoUrl && (
                        <small role="alert" style={{ display: 'block', marginTop: '4px', fontSize: '11.5px', color: '#C95B5B' }}>
                          {errors.videoUrl}
                        </small>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Row 3: Who can join */}
              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: fg, marginBottom: '6px' }}>
                  Who can join
                </label>
                <div style={{ ...segTrack, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }} role="group" aria-label="Room access">
                  <button type="button" aria-pressed={accessType === 'invite'} onClick={() => setAccessType('invite')} style={segBtnStyle(accessType === 'invite')}>
                    {accessType === 'invite' && <Check size={13} strokeWidth={1.8} />}
                    <span>Invite only</span>
                  </button>
                  <button type="button" aria-pressed={accessType === 'approve'} onClick={() => setAccessType('approve')} style={segBtnStyle(accessType === 'approve')}>
                    {accessType === 'approve' && <Check size={13} strokeWidth={1.8} />}
                    <span>Link with approval</span>
                  </button>
                  <button type="button" aria-pressed={accessType === 'pass'} onClick={() => setAccessType('pass')} style={segBtnStyle(accessType === 'pass')}>
                    {accessType === 'pass' && <Check size={13} strokeWidth={1.8} />}
                    <span>Password</span>
                  </button>
                </div>

                {accessType === 'invite' && <div>
                  <label htmlFor="cr-invitee">Invite by username</label>
                  <input id="cr-invitee" className="fld" placeholder="@username" value={invitee} onChange={event => setInvitee(event.target.value)} />
                  {errors.invitee && <p role="alert">{errors.invitee}</p>}
                </div>}
                {accessType === 'pass' && (
                  <div style={{ marginTop: '8px' }}>
                    <input
                      type="password"
                      placeholder="Room password (min 4 characters)"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      aria-label="Room password"
                      aria-invalid={!!errors.password}
                      style={inputSurface}
                    />
                    {errors.password && (
                      <small role="alert" style={{ display: 'block', marginTop: '4px', fontSize: '11.5px', color: '#C95B5B' }}>
                        {errors.password}
                      </small>
                    )}
                    <small style={{ display: 'block', marginTop: '4px', fontSize: '11.5px', color: mut }}>
                      Share the password separately from the link.
                    </small>
                  </div>
                )}
              </div>

              {/* Row 4: 3-Column Compact Metadata Row */}
              <div className="cr-studio-meta-row">
                <div>
                  <label htmlFor="cr-rm" style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: fg, marginBottom: '6px' }}>
                    Maximum people
                  </label>
                  <select
                    id="cr-rm"
                    value={maxCapacity}
                    onChange={(e) => setMaxCapacity(e.target.value)}
                    style={inputSurface}
                  >
                    <option value="2">2 people</option>
                    <option value="4" disabled={!currentUser?.tier || currentUser.tier === 'FREE'}>4 people (Plus)</option>
                    <option value="8" disabled={!currentUser?.tier || currentUser.tier === 'FREE'}>8 people (Plus)</option>
                  </select>
                  <small style={{ display: 'block', marginTop: '5px', fontSize: '11px', color: mut }}>
                    Bigger rooms with{' '}
                    <button
                      type="button"
                      onClick={() => onNavigate?.('upgrade')}
                      style={{ border: 'none', background: 'transparent', padding: 0, color: fg, fontWeight: 600, textDecoration: 'underline', cursor: 'pointer', fontSize: '11px' }}
                    >
                      Plus
                    </button>
                  </small>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: fg, marginBottom: '6px' }}>
                    When
                  </label>
                  <div style={{ ...segTrack, gridTemplateColumns: '1fr 1fr' }} role="group" aria-label="Schedule timing">
                    <button type="button" aria-pressed={whenType === 'now'} onClick={() => setWhenType('now')} style={segBtnStyle(whenType === 'now')}>
                      Start now
                    </button>
                    <button type="button" aria-pressed={whenType === 'later'} onClick={() => setWhenType('later')} style={segBtnStyle(whenType === 'later')}>
                      Schedule
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="cr-rx" style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: fg, marginBottom: '6px' }}>
                    Invite link expires
                  </label>
                  <select
                    id="cr-rx"
                    value={expiresIn}
                    onChange={(e) => setExpiresIn(e.target.value)}
                    style={inputSurface}
                  >
                    <option value="1h">After 1 hour</option>
                    <option value="24h">After 24 hours</option>
                    <option value="never">Never</option>
                  </select>
                </div>
              </div>

              {whenType === 'later' && (
                <div style={{ marginBottom: '18px' }}>
                  <input
                    type="datetime-local"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    aria-label="Start time"
                    aria-invalid={!!errors.scheduledTime}
                    style={inputSurface}
                  />
                  {errors.scheduledTime && (
                    <small role="alert" style={{ display: 'block', marginTop: '4px', fontSize: '11.5px', color: '#C95B5B' }}>
                      {errors.scheduledTime}
                    </small>
                  )}
                </div>
              )}

              {/* Row 5: Horizontal Feature Toggles Grid */}
              <div className="cr-studio-toggles" style={{ borderTop: isLight ? '1px solid rgba(255, 255, 255, 0.75)' : '1px solid rgba(255, 255, 255, 0.10)' }}>
                <div className="cr-studio-toggle-cell">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: fg }}>Chat in the room</div>
                    <div style={{ fontSize: '11px', color: mut, marginTop: '2px' }}>Real-time messaging</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={chatEnabled}
                    aria-label="Chat in the room"
                    onClick={() => setChatEnabled(!chatEnabled)}
                    style={switchStyle(chatEnabled)}
                  >
                    <span style={switchThumbStyle(chatEnabled)} />
                  </button>
                </div>

                <div className="cr-studio-toggle-cell">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: fg }}>Voice and video</div>
                    <div style={{ fontSize: '11px', color: mut, marginTop: '2px' }}>HD peer-to-peer calls</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={avEnabled}
                    aria-label="Voice and video"
                    onClick={() => setAvEnabled(!avEnabled)}
                    style={switchStyle(avEnabled)}
                  >
                    <span style={switchThumbStyle(avEnabled)} />
                  </button>
                </div>

                <div className="cr-studio-toggle-cell">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: fg }}>Only host can pause</div>
                    <div style={{ fontSize: '11px', color: mut, marginTop: '2px' }}>Synced playback</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={hostOnlySeek}
                    aria-label="Only host can pause and seek"
                    onClick={() => setHostOnlySeek(!hostOnlySeek)}
                    style={switchStyle(hostOnlySeek)}
                  >
                    <span style={switchThumbStyle(hostOnlySeek)} />
                  </button>
                </div>
              </div>
            </form>

            {/* Right Column: Sticky Live "Room Pass" Preview Card */}
            <aside className="cr-studio-preview" style={{ ...cardGlass, borderRadius: '26px', padding: '20px' }}>
              <div>
                {/* Top Visual Cover Banner */}
                <div style={{
                  height: '112px',
                  borderRadius: '18px',
                  position: 'relative',
                  overflow: 'hidden',
                  background: isLight
                    ? 'linear-gradient(135deg, rgba(158,239,229,0.55), rgba(242,223,186,0.55), rgba(232,199,202,0.55))'
                    : 'linear-gradient(135deg, rgba(158,239,229,0.24), rgba(242,223,186,0.20), rgba(232,199,202,0.24))',
                  display: 'grid',
                  placeItems: 'center'
                }}>
                  {photo ? (
                    <img src={photo} alt="Room cover preview" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  ) : (
                    <Film size={32} strokeWidth={1.4} color={isLight ? 'rgba(29,29,31,0.35)' : 'rgba(245,245,247,0.42)'} />
                  )}
                  <span style={{
                    position: 'absolute',
                    top: '10px',
                    right: '10px',
                    padding: '4px 10px',
                    borderRadius: '9999px',
                    background: isLight ? 'rgba(255, 255, 255, 0.88)' : 'rgba(20, 20, 26, 0.78)',
                    border: isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.16)',
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '0.04em',
                    color: fg
                  }}>
                    LIVE PREVIEW
                  </span>
                </div>

                {/* Room Title & Status */}
                <div style={{ margin: '14px 0 12px' }}>
                  <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: fg, overflowWrap: 'break-word' }}>
                    {roomName.trim() || 'Untitled room'}
                  </h2>
                  <div style={{ fontSize: '12px', color: mut, marginTop: '2px' }}>
                    Ready to launch &bull; Room pass
                  </div>
                </div>

                {/* Structured Spec Rows */}
                <div style={{ display: 'flex', flexDirection: 'column', fontSize: '13px' }}>
                  {[
                    { icon: Monitor, label: 'Watching', value: watchingLabel },
                    { icon: Link2, label: 'Access', value: accessLabel },
                    { icon: Users, label: 'People', value: `Up to ${maxCapacity} people` },
                    { icon: Clock, label: 'Starts', value: startsLabel },
                    { icon: Hourglass, label: 'Expires', value: expiresLabel },
                    { icon: Zap, label: 'Includes', value: includesLabel }
                  ].map((row, idx, arr) => {
                    const Icon = row.icon;
                    return (
                      <div
                        key={row.label}
                        style={{
                          padding: '9px 0',
                          borderBottom: idx < arr.length - 1
                            ? (isLight ? '1px solid rgba(255, 255, 255, 0.7)' : '1px solid rgba(255, 255, 255, 0.08)')
                            : 'none',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '10px'
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', color: mut }}>
                          <Icon size={14} strokeWidth={1.5} />
                          <span>{row.label}</span>
                        </span>
                        <strong style={{ color: fg, fontWeight: 600, textAlign: 'right' }}>{row.value}</strong>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Primary Create CTA */}
              {creationError && <p role="alert" style={{ marginBottom: 12 }}>{creationError}</p>}
              <button
                type="submit"
                form="cr-studio-form"
                aria-busy={isSubmitting}
                disabled={isSubmitting || readingPhoto || !connected}
                style={{
                  width: '100%',
                  marginTop: '18px',
                  padding: '13px 20px',
                  borderRadius: '9999px',
                  background: isLight ? '#1D1D1F' : '#F5F5F7',
                  color: isLight ? '#FFFFFF' : '#1D1D1F',
                  border: 'none',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  boxShadow: isLight ? '0 8px 20px rgba(29, 29, 31, 0.16)' : '0 8px 20px rgba(0, 0, 0, 0.30)'
                }}
              >
                <span>{isSubmitting ? 'Creating...' : !connected ? 'Connecting...' : 'Create room'}</span>
                <ArrowUpRight size={15} strokeWidth={1.8} />
              </button>
            </aside>
          </div>
        )}
      </main>

      <Footer onNavigate={onNavigate} />
    </div>
  );
}
