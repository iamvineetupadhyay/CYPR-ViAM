import React, { useState } from 'react';
import {
  X, Mail, Lock, User, Phone, CheckCircle2,
  AlertCircle, ArrowRight, Camera, UserPlus, LogIn, Sparkles, ShieldCheck, Key, Loader2, Heart, Film
} from 'lucide-react';
import { SERVER_URL } from '../utils/apiUrl';
import { getT } from '../utils/themeTokens';

const AVATAR_PRESETS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80'
];

export default function AuthModal({ isOpen, onClose, onAuthSuccess, onSuccess, initialTab = 'signup', inviteRoom = '', theme, pageMode = false }) {
  const currentTheme = theme || (typeof document !== 'undefined' && document.body.classList.contains('light-theme') ? 'light' : 'dark');
  const T = getT(currentTheme);
  const [tab, setTab] = useState(initialTab); // 'login' | 'signup'

  React.useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  const notifySuccess = (user) => {
    if (typeof onAuthSuccess === 'function') onAuthSuccess(user);
    if (typeof onSuccess === 'function') onSuccess(user);
  };

  // Signup fields
  const [name, setName] = useState('');
  const [gender, setGender] = useState('Male');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [favoriteGenre, setFavoriteGenre] = useState('Sci-Fi');
  const [bio, setBio] = useState('');
  const [avatar, setAvatar] = useState(AVATAR_PRESETS[0]);
  const [customAvatarUrl, setCustomAvatarUrl] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // OTP Verification state
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);

  // Status & errors
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen) return null;

  // Request Email OTP
  const handleSendOtp = async () => {
    setError('');
    setSuccessMsg('');
    if (!email || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    setSendingOtp(true);
    // Unconditionally show the OTP entry field so user can enter OTP immediately
    setOtpSent(true);

    try {
      const res = await fetch(`${SERVER_URL}/api/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() })
      });
      const data = await res.json();
      setSendingOtp(false);

      if (!res.ok) {
        setError(data.error || 'Failed to send OTP.');
        return;
      }

      setSuccessMsg(data.message || `Verification code sent to ${email}. Please check your inbox.`);
    } catch (err) {
      setSendingOtp(false);
      setError('Network error while requesting OTP.');
    }
  };

  // Verify OTP
  const handleVerifyOtp = async () => {
    setError('');
    if (!otpCode || otpCode.length < 4) {
      setError('Please enter the 6-digit OTP code.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${SERVER_URL}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp: otpCode })
      });
      const data = await res.json();
      setLoading(false);

      if (!res.ok) {
        setError(data.error || 'Invalid OTP code.');
        return;
      }

      setOtpVerified(true);
      setSuccessMsg('Email verified successfully.');
    } catch (err) {
      setLoading(false);
      setError('Error verifying OTP.');
    }
  };

  // Sign Up Submission
  const handleSignUpSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!name.trim()) return setError('Please enter your full name.');
    if (!email.trim() || !email.includes('@')) return setError('Please enter a valid email.');
    if (!password || password.length < 6) return setError('Password must be at least 6 characters.');
    if (!otpSent) return setError('Please request and verify Email OTP first.');
    if (!otpCode) return setError('Please enter your 6-digit Email OTP.');

    setLoading(true);
    try {
      const finalAvatar = customAvatarUrl.trim() || avatar;
      const res = await fetch(`${SERVER_URL}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          gender,
          phone: phone.trim(),
          dob,
          favoriteGenre,
          bio: bio.trim(),
          avatar: finalAvatar,
          email: email.trim(),
          password,
          otp: otpCode.trim()
        })
      });
      const data = await res.json();
      setLoading(false);

      if (!res.ok) {
        setError(data.error || 'Signup failed.');
        return;
      }

      localStorage.setItem('cypr_user_account', JSON.stringify(data.user));
      localStorage.setItem('cypr_user_name', data.user.name);
      if (data.token) {
        sessionStorage.setItem('cypr_auth_token', data.token);
        localStorage.setItem('cypr_auth_token', data.token);
      }
      notifySuccess(data.user);
      onClose();
    } catch (err) {
      console.error('Registration error:', err);
      setLoading(false);
      setError(err?.message || 'Network error during registration.');
    }
  };

  // Login Submission
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!email.trim() || !password) {
      setError('Please enter email and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${SERVER_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password })
      });
      const data = await res.json();
      setLoading(false);

      if (!res.ok) {
        setError(data.error || 'Login failed.');
        return;
      }

      localStorage.setItem('cypr_user_account', JSON.stringify(data.user));
      localStorage.setItem('cypr_user_name', data.user.name);
      if (data.token) {
        sessionStorage.setItem('cypr_auth_token', data.token);
        localStorage.setItem('cypr_auth_token', data.token);
      }
      notifySuccess(data.user);
      onClose();
    } catch (err) {
      console.error('Login error:', err);
      setLoading(false);
      setError(err?.message || 'Network error during login.');
    }
  };

  return (
    <div className={pageMode ? 'auth-modal-page' : undefined} style={{
      position: 'fixed', inset: 0, zIndex: 10000,
      background: T.isLight ? 'rgba(30, 24, 18, 0.6)' : 'rgba(5, 5, 7, 0.85)', backdropFilter: 'blur(16px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '16px'
    }}>
      <div className={pageMode ? 'auth-modal-card' : undefined} style={{
        width: '100%', maxWidth: '440px',
        background: T.isLight ? '#FFFFFF' : T.surfaceModal,
        border: '1px solid var(--line)',
        borderRadius: '32px', padding: '28px',
        boxShadow: T.isLight ? '0 25px 60px -12px rgba(220, 110, 90, 0.35)' : '0 25px 50px -12px rgba(0, 0, 0, 0.95)',
        position: 'relative', maxHeight: '90vh', overflowY: 'auto',
        color: T.textPrimary
      }}>
        {/* Close Button */}
        <button
          className={pageMode ? 'auth-page-close' : undefined}
          onClick={onClose}
          style={{
            position: 'absolute', top: '18px', right: '18px',
            background: '#FFEFEA',
            border: '1px solid var(--line)',
            color: '#000000', borderRadius: '50%',
            width: '32px', height: '32px', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'all 0.15s'
          }}
          onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.1)'; }}
          onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)'; }}
        >
          <X size={16} />
        </button>

        {/* Header Logo */}
        <div className={pageMode ? 'auth-modal-heading' : undefined} style={{ textAlign: 'center', marginBottom: '16px' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <img src="/viam_logo.png" alt="CYPR ViAM" style={{ height: '30px', width: 'auto', objectFit: 'contain' }} />
            <span style={{ fontSize: '18px', fontWeight: 800, letterSpacing: '-0.03em', color: T.isLight ? '#000000' : '#FFFFFF' }}>
              CYPR ViAM
            </span>
          </div>
          <h2 style={{ fontSize: '19px', fontWeight: '900', color: T.isLight ? '#000000' : T.textPrimary, margin: 0, letterSpacing: '-0.3px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
            <Film size={18} />
            <span>{tab === 'signup' ? 'Create your account' : 'Welcome back'}</span>
          </h2>
        </div>

        {/* Invite Notice Banner */}
        {inviteRoom && (
          <div
            style={{
              background: 'var(--card)',
              border: '1px solid var(--line)',
              borderRadius: '16px',
              padding: '10px 14px',
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              textAlign: 'left'
            }}
          >
            <ShieldCheck size={20} color="#000000" style={{ flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: '12.5px', fontWeight: '800', color: '#000000' }}>
                Private Sanctuary: {inviteRoom}
              </div>
              <div style={{ fontSize: '11px', color: '#332220', marginTop: '2px', fontWeight: 600 }}>
                Sign up or log in to unlock and enter this lounge.
              </div>
            </div>
          </div>
        )}

        {/* Tab Switcher */}
        <div className={pageMode ? 'auth-mode-tabs' : undefined} style={{
          display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px',
          background: 'var(--card)', border: '1px solid var(--line)',
          padding: '4px', borderRadius: '48px', marginBottom: '20px'
        }}>
          <button
            type="button"
            onClick={() => { setTab('signup'); setError(''); setSuccessMsg(''); }}
            style={{
              height: '38px', borderRadius: '48px', border: tab === 'signup' ? '1.5px solid #000000' : 'none',
              background: tab === 'signup' ? '#000000' : 'transparent',
              color: tab === 'signup' ? '#ffffff' : '#000000',
              fontWeight: '800', fontSize: '13px', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
              boxShadow: tab === 'signup' ? '0 4px 12px rgba(0, 0, 0, 0.2)' : 'none',
              transition: 'all 0.2s ease'
            }}
          >
            <UserPlus size={14} />
            <span>Create Account</span>
          </button>
          <button
            type="button"
            onClick={() => { setTab('login'); setError(''); setSuccessMsg(''); }}
            style={{
              height: '38px', borderRadius: '48px', border: tab === 'login' ? '1.5px solid #000000' : 'none',
              background: tab === 'login' ? '#000000' : 'transparent',
              color: tab === 'login' ? '#ffffff' : '#000000',
              fontWeight: '800', fontSize: '13px', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
              boxShadow: tab === 'login' ? '0 4px 12px rgba(0, 0, 0, 0.2)' : 'none',
              transition: 'all 0.2s ease'
            }}
          >
            <LogIn size={14} />
            <span>Sign in</span>
          </button>
        </div>

        {/* Error / Success Notifications */}
        {error && (
          <div style={{
            background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.25)',
            borderRadius: '10px', padding: '10px 12px', marginBottom: '16px',
            color: '#f87171', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '8px'
          }}>
            <AlertCircle size={15} />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div style={{
            background: 'rgba(34, 197, 94, 0.1)', border: '1px solid rgba(34, 197, 94, 0.25)',
            borderRadius: '10px', padding: '10px 12px', marginBottom: '16px',
            color: '#4ade80', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '8px'
          }}>
            <CheckCircle2 size={15} />
            <span>{successMsg}</span>
          </div>
        )}

        {/* SIGN UP FORM */}
        {tab === 'signup' && (
          <form onSubmit={handleSignUpSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            
            {/* Minimal Profile Photo Area */}
            <div style={{ textAlign: 'center', marginBottom: '4px' }}>
              <div style={{ position: 'relative', width: '72px', height: '72px', margin: '0 auto 8px' }}>
                <img
                  src={customAvatarUrl.trim() || avatar}
                  alt="Profile Avatar"
                  style={{
                    width: '72px', height: '72px', borderRadius: '50%',
                    objectFit: 'cover', border: `2px solid ${T.border}`,
                    background: T.surface1
                  }}
                  onError={(e) => {
                    e.currentTarget.src = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80';
                  }}
                />
                <label
                  title="Edit Photo"
                  style={{
                    position: 'absolute', bottom: '0', right: '0',
                    width: '24px', height: '24px', borderRadius: '50%',
                    background: T.surface2, color: T.textPrimary,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    cursor: 'pointer', border: `2px solid ${T.surfaceModal}`
                  }}
                >
                  <Camera size={12} />
                </label>
              </div>

              <input
                type="text"
                style={{
                  width: '100%', height: '34px', fontSize: '11px',
                  borderRadius: '8px', padding: '0 10px', textAlign: 'center',
                  background: T.inputBg, border: `1px solid ${T.border}`,
                  color: T.textMuted1, outline: 'none'
                }}
                placeholder="Paste avatar URL (optional)"
                value={customAvatarUrl}
                onChange={(e) => setCustomAvatarUrl(e.target.value)}
              />
            </div>

            {/* Display name */}
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: '600', color: T.textMuted2, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '6px' }}>
                Full name *
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  style={{
                    width: '100%', height: '42px', background: T.inputBg,
                    border: `1px solid ${T.border}`, borderRadius: '10px',
                    paddingLeft: '38px', paddingRight: '14px', fontSize: '14px',
                    color: T.textPrimary, outline: 'none'
                  }}
                  placeholder="e.g. Vineet Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
                <User size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: T.textMuted2 }} />
              </div>
            </div>

            {/* Gender & Phone */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: '600', color: T.textMuted2, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '6px' }}>
                  Gender
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  style={{
                    width: '100%', height: '42px', background: T.inputBg,
                    border: `1px solid ${T.border}`, borderRadius: '10px',
                    padding: '0 10px', color: T.textPrimary, fontSize: '13px', outline: 'none'
                  }}
                >
                  <option value="Male" style={{ background: T.surfaceModal, color: T.textPrimary }}>Male</option>
                  <option value="Female" style={{ background: T.surfaceModal, color: T.textPrimary }}>Female</option>
                  <option value="Non-binary" style={{ background: T.surfaceModal, color: T.textPrimary }}>Non-binary</option>
                  <option value="Other" style={{ background: T.surfaceModal, color: T.textPrimary }}>Other</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: '600', color: T.textMuted2, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '6px' }}>
                  Phone Number
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="tel"
                    style={{
                      width: '100%', height: '42px', background: T.inputBg,
                      border: `1px solid ${T.border}`, borderRadius: '10px',
                      paddingLeft: '34px', paddingRight: '10px', fontSize: '13px',
                      color: T.textPrimary, outline: 'none'
                    }}
                    placeholder="+91 9876543210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                  <Phone size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: T.textMuted2 }} />
                </div>
              </div>
            </div>

            {/* DOB & Favourite genre */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: '600', color: T.textMuted2, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '6px' }}>
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  style={{
                    width: '100%', height: '42px', background: T.inputBg,
                    border: `1px solid ${T.border}`, borderRadius: '10px',
                    padding: '0 10px', color: T.textPrimary, fontSize: '13px',
                    outline: 'none', colorScheme: T.isLight ? 'light' : 'dark', boxSizing: 'border-box'
                  }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: '600', color: T.textMuted2, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '6px' }}>
                  Favourite genre
                </label>
                <select
                  value={favoriteGenre}
                  onChange={(e) => setFavoriteGenre(e.target.value)}
                  style={{
                    width: '100%', height: '42px', background: T.inputBg,
                    border: `1px solid ${T.border}`, borderRadius: '10px',
                    padding: '0 10px', color: T.textPrimary, fontSize: '13px', outline: 'none'
                  }}
                >
                  {['Action', 'Sci-Fi', 'Romance', 'Horror', 'Comedy', 'Thriller', 'Anime', 'Drama', 'Documentary', 'Fantasy'].map(g => (
                    <option key={g} value={g} style={{ background: T.surfaceModal, color: T.textPrimary }}>{g}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Bio */}
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: '600', color: T.textMuted2, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '6px' }}>
                Short Bio (optional)
              </label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell your co-watch partner about yourself..."
                rows={2}
                style={{
                  width: '100%', background: T.inputBg, border: `1px solid ${T.border}`,
                  borderRadius: '10px', padding: '10px 14px', color: T.textPrimary,
                  fontSize: '13px', outline: 'none', resize: 'none',
                  lineHeight: '1.5', boxSizing: 'border-box'
                }}
              />
            </div>

            {/* Email & OTP */}
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: '600', color: T.textMuted2, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '6px' }}>
                Email address *
              </label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <input
                    type="email"
                    style={{
                      width: '100%', height: '42px', background: T.inputBg,
                      border: `1px solid ${T.border}`, borderRadius: '10px',
                      paddingLeft: '38px', paddingRight: '14px', fontSize: '13px',
                      color: T.textPrimary, outline: 'none'
                    }}
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  <Mail size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: T.textMuted2 }} />
                </div>
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={sendingOtp}
                  style={{
                    height: '42px', background: sendingOtp ? T.surface3 : T.surface2, border: `1px solid ${T.border}`,
                    color: T.textPrimary, borderRadius: '10px', padding: '0 14px',
                    fontSize: '12px', fontWeight: '600', cursor: sendingOtp ? 'not-allowed' : 'pointer',
                    whiteSpace: 'nowrap', flexShrink: 0, display: 'flex', alignItems: 'center', gap: 6, transition: 'background 0.15s'
                  }}
                  onMouseEnter={e => !sendingOtp && (e.currentTarget.style.background = T.surface3)}
                  onMouseLeave={e => !sendingOtp && (e.currentTarget.style.background = T.surface2)}
                >
                  {sendingOtp ? (
                    <>
                      <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />
                      <span>Sending...</span>
                    </>
                  ) : (
                    <span>{otpSent ? 'Resend' : 'Send OTP'}</span>
                  )}
                </button>
              </div>
            </div>

            {/* OTP Entry */}
            {otpSent && (
              <div style={{ background: T.surface1, border: `1px solid ${T.border}`, padding: '12px', borderRadius: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <label style={{ fontSize: '11px', fontWeight: '600', color: T.textMuted2, textTransform: 'uppercase' }}>6-digit OTP</label>
                  <span style={{ fontSize: '10px', color: T.textMuted3 }}>Check inbox</span>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    style={{
                      flex: 1, height: '38px', background: T.inputBg,
                      border: '1px solid var(--line)', borderRadius: '10px',
                      textTransform: 'uppercase', letterSpacing: '4px', fontWeight: '800',
                      fontSize: '15px', textAlign: 'center', color: '#000000', outline: 'none'
                    }}
                    placeholder="123456"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    maxLength={6}
                    required
                  />
                  <button
                    type="button"
                    onClick={handleVerifyOtp}
                    disabled={loading || otpVerified}
                    style={{
                      height: '38px', background: otpVerified ? '#10B981' : '#000000',
                      border: '1px solid var(--line)', color: '#fff', borderRadius: '48px',
                      padding: '0 16px', fontSize: '12px', fontWeight: '800', cursor: 'pointer',
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.2)'
                    }}
                  >
                    {otpVerified ? 'Verified ✓' : 'Verify'}
                  </button>
                </div>
              </div>
            )}

            {/* Password */}
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: T.isLight ? '#000000' : T.textMuted2, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '6px' }}>
                Password *
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="password"
                  style={{
                    width: '100%', height: '42px', background: T.inputBg,
                    border: '1px solid var(--line)', borderRadius: '12px',
                    paddingLeft: '38px', paddingRight: '14px', fontSize: '14px',
                    color: T.textPrimary, outline: 'none', fontWeight: '600'
                  }}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={6}
                  required
                />
                <Lock size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#000000' }} />
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="pof-btn-pill-primary"
              style={{
                width: '100%', height: '48px', borderRadius: '48px',
                fontSize: '15px', fontWeight: '800', color: '#FFFFFF',
                background: '#000000',
                border: '1px solid var(--line)', cursor: loading ? 'not-allowed' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                marginTop: '10px', boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)', transition: 'all 0.25s ease'
              }}
            >
              <span>{loading ? 'Creating Account...' : 'Create account'}</span>
              <ArrowRight size={16} />
            </button>
          </form>
        )}

        {/* LOG IN FORM */}
        {tab === 'login' && (
          <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: T.isLight ? '#000000' : T.textMuted2, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '6px' }}>
                Email address
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="email"
                  style={{
                    width: '100%', height: '42px', background: T.inputBg,
                    border: '1px solid var(--line)', borderRadius: '12px',
                    paddingLeft: '38px', paddingRight: '14px', fontSize: '14px',
                    color: T.textPrimary, outline: 'none', fontWeight: '600'
                  }}
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                <Mail size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#000000' }} />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: T.isLight ? '#000000' : T.textMuted2, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '6px' }}>
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="password"
                  style={{
                    width: '100%', height: '42px', background: T.inputBg,
                    border: '1px solid var(--line)', borderRadius: '12px',
                    paddingLeft: '38px', paddingRight: '14px', fontSize: '14px',
                    color: T.textPrimary, outline: 'none', fontWeight: '600'
                  }}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <Lock size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#000000' }} />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="pof-btn-pill-primary"
              style={{
                width: '100%', height: '48px', borderRadius: '48px',
                fontSize: '15px', fontWeight: '800', color: '#FFFFFF',
                background: '#000000',
                border: '1px solid var(--line)', cursor: loading ? 'not-allowed' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                marginTop: '10px', boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)', transition: 'all 0.25s ease'
              }}
            >
              <span>{loading ? 'Authenticating...' : 'Sign in'}</span>
              <ArrowRight size={16} />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
