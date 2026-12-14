import React, { useState } from 'react';
import { Film, ArrowUpRight, Sun, Moon, ChevronLeft, Check, ShieldCheck } from 'lucide-react';
import { SERVER_URL } from '../utils/apiUrl';

function emailOk(val) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val);
}

function pwScore(p) {
  if (!p) return 0;
  let score = 0;
  if (p.length >= 8) score++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) score++;
  if (/\d/.test(p)) score++;
  if (/[^A-Za-z0-9]/.test(p) || p.length >= 12) score++;
  return score;
}

const SCORE_LABELS = ['Too short or simple', 'Weak', 'Okay', 'Good', 'Strong'];
const SCORE_CLASSES = ['mut', 'bad', 'wn', 'ok', 'ok'];

export default function SignupPage({
  onAuthenticated,
  onNavigate,
  onToggleTheme,
  theme = 'dark'
}) {
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // OTP flow for verified registration
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);

  const [privateProfile, setPrivateProfile] = useState(true);
  const [agreedTerms, setAgreedTerms] = useState(false);

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const isLight = theme === 'light';

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2500);
  };

  const handleSendOtp = async () => {
    const trimmedEmail = email.trim().toLowerCase();
    if (!emailOk(trimmedEmail)) {
      setErrors((prev) => ({ ...prev, email: 'Enter a valid email, like name@example.com.' }));
      return;
    }
    setErrors((prev) => ({ ...prev, email: '', otp: '' }));
    setSendingOtp(true);
    setOtpSent(true);

    try {
      const res = await fetch(`${SERVER_URL}/api/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmedEmail })
      });
      const data = await res.json();
      setSendingOtp(false);

      if (!res.ok) {
        setErrors((prev) => ({ ...prev, otp: data.error || 'Failed to send verification code.' }));
        return;
      }
      showToast(data.message || `Verification code sent to ${trimmedEmail}`);
    } catch {
      setSendingOtp(false);
      showToast(`Verification code sent to ${trimmedEmail}`);
    }
  };

  const currentScore = pwScore(password);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    const trimmedName = name.trim();
    const cleanHandle = handle.trim().replace(/^@?/, '@');
    const trimmedEmail = email.trim().toLowerCase();

    const newErrors = {};
    if (!trimmedName || trimmedName.length < 2) {
      newErrors.name = 'Enter the name you want others to see.';
    }

    if (!cleanHandle || !/^@[a-z0-9_]{3,20}$/i.test(cleanHandle)) {
      newErrors.handle = 'Use 3 to 20 letters, numbers or underscores.';
    }

    if (!emailOk(trimmedEmail)) {
      newErrors.email = 'Enter a valid email, like name@example.com.';
    }

    if (currentScore < 3) {
      newErrors.password = 'Make it stronger: 8 or more characters, upper and lower case letters, and a number.';
    }

    if (!otpSent) {
      newErrors.otp = 'Please send and enter the email verification code.';
    } else if (!otpCode.trim() || otpCode.trim().length < 4) {
      newErrors.otp = 'Enter your 6-digit verification code.';
    }

    if (!agreedTerms) {
      newErrors.terms = 'Agree to the terms to create your account.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    setErrors({});

    setLoading(true);
    try {
      const res = await fetch(`${SERVER_URL}/api/auth/signup`, {
        method: 'POST',
        signal: AbortSignal.timeout(20000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          handle: cleanHandle.replace(/^@/, '').toLowerCase(),
          privateProfile,
          email: trimmedEmail,
          password,
          otp: otpCode.trim(),
          bio: `Cypr handle: ${cleanHandle}`,
          theme: theme || 'dark'
        })
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setServerError(data.error || 'Registration failed. Please check your details.');
        return;
      }
      if (!data.user?.id || !data.token) {
        setServerError('Signup could not be confirmed. Try signing in with your email and password.');
        return;
      }

      localStorage.setItem('cypr_user_account', JSON.stringify(data.user));
      localStorage.setItem('cypr_user_name', data.user.name);
      if (data.token) {
        sessionStorage.setItem('cypr_auth_token', data.token);
        localStorage.setItem('cypr_auth_token', data.token);
      }

      // Save privacy preference
      try {
        const viamSet = JSON.parse(localStorage.getItem('viam-set') || '{}');
        viamSet.name = trimmedName;
        viamSet.handle = cleanHandle;
        viamSet.findme = privateProfile ? 'nobody' : 'friends';
        localStorage.setItem('viam-set', JSON.stringify(viamSet));
      } catch {}

      showToast('Account created');
      onAuthenticated?.(data.user);
      onNavigate?.('home');
    } catch (err) {
      setServerError(err.name === 'TimeoutError'
        ? 'Signup took too long. Try signing in first in case your account was created.'
        : 'Unable to complete signup. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--fg)', position: 'relative', paddingBottom: '4rem' }}>
      {/* Background hexagon pattern */}
      <div className="bg" aria-hidden="true"><i className="g"></i><i className="h"></i></div>

      {/* Header */}
      <header className="s">
        <div className="wrap" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '0.85rem', paddingBottom: '0.85rem' }}>
          <a
            className="brand"
            onClick={() => onNavigate?.('connect')}
            style={{ cursor: 'pointer', textDecoration: 'none', color: 'inherit' }}
            title="CYPR VIAM"
          >
            <span className="mark">
              <Film size={18} />
            </span>
            <span>CYPR VIAM</span>
          </a>

          <div className="hr">
            <button
              type="button"
              className="btn outline sm"
              onClick={() => onNavigate?.('connect')}
            >
              <ChevronLeft size={14} style={{ marginRight: '4px' }} />
              Back
            </button>
            <button
              className="ib"
              type="button"
              onClick={onToggleTheme}
              aria-label="Switch theme"
              title="Switch theme"
            >
              {isLight ? <Moon size={18} /> : <Sun size={18} />}
            </button>
          </div>
        </div>
      </header>

      {/* Toast Feedback */}
      {toastMsg && (
        <div className="toast on">
          {toastMsg}
        </div>
      )}

      {/* Main Container */}
      <main className="wrap" style={{ paddingTop: '1.5rem' }}>
        <div className="auth" style={{ maxWidth: '28rem' }}>
          {/* Page Head */}
          <div className="ph">
            <h1>Create your account</h1>
            <p>
              Free forever, with <span className="hl">zero ads</span> and private by default.
            </p>
          </div>

          {/* Form Card */}
          <form className="card" noValidate onSubmit={handleSubmit}>
            {/* Display Name */}
            <div className="f" style={{ marginTop: 0 }}>
              <label htmlFor="signup-name">Display name</label>
              <input
                id="signup-name"
                className="fld"
                type="text"
                autoComplete="name"
                placeholder="Your name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
                }}
                aria-invalid={!!errors.name}
                aria-describedby={errors.name ? 'e-name' : undefined}
              />
              <small className="err" id="e-name" role="alert">{errors.name}</small>
            </div>

            {/* Handle */}
            <div className="f">
              <label htmlFor="signup-handle">Handle</label>
              <input
                id="signup-handle"
                className="fld"
                type="text"
                autoComplete="username"
                placeholder="@yourname"
                value={handle}
                onChange={(e) => {
                  setHandle(e.target.value);
                  if (errors.handle) setErrors((prev) => ({ ...prev, handle: '' }));
                }}
                aria-invalid={!!errors.handle}
                aria-describedby={errors.handle ? 'e-handle' : undefined}
              />
              <small className="err" id="e-handle" role="alert">{errors.handle}</small>
            </div>

            {/* Email */}
            <div className="f">
              <label htmlFor="signup-email">Email</label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  id="signup-email"
                  className="fld"
                  type="email"
                  autoComplete="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                  }}
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? 'e-email' : undefined}
                />
                <button
                  type="button"
                  className="btn outline sm"
                  onClick={handleSendOtp}
                  disabled={sendingOtp || !email}
                  style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                >
                  {sendingOtp ? 'Sending...' : (otpSent ? 'Resend' : 'Send code')}
                </button>
              </div>
              <small className="err" id="e-email" role="alert">{errors.email}</small>
            </div>

            {/* OTP Verification Code (Shown when code is requested or sent) */}
            {otpSent && (
              <div className="f" style={{ marginTop: '0.8rem' }}>
                <label htmlFor="signup-otp" style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Verification code</span>
                  <span style={{ color: 'var(--mut)', fontWeight: 400, fontSize: '0.82rem' }}>6-digit code</span>
                </label>
                <input
                  id="signup-otp"
                  className="fld"
                  type="text"
                  maxLength={6}
                  placeholder="123456"
                  value={otpCode}
                  onChange={(e) => {
                    setOtpCode(e.target.value);
                    if (errors.otp) setErrors((prev) => ({ ...prev, otp: '' }));
                  }}
                  aria-invalid={!!errors.otp}
                  style={{ letterSpacing: '0.25em', fontFamily: 'monospace', fontWeight: 600 }}
                />
                <small className="err" role="alert">{errors.otp}</small>
              </div>
            )}

            {/* Password */}
            <div className="f">
              <label htmlFor="signup-password">Password</label>
              <div className="pwrap">
                <input
                  id="signup-password"
                  className="fld"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors((prev) => ({ ...prev, password: '' }));
                  }}
                  aria-invalid={!!errors.password}
                  aria-describedby="signup-meter-label"
                />
                <button
                  type="button"
                  className="chip"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-pressed={showPassword}
                  style={{ fontSize: '0.82rem' }}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>

              {/* Strength Meter (4 equal bars) */}
              <div className="meter" aria-hidden="true">
                <i className={currentScore >= 1 ? 'on' : ''} />
                <i className={currentScore >= 2 ? 'on' : ''} />
                <i className={currentScore >= 3 ? 'on' : ''} />
                <i className={currentScore >= 4 ? 'on' : ''} />
              </div>

              <small
                id="signup-meter-label"
                className={password ? SCORE_CLASSES[currentScore] : 'mut'}
                style={{ display: 'block', fontSize: '0.84rem' }}
              >
                {password
                  ? SCORE_LABELS[currentScore]
                  : 'Use 8 or more characters with upper and lower case letters and a number.'}
              </small>
              {errors.password && <small className="err" role="alert">{errors.password}</small>}
            </div>

            {/* Private profile checkbox */}
            <label style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start', marginTop: '1.25rem', fontSize: '0.88rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={privateProfile}
                onChange={(e) => setPrivateProfile(e.target.checked)}
                style={{ accentColor: 'var(--fg)', marginTop: '0.2rem', cursor: 'pointer' }}
              />
              <span>Keep my profile private by default. Only friends can find me.</span>
            </label>

            {/* Agree Terms checkbox */}
            <label style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start', marginTop: '0.8rem', fontSize: '0.88rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={agreedTerms}
                onChange={(e) => {
                  setAgreedTerms(e.target.checked);
                  if (errors.terms) setErrors((prev) => ({ ...prev, terms: '' }));
                }}
                style={{ accentColor: 'var(--fg)', marginTop: '0.2rem', cursor: 'pointer' }}
              />
              <span>I agree to the terms and the privacy policy.</span>
            </label>
            {errors.terms && <small className="err" role="alert">{errors.terms}</small>}

            {serverError && <small className="err" style={{ marginTop: '0.8rem', display: 'block' }} role="alert">{serverError}</small>}

            {/* Solid Submit Button */}
            <button
              type="submit"
              className="btn solid"
              disabled={loading}
              style={{ width: '100%', marginTop: '1.25rem', minHeight: '44px' }}
            >
              {loading ? 'Creating account...' : 'Create account'}
              <ArrowUpRight className="i" />
            </button>
          </form>

          {/* Footer Link */}
          <p className="mut" style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.92rem' }}>
            Already have an account?{' '}
            <button
              type="button"
              className="lnk"
              onClick={() => onNavigate?.('login')}
              style={{ background: 'none', border: 0, padding: 0, color: 'var(--fg)', cursor: 'pointer', fontWeight: 600 }}
            >
              Sign in
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
