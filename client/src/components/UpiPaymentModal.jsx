import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import {
  X,
  QrCode,
  Sparkles,
  Check,
  Copy,
  ExternalLink,
  ShieldCheck,
  Zap,
  Clock,
  ArrowRight,
  Flame,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { getT } from '../utils/themeTokens';
import { getDeviceFingerprint } from '../utils/fingerprint';

const SERVER_URL = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  ? 'http://localhost:4000'
  : '';

export default function UpiPaymentModal({
  isOpen,
  onClose,
  initialPlanId = 'weekly_pro',
  theme,
  onPaymentSubmitted
}) {
  const currentTheme = theme || (typeof document !== 'undefined' && document.body.classList.contains('light-theme') ? 'light' : 'dark');
  const T = getT(currentTheme);

  const [plans, setPlans] = useState([
    {
      id: 'weekly_pro',
      name: 'Weekly Pro Pass',
      tier: 'PRO',
      price: 19,
      duration: '7 Days',
      moviesAllowed: '2 Movies / Week',
      badge: 'Popular',
      features: [
        '2 Uploaded Movies / Week',
        '5-Hour Active Co-Watching Room',
        'Host Play/Pause/Seek Control Mode',
        'Priority Cloud CDN Bandwidth',
        'Smooth 1.20x Catch-Up Drift Recovery'
      ]
    },
    {
      id: 'monthly_mega',
      name: 'Monthly Mega Pass',
      tier: 'MEGA',
      price: 69,
      duration: '30 Days',
      moviesAllowed: '10 Movies / Month',
      badge: 'Best value',
      features: [
        '10 Movies / Month Upload Quota',
        '5-Hour High-Speed Co-Watching Window',
        'Dual Playback: Host or Shared Control',
        'Zero-Buffer Fast CDN Streaming Relay',
        'VIP Lounge Host Badge',
        '30 Days Mega Access'
      ]
    },
    {
      id: 'night_owl_pass',
      name: 'Night Owl Pass',
      tier: 'PRO',
      price: 9,
      duration: '24 Hours',
      moviesAllowed: '1 Instant Movie',
      badge: 'Instant',
      features: [
        '1 Instant Movie Upload Slot',
        '5-Hour Continuous Watch Lounge',
        'All Co-Watching & Sync Controls',
        'Valid for 24 Hours'
      ]
    }
  ]);

  const [selectedPlanId, setSelectedPlanId] = useState(initialPlanId);
  const [upiId, setUpiId] = useState('9506185689@upi');
  const [payeeName, setPayeeName] = useState('Vineet Upadhyay');
  const [copied, setCopied] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [userName, setUserName] = useState('');
  const [utrNumber, setUtrNumber] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedPayment, setSubmittedPayment] = useState(null);

  const canvasRef = useRef(null);

  // Sync initialPlanId when modal opens
  useEffect(() => {
    if (initialPlanId) {
      setSelectedPlanId(initialPlanId);
    }
  }, [initialPlanId, isOpen]);

  // Load user details & config
  useEffect(() => {
    if (!isOpen) return;

    // Reset error & submission state on reopen
    setErrorMsg('');
    setSubmittedPayment(null);

    // Retrieve logged-in user
    try {
      const savedUser = JSON.parse(localStorage.getItem('cypr_user') || localStorage.getItem('cypr_user_account') || '{}');
      if (savedUser?.email) setUserEmail(savedUser.email);
      if (savedUser?.name) setUserName(savedUser.name);
    } catch (e) {}

    // Fetch live UPI config from server
    fetch(`${SERVER_URL}/api/payments/config`)
      .then(res => res.json())
      .then(data => {
        if (data.upiId) setUpiId(data.upiId);
        if (data.payeeName) setPayeeName(data.payeeName);
        if (Array.isArray(data.plans) && data.plans.length > 0) {
          setPlans(data.plans);
        }
      })
      .catch(() => {});
  }, [isOpen]);

  const activePlan = plans.find(p => p.id === selectedPlanId) || plans[0];

  // Construct NPCI Standard UPI Intent URI
  const upiIntentUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payeeName)}&am=${activePlan.price.toFixed(2)}&cu=INR&tn=${encodeURIComponent(`CYPR ViAM ${activePlan.name}`)}`;

  // Render QR Code onto canvas whenever plan or UPI info changes
  useEffect(() => {
    if (!canvasRef.current || !isOpen || submittedPayment) return;

    QRCode.toCanvas(
      canvasRef.current,
      upiIntentUri,
      {
        width: 190,
        margin: 1,
        color: {
          dark: '#121811',
          light: '#FFFFFF'
        }
      },
      err => {
        if (err) console.warn('[QR Code render warning]:', err);
      }
    );
  }, [upiIntentUri, isOpen, submittedPayment]);

  const handleCopyUpi = () => {
    try {
      navigator.clipboard.writeText(upiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch (e) {}
  };

  const handleSubmitPayment = async (e) => {
    e?.preventDefault();
    setErrorMsg('');

    if (!userEmail || !userEmail.includes('@')) {
      setErrorMsg('Please enter a valid email address so we can apply the upgrade to your account.');
      return;
    }

    const cleanUtr = utrNumber.trim();
    if (!cleanUtr || cleanUtr.length !== 12) {
      setErrorMsg('Please enter a 12-digit UTR / Reference number from your payment receipt.');
      return;
    }

    if (!/^[0-9A-Za-z]{12}$/.test(cleanUtr)) {
      setErrorMsg('UTR must be 12 alphanumeric digits.');
      return;
    }

    setIsSubmitting(true);
    try {
      const deviceFingerprint = await getDeviceFingerprint();

      const res = await fetch(`${SERVER_URL}/api/payments/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userEmail.trim().toLowerCase(),
          userName: userName.trim() || 'Cinephile',
          planId: activePlan.id,
          utrNumber: cleanUtr,
          deviceFingerprint
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to record payment');
      }

      setSubmittedPayment(data.payment);
      onPaymentSubmitted?.(data.payment);
    } catch (err) {
      setErrorMsg(err.message || 'Error submitting payment reference');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(7, 10, 7, 0.78)',
        backdropFilter: 'blur(16px)',
        padding: '16px',
        animation: 'fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '560px',
          maxHeight: '92vh',
          overflowY: 'auto',
          background: 'var(--card)', border: '1px solid var(--line)', borderRadius: '1.25rem', padding: '24px', backdropFilter: 'blur(24px)', boxShadow: 'none',
          color: T.textPrimary,
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px'
        }}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          type="button"
          style={{
            position: 'absolute',
            top: '18px',
            right: '18px',
            background: T.isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)',
            border: `1px solid ${T.border1}`,
            borderRadius: '50%',
            width: '32px',
            height: '32px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: T.textPrimary,
            cursor: 'pointer',
            transition: 'transform 0.15s ease'
          }}
          onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.1)'; }}
          onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)'; }}
          title="Close modal"
        >
          <X size={16} />
        </button>

        {/* Modal Header */}
        <div style={{ paddingRight: '36px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '11px',
                fontWeight: '900',
                letterSpacing: '0.8px',
                textTransform: 'uppercase',
                background: 'linear-gradient(135deg, var(--tint) 0%, rgba(92, 107, 74, 0.2) 100%)',
                color: 'var(--terracotta-primary)',
                border: '1px solid var(--tint)',
                padding: '3px 10px',
                borderRadius: '999px'
              }}
            >
              <Sparkles size={12} /> Instant UPI Upgrade
            </span>
            <span style={{ fontSize: '11px', fontWeight: '700', color: T.textMuted2 }}>
              • Zero Gateway Fee
            </span>
          </div>

          <h2 style={{ fontSize: '22px', fontWeight: '900', margin: '4px 0 0', letterSpacing: '-0.4px', color: T.textPrimary }}>
            Upgrade Watch Party Plan
          </h2>
          <p style={{ fontSize: '13px', color: T.textMuted1, margin: '4px 0 0', lineHeight: '1.4' }}>
            Scan the QR code with any UPI app, pay instantly, and enter your 12-digit UTR to elevate your account.
          </p>
        </div>

        {submittedPayment ? (
          /* Success / Review State */
          <div
            style={{
              background: T.isLight ? 'rgba(92, 107, 74, 0.08)' : 'rgba(92, 107, 74, 0.15)',
              border: '1.5px solid var(--moss-primary)',
              borderRadius: '18px',
              padding: '24px 20px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '14px',
              animation: 'fadeIn 0.2s ease-out'
            }}
          >
            <div
              style={{
                width: '54px',
                height: '54px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, var(--moss-primary) 0%, var(--terracotta-primary) 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 8px 24px rgba(92, 107, 74, 0.4)'
              }}
            >
              <CheckCircle2 size={32} color="#ffffff" />
            </div>

            <div>
              <h3 style={{ fontSize: '18px', fontWeight: '900', color: T.textPrimary, margin: '0 0 6px' }}>
                Payment Reference Submitted!
              </h3>
              <p style={{ fontSize: '13px', color: T.textMuted1, maxWidth: '400px', margin: '0 auto', lineHeight: '1.45' }}>
                Your payment of <strong>₹{submittedPayment.amount}</strong> for{' '}
                <strong>{submittedPayment.planName}</strong> is queued for instant verification.
              </p>
            </div>

            <div
              style={{
                background: T.isLight ? '#FFFFFF' : 'rgba(0,0,0,0.25)',
                border: `1px solid ${T.border1}`,
                borderRadius: '12px',
                padding: '10px 18px',
                fontSize: '12px',
                fontFamily: 'Courier New, monospace',
                letterSpacing: '1px',
                color: 'var(--terracotta-primary)',
                fontWeight: '800'
              }}
            >
              UTR: {submittedPayment.utrNumber}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: T.textMuted2 }}>
              <Clock size={13} color="var(--moss-primary)" />
              <span>Verification typically completes in <strong>under 10 minutes</strong>.</span>
            </div>

            <button
              onClick={onClose}
              type="button"
              style={{
                marginTop: '6px',
                padding: '10px 24px',
                background: 'linear-gradient(135deg, var(--terracotta-primary) 0%, var(--moss-primary) 100%)',
                color: '#ffffff',
                border: 'none',
                borderRadius: '12px',
                fontSize: '13.5px',
                fontWeight: '800',
                cursor: 'pointer',
                boxShadow: '0 4px 18px var(--tint)'
              }}
            >
              Back to Cinema Lounge
            </button>
          </div>
        ) : (
          <>
            {/* Step 1: Select Plan Cards */}
            <div>
              <div style={{ fontSize: '11px', fontWeight: '800', color: T.textMuted2, textTransform: 'uppercase', marginBottom: '8px', letterSpacing: '0.6px' }}>
                1. Select Upgrade Plan
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                {plans.map((p) => {
                  const isSelected = p.id === selectedPlanId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPlanId(p.id)}
                      style={{
                        padding: '12px 10px',
                        borderRadius: '14px',
                        background: isSelected
                          ? (T.isLight ? 'var(--tint)' : 'var(--tint)')
                          : (T.isLight ? 'rgba(0,0,0,0.02)' : 'rgba(255,255,255,0.025)'),
                        border: `1.5px solid ${isSelected ? 'var(--terracotta-primary)' : T.border1}`,
                        cursor: 'pointer',
                        textAlign: 'left',
                        position: 'relative',
                        transition: 'all 0.15s ease',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '6px'
                      }}
                    >
                      {p.badge && (
                        <span
                          style={{
                            fontSize: '9.5px',
                            fontWeight: '900',
                            color: isSelected ? '#ffffff' : 'var(--terracotta-primary)',
                            background: isSelected ? 'var(--terracotta-primary)' : (T.isLight ? 'var(--tint)' : 'var(--tint)'),
                            padding: '2px 6px',
                            borderRadius: '6px',
                            alignSelf: 'flex-start'
                          }}
                        >
                          {p.badge}
                        </span>
                      )}

                      <div>
                        <div style={{ fontSize: '13px', fontWeight: '800', color: T.textPrimary }}>
                          {p.name}
                        </div>
                        <div style={{ fontSize: '11px', color: T.textMuted2, marginTop: '2px' }}>
                          {p.duration}
                        </div>
                      </div>

                      <div style={{ fontSize: '18px', fontWeight: '900', color: 'var(--terracotta-primary)' }}>
                        ₹{p.price}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Plan Feature Highlights */}
            <div
              style={{
                background: T.isLight ? 'rgba(92, 107, 74, 0.05)' : 'rgba(92, 107, 74, 0.08)',
                border: `1px solid ${T.isLight ? 'rgba(92, 107, 74, 0.2)' : 'rgba(92, 107, 74, 0.25)'}`,
                borderRadius: '12px',
                padding: '10px 14px'
              }}
            >
              <div style={{ fontSize: '11.5px', fontWeight: '800', color: T.textPrimary, marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <ShieldCheck size={13} color="var(--moss-primary)" />
                <span>{activePlan.name} Includes:</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '4px 12px' }}>
                {activePlan.features.slice(0, 4).map((f, i) => (
                  <div key={i} style={{ fontSize: '11px', color: T.textMuted1, display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <Check size={11} color="var(--moss-primary)" style={{ flexShrink: 0 }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Step 2: Dynamic QR Code Box & VPA details */}
            <div>
              <div style={{ fontSize: '11px', fontWeight: '800', color: T.textMuted2, textTransform: 'uppercase', marginBottom: '8px', letterSpacing: '0.6px' }}>
                2. Scan & Pay ₹{activePlan.price}
              </div>

              <div
                style={{
                  background: T.isLight ? '#F9F7F2' : 'rgba(0, 0, 0, 0.35)',
                  border: `1px solid ${T.border1}`,
                  borderRadius: '16px',
                  padding: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '16px'
                }}
              >
                {/* QR Code Canvas Frame */}
                <div
                  style={{
                    background: '#FFFFFF',
                    borderRadius: '14px',
                    padding: '8px',
                    boxShadow: '0 6px 18px rgba(0,0,0,0.18)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  <canvas ref={canvasRef} style={{ width: '130px', height: '130px', display: 'block' }} />
                </div>

                {/* VPA details & Quick Actions */}
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div>
                    <div style={{ fontSize: '11px', color: T.textMuted2, fontWeight: '700' }}>
                      Payable Amount:
                    </div>
                    <div style={{ fontSize: '24px', fontWeight: '900', color: 'var(--terracotta-primary)' }}>
                      ₹{activePlan.price}.00
                    </div>
                  </div>

                  {/* Copy VPA Pill */}
                  <div>
                    <div style={{ fontSize: '10.5px', color: T.textMuted2, marginBottom: '4px' }}>
                      UPI ID (VPA):
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        background: T.isLight ? '#FFFFFF' : 'rgba(255,255,255,0.06)',
                        border: `1px solid ${T.border1}`,
                        borderRadius: '10px',
                        padding: '6px 10px',
                        gap: '8px'
                      }}
                    >
                      <span
                        style={{
                          fontSize: '12px',
                          fontWeight: '800',
                          fontFamily: 'Courier New, monospace',
                          color: T.textPrimary,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {upiId}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        style={{
                          background: copied ? 'var(--moss-primary)' : 'var(--tint)',
                          color: copied ? '#ffffff' : 'var(--terracotta-primary)',
                          border: 'none',
                          borderRadius: '6px',
                          padding: '4px 8px',
                          fontSize: '11px',
                          fontWeight: '800',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          flexShrink: 0,
                          transition: 'all 0.15s ease'
                        }}
                      >
                        {copied ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copied ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Mobile Deep-Links */}
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <a
                      href={upiIntentUri}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        fontSize: '11px',
                        fontWeight: '800',
                        color: '#ffffff',
                        background: 'linear-gradient(135deg, var(--terracotta-primary) 0%, var(--moss-primary) 100%)',
                        padding: '6px 12px',
                        borderRadius: '8px',
                        textDecoration: 'none'
                      }}
                    >
                      <Zap size={12} /> Open UPI App
                    </a>
                  </div>
                </div>
              </div>

              {/* Supported apps indicator */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px', fontSize: '11px', color: T.textMuted2 }}>
                <span>Scan with:</span>
                <strong style={{ color: T.textPrimary }}>Google Pay</strong> •
                <strong style={{ color: T.textPrimary }}>PhonePe</strong> •
                <strong style={{ color: T.textPrimary }}>Paytm</strong> •
                <strong style={{ color: T.textPrimary }}>BHIM</strong>
              </div>
            </div>

            {/* Step 3: Enter 12-Digit UTR Form */}
            <form onSubmit={handleSubmitPayment} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ fontSize: '11px', fontWeight: '800', color: T.textMuted2, textTransform: 'uppercase', letterSpacing: '0.6px' }}>
                3. Enter 12-Digit UTR / Transaction Reference
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: T.textMuted1, marginBottom: '4px' }}>
                    Your Account Email:
                  </label>
                  <input
                    type="email"
                    required
                    value={userEmail}
                    onChange={(e) => setUserEmail(e.target.value)}
                    placeholder="user@example.com"
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: T.isLight ? '#FFFFFF' : 'rgba(255,255,255,0.06)',
                      border: `1px solid ${T.border1}`,
                      color: T.textPrimary,
                      fontSize: '12.5px',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <label style={{ fontSize: '11px', fontWeight: '700', color: T.textMuted1 }}>
                      12-Digit UTR Number:
                    </label>
                    <span style={{ fontSize: '10px', color: utrNumber.length === 12 ? 'var(--moss-primary)' : T.textMuted2, fontWeight: '800' }}>
                      {utrNumber.length}/12
                    </span>
                  </div>
                  <input
                    type="text"
                    required
                    maxLength={12}
                    value={utrNumber}
                    onChange={(e) => setUtrNumber(e.target.value.replace(/[^0-9A-Za-z]/g, ''))}
                    placeholder="e.g. 428190348123"
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: T.isLight ? '#FFFFFF' : 'rgba(255,255,255,0.06)',
                      border: `1.5px solid ${utrNumber.length === 12 ? 'var(--moss-primary)' : T.border1}`,
                      color: T.textPrimary,
                      fontSize: '13px',
                      fontFamily: 'Courier New, monospace',
                      letterSpacing: '1.5px',
                      fontWeight: '800',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>

              {errorMsg && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 12px',
                    background: 'rgba(239, 68, 68, 0.12)',
                    border: '1px solid rgba(239, 68, 68, 0.35)',
                    borderRadius: '10px',
                    color: '#ef4444',
                    fontSize: '12px',
                    fontWeight: '700'
                  }}
                >
                  <AlertCircle size={14} style={{ flexShrink: 0 }} />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting || utrNumber.length !== 12}
                style={{
                  marginTop: '4px',
                  padding: '13px 20px',
                  borderRadius: '12px',
                  background: utrNumber.length === 12
                    ? 'linear-gradient(135deg, var(--terracotta-primary) 0%, var(--moss-primary) 100%)'
                    : 'rgba(128, 128, 128, 0.25)',
                  border: 'none',
                  color: '#ffffff',
                  fontSize: '13.5px',
                  fontWeight: '800',
                  cursor: utrNumber.length === 12 ? 'pointer' : 'not-allowed',
                  opacity: isSubmitting ? 0.7 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: utrNumber.length === 12 ? '0 4px 20px var(--tint)' : 'none',
                  transition: 'all 0.15s ease'
                }}
              >
                {isSubmitting ? (
                  <span>Verifying Transaction...</span>
                ) : (
                  <>
                    <span>Submit & Upgrade to {activePlan.tier}</span>
                    <ArrowRight size={16} />
                  </>
                )}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
