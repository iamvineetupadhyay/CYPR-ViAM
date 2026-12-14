import React from 'react';

export default function Footer({ onNavigate }) {
  return (
    <footer className="viam-footer">
      <div className="brand" style={{ fontSize: '0.95rem' }}>
        <img
          src="/viam_logo.png"
          alt="CYPR VIAM"
          style={{ height: '24px', width: 'auto', objectFit: 'contain' }}
        />
        <span>CYPR VIAM</span>
      </div>

      {onNavigate ? (
        <nav className="viam-footer-links" aria-label="Footer navigation">
          <button type="button" onClick={() => onNavigate('home')}>Home</button>
          <button type="button" onClick={() => onNavigate('rooms')}>Rooms</button>
          <button type="button" onClick={() => onNavigate('profile')}>Settings</button>
          <button type="button" onClick={() => onNavigate('upgrade')}>Plans</button>
        </nav>
      ) : (
        <span>Private by default. In sync. No ads.</span>
      )}

      <span>&copy; {new Date().getFullYear()} CYPR VIAM</span>
    </footer>
  );
}
