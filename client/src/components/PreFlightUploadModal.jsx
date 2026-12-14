import React, { useState, useEffect } from 'react';
import {
  Zap,
  Gauge,
  Clock,
  HardDrive,
  ShieldCheck,
  CheckCircle2,
  X,
  Play,
  ArrowRight,
  Sparkles,
  CloudLightning,
  AlertCircle,
  Ticket
} from 'lucide-react';
import { SERVER_URL } from '../utils/apiUrl';
import { getT } from '../utils/themeTokens';

function formatBytes(bytes, decimals = 2) {
  if (!bytes || bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

function formatDuration(seconds) {
  if (!seconds || seconds <= 0) return 'Instant (< 5s)';
  if (seconds < 60) return `~${Math.round(seconds)} Seconds`;
  const mins = Math.floor(seconds / 60);
  const remainingSecs = Math.round(seconds % 60);
  if (remainingSecs === 0) return `~${mins} Minute${mins > 1 ? 's' : ''}`;
  return `~${mins} Min ${remainingSecs} Secs`;
}

export default function PreFlightUploadModal({
  file,
  isOpen,
  onClose,
  onConfirmUpload,
  theme = 'dark'
}) {
  const currentTheme = theme || (typeof document !== 'undefined' && (document.body.classList.contains('light-theme') || localStorage.getItem('cypr_theme') === 'light') ? 'light' : 'dark');
  const T = getT(currentTheme);

  const [phase, setPhase] = useState('testing'); // 'testing' | 'ready' | 'error'
  const [speedMbps, setSpeedMbps] = useState(0);
  const [speedMBps, setSpeedMBps] = useState(0);
  const [estimatedSeconds, setEstimatedSeconds] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const [consumingQuota, setConsumingQuota] = useState(false);
  const [quotaReady, setQuotaReady] = useState(false);
  const [quota, setQuota] = useState({
    tier: 'FREE',
    maxAllowed: 1,
    used: 0,
    remaining: 1,
    resetsInDays: 7,
    isExhausted: false
  });

  useEffect(() => {
    if (!isOpen || !file) return;

    let isMounted = true;
    setPhase('testing');
    setErrorMessage('');

    // Load the server-authoritative quota before allowing an upload.
    const loadQuota = async () => {
      setQuotaReady(false);
      try {
        const token = sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token') || '';
        if (!token) throw new Error('Sign in to use your weekly upload quota.');
        const response = await fetch(`${SERVER_URL}/api/stream/quota`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await response.json();
        if (!response.ok || typeof data?.remaining !== 'number') {
          throw new Error(data.error || 'Could not load the weekly upload quota.');
        }
        if (isMounted) {
          setQuota(data);
          setQuotaReady(true);
        }
      } catch (error) {
        if (isMounted) {
          setQuota({ tier: 'FREE', maxAllowed: 0, used: 0, remaining: 0, resetsInDays: 0, isExhausted: false });
          setErrorMessage(error?.message || 'Could not load the weekly upload quota.');
        }
      }
    };
    loadQuota();

    const runSpeedTest = async () => {
      try {
        // Generate a 512KB payload for realistic network bandwidth measurement
        const testPayloadSize = 512 * 1024;
        const testBuffer = new Uint8Array(testPayloadSize);
        if (window.crypto && window.crypto.getRandomValues) {
          window.crypto.getRandomValues(testBuffer.subarray(0, 1024)); // Seed first 1KB
        }

        const tStart = performance.now();
        const response = await fetch(`${SERVER_URL}/api/stream/speed-test`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/octet-stream' },
          body: testBuffer
        });

        if (!response.ok) {
          throw new Error(`Speed probe server response: ${response.status}`);
        }

        const tEnd = performance.now();
        const durationSec = Math.max(0.08, (tEnd - tStart) / 1000);

        // Throughput calculation: (bytes * 8) / seconds -> bits/sec
        const bitsPerSec = (testPayloadSize * 8) / durationSec;
        const mbps = Number((bitsPerSec / 1_000_000).toFixed(1));
        const bytesPerSec = testPayloadSize / durationSec;
        const mbPerSec = Number((bytesPerSec / (1024 * 1024)).toFixed(2));

        // Time to transfer file at this measured upload bandwidth
        const calculatedSeconds = Math.max(2, Math.round(file.size / Math.max(bytesPerSec, 500 * 1024)));

        if (isMounted) {
          setSpeedMbps(mbps);
          setSpeedMBps(mbPerSec);
          setEstimatedSeconds(calculatedSeconds);
          setPhase('ready');
        }
      } catch (err) {
        console.warn('[PreFlightUploadModal] Network probe fallback:', err.message);
        if (isMounted) {
          // Graceful fallback to standard connection assumption
          const fallbackMBps = 2.5; // ~20 Mbps
          setSpeedMbps(20.0);
          setSpeedMBps(fallbackMBps);
          setEstimatedSeconds(Math.max(3, Math.round(file.size / (fallbackMBps * 1024 * 1024))));
          setPhase('ready');
        }
      }
    };

    runSpeedTest();

    return () => {
      isMounted = false;
    };
  }, [isOpen, file]);

  if (!isOpen || !file) return null;

  const getSpeedGrade = (mbps) => {
    if (mbps >= 40) return { label: 'Ultra-Fast Fiber', color: '#10b981', badge: 'High Throughput' };
    if (mbps >= 15) return { label: 'Fast Broadband', color: '#3b82f6', badge: 'Optimal Stream' };
    if (mbps >= 5) return { label: 'Standard 4G/WiFi', color: '#f59e0b', badge: 'Stable Connection' };
    return { label: 'Low Bandwidth', color: '#ef4444', badge: 'Slow Upload' };
  };

  const grade = getSpeedGrade(speedMbps);

  return (
    <div
      className="modal-backdrop preflight-modal-root"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        background: T.isLight ? 'rgba(0, 0, 0, 0.45)' : 'rgba(7, 10, 7, 0.88)',
        backdropFilter: 'blur(20px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '18px',
        animation: 'fadeIn 0.2s ease'
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '560px',
          background: 'var(--card)', border: '1px solid var(--line)', borderRadius: '1.25rem', backdropFilter: 'blur(24px)', boxShadow: 'none',
          padding: '28px 24px',
          boxSizing: 'border-box',
          position: 'relative',
          overflow: 'hidden'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Glow Accent */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: '15%',
            right: '15%',
            height: '2px',
            background: 'linear-gradient(90deg, transparent, var(--terracotta-primary), var(--moss-primary), transparent)'
          }}
        />

        {/* Close Button */}
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '20px',
            right: '20px',
            background: 'none',
            border: 'none',
            color: T.textMuted2,
            cursor: 'pointer',
            padding: '6px',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'color 0.2s ease'
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = T.textPrimary)}
          onMouseLeave={(e) => (e.currentTarget.style.color = T.textMuted2)}
        >
          <X size={18} />
        </button>

        {/* Header Title */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '18px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '14px',
              background: 'linear-gradient(135deg, var(--tint) 0%, rgba(92, 107, 74, 0.22) 100%)',
              border: '1.5px solid var(--terracotta-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--terracotta-primary)',
              flexShrink: 0
            }}
          >
            <CloudLightning size={22} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  fontSize: '10.5px',
                  fontWeight: '800',
                  letterSpacing: '0.8px',
                  textTransform: 'uppercase',
                  color: 'var(--terracotta-primary)',
                  background: 'var(--tint)',
                  border: '1px solid var(--tint)',
                  padding: '1px 7px',
                  borderRadius: '10px'
                }}
              >
                CLOUDFLARE STREAM PRE-FLIGHT
              </span>
            </div>
            <h3
              style={{
                margin: '4px 0 0',
                fontSize: '18px',
                fontWeight: '800',
                color: T.textPrimary,
                letterSpacing: '-0.2px'
              }}
            >
              Network Speed & Stream Readiness
            </h3>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* PHASE 1: MEASURING SPEED ANIMATION */}
        {/* ========================================================================= */}
        {phase === 'testing' && (
          <div
            style={{
              padding: '36px 20px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '16px'
            }}
          >
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                border: '3px solid var(--tint)',
                borderTopColor: 'var(--terracotta-primary)',
                animation: 'spin 0.9s linear infinite',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Gauge size={26} color="var(--terracotta-primary)" />
            </div>

            <div>
              <h4 style={{ margin: '0 0 6px', fontSize: '15px', fontWeight: '800', color: T.textPrimary }}>
                Testing Upload Throughput...
              </h4>
              <p style={{ margin: 0, fontSize: '12.5px', color: T.textMuted1 }}>
                Measuring latency & live bandwidth to Cloudflare streaming edge
              </p>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* PHASE 2: CONFIRMATION & LIVE METRICS CARD */}
        {/* ========================================================================= */}
        {phase === 'ready' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* File Info Pill */}
            <div
              style={{
                background: T.isLight ? 'rgba(0,0,0,0.03)' : 'rgba(255, 255, 255, 0.03)',
                border: `1px solid ${T.border1}`,
                borderRadius: '14px',
                padding: '12px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden' }}>
                <HardDrive size={18} color="var(--terracotta-primary)" style={{ flexShrink: 0 }} />
                <div style={{ overflow: 'hidden' }}>
                  <div
                    style={{
                      fontSize: '13px',
                      fontWeight: '800',
                      color: T.textPrimary,
                      whiteSpace: 'nowrap',
                      textOverflow: 'ellipsis',
                      overflow: 'hidden'
                    }}
                  >
                    {file.name}
                  </div>
                  <div style={{ fontSize: '11px', color: T.textMuted2 }}>
                    Detected Size: <strong style={{ color: T.textPrimary }}>{formatBytes(file.size)}</strong>
                  </div>
                </div>
              </div>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: '700',
                  color: 'var(--moss-primary)',
                  background: 'rgba(92, 107, 74, 0.15)',
                  padding: '3px 8px',
                  borderRadius: '8px',
                  flexShrink: 0
                }}
              >
                Validated
              </span>
            </div>

            {/* HEVC / x265 High Risk Blank Screen Alert */}
            {file?.name && /(x265|hevc|h265|h\.265)/i.test(file.name) && (
              <div
                style={{
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: '1.5px solid #ef4444',
                  borderRadius: '14px',
                  padding: '12px 14px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px'
                }}
              >
                <AlertCircle size={20} color="#ef4444" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div style={{ fontSize: '11.5px', lineHeight: '1.45', color: T.textPrimary }}>
                  <strong style={{ color: '#ef4444', fontSize: '12.5px', display: 'block', marginBottom: '3px' }}>
                    ⚠️ HEVC / x265 Codec Detected — Blank Screen Risk!
                  </strong>
                  Web browsers (Chrome, Brave, etc.) cannot decode <strong>HEVC (x265)</strong> video natively. Uploading this file will cause a <strong>blank / black screen</strong> even though duration and audio may play.
                  <div style={{ marginTop: '5px', color: T.textMuted1 }}>
                    💡 <strong>Recommendation:</strong> Download or choose the <strong>x264 / AVC (MP4)</strong> version of this movie for 100% smooth browser playback.
                  </div>
                </div>
              </div>
            )}

            {/* Speed & ETA Comparison Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '10px'
              }}
            >
              {/* Network Speed Card */}
              <div
                style={{
                  background: T.isLight ? 'var(--tint)' : 'var(--tint)',
                  border: '1px solid var(--tint)',
                  borderRadius: '14px',
                  padding: '14px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                  <Gauge size={14} color="var(--terracotta-primary)" />
                  <span style={{ fontSize: '11px', fontWeight: '800', color: T.textMuted1, textTransform: 'uppercase' }}>
                    Network Speed
                  </span>
                </div>
                <div style={{ fontSize: '20px', fontWeight: '900', color: 'var(--terracotta-primary)' }}>
                  {speedMbps} <span style={{ fontSize: '12px', fontWeight: '700' }}>Mbps</span>
                </div>
                <div style={{ fontSize: '11px', color: grade.color, fontWeight: '700', marginTop: '3px' }}>
                  {grade.badge}
                </div>
              </div>

              {/* Estimated Time to Watch Card */}
              <div
                style={{
                  background: T.isLight ? 'rgba(92, 107, 74, 0.06)' : 'rgba(92, 107, 74, 0.1)',
                  border: '1px solid rgba(92, 107, 74, 0.25)',
                  borderRadius: '14px',
                  padding: '14px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                  <Clock size={14} color="var(--moss-primary)" />
                  <span style={{ fontSize: '11px', fontWeight: '800', color: T.textMuted1, textTransform: 'uppercase' }}>
                    Estimated Upload
                  </span>
                </div>
                <div style={{ fontSize: '18px', fontWeight: '900', color: 'var(--moss-primary)' }}>
                  {formatDuration(estimatedSeconds)}
                </div>
                <div style={{ fontSize: '11px', color: T.textMuted2, fontWeight: '600', marginTop: '3px' }}>
                  ⚡ Host plays in 0s
                </div>
              </div>
            </div>

            {/* Storage & Auto-Delete Lifecycle Policy Note */}
            <div
              style={{
                background: T.isLight ? 'rgba(0,0,0,0.025)' : 'rgba(255, 255, 255, 0.025)',
                border: `1px solid ${T.border1}`,
                borderRadius: '14px',
                padding: '12px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <ShieldCheck size={14} color="var(--moss-primary)" />
                <span style={{ fontSize: '11.5px', fontWeight: '800', color: T.textPrimary }}>
                  Cloudflare Lifecycle & Privacy Guarantee:
                </span>
              </div>
              <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '11.5px', color: T.textMuted1, lineHeight: '1.45' }}>
                <li>
                  <strong>Two hours to start:</strong> If nobody starts watching within two hours of upload completion, the video expires.
                </li>
                <li>
                  <strong>Five-hour maximum:</strong> The video expires five hours after upload completion, including time spent watching.
                </li>
                <li>
                  <strong>$0 Bandwidth CDN:</strong> Unlimited buffer-free streaming across all room participants.
                </li>
              </ul>
            </div>

            {/* Weekly Upload Allowance & Quota Enforcement Card */}
            <div
              style={{
                background: quota.isExhausted
                  ? 'rgba(239, 68, 68, 0.12)'
                  : (T.isLight ? 'rgba(92, 107, 74, 0.08)' : 'rgba(92, 107, 74, 0.16)'),
                border: `1.5px solid ${quota.isExhausted ? '#ef4444' : 'var(--moss-primary)'}`,
                borderRadius: '14px',
                padding: '12px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Ticket size={18} color={quota.isExhausted ? '#ef4444' : 'var(--moss-primary)'} style={{ flexShrink: 0 }} />
                <div>
                  <div style={{ fontSize: '13px', fontWeight: '800', color: T.textPrimary }}>
                    Weekly Upload Allowance:{' '}
                    <span style={{ color: quota.isExhausted ? '#ef4444' : 'var(--moss-primary)' }}>
                      {quota.remaining} / {quota.maxAllowed} Available
                    </span>
                  </div>
                  <div style={{ fontSize: '11px', color: T.textMuted2, marginTop: '2px' }}>
                    {quota.tier} Tier • Quota resets in {quota.resetsInDays} day{quota.resetsInDays > 1 ? 's' : ''}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => {
                    window.dispatchEvent(new CustomEvent('open-upi-upgrade', { detail: { planId: 'weekly_pro' } }));
                  }}
                  style={{
                    background: 'linear-gradient(135deg, var(--terracotta-primary) 0%, var(--moss-primary) 100%)',
                    border: 'none',
                    color: '#ffffff',
                    fontSize: '11px',
                    fontWeight: '800',
                    padding: '4px 10px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    boxShadow: '0 2px 8px var(--tint)'
                  }}
                >
                  <Sparkles size={11} /> Upgrade (₹19)
                </button>

                {quota.isExhausted ? (
                  <span style={{ fontSize: '11px', fontWeight: '800', color: '#ffffff', background: '#ef4444', padding: '3px 9px', borderRadius: '8px' }}>
                    Limit Reached
                  </span>
                ) : (
                  <span style={{ fontSize: '11px', fontWeight: '800', color: 'var(--moss-primary)', background: 'rgba(92, 107, 74, 0.2)', padding: '3px 8px', borderRadius: '8px' }}>
                    Eligible
                  </span>
                )}
              </div>
            </div>

            {errorMessage && (
              <div role="alert" style={{ color: '#b91c1c', fontSize: '12px', marginTop: '8px' }}>
                {errorMessage}
              </div>
            )}

            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
              <button
                type="button"
                onClick={onClose}
                style={{
                  flex: 1,
                  padding: '12px 16px',
                  borderRadius: '12px',
                  background: T.isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255, 255, 255, 0.08)',
                  border: `1px solid ${T.border1}`,
                  color: T.textPrimary,
                  fontSize: '13px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  transition: 'background 0.15s ease'
                }}
              >
                Cancel
              </button>

              {!quotaReady ? (
                <button type="button" disabled style={{ flex: 2, padding: '12px 20px', borderRadius: '12px', border: `1px solid ${T.border1}`, background: 'transparent', color: T.textMuted1, fontSize: '13px', fontWeight: '700', cursor: 'not-allowed' }}>
                  Upload quota unavailable
                </button>
              ) : quota.isExhausted ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    window.dispatchEvent(new CustomEvent('open-upi-upgrade', { detail: { planId: 'weekly_pro' } }));
                  }}
                  style={{
                    flex: 2,
                    padding: '12px 20px',
                    borderRadius: '12px',
                    background: 'linear-gradient(135deg, var(--terracotta-primary) 0%, var(--moss-primary) 100%)',
                    border: 'none',
                    color: '#ffffff',
                    fontSize: '13.5px',
                    fontWeight: '800',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    boxShadow: '0 4px 18px var(--tint)'
                  }}
                >
                  <Sparkles size={15} fill="#ffffff" /> Upgrade Plan (₹19 / ₹69)
                </button>
              ) : (
                <button
                  type="button"
                  disabled={quota.isExhausted || consumingQuota || !quotaReady}
                  onClick={async () => {
                    if (consumingQuota || !quotaReady || quota.isExhausted) return;
                    setConsumingQuota(true);
                    setErrorMessage('');
                    try {
                      onConfirmUpload?.(file);
                      onClose?.();
                    } catch {
                      setErrorMessage('Could not reserve an upload. Check your connection and try again.');
                    } finally {
                      setConsumingQuota(false);
                    }
                  }}
                  style={{
                    flex: 2,
                    padding: '12px 20px',
                    borderRadius: '12px',
                    background: 'linear-gradient(135deg, var(--terracotta-primary) 0%, var(--moss-primary) 100%)',
                    border: 'none',
                    color: '#ffffff',
                    fontSize: '13.5px',
                    fontWeight: '800',
                    cursor: quota.isExhausted || consumingQuota || !quotaReady ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    boxShadow: '0 4px 18px var(--tint)',
                    transition: 'transform 0.15s ease, opacity 0.15s ease'
                  }}
                >
                  <Play size={15} fill="#ffffff" /> {consumingQuota ? 'Reserving upload...' : 'Confirm & Start Streaming'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
