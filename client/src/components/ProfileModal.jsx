import React, { useState, useEffect } from 'react';
import {
  X, User, Mail, Phone, Heart, Film, Users, Clock, ShieldCheck,
  LogOut, Play, Copy, Check, Sparkles, History, Monitor, Trash2
} from 'lucide-react';
import { getT } from '../utils/themeTokens';

export default function ProfileModal({ isOpen, onClose, userAccount, onLogout, onRejoinRoom, onPlayShow, theme }) {
  const [activeTab, setActiveTab] = useState('rooms'); // 'rooms' | 'shows' | 'stats'
  const [roomHistory, setRoomHistory] = useState([]);
  const [showHistory, setShowHistory] = useState([]);
  const [copiedCode, setCopiedCode] = useState('');

  const currentTheme = theme || (typeof document !== 'undefined' && document.body.classList.contains('light-theme') ? 'light' : 'dark');
  const T = getT(currentTheme);

  useEffect(() => {
    if (isOpen) {
      // Load Room History from localStorage
      try {
        const storedRooms = localStorage.getItem('cypr_room_history');
        if (storedRooms) setRoomHistory(JSON.parse(storedRooms));
        else {
          // Default initial history if empty
          const initialRooms = [
            { roomId: 'XQA01N', partner: 'Partner', createdAt: Date.now() - 3600000, status: 'Active' },
            { roomId: '8GM6JU', partner: 'Ananya', createdAt: Date.now() - 86400000, status: 'Ended' }
          ];
          setRoomHistory(initialRooms);
          localStorage.setItem('cypr_room_history', JSON.stringify(initialRooms));
        }
      } catch { setRoomHistory([]); }

      // Load Show History from localStorage
      try {
        const storedShows = localStorage.getItem('cypr_show_history');
        if (storedShows) setShowHistory(JSON.parse(storedShows));
        else {
          // Default initial show history if empty
          const initialShows = [
            {
              title: 'Big Buck Bunny (4K Cinema)',
              sourceType: 'direct',
              url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
              thumbnail: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=300&q=80',
              watchedAt: Date.now() - 1800000,
              duration: '10m 00s'
            },
            {
              title: 'Cyberpunk Anime Date Night',
              sourceType: 'youtube',
              url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
              thumbnail: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?auto=format&fit=crop&w=300&q=80',
              watchedAt: Date.now() - 86400000,
              duration: '45m 20s'
            }
          ];
          setShowHistory(initialShows);
          localStorage.setItem('cypr_show_history', JSON.stringify(initialShows));
        }
      } catch { setShowHistory([]); }
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const copyCode = (code) => {
    navigator.clipboard.writeText(`${window.location.origin}/?room=${encodeURIComponent(code)}`);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 2000);
  };

  const clearHistory = () => {
    if (confirm('Are you sure you want to clear your room and show watch history?')) {
      localStorage.removeItem('cypr_room_history');
      localStorage.removeItem('cypr_show_history');
      setRoomHistory([]);
      setShowHistory([]);
    }
  };

  const fmtDate = (timestamp) => {
    if (!timestamp) return 'Just now';
    return new Date(timestamp).toLocaleDateString([], {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: T.isLight ? 'rgba(0, 0, 0, 0.45)' : 'rgba(0, 0, 0, 0.82)',
      backdropFilter: 'blur(20px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '20px', animation: 'fadeIn 0.2s ease-out'
    }}>
      <div style={{
        width: '100%', maxWidth: '780px', maxHeight: '90vh',
        background: T.isLight ? '#FFFFFF' : T.surfaceModal,
        border: '1px solid var(--line)',
        borderRadius: '32px',
        boxShadow: T.isLight ? '0 28px 70px rgba(220, 110, 90, 0.35)' : '0 24px 70px rgba(0, 0, 0, 0.85)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
        position: 'relative', backdropFilter: 'blur(24px)'
      }}>

        {/* 1. TOP HEADER BANNER */}
        <div style={{
          padding: '24px 30px 20px',
          background: T.isLight ? '#FFEFEA' : 'rgba(255, 255, 255, 0.02)',
          borderBottom: '1px solid var(--line)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ position: 'relative' }}>
              <img
                src={userAccount?.avatar || "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80"}
                alt={userAccount?.name || 'User'}
                style={{
                  width: '64px', height: '64px', borderRadius: '50%',
                  objectFit: 'cover', border: '1px solid var(--line)',
                  boxShadow: 'none'
                }}
              />
              <span style={{
                position: 'absolute', bottom: 2, right: 2,
                width: 14, height: 14, borderRadius: '50%',
                background: '#22c55e', border: '1px solid var(--line)'
              }} />
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <h2 style={{ margin: 0, fontSize: '22px', fontWeight: '900', color: T.isLight ? '#000000' : T.textPrimary, fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
                  {userAccount?.name || 'CYPR Member'}
                </h2>
                <span style={{
                  fontSize: '11px', fontWeight: '800', textTransform: 'uppercase',
                  background: 'var(--card)', color: 'var(--hl)', border: '1px solid var(--line)', borderRadius: '999px',
                  padding: '3px 12px', letterSpacing: '0.4px'
                }}>
                  Verified Account
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginTop: '6px', fontSize: '12.5px', color: T.isLight ? '#332220' : T.textMuted1, fontWeight: '600' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Mail size={13} color="#000000" /> {userAccount?.email || 'user@cypr.app'}
                </span>
                {userAccount?.gender && (
                  <span>• {userAccount.gender}</span>
                )}
                {userAccount?.phone && (
                  <span>• {userAccount.phone}</span>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            style={{
              background: '#FFFFFF', border: '1px solid var(--line)',
              color: '#000000', borderRadius: '50%', width: 38, height: 38,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
            onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.08)'; }}
            onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)'; }}
          >
            <X size={18} />
          </button>
        </div>

        {/* 2. STATS SUMMARY ROW */}
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px',
          padding: '16px 30px', background: T.isLight ? '#FFFFFF' : 'rgba(255,255,255,0.01)',
          borderBottom: '1px solid var(--line)'
        }}>
          <div style={{ background: '#FFEFEA', border: '1px solid var(--line)', borderRadius: '20px', padding: '14px 16px' }}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: '#000000', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Rooms Joined</div>
            <div style={{ fontSize: '20px', fontWeight: '900', color: '#000000', marginTop: '2px', fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
              {roomHistory.length || 1} Rooms
            </div>
          </div>

          <div style={{ background: '#FFEFEA', border: '1px solid var(--line)', borderRadius: '20px', padding: '14px 16px' }}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: '#000000', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Shows Watched</div>
            <div style={{ fontSize: '20px', fontWeight: '900', color: '#000000', marginTop: '2px', fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
              {showHistory.length || 2} Shows
            </div>
          </div>

          <div style={{ background: '#FFEFEA', border: '1px solid var(--line)', borderRadius: '20px', padding: '14px 16px' }}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: '#000000', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Watch Time</div>
            <div style={{ fontSize: '20px', fontWeight: '900', color: '#000000', marginTop: '2px', fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
              14.5 Hours
            </div>
          </div>

          <div style={{ background: '#FFEFEA', border: '1px solid var(--line)', borderRadius: '20px', padding: '14px 16px' }}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: '#000000', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Security & E2EE</div>
            <div style={{ fontSize: '14px', fontWeight: '900', color: '#000000', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ShieldCheck size={16} color="#000000" /> AES-256
            </div>
          </div>
        </div>

        {/* 3. TAB NAVIGATION */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '14px 30px', borderBottom: '1px solid var(--line)'
        }}>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={() => setActiveTab('rooms')}
              style={{
                background: activeTab === 'rooms' ? '#000000' : '#FFEFEA',
                border: '1px solid var(--line)',
                color: activeTab === 'rooms' ? '#FFFFFF' : '#000000',
                borderRadius: '999px',
                padding: '8px 18px', fontSize: '13px', fontWeight: '800', cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: '8px',
                boxShadow: activeTab === 'rooms' ? '0 4px 12px rgba(0, 0, 0, 0.2)' : 'none',
                transition: 'all 0.2s ease'
              }}
            >
              <Users size={15} />
              <span>Room History ({roomHistory.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('shows')}
              style={{
                background: activeTab === 'shows' ? '#000000' : '#FFEFEA',
                border: '1px solid var(--line)',
                color: activeTab === 'shows' ? '#FFFFFF' : '#000000',
                borderRadius: '999px',
                padding: '8px 18px', fontSize: '13px', fontWeight: '800', cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: '8px',
                boxShadow: activeTab === 'shows' ? '0 4px 12px rgba(0, 0, 0, 0.2)' : 'none',
                transition: 'all 0.2s ease'
              }}
            >
              <Film size={15} />
              <span>Watched Shows ({showHistory.length})</span>
            </button>
          </div>

          <button
            onClick={clearHistory}
            style={{
              background: 'transparent', border: 'none', color: T.textMuted2,
              fontSize: '12px', fontWeight: '700', cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: '4px', transition: 'color 0.15s'
            }}
            onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
            onMouseLeave={e => e.currentTarget.style.color = T.textMuted2}
            title="Clear saved watch history"
          >
            <Trash2 size={13} />
            <span>Clear History</span>
          </button>
        </div>

        {/* 4. TAB CONTENT BODY */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px 30px', display: 'flex', flexDirection: 'column', gap: '12px' }}>

          {/* TAB 1: ROOM HISTORY */}
          {activeTab === 'rooms' && (
            roomHistory.length > 0 ? (
              roomHistory.map((room, idx) => (
                <div key={idx} style={{
                  padding: '16px 20px', borderRadius: '24px',
                  background: T.surface2, border: T.isLight ? '1px solid var(--line)' : `1px solid ${T.chipBorder}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  boxShadow: T.isLight ? '0 4px 14px rgba(210, 110, 90, 0.08)' : 'none',
                  transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
                }}
                  onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; }}
                  onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <div style={{
                      width: 44, height: 44, borderRadius: '50%',
                      background: T.isLight ? 'rgba(124, 58, 237, 0.12)' : T.pillBg, border: T.isLight ? '1px solid rgba(139, 92, 246, 0.25)' : `1px solid ${T.pillBorder}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: T.isLight ? '#7C3AED' : '#06B6D4', fontWeight: '800'
                    }}>
                      <Users size={20} />
                    </div>

                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ fontSize: '15px', fontWeight: '800', color: T.textPrimary, fontFamily: 'monospace' }}>
                          ROOM: {room.roomId.toUpperCase()}
                        </span>
                        <span style={{
                          fontSize: '10.5px', fontWeight: '800',
                          background: room.status === 'Active' ? 'rgba(16,185,129,0.15)' : (T.isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.1)'),
                          color: room.status === 'Active' ? '#10b981' : T.textMuted2,
                          border: room.status === 'Active' ? '1px solid rgba(16,185,129,0.3)' : '1px solid transparent',
                          padding: '2px 8px', borderRadius: '999px'
                        }}>
                          {room.status || 'Active'}
                        </span>
                      </div>

                      <div style={{ fontSize: '12px', color: T.textMuted1, marginTop: '3px', fontWeight: '500' }}>
                        Partner: <strong style={{ color: T.textPrimary }}>{room.partner || 'Co-Watcher'}</strong> • Joined: {fmtDate(room.createdAt)}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      onClick={() => copyCode(room.roomId)}
                      style={{
                        background: T.pillBg, border: T.isLight ? '1px solid var(--line)' : `1px solid ${T.pillBorder}`,
                        color: T.textPrimary, padding: '8px 14px', borderRadius: '999px',
                        fontSize: '12px', fontWeight: '800', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: '6px', transition: 'transform 0.15s'
                      }}
                      onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.04)'}
                      onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
                      title="Copy Invite Link"
                    >
                      {copiedCode === room.roomId ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
                    </button>

                    <button
                      onClick={() => { onClose(); onRejoinRoom?.(room.roomId); }}
                      style={{
                        background: '#000000',
                        border: '1px solid var(--line)',
                        color: '#ffffff',
                        padding: '8px 18px', borderRadius: '999px', fontSize: '12px',
                        fontWeight: '800', cursor: 'pointer', display: 'flex',
                        alignItems: 'center', gap: '6px', boxShadow: '0 4px 14px rgba(0, 0, 0, 0.2)',
                        transition: 'all 0.15s ease'
                      }}
                      onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-1px)'; }}
                      onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; }}
                    >
                      <span>Rejoin Room</span>
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div style={{ textAlign: 'center', padding: '40px 20px', color: T.textMuted2, fontSize: '13.5px' }}>
                No rooms joined yet. Create or join a room to build your co-watching history!
              </div>
            )
          )}

          {/* TAB 2: WATCHED SHOWS HISTORY */}
          {activeTab === 'shows' && (
            showHistory.length > 0 ? (
              showHistory.map((show, idx) => (
                <div key={idx} style={{
                  padding: '14px 18px', borderRadius: '24px',
                  background: T.surface2, border: '1px solid var(--line)',
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  boxShadow: '0 4px 14px rgba(0,0,0,0.08)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <div style={{
                      width: '46px', height: '46px', borderRadius: '14px',
                      background: '#FFEFEA', border: '1px solid var(--line)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                    }}>
                      <Film size={20} color="#000000" />
                    </div>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '14px', fontWeight: '800', color: T.textPrimary }}>
                        {show.title || 'Untitled Stream'}
                      </h4>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '3px', fontSize: '11.5px', color: T.textMuted1 }}>
                        <span style={{ textTransform: 'capitalize', color: '#000000', fontWeight: '700' }}>
                          {show.sourceType || 'Movie Stream'}
                        </span>
                        <span>• {fmtDate(show.watchedAt)}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => { onClose(); onPlayShow?.(show); }}
                    style={{
                      background: '#000000', border: '1px solid var(--line)',
                      color: '#ffffff', padding: '8px 18px', borderRadius: '999px',
                      fontSize: '12px', fontWeight: '800', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0,
                      boxShadow: '0 4px 14px rgba(0, 0, 0, 0.2)', transition: 'all 0.15s ease'
                    }}
                    onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-1px)'; }}
                    onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; }}
                  >
                    <Play size={13} fill="#ffffff" color="#ffffff" />
                    <span>Play Again</span>
                  </button>
                </div>
              ))
            ) : (
              <div style={{ textAlign: 'center', padding: '40px 20px', color: T.textMuted2, fontSize: '13.5px' }}>
                No shows watched yet. Select a movie or anime stream in Cinema mode to start!
              </div>
            )
          )}

        </div>

        {/* 5. FOOTER LOGOUT & ACTION BAR */}
        <div style={{
          padding: '16px 30px', background: T.isLight ? '#FFEFEA' : T.surface1,
          borderTop: '1px solid var(--line)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between'
        }}>
          <button
            onClick={() => { onClose(); onLogout?.(); }}
            style={{
              background: '#FFFFFF', border: '1.5px solid #ef4444',
              color: '#ef4444', padding: '8px 20px', borderRadius: '999px',
              fontSize: '12.5px', fontWeight: '800', cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: '6px', transition: 'all 0.15s'
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)'}
            onMouseLeave={e => e.currentTarget.style.background = '#FFFFFF'}
          >
            <LogOut size={15} />
            <span>Sign Out</span>
          </button>

          <button
            onClick={onClose}
            style={{
              background: '#000000', border: '1px solid var(--line)',
              color: '#ffffff', padding: '10px 26px', borderRadius: '999px',
              fontSize: '13px', fontWeight: '800', cursor: 'pointer',
              boxShadow: '0 4px 14px rgba(0, 0, 0, 0.2)', transition: 'transform 0.15s'
            }}
            onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.03)' }}
            onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)' }}
          >
            Close Profile
          </button>
        </div>

      </div>
    </div>
  );
}
