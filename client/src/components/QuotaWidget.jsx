import React, { useCallback, useEffect, useState } from 'react';
import { Film, ChevronDown, ChevronUp, ArrowUpRight, RefreshCw } from 'lucide-react';
import { SERVER_URL } from '../utils/apiUrl';

const EMPTY_QUOTA = {
  tier: 'FREE', maxAllowed: 0, used: 0, remaining: 0, resetsInDays: 0, isExhausted: false
};

export default function QuotaWidget({ currentUser, onOpenUpgrade, theme = 'dark' }) {
  const [isMinimized, setIsMinimized] = useState(() => {
    try { return localStorage.getItem('cypr_quota_minimized') === 'true'; } catch { return false; }
  });
  const [quota, setQuota] = useState(EMPTY_QUOTA);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const isLight = theme === 'light';

  const loadQuota = useCallback(async () => {
    if (!currentUser?.email) {
      setQuota(EMPTY_QUOTA);
      setError('Sign in to view your upload quota.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const token = sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token') || '';
      if (!token) throw new Error('Session expired');
      const response = await fetch(`${SERVER_URL}/api/stream/quota`, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) throw new Error('Quota unavailable');
      const data = await response.json();
      if (typeof data?.remaining !== 'number' || typeof data?.maxAllowed !== 'number') {
        throw new Error('Quota response is incomplete');
      }
      setQuota(data);
    } catch {
      setError('Could not load your upload quota. Try again.');
    } finally {
      setLoading(false);
    }
  }, [currentUser?.email]);

  useEffect(() => {
    try { localStorage.setItem('cypr_quota_minimized', String(isMinimized)); } catch {}
  }, [isMinimized]);

  useEffect(() => {
    loadQuota();
    window.addEventListener('user-quota-updated', loadQuota);
    return () => window.removeEventListener('user-quota-updated', loadQuota);
  }, [loadQuota]);

  const cardStyle = {
    width: 'min(320px, calc(100vw - 32px))',
    background: isLight ? 'rgba(255,253,249,.97)' : 'rgba(10,10,10,.96)',
    border: '1px solid var(--line)',
    borderRadius: '14px',
    color: 'var(--fg)',
    backdropFilter: 'blur(14px)',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    padding: '16px'
  };

  const openUpgrade = () => {
    if (onOpenUpgrade) onOpenUpgrade('plus');
    else window.dispatchEvent(new CustomEvent('open-upi-upgrade', { detail: { planId: 'plus' } }));
  };

  return (
    <aside aria-label="Weekly upload quota" style={{ position: 'fixed', bottom: '24px', right: '24px', zIndex: 990, fontFamily: 'var(--sans)' }}>
      {isMinimized ? (
        <button type="button" onClick={() => setIsMinimized(false)} aria-label="Expand upload quota"
          style={{ ...cardStyle, width: 'auto', minHeight: '44px', flexDirection: 'row', alignItems: 'center', cursor: 'pointer' }}>
          <Film size={15} aria-hidden="true" />
          <span>{loading ? 'Loading quota' : error ? 'Quota unavailable' : `${quota.remaining} of ${quota.maxAllowed} uploads left`}</span>
          <ChevronUp size={15} aria-hidden="true" />
        </button>
      ) : (
        <div style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Film size={16} aria-hidden="true" />
              <strong style={{ fontFamily: 'var(--mont)', fontSize: '14px' }}>Upload quota</strong>
            </div>
            <button type="button" onClick={() => setIsMinimized(true)} aria-label="Collapse upload quota"
              style={{ width: '36px', height: '36px', border: '1px solid var(--line)', background: 'transparent', color: 'inherit', borderRadius: '8px', cursor: 'pointer' }}>
              <ChevronDown size={15} aria-hidden="true" />
            </button>
          </div>
          {loading ? (
            <div role="status" style={{ color: 'var(--mut)', fontSize: '13px' }}>Loading your weekly upload quota...</div>
          ) : error ? (
            <div role="status" style={{ display: 'grid', gap: '8px', color: 'var(--mut)', fontSize: '13px' }}>
              <span>{error}</span>
              {currentUser?.email && <button type="button" className="btn outline sm" onClick={loadQuota}><RefreshCw size={13} /> Try again</button>}
            </div>
          ) : (
            <>
              <div style={{ borderTop: '1px solid var(--line)', paddingTop: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '13px' }}>
                  <span style={{ color: 'var(--mut)' }}>{quota.tier} plan</span>
                  <strong>{quota.remaining} / {quota.maxAllowed} available</strong>
                </div>
                <div className="bar" role="progressbar" aria-label="Weekly upload quota used" aria-valuemin={0} aria-valuemax={quota.maxAllowed} aria-valuenow={quota.used} style={{ margin: '10px 0 7px' }}>
                  <i style={{ width: `${quota.maxAllowed ? Math.min(100, (quota.used / quota.maxAllowed) * 100) : 0}%` }} />
                </div>
                <div style={{ color: 'var(--mut)', fontSize: '12px' }}>
                  {quota.isExhausted ? 'No uploads left this week.' : `${quota.resetsInDays} day${quota.resetsInDays === 1 ? '' : 's'} until reset.`}
                </div>
              </div>
              {quota.tier === 'FREE' && (
                <button type="button" className="btn solid sm" style={{ width: '100%', justifyContent: 'center' }} onClick={openUpgrade}>
                  View plans <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              )}
            </>
          )}
        </div>
      )}
    </aside>
  );
}
