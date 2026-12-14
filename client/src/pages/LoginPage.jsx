import React, { useState } from 'react';
import { Film, ArrowUpRight, Sun, Moon, ChevronLeft } from 'lucide-react';
import { SERVER_URL } from '../utils/apiUrl';

function emailOk(val) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val);
}

export default function LoginPage({
  onAuthenticated,
  onNavigate,
  onToggleTheme,
  theme = 'dark'
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [requiresOtp, setRequiresOtp] = useState(false);
  const [otp, setOtp] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const isLight = theme === 'light';

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2400);
  };

  const handleForgotPassword = () => {
    const trimmed = email.trim();
    if (!emailOk(trimmed)) {
      setErrors((prev) => ({ ...prev, email: 'Enter your email above first, like name@example.com.' }));
      return;
    }
    setErrors((prev) => ({ ...prev, email: '' }));
    showToast(`If an account exists for ${trimmed}, a reset link is on its way.`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    const trimmedEmail = email.trim();

    const newErrors = {};
    if (!trimmedEmail) {
      newErrors.email = 'Enter a valid email, like name@example.com.';
    } else if (!emailOk(trimmedEmail)) {
      newErrors.email = 'Enter a valid email, like name@example.com.';
    }

    if (!password) {
      newErrors.password = 'Enter your password.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    setErrors({});

    setLoading(true);
    try {
      const res = await fetch(`${SERVER_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmedEmail, password, otp })
      });
      const data = await res.json();
      setLoading(false);

      if (!res.ok) {
        setRequiresOtp(Boolean(data.requiresOtp));
        setServerError(data.error || 'Email or password is not correct.');
        return;
      }

      localStorage.setItem('cypr_user_account', JSON.stringify(data.user));
      localStorage.setItem('cypr_user_name', data.user.name);
      if (data.token) {
        sessionStorage.setItem('cypr_auth_token', data.token);
        if (rememberMe) {
          localStorage.setItem('cypr_auth_token', data.token);
        } else localStorage.removeItem('cypr_auth_token');
      }

      onAuthenticated?.(data.user);
      onNavigate?.('home');
    } catch (err) {
      setLoading(false);
      setServerError('Unable to connect to the authentication server. Please check your network.');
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

      {/* Main Auth Container */}
      <main className="wrap" style={{ paddingTop: '1.5rem' }}>
        <div className="auth">
          {/* Page Head */}
          <div className="ph">
            <h1>Welcome back</h1>
            <p>
              Sign in to your <span className="hl">private lounges</span>.
            </p>
          </div>

          {/* Form Card */}
          <form className="card" noValidate onSubmit={handleSubmit}>
            {/* Email Field */}
            <div className="f" style={{ marginTop: 0 }}>
              <label htmlFor="login-email">Email</label>
              <input
                id="login-email"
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
                aria-describedby={errors.email ? 'e-login-email' : undefined}
              />
              <small className="err" id="e-login-email" role="alert">{errors.email}</small>
            </div>

            {/* Password Field */}
            <div className="f">
              <label htmlFor="login-password">Password</label>
              <div className="pwrap">
                <input
                  id="login-password"
                  className="fld"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors((prev) => ({ ...prev, password: '' }));
                  }}
                  aria-invalid={!!errors.password}
                  aria-describedby={errors.password ? 'e-login-password' : undefined}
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
              {requiresOtp && <label>Email verification code
                <input autoComplete="one-time-code" inputMode="numeric" maxLength={6}
                  value={otp} onChange={event => setOtp(event.target.value.replace(/\D/g, ''))} />
              </label>}
              <small className="err" id="e-login-password" role="alert">{errors.password || serverError}</small>
            </div>

            {/* Remember Me & Forgot Password Row */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginTop: '1rem' }}>
              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '0.88rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  style={{ accentColor: 'var(--fg)', cursor: 'pointer' }}
                />
                Keep me signed in
              </label>
              <button
                type="button"
                className="lnk"
                onClick={handleForgotPassword}
                style={{ background: 'none', border: 0, cursor: 'pointer', color: 'var(--mut)', fontSize: '0.88rem', padding: 0 }}
              >
                Forgot password?
              </button>
            </div>

            {/* Solid Sign In Button */}
            <button
              type="submit"
              className="btn solid"
              disabled={loading}
              style={{ width: '100%', marginTop: '1.5rem', minHeight: '44px' }}
            >
              {loading ? 'Signing in...' : 'Sign in'}
              <ArrowUpRight className="i" />
            </button>

          </form>

          {/* Footer Link */}
          <p className="mut" style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.92rem' }}>
            New to CYPR VIAM?{' '}
            <button
              type="button"
              className="lnk"
              onClick={() => onNavigate?.('signup')}
              style={{ background: 'none', border: 0, padding: 0, color: 'var(--fg)', cursor: 'pointer', fontWeight: 600 }}
            >
              Create an account
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
