import React, { useState, useEffect, useRef } from 'react';
import { Lock, Key, ArrowRight, X, AlertCircle, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { getT } from '../utils/themeTokens';

export default function RoomPasscodeModal({
  isOpen,
  roomId = '',
  errorMessage = '',
  onSubmit,
  onCancel,
  theme = 'dark'
}) {
  const T = getT(theme);
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setPasscode('');
      setShowPasscode(false);
      setTimeout(() => {
        if (inputRef.current) inputRef.current.focus();
      }, 100);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e?.preventDefault();
    if (!passcode.trim()) return;
    onSubmit?.(passcode.trim());
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      handleSubmit(e);
    } else if (e.key === 'Escape') {
      onCancel?.();
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 999999,
        background: T.isLight ? 'rgba(0, 0, 0, 0.45)' : 'rgba(5, 7, 12, 0.82)',
        backdropFilter: 'blur(20px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        animation: 'fadeIn 0.2s ease-out'
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '440px',
          background: T.surfaceModal,
          border: T.isLight ? '2px solid #000000' : `1px solid ${T.border2}`,
          borderRadius: '32px',
          padding: '36px 30px',
          boxShadow: T.isLight ? '0 28px 70px rgba(210, 110, 90, 0.25)' : '0 30px 80px rgba(0, 0, 0, 0.95)',
          position: 'relative',
          color: T.textPrimary,
          textAlign: 'center'
        }}
      >
        {/* Cancel / Close Button */}
        {onCancel && (
          <button
            onClick={onCancel}
            title="Cancel"
            style={{
              position: 'absolute',
              top: '18px',
              right: '18px',
              background: T.pillBg,
              border: T.isLight ? '1.5px solid #000000' : `1px solid ${T.pillBorder}`,
              borderRadius: '50%',
              width: '36px',
              height: '36px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: T.textPrimary,
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'scale(1.08)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'scale(1)';
            }}
          >
            <X size={16} />
          </button>
        )}

        {/* Pulsing Lock Icon */}
        <div style={{ position: 'relative', display: 'inline-block', marginBottom: '18px' }}>
          <div
            style={{
              position: 'absolute',
              inset: '-8px',
              borderRadius: '50%',
              border: T.isLight ? '2px solid rgba(0, 0, 0, 0.15)' : '2px solid rgba(139, 92, 246, 0.35)',
              animation: 'pulse 2s infinite'
            }}
          />
          <div
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '50%',
              background: T.isLight ? '#FFA18A' : 'linear-gradient(135deg, rgba(124, 58, 237, 0.25) 0%, rgba(6, 182, 212, 0.15) 100%)',
              border: T.isLight ? '2px solid #000000' : '2px solid #8B5CF6',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: T.isLight ? '0 8px 24px rgba(220, 110, 90, 0.3)' : '0 0 30px rgba(124, 58, 237, 0.4)'
            }}
          >
            <Lock size={28} color={T.isLight ? '#000000' : '#06B6D4'} />
          </div>
        </div>

        {/* Room Badge */}
        {roomId && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 14px',
              borderRadius: '999px',
              background: T.isLight ? '#FFEFEA' : 'rgba(124, 58, 237, 0.15)',
              border: T.isLight ? '1.5px solid #000000' : '1px solid rgba(139, 92, 246, 0.35)',
              fontSize: '11.5px',
              fontWeight: '800',
              color: T.textPrimary,
              marginBottom: '14px'
            }}
          >
            <ShieldCheck size={13} color={T.isLight ? '#000000' : '#06B6D4'} />
            <span>Room: {roomId}</span>
          </div>
        )}

        {/* Heading & Subtitle */}
        <h3
          style={{
            fontSize: '22px',
            fontWeight: '800',
            color: T.textPrimary,
            margin: '0 0 8px 0',
            fontFamily: 'Plus Jakarta Sans, sans-serif',
            letterSpacing: '-0.3px'
          }}
        >
          Protected Room Passcode
        </h3>
        <p
          style={{
            fontSize: '13px',
            color: T.textMuted1,
            lineHeight: '1.5',
            margin: '0 0 24px 0',
            padding: '0 8px',
            fontWeight: '500'
          }}
        >
          This sanctuary is password protected. Enter the passcode to enter and start watching.
        </p>

        {/* Error Alert Banner if wrong passcode was entered */}
        {errorMessage && (
          <div
            style={{
              background: 'rgba(239, 68, 68, 0.12)',
              border: '1.5px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '16px',
              padding: '10px 14px',
              marginBottom: '18px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '12px',
              color: '#ef4444',
              fontWeight: '700',
              textAlign: 'left'
            }}
          >
            <AlertCircle size={16} color="#ef4444" style={{ flexShrink: 0 }} />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Passcode Input Form */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div style={{ position: 'relative', width: '100%' }}>
            <div
              style={{
                position: 'absolute',
                left: '16px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: T.textMuted2,
                display: 'flex',
                alignItems: 'center',
                pointerEvents: 'none'
              }}
            >
              <Key size={18} />
            </div>

            <input
              ref={inputRef}
              type={showPasscode ? 'text' : 'password'}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Enter room passcode / PIN..."
              autoComplete="off"
              style={{
                width: '100%',
                height: '50px',
                background: T.inputBg,
                border: errorMessage ? '2px solid #ef4444' : (T.isLight ? '2px solid #000000' : `1.5px solid ${T.border}`),
                borderRadius: '999px',
                padding: '0 46px 0 44px',
                color: T.textPrimary,
                fontSize: '15px',
                fontWeight: '700',
                letterSpacing: showPasscode ? '0.5px' : '3px',
                outline: 'none',
                boxShadow: T.isLight ? 'inset 0 1px 3px rgba(0,0,0,0.05)' : 'inset 0 2px 4px rgba(0,0,0,0.5)',
                transition: 'border-color 0.2s, box-shadow 0.2s'
              }}
              onFocus={(e) => {
                if (!errorMessage) {
                  e.currentTarget.style.borderColor = T.isLight ? '#000000' : '#8B5CF6';
                  e.currentTarget.style.boxShadow = T.isLight ? '0 0 0 3px rgba(255, 161, 138, 0.4)' : '0 0 0 3px rgba(139, 92, 246, 0.25)';
                }
              }}
              onBlur={(e) => {
                if (!errorMessage) {
                  e.currentTarget.style.borderColor = T.isLight ? '#000000' : T.border;
                  e.currentTarget.style.boxShadow = 'none';
                }
              }}
            />

            {/* Toggle show/hide password */}
            <button
              type="button"
              onClick={() => setShowPasscode(!showPasscode)}
              title={showPasscode ? 'Hide Passcode' : 'Show Passcode'}
              style={{
                position: 'absolute',
                right: '16px',
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'transparent',
                border: 'none',
                color: T.textMuted2,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                padding: '4px'
              }}
            >
              {showPasscode ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'grid', gridTemplateColumns: onCancel ? '1fr 1.6fr' : '1fr', gap: '12px', marginTop: '4px' }}>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                style={{
                  height: '48px',
                  borderRadius: '999px',
                  background: T.pillBg,
                  border: T.isLight ? '2px solid #000000' : '1px solid rgba(255, 255, 255, 0.12)',
                  color: T.textPrimary,
                  fontSize: '13px',
                  fontWeight: '800',
                  cursor: 'pointer',
                  transition: 'background 0.15s'
                }}
                onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.85')}
                onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
              >
                Cancel
              </button>
            )}

            <button
              type="submit"
              disabled={!passcode.trim()}
              style={{
                height: '48px',
                borderRadius: '999px',
                background: T.isLight ? '#000000' : 'linear-gradient(135deg, #7C3AED, #06B6D4)',
                border: T.isLight ? '2px solid #000000' : 'none',
                color: '#ffffff',
                fontSize: '13.5px',
                fontWeight: '800',
                cursor: !passcode.trim() ? 'not-allowed' : 'pointer',
                opacity: !passcode.trim() ? 0.5 : 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: !passcode.trim() ? 'none' : (T.isLight ? '0 8px 24px rgba(0, 0, 0, 0.25)' : '0 8px 24px rgba(124, 58, 237, 0.4)'),
                transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
              }}
              onMouseEnter={(e) => {
                if (passcode.trim()) e.currentTarget.style.transform = 'translateY(-2px)';
              }}
              onMouseLeave={(e) => {
                if (passcode.trim()) e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              <span>Unlock Room</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
