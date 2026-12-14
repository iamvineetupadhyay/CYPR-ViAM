import React, { useEffect, useState, useCallback } from 'react';
import {
  ArrowLeft, Check, Film, Heart, Search, Send, Sparkles,
  Trophy, UserCheck, UserPlus, Users
} from 'lucide-react';
import RoomServiceHeader from '../components/RoomServiceHeader';
import Footer from '../components/Footer';
import { SERVER_URL } from '../utils/apiUrl';

const getToken = () => sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token') || '';

const formatRelTime = (ts) => {
  const diff = Math.max(0, Date.now() - Number(ts || 0));
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
};

function AvatarBadge({ name, avatar, size = 48 }) {
  if (avatar) {
    return (
      <img
        src={avatar}
        alt={name || 'User'}
        style={{
          width: size, height: size, borderRadius: '50%',
          objectFit: 'cover', flexShrink: 0,
          border: '1.5px solid rgba(255, 255, 255, 0.92)'
        }}
      />
    );
  }
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', flexShrink: 0,
      background: 'linear-gradient(135deg, rgba(158, 239, 229, 0.55), rgba(242, 223, 186, 0.55))',
      border: '1.5px solid rgba(255, 255, 255, 0.92)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: Math.round(size * 0.38), fontWeight: 700, color: '#1D1D1F'
    }}>
      {(name || 'U').charAt(0).toUpperCase()}
    </div>
  );
}

export default function FriendsPage({
  currentUser,
  roomId,
  socket,
  theme = 'light',
  onToggleTheme,
  onNavigate,
  onOpenHome,
  onOpenProfile,
  onLogout
}) {
  const isLight = theme === 'light';
  const [tab, setTab] = useState('friends'); // 'friends' | 'discover' | 'me'
  const [query, setQuery] = useState('');
  const [friends, setFriends] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [searchResults, setSearchResults] = useState(null);
  const [loadingList, setLoadingList] = useState(true);

  const [selectedProfile, setSelectedProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);

  const [postText, setPostText] = useState('');
  const [postMovieTag, setPostMovieTag] = useState('');
  const [posting, setPosting] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');

  const showNotice = (msg) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(''), 2500);
  };

  const [overviewError, setOverviewError] = useState('');
  const [feed, setFeed] = useState([]);
  const loadOverview = useCallback(async () => {
    const token = getToken();
    setOverviewError('');
    if (!token) { setOverviewError('Sign in to see your connections.'); setLoadingList(false); return; }
    setLoadingList(true);
    try {
      const res = await fetch(`${SERVER_URL}/api/friends`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store'
      });
      if (!res.ok) throw new Error();
      {
        const data = await res.json();
        setFeed(data.feed || []);
        setFriends(data.friends || []);
        setSuggestions(data.suggestions || []);
      }
    } catch { setOverviewError('Could not load connections.'); }
    finally { setLoadingList(false); }
  }, []);

  const openUserProfile = useCallback(async (handleOrId) => {
    const token = getToken();
    if (!token || !handleOrId) return;
    setLoadingProfile(true);
    try {
      const res = await fetch(`${SERVER_URL}/api/friends/profile/${encodeURIComponent(handleOrId)}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store'
      });
      if (res.ok) {
        const data = await res.json();
        setSelectedProfile(data.profile || null);
      }
    } catch { /* ignore */ }
    finally { setLoadingProfile(false); }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (tab === 'me' && currentUser?.id) {
      openUserProfile(currentUser.id);
    }
  }, [tab, currentUser?.id, openUserProfile]);

  useEffect(() => {
    const clean = query.trim();
    if (!clean) {
      setSearchResults(null);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const token = getToken();
      if (!token) return;
      try {
        const res = await fetch(`${SERVER_URL}/api/friends/search?q=${encodeURIComponent(clean)}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store', signal: controller.signal
        });
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data.users || []);
        }
      } catch { /* ignore */ }
    }, 220);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  const handleToggleFollow = async (targetUserId, following, e) => {
    if (e) e.stopPropagation();
    const token = getToken();
    if (!token || !targetUserId || followBusy) return;
    setFollowBusy(true);
    try {
      const res = await fetch(`${SERVER_URL}/api/friends/${encodeURIComponent(targetUserId)}/follow`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ following })
      });
      if (res.ok) {
        const data = await res.json();
        if (selectedProfile && selectedProfile.id === targetUserId) {
          setSelectedProfile(prev => prev ? {
            ...prev,
            isFollowing: data.following,
            followersCount: data.followersCount,
            followingCount: data.followingCount,
            postsCount: data.postsCount,
            globalRank: data.globalRank
          } : null);
        }
        if (searchResults) {
          setSearchResults(prev => prev ? prev.map(u => u.id === targetUserId ? { ...u, isFollowing: data.following, followersCount: data.followersCount } : u) : null);
        }
        await loadOverview();
        showNotice(data.following ? 'Friend added' : 'Removed from friends');
      }
    } finally {
      setFollowBusy(false);
    }
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    const token = getToken();
    if (!token || !postText.trim() || posting) return;
    setPosting(true);
    try {
      const res = await fetch(`${SERVER_URL}/api/friends/posts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ text: postText.trim(), movieTag: postMovieTag.trim() || null })
      });
      if (res.ok) {
        const data = await res.json();
        setPostText('');
        setPostMovieTag('');
        if (selectedProfile && selectedProfile.isMe && data.post) {
          setSelectedProfile(prev => prev ? {
            ...prev,
            postsCount: (prev.postsCount || 0) + 1,
            posts: [data.post, ...(prev.posts || [])]
          } : null);
        }
        await loadOverview();
        showNotice('Post published');
      }
    } finally {
      setPosting(false);
    }
  };

  const handleLikePost = async (postId) => {
    const token = getToken();
    if (!token || !postId) return;
    try {
      const res = await fetch(`${SERVER_URL}/api/friends/posts/${encodeURIComponent(postId)}/like`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSelectedProfile(prev => prev ? {
          ...prev,
          posts: (prev.posts || []).map(p => p.id === postId ? { ...p, likesCount: data.likesCount, likedByMe: data.likedByMe } : p)
        } : null);
      }
    } catch { /* ignore */ }
  };

  const handleInviteToRoom = (handle) => {
    if (!roomId || !socket?.connected) {
      showNotice('Join a room first to send an invite.');
      return;
    }
    if (!handle) {
      showNotice('This user has not set a handle yet.');
      return;
    }
    socket.emit('invite-user-by-handle', { handle });
    showNotice(`Room invite sent to @${handle}`);
  };

  const displayedList = searchResults !== null
    ? searchResults
    : tab === 'friends'
      ? friends
      : tab === 'discover'
        ? suggestions
        : [];

  const glassCard = {
    borderRadius: '24px',
    background: isLight ? 'rgba(255, 255, 255, 0.58)' : 'rgba(18, 18, 20, 0.65)',
    backdropFilter: 'blur(24px) saturate(180%)',
    WebkitBackdropFilter: 'blur(24px) saturate(180%)',
    border: isLight ? '1px solid rgba(255, 255, 255, 0.85)' : '1px solid rgba(255, 247, 237, 0.14)',
    boxShadow: isLight ? '0 12px 32px rgba(29, 29, 31, 0.04)' : '0 12px 32px rgba(0, 0, 0, 0.35)'
  };

  return (
    <div className="rooms-page app-surface" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', position: 'relative' }}>
      <div className="bg" aria-hidden="true"><i className="g"></i><i className="h"></i></div>

      <RoomServiceHeader
        activePage="connect"
        roomId={roomId}
        currentUser={currentUser}
        theme={theme}
        onNavigate={onNavigate}
        onOpenHome={onOpenHome}
        onOpenProfile={onOpenProfile}
        onLeave={onLogout}
        onToggleTheme={onToggleTheme}
      />

      <main style={{ width: 'min(92%, 1140px)', margin: '1.5rem auto 3rem', flex: 1, position: 'relative', zIndex: 2 }}>
        {/* Header & Search */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '14px', marginBottom: '1.25rem' }}>
          <div>
            <h1 style={{ margin: '0 0 4px', fontSize: 'clamp(1.5rem, 2.5vw, 2rem)', fontWeight: 700, color: isLight ? '#1D1D1F' : '#fafafa', letterSpacing: '-0.02em' }}>
              Connect &amp; friends
            </h1>
            <p style={{ margin: 0, fontSize: '0.95rem', color: isLight ? '#515154' : '#a3a3a3' }}>
              Search members, add friends, and check their rankings and posts.
            </p>
          </div>

          <div style={{
            display: 'flex', alignItems: 'center', gap: '8px',
            width: 'min(100%, 340px)',
            padding: '9px 14px', borderRadius: '9999px',
            background: isLight ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.08)',
            border: isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.16)',
            boxShadow: '0 6px 20px rgba(29, 29, 31, 0.04)'
          }}>
            <Search size={15} strokeWidth={1.6} color={isLight ? '#515154' : '#a3a3a3'} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search friends by name or @handle..."
              style={{
                width: '100%', border: 'none', outline: 'none', background: 'transparent',
                fontSize: '13px', color: isLight ? '#1D1D1F' : '#fafafa'
              }}
            />
          </div>
        </div>

        {/* Filter Tabs */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '1.25rem' }}>
          {[
            { id: 'friends', label: `My Friends (${friends.length})`, Icon: Users },
            { id: 'discover', label: `Discover (${suggestions.length})`, Icon: Sparkles },
            { id: 'me', label: 'My Profile & Posts', Icon: UserCheck }
          ].map(({ id, label, Icon }) => {
            const active = tab === id && searchResults === null;
            return (
              <button
                key={id}
                type="button"
                onClick={() => { setQuery(''); setSearchResults(null); setSelectedProfile(null); setTab(id); }}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '7px',
                  padding: '8px 15px', borderRadius: '9999px', cursor: 'pointer',
                  fontSize: '12.5px', fontWeight: active ? 600 : 500,
                  background: active
                    ? (isLight ? 'rgba(255, 255, 255, 0.88)' : 'rgba(255, 255, 255, 0.14)')
                    : (isLight ? 'rgba(255, 255, 255, 0.48)' : 'rgba(255, 255, 255, 0.05)'),
                  border: active
                    ? (isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.22)')
                    : (isLight ? '1px solid rgba(255, 255, 255, 0.75)' : '1px solid rgba(255, 255, 255, 0.1)'),
                  color: isLight ? '#1D1D1F' : '#fafafa',
                  boxShadow: active ? '0 4px 12px rgba(29, 29, 31, 0.05)' : 'none'
                }}
              >
                <Icon size={14} strokeWidth={1.6} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Two-Column Split: Friends List (Left) + Selected Friend Profile & Posts (Right) */}
        <div className="friends-layout" style={{
          display: 'grid',
          gridTemplateColumns: tab !== 'me' || searchResults !== null ? 'minmax(280px, 360px) minmax(0, 1fr)' : 'minmax(0, 1fr)',
          gap: '20px',
          alignItems: 'start'
        }}>
          {/* Left: Friends / Search List */}
          {tab !== 'me' || searchResults !== null ? (
            <section style={{ ...glassCard, padding: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', padding: '0 4px' }}>
                <span style={{ fontSize: '13px', fontWeight: 700, color: isLight ? '#1D1D1F' : '#fafafa' }}>
                  {searchResults !== null ? `Search results (${displayedList.length})` : tab === 'friends' ? 'Your friends' : 'People on CYPR VIAM'}
                </span>
              </div>

              {overviewError ? <p role="alert">{overviewError} <button type="button" onClick={loadOverview}>Retry</button></p> : loadingList ? (
                <div style={{ padding: '24px', textAlign: 'center', fontSize: '13px', color: isLight ? '#515154' : '#a3a3a3' }}>
                  Loading friends...
                </div>
              ) : displayedList.length === 0 ? (
                <div style={{ padding: '28px 16px', textAlign: 'center', fontSize: '13px', color: isLight ? '#515154' : '#a3a3a3' }}>
                  {searchResults !== null
                    ? 'No members match that name or handle.'
                    : tab === 'friends'
                      ? 'No friends added yet. Switch to Discover or search above to add friends.'
                      : 'No other members to discover right now.'}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {displayedList.map((u) => {
                    const isSelected = selectedProfile?.id === u.id;
                    return (
                      <div
                        key={u.id}
                        onClick={() => openUserProfile(u.handle || u.id)}
                        style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px',
                          padding: '10px 12px', borderRadius: '16px', cursor: 'pointer',
                          background: isSelected
                            ? (isLight ? 'rgba(255, 255, 255, 0.90)' : 'rgba(255, 255, 255, 0.14)')
                            : (isLight ? 'rgba(255, 255, 255, 0.55)' : 'rgba(255, 255, 255, 0.05)'),
                          border: isSelected
                            ? (isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.25)')
                            : (isLight ? '1px solid rgba(255, 255, 255, 0.8)' : '1px solid rgba(255, 255, 255, 0.08)'),
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                          <AvatarBadge name={u.name} avatar={u.avatar} size={42} />
                          <div style={{ minWidth: 0 }}>
                            <div style={{
                              fontSize: '13.5px', fontWeight: 700, color: isLight ? '#1D1D1F' : '#fafafa',
                              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
                            }}>
                              {u.name}
                            </div>
                            <div style={{
                              fontSize: '11.5px', color: isLight ? '#515154' : '#a3a3a3',
                              display: 'flex', alignItems: 'center', gap: '6px'
                            }}>
                              <span>{u.handle ? `@${u.handle}` : 'Member'}</span>
                              <span>&bull;</span>
                              <span>{u.online ? (u.watching ? `Watching ${u.watching}` : 'Online') : `Rank #${u.globalRank || 1}`}</span>
                            </div>
                          </div>
                        </div>

                        {!u.isMe && (
                          <button
                            type="button"
                            onClick={(e) => handleToggleFollow(u.id, !u.isFollowing, e)}
                            style={{
                              padding: '6px 11px', borderRadius: '9999px', fontSize: '11.5px', fontWeight: 600,
                              cursor: 'pointer', flexShrink: 0,
                              display: 'inline-flex', alignItems: 'center', gap: '4px',
                              background: u.isFollowing
                                ? (isLight ? 'rgba(158, 239, 229, 0.45)' : 'rgba(158, 239, 229, 0.2)')
                                : (isLight ? '#1D1D1F' : '#fafafa'),
                              color: u.isFollowing
                                ? (isLight ? '#1D1D1F' : '#9EEFE5')
                                : (isLight ? '#FFFFFF' : '#0a0a0a'),
                              border: u.isFollowing ? '1px solid rgba(255, 255, 255, 0.9)' : 'none'
                            }}
                          >
                            {u.isFollowing ? <Check size={12} strokeWidth={2} /> : <UserPlus size={12} strokeWidth={1.8} />}
                            <span>{u.isFollowing ? 'Added' : 'Add'}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ) : null}

          {/* Right: Selected Friend / My Profile & Posts */}
          {(selectedProfile || loadingProfile) && (
            <section style={{ ...glassCard, padding: '24px', gridColumn: tab === 'me' && searchResults === null ? '1 / -1' : undefined }}>
              {loadingProfile ? (
                <div style={{ padding: '40px', textAlign: 'center', fontSize: '13.5px', color: isLight ? '#515154' : '#a3a3a3' }}>
                  Loading profile...
                </div>
              ) : selectedProfile && (
                <>
                  {/* Profile Header */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
                      <AvatarBadge name={selectedProfile.name} avatar={selectedProfile.avatar} size={68} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 700, color: isLight ? '#1D1D1F' : '#fafafa' }}>
                            {selectedProfile.name}
                          </h2>
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', gap: '4px',
                            padding: '3px 9px', borderRadius: '9999px', fontSize: '11px', fontWeight: 600,
                            background: isLight ? 'rgba(242, 223, 186, 0.55)' : 'rgba(242, 223, 186, 0.2)',
                            color: isLight ? '#1D1D1F' : '#F2DFBA'
                          }}>
                            <Trophy size={11} strokeWidth={1.6} /> Global #{selectedProfile.globalRank}
                          </span>
                        </div>
                        <div style={{ fontSize: '13px', color: isLight ? '#515154' : '#a3a3a3', marginTop: '2px' }}>
                          {selectedProfile.handle ? `@${selectedProfile.handle}` : 'CYPR VIAM Member'}
                          {selectedProfile.favoriteGenre ? ` • Loves ${selectedProfile.favoriteGenre}` : ''}
                        </div>
                        {selectedProfile.bio && (
                          <p style={{ margin: '6px 0 0', fontSize: '13px', color: isLight ? '#515154' : '#d4d4d8', maxWidth: '480px' }}>
                            {selectedProfile.bio}
                          </p>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      {!selectedProfile.isMe && (
                        <>
                          <button
                            type="button"
                            disabled={followBusy}
                            onClick={() => handleToggleFollow(selectedProfile.id, !selectedProfile.isFollowing)}
                            style={{
                              padding: '9px 18px', borderRadius: '9999px', fontSize: '13px', fontWeight: 600,
                              cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px',
                              background: selectedProfile.isFollowing
                                ? (isLight ? 'rgba(158, 239, 229, 0.45)' : 'rgba(158, 239, 229, 0.2)')
                                : (isLight ? '#1D1D1F' : '#fafafa'),
                              color: selectedProfile.isFollowing
                                ? (isLight ? '#1D1D1F' : '#9EEFE5')
                                : (isLight ? '#FFFFFF' : '#0a0a0a'),
                              border: selectedProfile.isFollowing ? '1px solid #FFFFFF' : 'none'
                            }}
                          >
                            {selectedProfile.isFollowing ? <UserCheck size={15} /> : <UserPlus size={15} />}
                            <span>{selectedProfile.isFollowing ? 'Friends (Following)' : 'Add Friend'}</span>
                          </button>

                          {roomId && selectedProfile.handle && (
                            <button
                              type="button"
                              onClick={() => handleInviteToRoom(selectedProfile.handle)}
                              style={{
                                padding: '9px 15px', borderRadius: '9999px', fontSize: '12.5px', fontWeight: 600,
                                cursor: 'pointer',
                                background: isLight ? 'rgba(255, 255, 255, 0.8)' : 'rgba(255, 255, 255, 0.1)',
                                border: isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.18)',
                                color: isLight ? '#1D1D1F' : '#fafafa'
                              }}
                            >
                              Invite to room
                            </button>
                          )}
                        </>
                      )}
                      {tab !== 'me' && (
                        <button
                          type="button"
                          onClick={() => setSelectedProfile(null)}
                          style={{
                            padding: '8px 12px', borderRadius: '9999px', fontSize: '12px', fontWeight: 600,
                            cursor: 'pointer',
                            background: isLight ? 'rgba(255, 255, 255, 0.7)' : 'rgba(255, 255, 255, 0.08)',
                            border: isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.14)',
                            color: isLight ? '#515154' : '#a3a3a3',
                            display: 'inline-flex', alignItems: 'center', gap: '4px'
                          }}
                        >
                          <ArrowLeft size={13} /> Close
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 4-Stat Bento Row: Followers, Following, Posts, Global Ranking */}
                  <div className="friends-stats" style={{
                    display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '10px',
                    marginBottom: '22px'
                  }}>
                    {[
                      { label: 'Followers', value: selectedProfile.followersCount ?? 0 },
                      { label: 'Following', value: selectedProfile.followingCount ?? 0 },
                      { label: 'Posts', value: selectedProfile.postsCount ?? 0 },
                      { label: 'Global Rank', value: `#${selectedProfile.globalRank ?? 1}` }
                    ].map((stat) => (
                      <div key={stat.label} style={{
                        padding: '12px 14px', borderRadius: '16px', textAlign: 'center',
                        background: isLight ? 'rgba(255, 255, 255, 0.72)' : 'rgba(255, 255, 255, 0.06)',
                        border: isLight ? '1px solid rgba(255, 255, 255, 0.92)' : '1px solid rgba(255, 255, 255, 0.12)'
                      }}>
                        <div style={{ fontSize: '18px', fontWeight: 700, color: isLight ? '#1D1D1F' : '#fafafa' }}>
                          {stat.value}
                        </div>
                        <div style={{ fontSize: '11.5px', fontWeight: 500, color: isLight ? '#515154' : '#a3a3a3', marginTop: '2px' }}>
                          {stat.label}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Post Composer (on My Profile) */}
                  {selectedProfile.isMe && (
                    <form onSubmit={handleCreatePost} style={{
                      padding: '14px', borderRadius: '18px', marginBottom: '20px',
                      background: isLight ? 'rgba(255, 255, 255, 0.72)' : 'rgba(255, 255, 255, 0.06)',
                      border: isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.14)'
                    }}>
                      <textarea
                        rows={2}
                        value={postText}
                        onChange={(e) => setPostText(e.target.value)}
                        placeholder="Share a movie thought, review, or recommendation..."
                        style={{
                          width: '100%', boxSizing: 'border-box', border: 'none', outline: 'none', resize: 'none',
                          background: 'transparent', fontSize: '13.5px', color: isLight ? '#1D1D1F' : '#fafafa',
                          fontFamily: 'inherit', marginBottom: '10px'
                        }}
                      />
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <div style={{
                          display: 'flex', alignItems: 'center', gap: '6px',
                          padding: '6px 12px', borderRadius: '9999px',
                          background: isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.08)',
                          border: isLight ? '1px solid rgba(29,29,31,0.08)' : '1px solid rgba(255,255,255,0.12)'
                        }}>
                          <Film size={13} strokeWidth={1.6} color={isLight ? '#515154' : '#a3a3a3'} />
                          <input
                            type="text"
                            value={postMovieTag}
                            onChange={(e) => setPostMovieTag(e.target.value)}
                            placeholder="Tag movie (optional)"
                            style={{
                              border: 'none', outline: 'none', background: 'transparent',
                              fontSize: '12px', color: isLight ? '#1D1D1F' : '#fafafa', width: '150px'
                            }}
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={posting || !postText.trim()}
                          style={{
                            padding: '8px 18px', borderRadius: '9999px', fontSize: '12.5px', fontWeight: 600,
                            background: isLight ? '#1D1D1F' : '#fafafa',
                            color: isLight ? '#FFFFFF' : '#0a0a0a',
                            border: 'none', cursor: posting || !postText.trim() ? 'not-allowed' : 'pointer',
                            opacity: posting || !postText.trim() ? 0.5 : 1,
                            display: 'inline-flex', alignItems: 'center', gap: '6px'
                          }}
                        >
                          <Send size={13} />
                          <span>{posting ? 'Posting...' : 'Post'}</span>
                        </button>
                      </div>
                    </form>
                  )}

                  {/* User Posts List */}
                  <div>
                    <h3 style={{ margin: '0 0 12px', fontSize: '14.5px', fontWeight: 700, color: isLight ? '#1D1D1F' : '#fafafa' }}>
                      Posts ({selectedProfile.posts?.length || 0})
                    </h3>

                    {(!selectedProfile.posts || selectedProfile.posts.length === 0) ? (
                      <div style={{
                        padding: '28px 16px', borderRadius: '18px', textAlign: 'center',
                        background: isLight ? 'rgba(255, 255, 255, 0.5)' : 'rgba(255, 255, 255, 0.04)',
                        border: isLight ? '1px dashed rgba(29, 29, 31, 0.14)' : '1px dashed rgba(255, 255, 255, 0.14)',
                        fontSize: '13px', color: isLight ? '#515154' : '#a3a3a3'
                      }}>
                        {selectedProfile.isMe
                          ? 'You have not shared any posts yet. Write one above!'
                          : `${selectedProfile.name} has not shared any posts yet.`}
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {selectedProfile.posts.map((post) => (
                          <article key={post.id} style={{
                            padding: '15px 17px', borderRadius: '18px',
                            background: isLight ? 'rgba(255, 255, 255, 0.72)' : 'rgba(255, 255, 255, 0.06)',
                            border: isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.12)'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '8px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <AvatarBadge name={post.authorName} avatar={post.authorAvatar} size={30} />
                                <div>
                                  <div style={{ fontSize: '13px', fontWeight: 600, color: isLight ? '#1D1D1F' : '#fafafa' }}>
                                    {post.authorName}
                                  </div>
                                  <div style={{ fontSize: '11px', color: isLight ? '#515154' : '#a3a3a3' }}>
                                    {formatRelTime(post.createdAt)}
                                  </div>
                                </div>
                              </div>
                              {post.movieTag && (
                                <span style={{
                                  display: 'inline-flex', alignItems: 'center', gap: '4px',
                                  padding: '3px 10px', borderRadius: '9999px', fontSize: '11px', fontWeight: 600,
                                  background: isLight ? 'rgba(158, 239, 229, 0.35)' : 'rgba(158, 239, 229, 0.16)',
                                  color: isLight ? '#1D1D1F' : '#9EEFE5'
                                }}>
                                  <Film size={11} /> {post.movieTag}
                                </span>
                              )}
                            </div>
                            <p style={{ margin: '0 0 10px', fontSize: '13.5px', lineHeight: 1.5, color: isLight ? '#1D1D1F' : '#e4e4e7', whiteSpace: 'pre-wrap' }}>
                              {post.text}
                            </p>
                            <button
                              type="button"
                              onClick={() => handleLikePost(post.id)}
                              style={{
                                display: 'inline-flex', alignItems: 'center', gap: '5px',
                                padding: '5px 11px', borderRadius: '9999px', fontSize: '12px', fontWeight: 600,
                                cursor: 'pointer',
                                background: post.likedByMe
                                  ? 'rgba(232, 199, 202, 0.5)'
                                  : (isLight ? 'rgba(255, 255, 255, 0.8)' : 'rgba(255, 255, 255, 0.08)'),
                                border: isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.12)',
                                color: post.likedByMe ? '#9E4747' : (isLight ? '#515154' : '#a3a3a3')
                              }}
                            >
                              <Heart size={13} fill={post.likedByMe ? '#9E4747' : 'none'} />
                              <span>{post.likesCount || 0}</span>
                            </button>
                          </article>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </section>
          )}
          {!selectedProfile && !loadingProfile && tab !== 'me' && !overviewError && (
            <section className="friends-feed" style={glassCard} aria-labelledby="friends-feed-title">
              <h2 id="friends-feed-title">Following feed</h2>
              {feed.map(post => (
                <article key={post.id}>
                  <header>
                    <button type="button" onClick={() => openUserProfile(post.userId)}>
                      <AvatarBadge name={post.authorName} avatar={post.authorAvatar} size={36}/>
                      <strong>{post.authorName}</strong>
                    </button>
                    <time dateTime={new Date(post.createdAt).toISOString()}>{formatRelTime(post.createdAt)}</time>
                  </header>
                  <p>{post.text}</p>
                  {post.movieTag && <small>{post.movieTag}</small>}
                </article>
              ))}
              {loadingList && !feed.length && <p role="status">Loading posts…</p>}
              {!loadingList && !feed.length && <p>Follow someone or share a post to see it here.</p>}
            </section>
          )}
        </div>
      </main>

      <Footer onNavigate={onNavigate} />

      {statusNotice && (
        <div
          role="status"
          style={{
            position: 'fixed', bottom: '24px', left: '50%', transform: 'translateX(-50%)',
            padding: '10px 18px', borderRadius: '9999px', zIndex: 1000,
            background: isLight ? 'rgba(255, 255, 255, 0.92)' : 'rgba(20, 20, 22, 0.92)',
            border: isLight ? '1px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.16)',
            boxShadow: '0 10px 30px rgba(29, 29, 31, 0.12)',
            fontSize: '12.5px', fontWeight: 600, color: isLight ? '#1D1D1F' : '#fafafa'
          }}
        >
          {statusNotice}
        </div>
      )}
    </div>
  );
}
