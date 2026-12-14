import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  ExternalLink,
  ShieldCheck,
  Zap,
  Clock,
  Sparkles,
  Flame,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Smartphone,
  CreditCard,
  Crown,
  Film
} from 'lucide-react';
import { SERVER_URL } from '../utils/apiUrl';
import RoomServiceHeader from '../components/RoomServiceHeader';
import Footer from '../components/Footer';

export default function UpgradePage({ onBack, onNavigate, currentUser, roomId, onLeave, theme = 'light', onToggleTheme }) {
  // Step 1 = Plan Selection, Step 2 = QR Code & Payment Checkout
  const [currentStep, setCurrentStep] = useState(1);
  const [toastMsg, setToastMsg] = useState('');

  const plans = [
    {
      id: 'weekly_pro',
      name: 'Weekly Pro Pass',
      tier: 'PRO',
      price: 19,
      duration: '7 Days',
      badge: 'Popular',
      tagline: 'Ideal for weekend movie marathons',
      features: [
        '2 Uploaded Movies / Week',
        '5-Hour Active Co-Watching Room',
        'Host Play/Pause/Seek Control Mode',
        'Priority Cloud CDN Bandwidth',
        'Smooth 1.20x Catch-Up Drift Recovery',
        'Valid for 7 Full Days'
      ]
    },
    {
      id: 'monthly_mega',
      name: 'Monthly Mega Pass',
      tier: 'MEGA',
      price: 69,
      duration: '30 Days',
      badge: 'Best value',
      tagline: 'The ultimate private cinema suite',
      features: [
        '10 Movies / Month Upload Quota',
        '5-Hour High-Speed Co-Watching Window',
        'Dual Playback: Host or Shared Control',
        'Zero-Buffer Fast CDN Streaming Relay',
        'VIP Lounge Host Badge',
        'Valid for 30 Full Days'
      ]
    },
    {
      id: 'night_owl_pass',
      name: 'Night Owl Pass',
      tier: 'PRO',
      price: 9,
      duration: '24 Hours',
      badge: 'Instant Boost',
      tagline: 'Tonight\'s special watch party',
      features: [
        '1 Instant Movie Upload Slot',
        '5-Hour Continuous Watch Lounge',
        'All Co-Watching & Sync Controls',
        'Valid for 24 Hours'
      ]
    }
  ];

  const [selectedPlanId, setSelectedPlanId] = useState('monthly_mega');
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

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2400);
  };

  useEffect(() => {
    try {
      const savedUser = currentUser || JSON.parse(localStorage.getItem('cypr_user_account') || '{}');
      if (savedUser?.email) setUserEmail(savedUser.email);
      if (savedUser?.name) setUserName(savedUser.name);
    } catch {}

    fetch(`${SERVER_URL}/api/payments/config`)
      .then(r => r.json())
      .then(data => {
        if (data.upiId) setUpiId(data.upiId);
        if (data.payeeName) setPayeeName(data.payeeName);
      })
      .catch(() => {});
  }, [currentUser]);

  const activePlan = plans.find(p => p.id === selectedPlanId) || plans[1];

  // NPCI Standard UPI Intent URI (Targeting 9506185689@upi)
  const upiIntentUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payeeName)}&am=${activePlan.price.toFixed(2)}&cu=INR&tn=${encodeURIComponent(`CYPR ViAM ${activePlan.name}`)}`;

  // Render QR Code onto canvas whenever in Step 2
  useEffect(() => {
    if (currentStep !== 2 || !canvasRef.current || submittedPayment) return;

    QRCode.toCanvas(
      canvasRef.current,
      upiIntentUri,
      {
        width: 220,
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
  }, [currentStep, upiIntentUri, submittedPayment]);

  const handleCopyUpi = () => {
    try {
      navigator.clipboard.writeText(upiId);
      setCopied(true);
      showToast('UPI ID copied to clipboard');
      setTimeout(() => setCopied(false), 2200);
    } catch {}
  };

  const handleProceedToStep2 = (planId) => {
    setSelectedPlanId(planId);
    setErrorMsg('');
    setSubmittedPayment(null);
    setCurrentStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
      setErrorMsg('UTR must be 12 alphanumeric characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`${SERVER_URL}/api/payments/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: activePlan.id,
          planTitle: activePlan.name,
          amount: activePlan.price,
          utrNumber: cleanUtr,
          userEmail: userEmail.trim().toLowerCase(),
          userName: userName.trim() || userEmail.split('@')[0],
          vpa: upiId
        })
      });

      const data = await res.json();
      setIsSubmitting(false);

      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit payment details');
      }

      setSubmittedPayment({
        paymentId: data.paymentId,
        utr: cleanUtr,
        planTitle: activePlan.name,
        amount: activePlan.price,
        status: 'PENDING'
      });
      showToast('Payment submitted for verification');
    } catch (err) {
      setIsSubmitting(false);
      setErrorMsg(err.message || 'Error recording payment reference. Please try again.');
    }
  };

  const handleCheckStatus = async () => {
    if (!submittedPayment?.utr) return;
    try {
      const res = await fetch(`${SERVER_URL}/api/payments/status?utr=${encodeURIComponent(submittedPayment.utr)}`);
      const data = await res.json();
      if (data.status) {
        setSubmittedPayment(prev => ({ ...prev, status: data.status }));
        if (data.status === 'APPROVED') {
          showToast('Payment approved. Your account has been upgraded.');
        } else if (data.status === 'REJECTED') {
          showToast('Payment verification was rejected.');
        } else {
          showToast('Payment is still awaiting admin review.');
        }
      }
    } catch {
      showToast('Could not reach verification server.');
    }
  };

  return (
    <div style={{ minHeight: '100vh', paddingBottom: '5rem', background: 'transparent', color: 'var(--fg)' }}>
      {/* Background hexagon layer with warm ambient glow */}
      <div className="bg"><i className="g"></i><i className="h"></i></div>

      {/* Floating Pill Header */}
      <RoomServiceHeader
        activePage="upgrade"
        roomId={roomId}
        currentUser={currentUser}
        theme={theme}
        onNavigate={onNavigate}
        onOpenHome={onBack}
        onOpenProfile={() => onNavigate?.('profile')}
        onLeave={onLeave || onBack}
        onToggleTheme={onToggleTheme}
        pageAction={
          currentStep === 2 ? (
            <button
              type="button"
              className="room-service-action"
              onClick={() => { setCurrentStep(1); setErrorMsg(''); setSubmittedPayment(null); }}
            >
              <ArrowLeft size={14} strokeWidth={1.5} />
              <span>Change plan</span>
            </button>
          ) : onBack ? (
            <button type="button" className="room-service-action" onClick={onBack}>
              <ArrowLeft size={14} strokeWidth={1.5} />
              <span>Back</span>
            </button>
          ) : null
        }
      />

      {/* Main Container */}
      <main className="wrap" style={{ maxWidth: '1020px', marginTop: '1.5rem' }}>
        {/* Page Head */}
        <div className="ph">
          <h1>{currentStep === 1 ? 'Upgrade your cinema lounge' : 'Complete your payment'}</h1>
          <p>
            {currentStep === 1 ? (
              <>
                Unlock higher storage and extended lounges with{' '}
                <span className="hl">zero ads and direct UPI</span>.
              </>
            ) : (
              <>
                Scan the dynamic QR code with any UPI app and{' '}
                <span className="hl">enter your 12-digit UTR</span>.
              </>
            )}
          </p>
        </div>

        {/* ══════════════════════════════════════════════════════════════
            STEP 1: PLAN SELECTION
            ══════════════════════════════════════════════════════════════ */}
        {currentStep === 1 && (
          <div style={{ marginTop: '2.5rem' }}>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '1.5rem',
              alignItems: 'stretch'
            }}>
              {plans.map((p) => {
                const isSelected = selectedPlanId === p.id;
                return (
                  <article
                    key={p.id}
                    className="card"
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      padding: '1.75rem',
                      position: 'relative',
                      border: isSelected ? '1px solid var(--lineh)' : undefined,
                      transition: 'border-color 0.2s ease, opacity 0.2s ease'
                    }}
                  >
                    <div>
                      {/* Top Badge */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                        <span style={{
                          fontFamily: 'var(--sans)',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          padding: '3px 10px',
                          borderRadius: '999px',
                          border: '1px solid var(--line)',
                          color: 'var(--fg)',
                          background: 'var(--card)'
                        }}>
                          {p.badge}
                        </span>
                        <span style={{ fontSize: '0.8rem', color: 'var(--mut)' }}>
                          {p.duration}
                        </span>
                      </div>

                      {/* Title & Tagline */}
                      <h2 style={{
                        fontFamily: 'var(--mont)',
                        fontSize: '1.35rem',
                        fontWeight: 600,
                        margin: '0 0 0.35rem',
                        color: 'var(--fg)'
                      }}>
                        {p.name}
                      </h2>
                      <p style={{ fontSize: '0.88rem', color: 'var(--mut)', margin: '0 0 1.25rem' }}>
                        {p.tagline}
                      </p>

                      {/* Price */}
                      <div style={{
                        display: 'flex',
                        alignItems: 'baseline',
                        gap: '4px',
                        marginBottom: '1.5rem',
                        paddingBottom: '1.25rem',
                        borderBottom: '1px solid var(--line)'
                      }}>
                        <span style={{
                          fontFamily: 'var(--mont)',
                          fontSize: '2.5rem',
                          fontWeight: 600,
                          letterSpacing: '-0.02em',
                          color: 'var(--fg)'
                        }}>
                          ₹{p.price}
                        </span>
                        <span style={{ fontSize: '0.85rem', color: 'var(--mut)' }}>
                          / {p.duration.toLowerCase()}
                        </span>
                      </div>

                      {/* Feature List */}
                      <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 1.75rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                        {p.features.map((feat, i) => (
                          <li key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '0.88rem', color: 'var(--fg)' }}>
                            <Check size={16} style={{ color: 'var(--ok)', flexShrink: 0, marginTop: '2px' }} />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Action Button */}
                    <button
                      type="button"
                      className="btn solid"
                      style={{ width: '100%', justifyContent: 'center' }}
                      onClick={() => handleProceedToStep2(p.id)}
                    >
                      <span>Proceed to Pay ₹{p.price}</span>
                      <ArrowUpRight size={16} />
                    </button>
                  </article>
                );
              })}
            </div>

            {/* Zero Fee Assurance Banner */}
            <div className="card" style={{
              marginTop: '2rem',
              padding: '1.25rem 1.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '1rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <ShieldCheck size={22} style={{ color: 'var(--ok)' }} />
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>Direct UPI, Zero Gateway Fees</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--mut)' }}>100% of your payment goes to server bandwidth. Verified by UTR within minutes.</div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className="st ok">Instant Review</span>
                <span className="st mut">P2P Encrypted</span>
              </div>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            STEP 2: CHECKOUT TERMINAL WITH DYNAMIC QR & UTR FORM
            ══════════════════════════════════════════════════════════════ */}
        {currentStep === 2 && (
          <div style={{ marginTop: '2rem' }}>
            {submittedPayment ? (
              /* Success / Status Card */
              <div className="card" style={{ maxWidth: '620px', margin: '0 auto', padding: '2.5rem 2rem', textAlign: 'center' }}>
                <div style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  border: '1px solid var(--ok)',
                  color: 'var(--ok)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '1rem'
                }}>
                  <CheckCircle2 size={28} />
                </div>
                <h2 style={{ fontFamily: 'var(--mont)', fontSize: '1.5rem', fontWeight: 600, margin: '0 0 0.5rem' }}>
                  Payment submitted for review
                </h2>
                <p style={{ color: 'var(--mut)', fontSize: '0.92rem', maxWidth: '440px', margin: '0 auto 1.5rem' }}>
                  Your reference has been added to the Founder review ledger. Verification takes 1 to 5 minutes.
                </p>

                <div style={{
                  padding: '1rem',
                  border: '1px solid var(--line)',
                  borderRadius: '12px',
                  background: 'var(--card)',
                  marginBottom: '1.75rem',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem',
                  fontSize: '0.88rem'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--mut)' }}>Plan:</span>
                    <span style={{ fontWeight: 600 }}>{submittedPayment.planTitle}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--mut)' }}>Amount:</span>
                    <span style={{ fontWeight: 600 }}>₹{submittedPayment.amount}.00</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--mut)' }}>12-Digit UTR:</span>
                    <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{submittedPayment.utr}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--mut)' }}>Status:</span>
                    <span className={`st ${submittedPayment.status === 'APPROVED' ? 'ok' : submittedPayment.status === 'REJECTED' ? 'bad' : 'wn'}`}>
                      {submittedPayment.status}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                  <button type="button" className="btn solid" onClick={handleCheckStatus}>
                    <span>Check status</span>
                    <ArrowUpRight size={15} />
                  </button>
                  <button type="button" className="btn outline" onClick={() => onNavigate ? onNavigate('home') : onBack ? onBack() : setCurrentStep(1)}>
                    Return to home
                  </button>
                </div>
              </div>
            ) : (
              /* Two-Column Checkout View */
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                gap: '1.5rem',
                alignItems: 'start'
              }}>
                {/* Left Card: QR Code & Payee Details */}
                <section className="card" style={{ padding: '2rem', textAlign: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--mut)' }}>STEP 1 OF 2: SCAN & PAY</span>
                    <span style={{
                      fontFamily: 'var(--sans)',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: '999px',
                      border: '1px solid var(--line)',
                      color: 'var(--fg)'
                    }}>
                      ₹{activePlan.price}
                    </span>
                  </div>

                  <h2 style={{ fontFamily: 'var(--mont)', fontSize: '1.2rem', fontWeight: 600, margin: '0 0 0.25rem' }}>
                    {activePlan.name}
                  </h2>
                  <p style={{ fontSize: '0.85rem', color: 'var(--mut)', margin: '0 0 1.25rem' }}>
                    Scan with Google Pay, PhonePe, Paytm, or BHIM.
                  </p>

                  {/* QR Canvas Box */}
                  <div style={{
                    display: 'inline-flex',
                    padding: '14px',
                    borderRadius: '16px',
                    background: '#FFFFFF',
                    border: '1px solid var(--line)',
                    boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
                    marginBottom: '1.25rem'
                  }}>
                    <canvas ref={canvasRef} style={{ width: '220px', height: '220px', display: 'block' }} />
                  </div>

                  {/* UPI ID Copy Pill */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    border: '1px solid var(--line)',
                    background: 'var(--card)',
                    marginBottom: '1rem',
                    gap: '8px'
                  }}>
                    <div style={{ textAlign: 'left', minWidth: 0 }}>
                      <div style={{ fontSize: '0.72rem', color: 'var(--mut)' }}>UPI VPA (Payee: {payeeName})</div>
                      <div style={{ fontFamily: 'monospace', fontWeight: 600, fontSize: '0.92rem', wordBreak: 'break-all' }}>
                        {upiId}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn outline sm"
                      onClick={handleCopyUpi}
                      style={{ flexShrink: 0 }}
                      aria-label="Copy UPI ID"
                    >
                      {copied ? <Check size={14} style={{ color: 'var(--ok)' }} /> : <Copy size={14} />}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>

                  {/* Deep link buttons for mobile apps */}
                  <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' }}>
                    <a
                      href={upiIntentUri}
                      className="btn outline sm"
                      style={{ fontSize: '0.8rem', padding: '6px 12px' }}
                    >
                      <Smartphone size={14} /> Open in UPI App
                    </a>
                  </div>
                </section>

                {/* Right Card: UTR Reference Submission Form */}
                <section className="card" style={{ padding: '2rem' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--mut)', marginBottom: '0.25rem' }}>
                    STEP 2 OF 2: SUBMIT RECEIPT
                  </div>
                  <h2 style={{ fontFamily: 'var(--mont)', fontSize: '1.25rem', fontWeight: 600, margin: '0 0 0.5rem' }}>
                    Enter 12-digit UTR reference
                  </h2>
                  <p style={{ fontSize: '0.85rem', color: 'var(--mut)', margin: '0 0 1.5rem', lineHeight: 1.5 }}>
                    After payment is completed in your app, locate the 12-digit UTR / UPI Ref number on your receipt and enter it below.
                  </p>

                  <form onSubmit={handleSubmitPayment} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
                    <div className="f">
                      <label htmlFor="user-email">Account email (for upgrade)</label>
                      <input
                        id="user-email"
                        className="fld"
                        type="email"
                        value={userEmail}
                        onChange={(e) => setUserEmail(e.target.value)}
                        placeholder="your-email@example.com"
                        required
                      />
                    </div>

                    <div className="f">
                      <label htmlFor="utr-number">12-Digit UTR / UPI Reference Number</label>
                      <input
                        id="utr-number"
                        className="fld"
                        type="text"
                        maxLength={12}
                        value={utrNumber}
                        onChange={(e) => setUtrNumber(e.target.value.replace(/[^0-9A-Za-z]/g, ''))}
                        placeholder="e.g. 529184029184"
                        style={{ fontFamily: 'monospace', letterSpacing: '0.08em', fontSize: '1.05rem' }}
                        required
                      />
                      <small style={{ color: 'var(--mut)', marginTop: '4px', display: 'block' }}>
                        Found in Google Pay / PhonePe transaction history as "UPI Ref No" or "UTR".
                      </small>
                    </div>

                    {errorMsg && (
                      <div style={{
                        padding: '10px 14px',
                        borderRadius: '8px',
                        border: '1px solid var(--bad)',
                        color: 'var(--bad)',
                        fontSize: '0.85rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px'
                      }} role="alert">
                        <AlertCircle size={16} />
                        <span>{errorMsg}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      className="btn solid"
                      style={{ width: '100%', justifyContent: 'center', marginTop: '0.5rem' }}
                      disabled={isSubmitting}
                    >
                      <span>{isSubmitting ? 'Submitting reference...' : `Confirm payment of ₹${activePlan.price}`}</span>
                      <ArrowUpRight size={16} />
                    </button>

                    <div style={{ fontSize: '0.78rem', color: 'var(--mut)', textAlign: 'center', marginTop: '0.5rem' }}>
                      Need help? Founder approval is active 24/7. Your account unlocks immediately once confirmed.
                    </div>
                  </form>
                </section>
              </div>
            )}
          </div>
        )}

        {/* Global Toast */}
        {toastMsg && (
          <div className="toast on" role="status" aria-live="polite">
            {toastMsg}
          </div>
        )}
      </main>
      <Footer onNavigate={onNavigate} />
    </div>
  );
}
