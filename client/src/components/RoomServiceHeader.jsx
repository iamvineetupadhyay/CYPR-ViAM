import React, { useEffect, useRef, useState } from 'react';
import {
  Check, ChevronDown, Copy, DoorOpen, Film, Home, Menu,
  MessageSquare, Moon, Phone, Plus, Settings, Sparkles, Sun, Users, X
} from 'lucide-react';
import HeaderProfileMenu from './HeaderProfileMenu';

export default function RoomServiceHeader({
  activePage,
  roomId,
  currentUser,
  theme = 'light',
  onNavigate,
  onOpenHome,
  onOpenProfile,
  onLeave,
  onToggleTheme,
  pageAction,
  tools
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(null); // 'lounge' | 'rooms' | null
  const [copied, setCopied] = useState(false);
  const navRef = useRef(null);
  const isLight = theme === 'light';

  useEffect(() => {
    const handleOutside = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenDropdown(null);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const copyRoomLink = async () => {
    if (!roomId) return;
    const invite = `${window.location.origin}/?room=${encodeURIComponent(roomId)}`;
    try {
      await navigator.clipboard.writeText(invite);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      window.prompt('Copy this room invite link', invite);
    }
  };

  const navigate = (id) => {
    setMenuOpen(false);
    setOpenDropdown(null);
    onNavigate?.(id);
  };

  const isLoungeActive = ['cinema', 'chat', 'ai', 'call'].includes(activePage);
  const isRoomsActive = ['rooms', 'create-room'].includes(activePage);

  return (
    <div className="viam-pill-header-shell" ref={navRef}>
      <header className="viam-pill-header">
        {/* 1. Left: Minimal monochrome logo + bold brand typography */}
        <div className="viam-pill-left">
          <button
            className="viam-pill-brand"
            type="button"
            onClick={() => (onOpenHome ? onOpenHome() : navigate('home'))}
            aria-label="CYPR VIAM home"
          >
            <img
              src="/viam_logo.png"
              alt="CYPR VIAM"
              style={{ height: '26px', width: 'auto', objectFit: 'contain', display: 'block' }}
            />
            <span className="viam-pill-wordmark">CYPR VIAM</span>
          </button>
        </div>

        {/* 2. Center: Spaced navigation links with subtle chevron dropdowns */}
        <nav className="viam-pill-center" aria-label="Primary navigation">
          <button
            type="button"
            className={`viam-pill-link ${activePage === 'home' ? 'is-active' : ''}`}
            aria-current={activePage === 'home' ? 'page' : undefined}
            onClick={() => navigate('home')}
          >
            <span>Home</span>
          </button>

          <div className="viam-pill-dropdown-wrap">
            <button
              type="button"
              className={`viam-pill-link ${isLoungeActive ? 'is-active' : ''}`}
              aria-expanded={openDropdown === 'lounge'}
              aria-haspopup="true"
              onClick={() => setOpenDropdown((cur) => (cur === 'lounge' ? null : 'lounge'))}
            >
              <span>Lounge</span>
              <ChevronDown
                size={14}
                strokeWidth={1.5}
                className={`viam-pill-chevron ${openDropdown === 'lounge' ? 'is-open' : ''}`}
              />
            </button>

            {openDropdown === 'lounge' && (
              <div className="viam-glass-dropdown" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  className={activePage === 'cinema' ? 'is-active' : ''}
                  onClick={() => navigate('cinema')}
                >
                  <Film size={16} strokeWidth={1.5} />
                  <span>Cinema theater</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={activePage === 'chat' ? 'is-active' : ''}
                  onClick={() => navigate('chat')}
                >
                  <MessageSquare size={16} strokeWidth={1.5} />
                  <span>Lounge chat</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={activePage === 'ai' ? 'is-active' : ''}
                  onClick={() => navigate('ai')}
                >
                  <Sparkles size={16} strokeWidth={1.5} />
                  <span>ViAM AI companion</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={activePage === 'call' ? 'is-active' : ''}
                  onClick={() => navigate('call')}
                >
                  <Phone size={16} strokeWidth={1.5} />
                  <span>Video &amp; voice call</span>
                </button>
              </div>
            )}
          </div>

          <div className="viam-pill-dropdown-wrap">
            <button
              type="button"
              className={`viam-pill-link ${isRoomsActive ? 'is-active' : ''}`}
              aria-expanded={openDropdown === 'rooms'}
              aria-haspopup="true"
              onClick={() => setOpenDropdown((cur) => (cur === 'rooms' ? null : 'rooms'))}
            >
              <span>Rooms</span>
              <ChevronDown
                size={14}
                strokeWidth={1.5}
                className={`viam-pill-chevron ${openDropdown === 'rooms' ? 'is-open' : ''}`}
              />
            </button>

            {openDropdown === 'rooms' && (
              <div className="viam-glass-dropdown" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  className={activePage === 'rooms' ? 'is-active' : ''}
                  onClick={() => navigate('rooms')}
                >
                  <DoorOpen size={16} strokeWidth={1.5} />
                  <span>Manage lounges</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={activePage === 'create-room' ? 'is-active' : ''}
                  onClick={() => navigate('create-room')}
                >
                  <Plus size={16} strokeWidth={1.5} />
                  <span>Create new room</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={activePage === 'friends' || activePage === 'connect' ? 'is-active' : ''}
                  onClick={() => navigate('friends')}
                >
                  <Users size={16} strokeWidth={1.5} />
                  <span>Connect &amp; friends</span>
                </button>
                {roomId && (
                  <>
                    <div className="viam-glass-dropdown-sep" />
                    <button type="button" role="menuitem" onClick={copyRoomLink}>
                      {copied ? <Check size={16} strokeWidth={1.5} /> : <Copy size={16} strokeWidth={1.5} />}
                      <span>{copied ? 'Invite link copied' : 'Copy invite link'}</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            className={`viam-pill-link ${activePage === 'profile' ? 'is-active' : ''}`}
            aria-current={activePage === 'profile' ? 'page' : undefined}
            onClick={() => (onOpenProfile ? onOpenProfile() : navigate('profile'))}
          >
            <span>Settings</span>
          </button>
        </nav>

        {/* 3. Right: Frosted pill CTA + theme button + circular thin-stroke profile icon */}
        <div className="viam-pill-right">
          {tools && <div className="viam-pill-tools">{tools}</div>}

          {pageAction ? (
            <div className="viam-pill-cta-wrap">{pageAction}</div>
          ) : (
            <button
              type="button"
              className="viam-pill-cta"
              onClick={() => navigate('create-room')}
            >
              <Plus size={15} strokeWidth={1.5} />
              <span>New room</span>
            </button>
          )}

          <button
            className="viam-pill-icon-btn"
            type="button"
            onClick={onToggleTheme}
            aria-label="Switch theme"
            title="Switch theme"
          >
            {isLight ? <Moon size={16} strokeWidth={1.5} /> : <Sun size={16} strokeWidth={1.5} />}
          </button>

          <HeaderProfileMenu
            userAccount={currentUser}
            onOpenProfile={onOpenProfile || (() => navigate('profile'))}
            onOpenHistory={onOpenProfile || (() => navigate('profile'))}
            onOpenRooms={() => navigate('rooms')}
            onLogout={onLeave}
            theme={theme}
          />

          <button
            className="viam-pill-icon-btn viam-pill-menu-toggle"
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {menuOpen ? <X size={17} strokeWidth={1.5} /> : <Menu size={17} strokeWidth={1.5} />}
          </button>
        </div>
      </header>

      {/* Detached Mobile Glass Menu */}
      {menuOpen && (
        <nav className="viam-pill-mobile-menu" aria-label="Mobile navigation">
          {pageAction && <div onClick={() => setMenuOpen(false)}>{pageAction}</div>}
          <button type="button" onClick={() => navigate('friends')}>Find friends</button>
          <button type="button" className={activePage === 'home' ? 'is-active' : ''} onClick={() => navigate('home')}>
            <Home size={16} strokeWidth={1.5} />
            <span>Home</span>
          </button>
          <button type="button" className={activePage === 'cinema' ? 'is-active' : ''} onClick={() => navigate('cinema')}>
            <Film size={16} strokeWidth={1.5} />
            <span>Cinema theater</span>
          </button>
          <button type="button" className={activePage === 'chat' ? 'is-active' : ''} onClick={() => navigate('chat')}>
            <MessageSquare size={16} strokeWidth={1.5} />
            <span>Lounge chat</span>
          </button>
          <button type="button" className={activePage === 'ai' ? 'is-active' : ''} onClick={() => navigate('ai')}>
            <Sparkles size={16} strokeWidth={1.5} />
            <span>ViAM AI companion</span>
          </button>
          <button type="button" className={activePage === 'rooms' ? 'is-active' : ''} onClick={() => navigate('rooms')}>
            <DoorOpen size={16} strokeWidth={1.5} />
            <span>Manage lounges</span>
          </button>
          <button type="button" className={activePage === 'create-room' ? 'is-active' : ''} onClick={() => navigate('create-room')}>
            <Plus size={16} strokeWidth={1.5} />
            <span>Create room</span>
          </button>
          <button type="button" className={activePage === 'profile' ? 'is-active' : ''} onClick={() => (onOpenProfile ? onOpenProfile() : navigate('profile'))}>
            <Settings size={16} strokeWidth={1.5} />
            <span>Settings</span>
          </button>
          {roomId && (
            <button type="button" onClick={copyRoomLink}>
              {copied ? <Check size={16} strokeWidth={1.5} /> : <Copy size={16} strokeWidth={1.5} />}
              <span>{copied ? 'Invite link copied' : `Copy invite (${roomId})`}</span>
            </button>
          )}
        </nav>
      )}
    </div>
  );
}
