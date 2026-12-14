import React, { useState, useEffect, useRef } from 'react';
import {
  Search, Film, Video, Globe, HardDrive, X, Play, Star, Clock,
  Sparkles, ExternalLink, RefreshCw, Zap, Tag, ThumbsUp, Check, Sliders, Tv, AlertCircle, Plus, MessageSquare
} from 'lucide-react';
import { CURATED_COUPLE_PICKS, HDHUB4U_TOP_PICKS, detectSourceType, extractYouTubeId } from '../utils/movieSources';
import { SERVER_URL } from '../utils/apiUrl';
import { getT } from '../utils/themeTokens';
import { startLocalStream, getRoomUpload, getActiveStream } from '../utils/localStreamer';

const FEATURED_CINEMA_MOVIES = [
  {
    id: 1,
    title: 'Cosmos & Oceans (4K Ultra HD)',
    year: '2024',
    duration: '1h 42m',
    synopsis: 'Journey across deep ocean currents and distant starfields in crisp 4K clarity.',
    poster: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop&q=80',
    rating: '9.0',
    genre: 'Documentary • 4K Cinema',
    type: 'direct',
    url: 'https://vjs.zencdn.net/v/oceans.mp4',
    servers: [
      { name: 'FastCDN Edge (Direct)', url: 'https://vjs.zencdn.net/v/oceans.mp4', sourceType: 'direct' },
      { name: 'Server 2 (Secure Proxy)', url: '/api/stream/proxy?url=https%3A%2F%2Fvjs.zencdn.net%2Fv%2Foceans.mp4', sourceType: 'direct' }
    ]
  },
  {
    id: 2,
    title: 'Sintel (Fantasy Drama 4K)',
    year: '2023',
    duration: '15m',
    synopsis: 'A lone wanderer crosses frozen ridges in search of her lost dragon companion.',
    poster: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=800&auto=format&fit=crop&q=80',
    rating: '8.6',
    genre: 'Romance • Fantasy',
    type: 'direct',
    url: 'https://media.w3.org/2010/05/sintel/trailer.mp4',
    servers: [
      { name: 'W3C Primary CDN', url: 'https://media.w3.org/2010/05/sintel/trailer.mp4', sourceType: 'direct' },
      { name: 'Server 2 (Secure Proxy)', url: '/api/stream/proxy?url=https%3A%2F%2Fmedia.w3.org%2F2010%2F05%2Fsintel%2Ftrailer.mp4', sourceType: 'direct' }
    ]
  },
  {
    id: 3,
    title: 'Big Buck Bunny (HLS Adaptive 4K 60FPS)',
    year: '2024',
    duration: '10m',
    synopsis: 'Adaptive 60FPS open-cinema showcase streamed live over low-latency HLS.',
    poster: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?w=800&auto=format&fit=crop&q=80',
    rating: '8.9',
    genre: 'Animation • HLS Ultra HD',
    type: 'hls',
    url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    servers: [
      { name: 'Mux HLS Master', url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', sourceType: 'hls' },
      { name: 'Server 2 (Secure Proxy)', url: '/api/stream/proxy?url=https%3A%2F%2Ftest-streams.mux.dev%2Fx36xhzz%2Fx36xhzz.m3u8', sourceType: 'hls' }
    ]
  },
  {
    id: 4,
    title: 'Jailer',
    year: '2023',
    poster: 'https://image.tmdb.org/t/p/w500/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg',
    rating: '8.4',
    genre: 'Action • Thriller',
    type: 'embed',
    url: 'https://vidsrc.to/embed/movie/937020',
    servers: [
      { name: 'VidSrc Primary', url: 'https://vidsrc.to/embed/movie/937020', sourceType: 'embed' },
      { name: 'VidLink Mirror', url: 'https://vidlink.pro/movie/937020', sourceType: 'embed' },
      { name: 'Embed.su Mirror', url: 'https://embed.su/embed/movie/937020', sourceType: 'embed' },
      { name: 'SuperEmbed Server', url: 'https://multiembed.mov/?video_id=937020&tmdb=1', sourceType: 'embed' }
    ]
  },
  {
    id: 5,
    title: 'Interstellar (4K Cinematic)',
    year: '2014',
    duration: '2h 49m',
    synopsis: 'A team of explorers travel through a wormhole in space in an attempt to ensure humanity\'s survival.',
    backdrop: 'https://image.tmdb.org/t/p/w1280/xJHokMbljvjADYdit5fK5VQsXEG.jpg',
    poster: 'https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg',
    rating: '8.7',
    genre: 'Sci-Fi • Adventure',
    type: 'youtube',
    url: 'https://www.youtube.com/watch?v=zSWdZVtXT7E',
    servers: [
      { name: 'YouTube 4K Main', url: 'https://www.youtube.com/watch?v=zSWdZVtXT7E', sourceType: 'youtube' }
    ]
  },
  {
    id: 6,
    title: 'Inception (IMAX 4K Cinematic)',
    year: '2010',
    poster: 'https://image.tmdb.org/t/p/w500/edv5CZvWj09upOsy2Y6IwDhK8bt.jpg',
    rating: '8.8',
    genre: 'Sci-Fi • Action',
    type: 'youtube',
    url: 'https://www.youtube.com/watch?v=YoHD9XEInc0',
    servers: [
      { name: 'YouTube 4K Main', url: 'https://www.youtube.com/watch?v=YoHD9XEInc0', sourceType: 'youtube' }
    ]
  },
  {
    id: 7,
    title: 'Lofi Chill Beats - Ambient Piano',
    year: '2026',
    poster: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800&auto=format&fit=crop&q=80',
    rating: '9.4',
    genre: 'Co-Watch • Music',
    type: 'youtube',
    url: 'https://www.youtube.com/watch?v=5qap5aO4i9A',
    servers: [
      { name: 'Live Stream 24/7', url: 'https://www.youtube.com/watch?v=5qap5aO4i9A', sourceType: 'youtube' }
    ]
  },
  {
    id: 8,
    title: 'Leo (Action Blockbuster Multi-Server)',
    year: '2023',
    poster: 'https://image.tmdb.org/t/p/w500/6izwz7rsy95ARzTR3poZ8H6c5pp.jpg',
    rating: '8.5',
    genre: 'Action • Multi-Server',
    type: 'embed',
    url: 'https://vidsrc.to/embed/movie/949423',
    servers: [
      { name: 'VidSrc Primary', url: 'https://vidsrc.to/embed/movie/949423', sourceType: 'embed' },
      { name: 'VidLink Mirror', url: 'https://vidlink.pro/movie/949423', sourceType: 'embed' },
      { name: 'Embed.su Mirror', url: 'https://embed.su/embed/movie/949423', sourceType: 'embed' },
      { name: 'SuperEmbed Server', url: 'https://multiembed.mov/?video_id=949423&tmdb=1', sourceType: 'embed' }
    ]
  }
];

const POPULAR_POSTERS = {
  'interstellar': 'https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg',
  'inception': 'https://image.tmdb.org/t/p/w500/edv5CZvWj09upOsy2Y6IwDhK8bt.jpg',
  'your name': 'https://image.tmdb.org/t/p/w500/vfJFJPepRKapMd5G2ro7klIRysq.jpg',
  'dune: part two': 'https://image.tmdb.org/t/p/w500/6izwz7rsy95ARzTR3poZ8H6c5pp.jpg',
  'dune 2': 'https://image.tmdb.org/t/p/w500/6izwz7rsy95ARzTR3poZ8H6c5pp.jpg',
  'spirited away': 'https://image.tmdb.org/t/p/w500/39wmItIWsg5sZMyRUHLkWBcuVCM.jpg',
  'oppenheimer': 'https://image.tmdb.org/t/p/w500/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg',
  'about time': 'https://image.tmdb.org/t/p/w500/i0OG1W1z91L3b0L1sJ1v5884BfG.jpg',
  'la la land': 'https://image.tmdb.org/t/p/w500/uDO8zWDhfWwoYbOo4f6TVflBncP.jpg',
  'a quiet place': 'https://image.tmdb.org/t/p/w500/nAU74GmpUk7t5iklEp3bufwDq4n.jpg',
  'the dark knight': 'https://image.tmdb.org/t/p/w500/qJ2tW6WMUDux911r6m7haRef0WH.jpg',
  'avengers: endgame': 'https://image.tmdb.org/t/p/w500/or06FN3Dka5tukK1e9sl16pB3iy.jpg',
  'across the spider-verse': 'https://image.tmdb.org/t/p/w500/8Vt6mWEReuy4Of61Lnj5Xj704m8.jpg',
  'steins;gate': 'https://image.tmdb.org/t/p/w500/5T1bJbOa517z4p6zPqW5536585.jpg',
  'the midnight sky': 'https://image.tmdb.org/t/p/w500/5Dhnssi0z9bW0Vqf8hXkIeU4N2j.jpg',
  'summer wars': 'https://image.tmdb.org/t/p/w500/8d8w0p6ZqgG7f6zO7Vv436p4J5g.jpg'
};

const cleanTitleText = (title) => {
  if (!title) return '';
  return String(title)
    .replace(/&#8217;|&#039;|&rsquo;|&lsquo;/g, "'")
    .replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#8211;|&ndash;/g, '-')
    .replace(/&#8212;|&mdash;/g, '--')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
};

export default function SourcePicker({
  isOpen,
  onClose,
  onSelectMedia,
  accountId,
  initialQuery = '',
  theme,
  roomId,
  inline = false,
  currentlyPlaying = null,
  onToggleChat,
  showChatSidebar = false,
  unreadChatCount = 0
}) {
  const currentTheme = theme || (typeof document !== 'undefined' && (document.body.classList.contains('light-theme') || localStorage.getItem('cypr_theme') === 'light') ? 'light' : 'dark');
  const T = getT(currentTheme);

  const [activeTab, setActiveTab] = useState('search'); // 'search' | 'ai' | 'local' | 'custom'
  const [activeCategory, setActiveCategory] = useState('all'); // 'all' | 'neural' | 'hdhub4u' | 'vibes'
  const [heroIndex, setHeroIndex] = useState(4); // Default hero: Interstellar
  const [heroPaused, setHeroPaused] = useState(false);

  useEffect(() => {
    if (heroPaused || activeTab !== 'search' || !['all', 'vibes'].includes(activeCategory)) return undefined;
    const timer = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % FEATURED_CINEMA_MOVIES.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [heroPaused, activeTab, activeCategory]);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState({ movies: [], youtube: [] });
  const [hdhubResults, setHdhubResults] = useState([]);
  const [hdhubLiveHost, setHdhubLiveHost] = useState('');
  const [isHdhubLoading, setIsHdhubLoading] = useState(false);
  const [animeResults, setAnimeResults] = useState([]);
  const [isAnimeLoading, setIsAnimeLoading] = useState(false);
  const [resolvingMovieId, setResolvingMovieId] = useState(null);
  const [customUrl, setCustomUrl] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [localFileName, setLocalFileName] = useState('');
  const [confirmUploadOpen, setConfirmUploadOpen] = useState(false);
  const [dockUpload, setDockUpload] = useState(null); // { status: 'uploading' | 'ready', percent: number, fileName: string, streamInstance: object, mediaPayload: object }
  const dockFileInputRef = useRef(null);
  const observeUpload = tx => {
    const streamInstance = {
      streamId: tx.streamId, fileSize: tx.fileSize, mimeType: tx.mimeType, cancel: () => tx.abort()
    };
    const update = progress => setDockUpload({
      status: progress?.error ? 'error' : progress?.isComplete ? 'ready' : 'uploading',
      playable: progress?.isReady, percent: progress?.percent || 0, fileName: tx.fileName,
      streamInstance, streamUrl: tx.streamUrl, error: progress?.error,
      code: progress?.code, resetAt: progress?.resetAt
    });
    update(tx.progress);
    tx.onProgress = update;
  };

  useEffect(() => {
    const tx = getRoomUpload(roomId, accountId);
    if (tx) observeUpload(tx);
    return () => {
      const current = getRoomUpload(roomId, accountId);
      if (current) current.onProgress = null;
    };
  }, [roomId, accountId]);

  // AI Recommendation & Watch History state
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiRecommendations, setAiRecommendations] = useState([]);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiChatMode, setAiChatMode] = useState(false);
  const [aiChatMessages, setAiChatMessages] = useState([]); // [{ role: 'user' | 'ai', text: string, movie?: object }]
  const aiChatEndRef = useRef(null);
  const [watchHistory, setWatchHistory] = useState([]);
  const [selectedPreferences, setSelectedPreferences] = useState([]);

  useEffect(() => {
    if (aiChatMode) aiChatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [aiChatMessages, aiChatMode]);

  // Load Watch History on modal open
  useEffect(() => {
    if (isOpen) {
      try {
        const storedShows = localStorage.getItem('cypr_show_history');
        if (storedShows) {
          const parsed = JSON.parse(storedShows);
          if (Array.isArray(parsed)) {
            setWatchHistory(parsed);
          }
        }
      } catch (err) {
        console.warn('[Watch History Load Error]', err);
      }
    }
  }, [isOpen]);

  const searchRequest = useRef(null);
  const searchTimer = useRef(null);
  const [searchError, setSearchError] = useState('');
  const isLinkQuery = (q) => {
    const t = (q || '').trim();
    return /^https?:\/\/\S+/i.test(t) || /^(www\.)?(youtube\.com|youtu\.be)\/\S+/i.test(t);
  };

  const isSceneOrChatQuery = (q) => {
    const t = (q || '').trim().toLowerCase();
    if (!t || isLinkQuery(t)) return false;
    const words = t.split(/\s+/).filter(Boolean);
    if (words.length >= 4) return true;
    return /\b(hero|movie where|suggest|recommend|plot|scene|story|ending|mood|like|best|romantic|comedy|thriller|horror|sci-fi|similar|about)\b/i.test(t) || t.endsWith('?');
  };

  const handleSendAiSceneQuery = async (rawQuery) => {
    const q = (rawQuery || '').trim();
    if (!q) return;
    setAiChatMode(true);
    setActiveTab('search');
    setSearchQuery('');
    setAiChatMessages((prev) => [...prev, { role: 'user', text: q }]);
    setIsAiLoading(true);
    try {
      const res = await fetch(`${SERVER_URL}/api/ai/recommend`, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + (sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token') || ''), 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, history: watchHistory, preferences: selectedPreferences })
      });
      const data = await res.json();
      const recs = Array.isArray(data?.recommendations) ? data.recommendations : [];
      const top = recs[0] || FEATURED_CINEMA_MOVIES[4];
      setAiChatMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          text: top?.whyWatch || `Here is a curated match for "${q}" ready to stream in sync.`,
          movie: top
        }
      ]);
    } catch {
      const fallback = FEATURED_CINEMA_MOVIES[4];
      setAiChatMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          text: `Here is a great match for "${q}" you can launch right away.`,
          movie: fallback
        }
      ]);
    } finally {
      setIsAiLoading(false);
    }
  };

  useEffect(() => {
    setSearchError('');
    setSearchResults({ movies: [], youtube: [] });
    const trimmed = searchQuery.trim();
    const shouldSearch = isOpen && activeTab === 'search' && !aiChatMode && !isLinkQuery(trimmed) && !isSceneOrChatQuery(trimmed) && Boolean(trimmed);
    setIsSearching(Boolean(shouldSearch));
    if (shouldSearch) searchTimer.current = setTimeout(() => performSearch(searchQuery), 350);
    return () => {
      clearTimeout(searchTimer.current);
      searchRequest.current?.abort();
    };
  }, [searchQuery, activeCategory, activeTab, isOpen, aiChatMode]);

  // Helper to record selected media in watch history
  const saveToWatchHistory = (media) => {
    try {
      const existing = JSON.parse(localStorage.getItem('cypr_show_history') || '[]');
      const newEntry = {
        title: media.title,
        sourceType: media.sourceType || 'embed',
        url: media.url,
        watchedAt: Date.now(),
        category: media.category || 'Cinema'
      };
      const updated = [newEntry, ...existing.filter((item) => item.title !== media.title)].slice(0, 20);
      localStorage.setItem('cypr_show_history', JSON.stringify(updated));
      setWatchHistory(updated);
    } catch (err) {
      console.warn('[Save Watch History Error]', err);
    }
  };

  const fetchAiRecommendations = async (promptQuery, prefsOverride) => {
    setIsAiLoading(true);
    try {
      const prefs = prefsOverride !== undefined ? prefsOverride : selectedPreferences;
      const res = await fetch(`${SERVER_URL}/api/ai/recommend`, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + (sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token') || ''), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: promptQuery || aiPrompt || '',
          history: watchHistory,
          preferences: prefs
        })
      });
      const data = await res.json();
      if (data.recommendations && Array.isArray(data.recommendations)) {
        setAiRecommendations(data.recommendations);
      }
    } catch (err) {
      console.error('[AI Recommendation Error]', err);
    } finally {
      setIsAiLoading(false);
    }
  };

  const toggleGenrePreference = (genre) => {
    let updated;
    if (selectedPreferences.includes(genre)) {
      updated = selectedPreferences.filter((g) => g !== genre);
    } else {
      updated = [...selectedPreferences, genre];
    }
    setSelectedPreferences(updated);
    fetchAiRecommendations(aiPrompt, updated);
  };

  const handleSelectAiMovie = (movie) => {
    saveToWatchHistory({ title: movie.title, sourceType: 'embed', category: movie.genre || 'AI Recommended' });
    const query = movie.title;
    setSearchQuery(query);
    setActiveTab('search');
  };

  // Auto-search if initialQuery passed (e.g. from Voice Assistant)
  useEffect(() => {
    if (initialQuery) {
      setSearchQuery(initialQuery);
    }
  }, [initialQuery]);

  // Close modal on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const performSearch = async (query) => {
    clearTimeout(searchTimer.current);
    searchRequest.current?.abort();
    const providers = { hdhub4u: 'hdhub4u', watchanimeworld: 'watchanimeworld', neural: 'neural' };
    const source = providers[activeCategory] || 'all';
    if (!query.trim() && !['hdhub4u', 'watchanimeworld'].includes(source)) return;
    const request = new AbortController();
    searchRequest.current = request;
    setIsSearching(true);
    setSearchError('');
    try {
      const response = await fetch(SERVER_URL + '/api/search/' + source + '?q=' + encodeURIComponent(query.trim()), { signal: request.signal, headers: { Authorization: 'Bearer ' + (sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token') || '') } });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (request.signal.aborted) return;
      if (source === 'hdhub4u') {
        setHdhubResults(data.movies || []);
        setHdhubLiveHost(data.liveHost || '');
      } else if (source === 'watchanimeworld') setAnimeResults(data.anime || []);
      else setSearchResults({ movies: data.movies || [], youtube: data.youtube || [] });
    } catch {
      if (!request.signal.aborted) setSearchError('Search is unavailable. Try again or choose a different source.');
    } finally {
      if (!request.signal.aborted) setIsSearching(false);
    }
  };

  const handleSelectAnimeMovie = async (anime) => {
    saveToWatchHistory({ title: anime.title, sourceType: 'embed', category: 'WatchAnimeWorld' });
    setResolvingMovieId(anime.url || anime.id || anime.title);

    try {
      const res = await fetch(`${SERVER_URL}/api/search/watchanimeworld/resolve?url=${encodeURIComponent(anime.url || '')}&title=${encodeURIComponent(anime.title || '')}`);
      const data = await res.json();

      if (data && data.servers && data.servers.length > 0) {
        onSelectMedia({
          sourceType: data.sourceType || data.servers[0].sourceType || detectSourceType(data.activeUrl || data.url || data.servers[0].url),
          url: data.activeUrl || data.url || data.servers[0].url,
          title: data.title || anime.title,
          servers: data.servers,
          localBlobUrl: null,
          isLocalSharedStream: false,
          streamId: null
        });
        onClose();
      } else setSearchError('No playable source is available for this title. Choose another movie.');
    } catch {
      setSearchError('Could not load this title. Try again.');
    } finally {
      setResolvingMovieId(null);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    performSearch(searchQuery);
  };

  const handleSelectSearchResult = async (item) => {
    saveToWatchHistory(item);

    // 1. Direct streams (.mp4, .m3u8) -> OUR NATIVE PLAYER!
    if (item.type === 'direct' || item.url?.includes('.mp4') || item.url?.includes('.m3u8')) {
      onSelectMedia({
        sourceType: item.url?.includes('.m3u8') ? 'hls' : 'direct',
        url: item.url,
        title: item.title + (item.year ? ` (${item.year})` : ''),
        servers: item.servers || [{ name: '🔥 Native Stream (Direct)', url: item.url, sourceType: 'direct' }],
        localBlobUrl: null,
        isLocalSharedStream: false,
        streamId: null
      });
      onClose();
      return;
    }

    // 2. HDHub4u post or streaming link -> Auto-resolve directly to player
    if (item.isHdhubLive || item.url?.includes('hdhub4u') || item.url?.includes('hdstream4u') || item.url?.includes('vidhide')) {
      handleSelectHdhubMovie(item);
      return;
    }

    // 2b. WatchAnimeWorld post or anime item -> Auto-resolve deep stream iframe
    if (item.source === 'watchanimeworld' || item.url?.includes('watchanimeworld')) {
      handleSelectAnimeMovie(item);
      return;
    }

    // 3. YouTube video -> YouTube API in stage
    if (item.type === 'youtube' || extractYouTubeId(item.url)) {
      onSelectMedia({
        sourceType: 'youtube',
        url: item.url,
        title: item.title + (item.year ? ` (${item.year})` : ''),
        servers: [{ name: '▶️ YouTube Stream', url: item.url, sourceType: 'youtube' }],
        localBlobUrl: null,
        isLocalSharedStream: false,
        streamId: null
      });
      onClose();
      return;
    }

    // 4. Auto-resolve external embed movie
    setResolvingMovieId(item.id || item.url);
    try {
      const res = await fetch(`${SERVER_URL}/api/search/hdhub4u/resolve?title=${encodeURIComponent(item.title)}`);
      let data = null;
      try { data = await res.json(); } catch (e) {}
      if (data && data.servers && data.servers.length > 0) {
        onSelectMedia({
          sourceType: data.sourceType || (data.activeUrl?.includes('.m3u8') ? 'hls' : (detectSourceType(data.activeUrl) === 'youtube' ? 'youtube' : 'embed')),
          url: data.activeUrl,
          title: item.title + (data.isSeries ? ` - S${data.season} E${data.episode}` : (item.year ? ` (${item.year})` : '')),
          servers: data.servers,
          subtitlesUrl: data.subtitlesUrl,
          localBlobUrl: null,
          isLocalSharedStream: false,
          streamId: null
        });
        onClose();
        return;
      }
    } catch (e) {
      console.warn('Auto-resolve note:', e);
    } finally {
      setResolvingMovieId(null);
    }

    onSelectMedia({
      sourceType: item.type || detectSourceType(item.url),
      url: item.url,
      title: item.title + (item.year ? ` (${item.year})` : ''),
      servers: item.servers || [],
      localBlobUrl: null,
      isLocalSharedStream: false,
      streamId: null
    });
    onClose();
  };

  const handleSelectHdhubMovie = async (m) => {
    saveToWatchHistory({ title: m.title, sourceType: 'hdhub4u', url: m.url });
    setResolvingMovieId(m.url);
    try {
      const res = await fetch(`${SERVER_URL}/api/search/hdhub4u/resolve?url=${encodeURIComponent(m.url)}`);
      let data = null;
      try { data = await res.json(); } catch (e) {}
      if (data && data.servers && data.servers.length > 0) {
        onSelectMedia({
          sourceType: data.sourceType || (data.activeUrl?.includes('.m3u8') ? 'hls' : (detectSourceType(data.activeUrl) === 'youtube' ? 'youtube' : 'embed')),
          url: data.activeUrl,
          title: m.title + (data.isSeries ? ` - S${data.season} E${data.episode}` : (m.year ? ` (${m.year})` : '')),
          isSeries: data.isSeries,
          season: data.season || 1,
          episode: data.episode || 1,
          totalEpisodes: data.totalEpisodes || 10,
          imdbId: data.imdbId,
          pageUrl: m.url,
          servers: data.servers,
          subtitlesUrl: data.subtitlesUrl,
          localBlobUrl: null,
          isLocalSharedStream: false,
          streamId: null
        });
        onClose();
        return;
      }
    } catch (err) {
      console.error('[Failed to resolve HDHub4u stream]', err);
    } finally {
      setResolvingMovieId(null);
    }

    // Fallback if direct extraction fails: search TMDB to get universal stream servers
    try {
      const cleanT = (m.title || '').replace(/\b(download|watch|online|free|full|movie|hindi|dubbed|480p|720p|1080p|2160p|4k|hdr|web dl|webrip|bluray|esub|hevc)\b/gi, '').trim();
      const tmdbRes = await fetch(`${SERVER_URL}/api/search/movies?q=${encodeURIComponent(cleanT || m.title)}`);
      const tmdbData = await tmdbRes.json();
      if (tmdbData.results && tmdbData.results.length > 0) {
        const top = tmdbData.results[0];
        onSelectMedia({
          sourceType: 'embed',
          url: top.url,
          title: top.title + (top.year ? ` (${top.year})` : ''),
          servers: top.servers || [],
          localBlobUrl: null,
          isLocalSharedStream: false,
          streamId: null
        });
        onClose();
        return;
      }
    } catch (e) {
      console.warn('[TMDB fallback error]', e);
    }

    setSearchError('No playable source is available for this title. Choose another movie.');
  };

  const handleCustomUrlSubmit = (event) => {
    event.preventDefault();
    handleDirectLinkPlay(customUrl, customTitle.trim() || 'Custom stream');
  };

  const handleDirectLinkPlay = (value, title = 'Shared video') => {
    const url = value.trim();
    if (!url) return;
    saveToWatchHistory({ title, url, sourceType: 'custom' });
    if (url.includes('hdhub4u') || url.includes('hdstream4u') || url.includes('vidhide') || url.includes('streamhide')) {
      handleSelectHdhubMovie({ url, title });
      return;
    }
    const detectedType = detectSourceType(url);
    onSelectMedia({
      sourceType: detectedType,
      url,
      title,
      localBlobUrl: null,
      isLocalSharedStream: false,
      streamId: null
    });
    onClose();
  };

  const [codecWarning, setCodecWarning] = useState(null);

  const proceedWithLocalStream = (file) => {
    setCodecWarning(null);
    const { streamId } = startLocalStream(file, roomId, null, accountId);
    observeUpload(getActiveStream(streamId));
    setLocalFileName(file.name);
  };

  const startDockUpload = (file) => {
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const isUnsupported = lowerName.endsWith('.mkv') || lowerName.endsWith('.avi') || lowerName.endsWith('.wmv') || lowerName.includes('x265') || lowerName.includes('hevc');

    if (isUnsupported) {
      setCodecWarning({
        fileName: file.name,
        file
      });
      return;
    }

    proceedWithLocalStream(file);
  };

  const handleLocalFileChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    startDockUpload(file);
  };

  const handleDockCancelUpload = () => {
    dockUpload.streamInstance.cancel();
    setDockUpload(null);
    setLocalFileName('');
  };

  const handleDockPlayUploaded = async () => {
    const { streamInstance, streamUrl, fileName } = dockUpload;
    const accepted = await onSelectMedia({ sourceType: 'local', url: streamUrl,
      isLocalSharedStream: true, streamId: streamInstance.streamId, title: fileName,
      fileSize: streamInstance.fileSize, mimeType: streamInstance.mimeType });
    if (accepted === false) return;
    const tx = getActiveStream(streamInstance.streamId);
    if (tx) { tx.shared = true; tx.onProgress = null; }
    saveToWatchHistory({ title: fileName, sourceType: 'local' });
    setDockUpload(null);
    onClose();
  };

  if (!isOpen && !inline) return null;

  const content = (
    <div
      className={`source-picker-content ${inline ? 'source-picker-inline mobile-discovery-shell' : 'modal-content source-picker-modal'}`}
      style={inline ? {
        width: '100%',
        maxWidth: '100%',
        margin: 0,
        minHeight: '100%',
        display: 'flex',
        flexDirection: 'column',
        cursor: 'default',
        background: 'transparent',
        border: 'none',
        padding: 0,
        position: 'relative',
        boxSizing: 'border-box'
      } : {
        maxWidth: '740px',
        width: '95%',
        maxHeight: '88vh',
        display: 'flex',
        flexDirection: 'column',
        cursor: 'default',
        background: T.isLight ? 'rgba(255, 255, 255, 0.75)' : 'var(--card)',
        border: T.isLight ? '1px solid rgba(255, 255, 255, 0.80)' : '1px solid var(--line)',
        borderRadius: '24px',
        backdropFilter: 'blur(24px) saturate(180%)',
        WebkitBackdropFilter: 'blur(24px) saturate(180%)',
        boxShadow: T.isLight ? '0 16px 44px rgba(29, 29, 31, 0.08)' : 'none',
        padding: '24px',
        position: 'relative'
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Floating Top Overlay Controls (✦ Featured Movies & ▷ Back to player / ✕ Back to Featured) */}
      <div className="seamless-hero-overlay-top">
        <button
          type="button"
          className="seamless-overlay-pill"
          onClick={() => {
            setAiChatMode(false);
            setActiveTab('search');
            setSearchQuery('');
            setSearchError('');
            setSearchResults({ movies: [], youtube: [] });
          }}
        >
          <Sparkles size={14} strokeWidth={1.5} />
          <span>Featured Movies</span>
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {(aiChatMode || activeTab !== 'search' || (searchQuery.trim() && !isLinkQuery(searchQuery)) || searchError) && (
            <button
              type="button"
              className="seamless-overlay-pill"
              onClick={() => {
                setAiChatMode(false);
                setActiveTab('search');
                setSearchQuery('');
                setSearchError('');
                setSearchResults({ movies: [], youtube: [] });
              }}
            >
              <X size={14} strokeWidth={1.5} />
              <span>Back to Featured</span>
            </button>
          )}
          {inline && currentlyPlaying?.url && (
            <button type="button" className="seamless-overlay-pill" onClick={onClose}>
              <Play size={13} strokeWidth={1.5} />
              <span>{typeof window !== 'undefined' && window.innerWidth <= 768 ? 'Player' : 'Back to player'}</span>
            </button>
          )}
          {inline && onToggleChat && (
            <button
              type="button"
              className="seamless-overlay-pill"
              onClick={onToggleChat}
              aria-pressed={showChatSidebar}
              title={showChatSidebar ? 'Hide Live Chat' : 'Open Live Chat'}
            >
              <span style={{
                width: 7, height: 7, borderRadius: '50%',
                background: showChatSidebar ? '#9EEFE5' : 'rgba(29, 29, 31, 0.25)',
                border: '1px solid rgba(29, 29, 31, 0.14)',
                flexShrink: 0
              }} />
              <MessageSquare size={13} strokeWidth={1.5} />
              <span>{unreadChatCount > 0 && !showChatSidebar ? `Chat (${unreadChatCount})` : 'Chat'}</span>
            </button>
          )}
          {!inline && (
            <button type="button" className="viam-pill-icon-btn" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onClose(); }} title="Close (Esc)">
              <X size={16} strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>

        {/* TAB 1: DUAL-MODE STAGE (TITLE SPOTLIGHT <-> GROQ NEURAL AI CHAT) */}
        {activeTab === 'search' && (
          <div className="viam-stage-tab" style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>

            {/* Results Container */}
            <div className="viam-stage-scroll" style={{ flex: 1, overflowY: 'auto', paddingRight: '4px', display: 'flex', flexDirection: 'column', gap: '16px', minHeight: 0 }}>

              {/* Searching Indicator */}
              {isSearching && (
                <div style={{ textAlign: 'center', padding: '36px 16px', color: 'var(--fg)' }}>
                  <RefreshCw size={26} className="spinning" style={{ margin: '0 auto 10px' }} />
                  <p style={{ fontSize: '14px', fontWeight: '700', color: T.isLight ? '#1a1208' : '#f4f4f5', margin: 0 }}>
                    Searching for "{searchQuery}"...
                  </p>
                  <p style={{ fontSize: '11.5px', color: T.isLight ? '#78716c' : '#a1a1aa', marginTop: '4px' }}>
                    Scanning cinema databases, 4K streams & direct sources
                  </p>
                </div>
              )}

              {/* WatchAnimeWorld Category View */}
              {!isSearching && activeCategory === 'watchanimeworld' && (
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: T.isLight ? 'rgba(219, 39, 119, 0.06)' : 'rgba(236, 72, 153, 0.06)',
                      border: T.isLight ? '1px solid rgba(219, 39, 119, 0.2)' : '1px solid rgba(236, 72, 153, 0.2)',
                      borderRadius: '12px',
                      padding: '10px 14px',
                      marginBottom: '14px'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span className="online-dot" style={{ background: '#ec4899' }} />
                        <span style={{ fontSize: '12px', fontWeight: '700', color: T.isLight ? '#9d174d' : '#fbcfe8' }}>
                          🌸 Live WatchAnimeWorld Catalog
                        </span>
                      </div>
                      <p style={{ fontSize: '11px', color: T.isLight ? '#78716c' : '#a1a1aa', marginTop: '2px' }}>
                        {isAnimeLoading ? 'Searching live anime & movies...' : `Found ${animeResults.length} anime streams`}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => performSearch(searchQuery)}
                      style={{
                        padding: '6px 10px',
                        fontSize: '11px',
                        background: T.isLight ? '#ffffff' : 'rgba(255,255,255,0.06)',
                        border: T.isLight ? '1px solid rgba(0,0,0,0.1)' : '1px solid rgba(255,255,255,0.1)',
                        color: T.isLight ? '#1a1208' : '#f4f4f5',
                        borderRadius: '8px',
                        cursor: 'pointer'
                      }}
                      title="Refresh Anime Catalog"
                    >
                      <RefreshCw size={12} className={isAnimeLoading ? 'spinning' : ''} />
                    </button>
                  </div>

                  {isAnimeLoading ? (
                    <div style={{ textAlign: 'center', padding: '30px' }}>
                      <RefreshCw size={24} color="#ec4899" className="spinning" style={{ margin: '0 auto 10px' }} />
                      <p style={{ fontSize: '12px', color: T.isLight ? '#78716c' : '#a1a1aa' }}>Fetching live anime streams from watchanimeworld.one...</p>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(135px, 1fr))', gap: '12px' }}>
                      {animeResults.map((item, i) => (
                        <div
                          key={item.id || i}
                          role="button"
                          tabIndex={0}
                          onKeyDown={event => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              event.currentTarget.click();
                            }
                          }}
                          onClick={() => handleSelectAnimeMovie(item)}
                          style={{
                            background: T.isLight ? '#ffffff' : 'rgba(255,255,255,0.02)',
                            border: T.isLight ? '1px solid rgba(0,0,0,0.08)' : '1px solid rgba(236, 72, 153, 0.2)',
                            boxShadow: T.isLight ? '0 1px 3px rgba(0,0,0,0.04)' : 'none',
                            borderRadius: '10px',
                            overflow: 'hidden',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                            display: 'flex',
                            flexDirection: 'column'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.borderColor = 'rgba(236, 72, 153, 0.6)';
                            e.currentTarget.style.transform = 'translateY(-2px)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.borderColor = T.isLight ? 'rgba(0,0,0,0.08)' : 'rgba(236, 72, 153, 0.2)';
                            e.currentTarget.style.transform = 'translateY(0)';
                          }}
                        >
                          <div style={{ width: '100%', aspectRatio: '2/3', background: '#121216', position: 'relative' }}>
                            {item.poster ? (
                              <img src={item.poster} alt={item.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                              <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
                                <Tv size={24} color="#ec4899" />
                              </div>
                            )}
                            <span
                              style={{
                                position: 'absolute',
                                top: '6px',
                                left: '6px',
                                background: 'rgba(0,0,0,0.75)',
                                backdropFilter: 'blur(4px)',
                                padding: '2px 6px',
                                borderRadius: '4px',
                                fontSize: '9px',
                                fontWeight: '700',
                                color: '#ec4899',
                                border: '1px solid rgba(236, 72, 153, 0.4)'
                              }}
                            >
                              ANIME
                            </span>
                          </div>
                          <div style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between' }}>
                            <p style={{ fontSize: '12px', fontWeight: '600', color: T.isLight ? '#1a1208' : '#f4f4f5', lineHeight: '1.3', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', margin: 0 }}>
                              {cleanTitleText(item.title)}
                            </p>
                            <span style={{ fontSize: '10px', color: '#ec4899', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: '600' }}>
                              <Play size={10} fill="#ec4899" /> Play Anime
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {/* HDHub4u Live Category View */}
              {!isSearching && activeCategory === 'hdhub4u' && (
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: T.isLight ? 'rgba(217, 119, 6, 0.08)' : 'rgba(245, 158, 11, 0.06)',
                      border: T.isLight ? '1px solid rgba(217, 119, 6, 0.22)' : '1px solid rgba(245, 158, 11, 0.2)',
                      borderRadius: '12px',
                      padding: '10px 14px',
                      marginBottom: '14px'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span className="online-dot" style={{ background: '#22c55e' }} />
                        <span style={{ fontSize: '12px', fontWeight: '700', color: T.isLight ? '#b45309' : '#fbbf24' }}>
                          Live HDHub4u Mirror: {hdhubLiveHost ? hdhubLiveHost.replace('https://', '') : 'Auto-Resolving...'}
                        </span>
                      </div>
                      <p style={{ fontSize: '11px', color: T.isLight ? '#78716c' : '#a1a1aa', marginTop: '2px' }}>
                        {isHdhubLoading ? 'Scraping live website...' : `Found ${hdhubResults.length} real-time movies from live mirror`}
                      </p>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <button
                        type="button"
                        onClick={() => performSearch(searchQuery)}
                        style={{
                          padding: '6px 10px',
                          fontSize: '11px',
                          background: T.isLight ? '#ffffff' : 'rgba(255,255,255,0.06)',
                          border: T.isLight ? '1px solid rgba(0,0,0,0.1)' : '1px solid rgba(255,255,255,0.1)',
                          color: T.isLight ? '#1a1208' : '#f4f4f5',
                          borderRadius: '8px',
                          cursor: 'pointer'
                        }}
                        title="Refresh Live Content"
                      >
                        <RefreshCw size={12} className={isHdhubLoading ? 'spinning' : ''} />
                      </button>

                      <a
                        href={hdhubLiveHost || 'https://new5.hdhub4u.cl'}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          padding: '6px 12px',
                          fontSize: '11px',
                          background: T.isLight ? 'rgba(217, 119, 6, 0.15)' : 'rgba(245, 158, 11, 0.2)',
                          border: T.isLight ? '1px solid rgba(217, 119, 6, 0.35)' : '1px solid rgba(245, 158, 11, 0.4)',
                          color: T.isLight ? '#b45309' : '#fef3c7',
                          textDecoration: 'none',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontWeight: '600',
                          borderRadius: '8px'
                        }}
                      >
                        View Site <ExternalLink size={12} />
                      </a>
                    </div>
                  </div>

                  {isHdhubLoading ? (
                    <div style={{ textAlign: 'center', padding: '30px' }}>
                      <RefreshCw size={24} color="#fbbf24" className="spinning" style={{ margin: '0 auto 10px' }} />
                      <p style={{ fontSize: '12px', color: T.isLight ? '#78716c' : '#a1a1aa' }}>Fetching live movies from HDHub4u...</p>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(135px, 1fr))', gap: '12px' }}>
                      {hdhubResults.map((m, i) => {
                        const isResolving = resolvingMovieId === m.url;
                        return (
                          <div
                            key={m.id || i}
                            role="button"
                            tabIndex={0}
                            onKeyDown={event => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                event.currentTarget.click();
                              }
                            }}
                            onClick={() => !isResolving && handleSelectHdhubMovie(m)}
                            style={{
                              background: T.isLight ? '#ffffff' : 'rgba(255,255,255,0.02)',
                              border: isResolving ? '1px solid #fbbf24' : (T.isLight ? '1px solid rgba(0,0,0,0.08)' : '1px solid rgba(255,255,255,0.06)'),
                              boxShadow: T.isLight ? '0 1px 3px rgba(0,0,0,0.04)' : 'none',
                              borderRadius: '10px',
                              overflow: 'hidden',
                              cursor: isResolving ? 'wait' : 'pointer',
                              transition: 'all 0.2s ease',
                              display: 'flex',
                              flexDirection: 'column',
                              opacity: resolvingMovieId && !isResolving ? 0.6 : 1
                            }}
                            onMouseEnter={(e) => {
                              if (!isResolving) {
                                e.currentTarget.style.borderColor = 'var(--fg)';
                                e.currentTarget.style.transform = 'translateY(-2px)';
                              }
                            }}
                            onMouseLeave={(e) => {
                              if (!isResolving) {
                                e.currentTarget.style.borderColor = T.isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)';
                                e.currentTarget.style.transform = 'translateY(0)';
                              }
                            }}
                          >
                            <div style={{ width: '100%', aspectRatio: '2/3', background: '#121216', position: 'relative' }}>
                              {m.poster ? (
                                <img src={m.poster} alt={m.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                              ) : (
                                <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
                                  <Film size={24} color="#71717a" />
                                </div>
                              )}
                              <span
                                style={{
                                  position: 'absolute',
                                  top: '6px',
                                  left: '6px',
                                  background: 'rgba(0,0,0,0.75)',
                                  backdropFilter: 'blur(4px)',
                                  padding: '2px 6px',
                                  borderRadius: '4px',
                                  fontSize: '9px',
                                  fontWeight: '700',
                                  color: '#fbbf24',
                                  border: '1px solid rgba(245,158,11,0.3)'
                                }}
                              >
                                HDHUB4U
                              </span>
                              {m.year && (
                                <span
                                  style={{
                                    position: 'absolute',
                                    bottom: '6px',
                                    right: '6px',
                                    background: 'rgba(0,0,0,0.75)',
                                    padding: '2px 5px',
                                    borderRadius: '4px',
                                    fontSize: '10px',
                                    fontWeight: '600',
                                    color: '#d4d4d8'
                                  }}
                                >
                                  {m.year}
                                </span>
                              )}
                            </div>
                            <div style={{ padding: '8px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                              <p
                                style={{
                                  fontSize: '11px',
                                  fontWeight: '600',
                                  color: T.isLight ? '#1a1208' : '#f4f4f5',
                                  lineHeight: '1.3',
                                  display: '-webkit-box',
                                  WebkitLineClamp: 2,
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden'
                                }}
                              >
                                {cleanTitleText(m.title)}
                              </p>
                              <span
                                style={{
                                  fontSize: '10px',
                                  color: isResolving ? '#fbbf24' : 'var(--fg)',
                                  marginTop: '6px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  fontWeight: '600'
                                }}
                              >
                                {isResolving ? (
                                  <>
                                    <RefreshCw size={10} className="spinning" /> Connecting...
                                  </>
                                ) : (
                                  <>
                                    <Play size={10} fill="var(--fg)" /> Play in Lounge
                                  </>
                                )}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Search Results Grid (4-Column Floating Poster Grid) */}
              {!aiChatMode && !isSearching && !searchError && searchQuery.trim() && !isLinkQuery(searchQuery) && !isSceneOrChatQuery(searchQuery) && (searchResults.movies.length > 0 || searchResults.youtube.length > 0) && activeCategory !== 'hdhub4u' && activeCategory !== 'watchanimeworld' && (
                <div style={{ padding: '74px 28px 24px' }}>
                  <div className="viam-stage-subhead" style={{ marginBottom: '18px' }}>
                    <div className="viam-stage-subhead-left">
                      <h2>Results for &ldquo;{searchQuery.trim()}&rdquo;</h2>
                      <button
                        type="button"
                        className="viam-stage-pill"
                        onClick={() => {
                          setSearchQuery('');
                          setSearchError('');
                          setSearchResults({ movies: [], youtube: [] });
                        }}
                      >
                        <X size={13} strokeWidth={1.5} />
                        <span>Clear search</span>
                      </button>
                    </div>
                    <div className="viam-stage-subhead-right">
                      <span className="viam-stage-pill is-active" style={{ cursor: 'default' }}>
                        {searchResults.movies.length + searchResults.youtube.length} results found
                      </span>
                    </div>
                  </div>
                  <div className="finder-shelf">
                    {[
                      ...searchResults.movies.map((m) => ({ ...m, _kind: 'movie' })),
                      ...searchResults.youtube.map((v) => ({ ...v, _kind: 'youtube', title: v.title, poster: v.thumbnail, genre: 'YouTube' }))
                    ].map((item, idx) => {
                      const isResolving = resolvingMovieId === (item.id || item.url || idx);
                      const sourceBadge = item._kind === 'youtube'
                        ? 'YouTube'
                        : (item.source || (item.type === 'hls' ? 'HLS Stream' : '4K Cinema'));
                      return (
                        <button
                          key={item.id || item.url || idx}
                          type="button"
                          className="finder-tile"
                          disabled={isResolving}
                          onClick={() => handleSelectSearchResult(item)}
                        >
                          <div className="finder-art">
                            <span className="finder-art-badge" aria-hidden="true">
                              <Film size={22} strokeWidth={1.5} />
                            </span>
                            {item.poster && (
                              <img src={item.poster} alt="" loading="lazy" onError={event => { event.currentTarget.hidden = true; }} />
                            )}
                          </div>
                          <div className="finder-caption">
                            <strong>{cleanTitleText ? cleanTitleText(item.title) : item.title}</strong>
                            <span className="finder-badge">{isResolving ? 'Opening...' : sourceBadge}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* State C: Centered Frosted Glass Empty / Error Card */}
              {!aiChatMode && !isSearching && (searchError || (searchQuery.trim() && !isLinkQuery(searchQuery) && !isSceneOrChatQuery(searchQuery) && searchResults.movies.length === 0 && searchResults.youtube.length === 0 && activeCategory !== 'hdhub4u' && activeCategory !== 'watchanimeworld')) && (
                <div className="viam-empty-stage-card" role={searchError ? 'alert' : 'status'}>
                  <div className="viam-empty-stage-icon" aria-hidden="true">
                    {searchError ? <AlertCircle size={24} strokeWidth={1.5} /> : <Search size={24} strokeWidth={1.5} />}
                  </div>
                  <h3 style={{ margin: '0 0 8px', fontSize: '1.25rem', fontWeight: 600, color: T.textPrimary }}>
                    {searchError ? 'Unable to load stream' : 'No movies found'}
                  </h3>
                  <p style={{ margin: '0 0 22px', maxWidth: '420px', fontSize: '0.92rem', color: T.textMuted1, lineHeight: 1.55 }}>
                    {searchError
                      ? searchError
                      : `No matching titles turned up for "${searchQuery}". Try another title, upload a local file, or paste a direct stream link.`}
                  </p>
                  <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '16px' }}>
                    <button
                      type="button"
                      className="btn solid"
                      onClick={() => setActiveTab('local')}
                    >
                      <HardDrive size={15} strokeWidth={1.5} />
                      <span>Upload Local File</span>
                    </button>
                    <button
                      type="button"
                      className="btn outline"
                      onClick={() => setActiveTab('custom')}
                    >
                      <Globe size={15} strokeWidth={1.5} />
                      <span>Paste Stream Link</span>
                    </button>
                  </div>
                  <span style={{ fontSize: '0.82rem', color: T.textMuted1 }}>
                    Or click &ldquo;Clear search&rdquo; to return to Featured movies.
                  </span>
                </div>
              )}

              {/* Neural Plot (AI) Category View when no search query is typed */}
              {!isSearching && activeCategory === 'neural' && !searchQuery.trim() && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {/* Neural AI Banner */}
                  <div
                    style={{
                      background: T.isLight ? 'linear-gradient(135deg, var(--tint) 0%, rgba(234, 88, 12, 0.04) 100%)' : 'linear-gradient(135deg, var(--tint) 0%, rgba(234, 88, 12, 0.06) 100%)',
                      border: T.isLight ? '1px solid var(--tint)' : '1px solid var(--tint)',
                      borderRadius: '12px',
                      padding: '12px 14px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Sparkles size={16} color="var(--fg)" />
                      <span style={{ fontSize: '13px', fontWeight: '800', color: T.isLight ? 'var(--fg)' : 'var(--fg)', fontFamily: 'Manrope, sans-serif' }}>
                        🧠 Search by plot or scene
                      </span>
                    </div>
                    <p style={{ fontSize: '11.5px', color: T.isLight ? '#524538' : '#d4d4d8', margin: '4px 0 10px', lineHeight: 1.4 }}>
                      Describe any movie memory, vague scene, or dialog (e.g. <em>"hero goes inside black hole to save daughter"</em> or <em>"ladka ladki train me milte hain"</em>) and Groq AI will instantly find and stream it!
                    </p>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {[
                        'Astronaut enters black hole to save daughter',
                        'A thief enters dreams within dreams',
                        'Boy and girl swap bodies across time',
                        'Joker terrorizes Gotham hospital',
                        'Hero gets stuck in time loop battle'
                      ].map((promptText, pIdx) => (
                        <button
                          key={pIdx}
                          type="button"
                          onClick={() => {
                            setSearchQuery(promptText);
                          }}
                          style={{
                            padding: '4px 10px',
                            fontSize: '11px',
                            background: T.isLight ? '#ffffff' : 'rgba(255, 255, 255, 0.08)',
                            border: T.isLight ? '1px solid var(--tint)' : '1px solid var(--tint)',
                            color: T.isLight ? '#9a3412' : '#fdba74',
                            borderRadius: '14px',
                            cursor: 'pointer',
                            fontWeight: '500',
                            transition: 'all 0.15s ease'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = 'var(--fg)';
                            e.currentTarget.style.color = '#ffffff';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = T.isLight ? '#ffffff' : 'rgba(255, 255, 255, 0.08)';
                            e.currentTarget.style.color = T.isLight ? '#9a3412' : '#fdba74';
                          }}
                        >
                          "{promptText}"
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Section Title */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <h4 style={{ fontSize: '13px', fontWeight: '800', color: T.isLight ? '#1a1208' : '#f4f4f5', margin: 0, fontFamily: 'Manrope, sans-serif' }}>
                        ✨ AI Recommended & Mind-Bending Cinema
                      </h4>
                      <p style={{ fontSize: '11px', color: T.isLight ? '#78716c' : '#a1a1aa', margin: '2px 0 0' }}>
                        Curated neural cinema matches ready to stream in Lounge
                      </p>
                    </div>
                  </div>

                  {/* Grid of AI Recommended Movies with Posters */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(135px, 1fr))', gap: '12px' }}>
                    {(aiRecommendations.length > 0 ? aiRecommendations : FEATURED_CINEMA_MOVIES).map((movie, mIdx) => {
                      const isResolving = resolvingMovieId === (movie.id || movie.title);
                      const posterUrl = movie.poster || POPULAR_POSTERS[movie.title?.toLowerCase()] || (movie.backdrop ? movie.backdrop : null);
                      return (
                        <div
                          key={mIdx}
                          role="button"
                          tabIndex={0}
                          onKeyDown={event => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              event.currentTarget.click();
                            }
                          }}
                          onClick={() => !isResolving && handleSelectSearchResult(movie)}
                          style={{
                            background: T.isLight ? '#ffffff' : 'rgba(255,255,255,0.03)',
                            border: T.isLight ? '1px solid rgba(0,0,0,0.08)' : '1px solid rgba(255,255,255,0.06)',
                            boxShadow: T.isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none',
                            borderRadius: '12px',
                            overflow: 'hidden',
                            cursor: isResolving ? 'wait' : 'pointer',
                            transition: 'all 0.2s ease',
                            display: 'flex',
                            flexDirection: 'column'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.borderColor = 'var(--fg)';
                            e.currentTarget.style.transform = 'translateY(-3px)';
                            if (T.isLight) e.currentTarget.style.boxShadow = '0 6px 18px var(--tint)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.borderColor = T.isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)';
                            e.currentTarget.style.transform = 'translateY(0)';
                            if (T.isLight) e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.04)';
                          }}
                        >
                          <div style={{ width: '100%', aspectRatio: '2/3', background: '#121216', position: 'relative' }}>
                            {posterUrl ? (
                              <img src={posterUrl} alt={movie.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />
                            ) : (
                              <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
                                <Film size={28} color="#71717a" />
                              </div>
                            )}
                            <span
                              style={{
                                position: 'absolute',
                                top: '6px',
                                left: '6px',
                                background: 'rgba(0,0,0,0.78)',
                                backdropFilter: 'blur(4px)',
                                padding: '2px 6px',
                                borderRadius: '4px',
                                fontSize: '9px',
                                fontWeight: '700',
                                color: 'var(--fg)',
                                border: '1px solid var(--tint)'
                              }}
                            >
                              ✨ AI PICK
                            </span>
                            {movie.rating && (
                              <span
                                style={{
                                  position: 'absolute',
                                  top: '6px',
                                  right: '6px',
                                  background: 'rgba(0,0,0,0.78)',
                                  backdropFilter: 'blur(4px)',
                                  padding: '2px 6px',
                                  borderRadius: '6px',
                                  fontSize: '10px',
                                  fontWeight: '700',
                                  color: '#fbbf24',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '3px'
                                }}
                              >
                                <Star size={10} fill="#fbbf24" /> {movie.rating}
                              </span>
                            )}
                            {movie.year && (
                              <span
                                style={{
                                  position: 'absolute',
                                  bottom: '6px',
                                  right: '6px',
                                  background: 'rgba(0,0,0,0.75)',
                                  padding: '2px 5px',
                                  borderRadius: '4px',
                                  fontSize: '10px',
                                  fontWeight: '600',
                                  color: '#ffffff'
                                }}
                              >
                                {movie.year}
                              </span>
                            )}
                          </div>
                          <div style={{ padding: '8px 10px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                            <div>
                              <p
                                style={{
                                  fontSize: '12px',
                                  fontWeight: '700',
                                  color: T.isLight ? '#1a1208' : '#f4f4f5',
                                  lineHeight: '1.3',
                                  display: '-webkit-box',
                                  WebkitLineClamp: 2,
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden',
                                  margin: 0
                                }}
                              >
                                {cleanTitleText(movie.title)}
                              </p>
                              <p style={{ fontSize: '10px', color: T.isLight ? '#78716c' : '#a1a1aa', margin: '2px 0 0', display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                                {movie.whyWatch || movie.genre || 'AI Curated Match'}
                              </p>
                            </div>
                            <span
                              style={{
                                fontSize: '10.5px',
                                color: isResolving ? '#f59e0b' : 'var(--fg)',
                                marginTop: '8px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                                fontWeight: '700'
                              }}
                            >
                              {isResolving ? (
                                <>
                                  <RefreshCw size={11} className="spinning" /> Connecting...
                                </>
                              ) : (
                                <>
                                  <Play size={11} fill="var(--fg)" /> Play in Lounge
                                </>
                              )}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Mode B: Groq Neural AI Scene Chat */}
              {aiChatMode && (
                <div className="seamless-ai-stage">
                  {aiChatMessages.map((msg, idx) => (
                    msg.role === 'user' ? (
                      <div key={idx} className="seamless-ai-user-bubble">
                        {msg.text}
                      </div>
                    ) : (
                      <div key={idx} className="seamless-ai-reply">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', fontWeight: 600, color: T.textPrimary }}>
                          <Sparkles size={14} strokeWidth={1.5} />
                          <span>Groq Neural AI</span>
                        </div>
                        <p style={{ margin: 0, fontSize: '0.92rem', color: T.textMuted1, lineHeight: 1.5 }}>
                          {msg.text}
                        </p>
                        {msg.movie && (
                          <div className="seamless-ai-card">
                            <div style={{ position: 'relative', width: '132px', minHeight: '150px', borderRadius: '14px', overflow: 'hidden', flexShrink: 0, background: 'rgba(158, 239, 229, 0.35)' }}>
                              {(msg.movie.poster || POPULAR_POSTERS[msg.movie.title?.toLowerCase()] || msg.movie.backdrop) ? (
                                <img
                                  src={msg.movie.poster || POPULAR_POSTERS[msg.movie.title?.toLowerCase()] || msg.movie.backdrop}
                                  alt={msg.movie.title}
                                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                                />
                              ) : (
                                <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', color: '#1D1D1F' }}>
                                  <Film size={24} strokeWidth={1.5} />
                                </div>
                              )}
                              <span style={{ position: 'absolute', top: '6px', left: '6px', padding: '2px 7px', borderRadius: '9999px', background: 'rgba(255,255,255,0.88)', color: '#1D1D1F', fontSize: '10px', fontWeight: 600 }}>
                                &#10022; AI Pick
                              </span>
                              {msg.movie.rating && (
                                <span style={{ position: 'absolute', top: '6px', right: '6px', padding: '2px 7px', borderRadius: '9999px', background: 'rgba(255,255,255,0.88)', color: '#1D1D1F', fontSize: '10px', fontWeight: 600 }}>
                                  &#9733; {msg.movie.rating}
                                </span>
                              )}
                              {msg.movie.year && (
                                <span style={{ position: 'absolute', bottom: '6px', right: '6px', padding: '2px 7px', borderRadius: '9999px', background: 'rgba(255,255,255,0.88)', color: '#1D1D1F', fontSize: '10px', fontWeight: 600 }}>
                                  {msg.movie.year}
                                </span>
                              )}
                            </div>
                            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '4px 4px' }}>
                              <div>
                                <h4 style={{ margin: '0 0 4px', fontSize: '1.05rem', fontWeight: 700, color: T.textPrimary }}>
                                  {cleanTitleText(msg.movie.title)}
                                </h4>
                                <p style={{ margin: '0 0 8px', fontSize: '0.82rem', color: T.textMuted1 }}>
                                  {msg.movie.genre || 'Curated Cinema'}{msg.movie.year ? ` • ${msg.movie.year}` : ''}
                                </p>
                                {msg.movie.synopsis && (
                                  <p style={{ margin: 0, fontSize: '0.84rem', color: T.textMuted1, lineHeight: 1.45 }}>
                                    {msg.movie.synopsis}
                                  </p>
                                )}
                              </div>
                              <div style={{ marginTop: '12px' }}>
                                <button
                                  type="button"
                                  className="btn solid sm"
                                  disabled={resolvingMovieId != null}
                                  onClick={() => handleSelectSearchResult(msg.movie)}
                                >
                                  <Play size={13} strokeWidth={1.5} />
                                  <span>{resolvingMovieId === (msg.movie.id || msg.movie.title) ? 'Opening...' : 'Watch Together'}</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  ))}
                  {isAiLoading && (
                    <div className="seamless-ai-reply">
                      <span style={{ fontSize: '0.84rem', color: T.textMuted1 }}>&#10022; Groq Neural AI is finding the best match...</span>
                    </div>
                  )}
                  <div ref={aiChatEndRef} />
                </div>
              )}

              {/* Mode A: Seamless Full-Bleed Hero Spotlight (Default Featured) */}
              {!aiChatMode && !isSearching && !searchError && (!searchQuery.trim() || isLinkQuery(searchQuery) || isSceneOrChatQuery(searchQuery)) && (() => {
                const pool = FEATURED_CINEMA_MOVIES;
                const safeIdx = ((heroIndex % pool.length) + pool.length) % pool.length;
                const hero = pool[safeIdx] || FEATURED_CINEMA_MOVIES[0];
                const tagLabel = hero.genre?.split('•').pop()?.trim() || (hero.type === 'hls' ? 'HLS Stream' : '4K Cinema');

                return (
                  <div
                    className="seamless-hero-stage"
                    onMouseEnter={() => setHeroPaused(true)}
                    onMouseLeave={() => setHeroPaused(false)}
                  >
                    <div className="viam-hero-media">
                      {(hero.backdrop || hero.poster) && (
                        <img
                          key={hero.id || hero.url || hero.title}
                          src={hero.backdrop || hero.poster}
                          alt=""
                          className="viam-hero-img-fade mobile-hero-artwork"
                          onError={(e) => { e.currentTarget.hidden = true; }}
                        />
                      )}
                    </div>
                    <div className="seamless-hero-fade" aria-hidden="true" />
                    <div key={`content-${hero.id || hero.url || hero.title}`} className="seamless-hero-content viam-hero-img-fade">
                      <span style={{ fontSize: '11px', letterSpacing: '0.08em', color: T.textMuted1, fontWeight: 600 }}>
                        &#9734; FEATURED FOR YOU
                      </span>
                      <h3 style={{ margin: 0, fontSize: 'clamp(28px, 3.2vw, 42px)', fontWeight: 800, lineHeight: 1.08, color: T.textPrimary, letterSpacing: '-0.025em' }}>
                        {cleanTitleText(hero.title).toUpperCase()}
                      </h3>
                      <div className="viam-hero-meta">
                        <span style={{ fontSize: '13px', color: T.textMuted1 }}>
                          {hero.genre || 'Cinema'}{hero.year ? ` • ${hero.year}` : ''}{hero.duration ? ` • ${hero.duration}` : ''}
                        </span>
                        <span style={{ background: T.isLight ? 'rgba(255, 255, 255, 0.75)' : 'rgba(255, 255, 255, 0.12)', border: T.isLight ? 'none' : '1px solid rgba(255, 255, 255, 0.16)', borderRadius: '9999px', padding: '2px 10px', fontSize: '12px', color: T.textPrimary, fontWeight: 500 }}>
                          {tagLabel}
                        </span>
                      </div>
                      <p style={{ margin: 0, maxWidth: '380px', fontSize: '14px', lineHeight: 1.5, color: T.textMuted1, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {hero.synopsis || 'Stream synchronized together in your private CYPR VIAM lounge with zero lag.'}
                      </p>
                      <div className="viam-hero-actions">
                        <button
                          type="button"
                          disabled={resolvingMovieId != null}
                          onClick={() => handleSelectSearchResult(hero)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '11px 22px',
                            borderRadius: '9999px',
                            background: T.isLight ? '#1D1D1F' : '#F5F5F7',
                            color: T.isLight ? '#FFFFFF' : '#1D1D1F',
                            border: 'none',
                            fontWeight: 600,
                            fontSize: '0.9rem',
                            cursor: 'pointer'
                          }}
                        >
                          <Play size={14} strokeWidth={1.5} />
                          <span>{resolvingMovieId === (hero.id || hero.url) ? 'Opening...' : 'Watch Together'}</span>
                        </button>
                        {pool.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setHeroIndex((safeIdx + 1) % pool.length)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '11px 20px',
                              borderRadius: '9999px',
                              background: T.isLight ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.10)',
                              backdropFilter: 'blur(16px)',
                              WebkitBackdropFilter: 'blur(16px)',
                              border: T.isLight ? '1px solid rgba(255, 255, 255, 0.85)' : '1px solid rgba(255, 255, 255, 0.18)',
                              color: T.textPrimary,
                              fontWeight: 500,
                              fontSize: '0.9rem',
                              cursor: 'pointer'
                            }}
                          >
                            <span>Next Pick</span>
                            <Play size={13} strokeWidth={1.5} />
                          </button>
                        )}
                      </div>
                    </div>

                    {pool.length > 1 && (
                      <div className="viam-hero-dots" style={{ bottom: '24px' }} role="tablist" aria-label="Featured showcase slides">
                        {pool.slice(0, 8).map((m, idx) => (
                          <button
                            key={m.id || m.url || idx}
                            type="button"
                            role="tab"
                            aria-selected={idx === safeIdx}
                            aria-label={`Show ${m.title}`}
                            className={`viam-hero-dot ${idx === safeIdx ? 'is-active' : ''}`}
                            onClick={() => setHeroIndex(idx)}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* TAB 2: AI RECOMMENDED DETAILED TAB */}
        {activeTab === 'ai' && (
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchAiRecommendations();
              }}
              style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}
            >
              <div style={{ position: 'relative', flex: 1 }}>
                <Sparkles size={16} color="var(--fg)" style={{ position: 'absolute', left: '12px', top: '12px' }} />
                <input
                  type="text"
                  autoFocus
                  placeholder="Describe your movie mood (e.g. mind-bending sci-fi, cozy rom-com, dark mystery)..."
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  style={{
                    width: '100%',
                    paddingLeft: '38px',
                    paddingRight: '12px',
                    height: '40px',
                    fontSize: '13px',
                    background: T.isLight ? '#ffffff' : 'rgba(255, 255, 255, 0.04)',
                    border: T.isLight ? '1px solid rgba(0, 0, 0, 0.12)' : '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '10px',
                    color: T.isLight ? '#1a1208' : '#f4f4f5',
                    boxShadow: T.isLight ? '0 1px 4px rgba(0,0,0,0.03)' : 'none',
                    outline: 'none'
                  }}
                  onFocus={(e) => (e.target.style.borderColor = 'var(--fg)')}
                  onBlur={(e) => (e.target.style.borderColor = T.isLight ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 255, 255, 0.1)')}
                />
              </div>
              <button
                type="submit"
                disabled={isAiLoading}
                style={{
                  padding: '0 20px',
                  height: '40px',
                  fontSize: '12px',
                  fontWeight: '700',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, var(--fg) 0%, var(--fg) 100%)',
                  color: '#ffffff',
                  border: 'none',
                  boxShadow: '0 2px 10px var(--tint)',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
              >
                {isAiLoading ? 'Asking AI...' : 'Ask AI'}
              </button>
            </form>

            {/* Quick Inspiration Pills */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '14px' }}>
              {[
                '🍿 Mind-Bending Sci-Fi Thrillers',
                '❤️ Cozy Date Night Rom-Coms',
                '🔪 Spine-Chilling Murder Mystery',
                '🌸 Feel-Good Studio Ghibli Anime',
                '🔥 High-Octane Action Blockbusters'
              ].map((pill, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setAiPrompt(pill);
                    fetchAiRecommendations(pill);
                  }}
                  style={{
                    background: T.isLight ? '#ffffff' : 'rgba(255, 255, 255, 0.03)',
                    border: T.isLight ? '1px solid rgba(0, 0, 0, 0.08)' : '1px solid rgba(255, 255, 255, 0.08)',
                    borderRadius: '16px',
                    padding: '4px 11px',
                    fontSize: '11px',
                    color: T.isLight ? '#524538' : '#a1a1aa',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = 'var(--fg)';
                    e.currentTarget.style.borderColor = 'var(--fg)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = T.isLight ? '#524538' : '#a1a1aa';
                    e.currentTarget.style.borderColor = T.isLight ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.08)';
                  }}
                >
                  {pill}
                </button>
              ))}
            </div>

            {/* AI Recommendations Grid with Poster Banners (Matching Movie Preview Layout) */}
            <div style={{ flex: 1, overflowY: 'auto', paddingRight: '4px' }}>
              {isAiLoading ? (
                <div style={{ textAlign: 'center', padding: '36px 20px', color: 'var(--fg)' }}>
                  <Sparkles size={28} className="spinning" style={{ margin: '0 auto 10px' }} />
                  <p style={{ fontSize: '13.5px', fontWeight: '700', color: T.isLight ? '#1a1208' : '#f4f4f5', margin: 0 }}>
                    Groq AI is finding matches tailored to your watch history...
                  </p>
                  <p style={{ fontSize: '11px', color: T.isLight ? '#78716c' : '#a1a1aa', marginTop: '4px' }}>
                    Analyzing tone, cinematography, and couple lounge vibes
                  </p>
                </div>
              ) : aiRecommendations.length > 0 ? (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <h4 style={{ fontSize: '12px', fontWeight: '700', color: T.isLight ? '#524538' : '#a1a1aa', textTransform: 'uppercase', letterSpacing: '0.6px', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                      ✨ AI Curated Movie Picks ({aiRecommendations.length})
                    </h4>
                    <button
                      type="button"
                      onClick={() => fetchAiRecommendations()}
                      style={{
                        padding: '4px 10px',
                        fontSize: '11px',
                        background: T.isLight ? 'var(--tint)' : 'var(--tint)',
                        border: '1px solid var(--tint)',
                        color: 'var(--fg)',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontWeight: '600'
                      }}
                      title="Refresh AI Recommendations"
                    >
                      <RefreshCw size={11} className={isAiLoading ? 'spinning' : ''} /> Refresh AI
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(135px, 1fr))', gap: '12px' }}>
                    {aiRecommendations.map((movie, idx) => {
                      const isResolving = resolvingMovieId === (movie.id || movie.url || movie.title);
                      const posterUrl = movie.poster || POPULAR_POSTERS[movie.title?.toLowerCase()] || (movie.backdrop ? movie.backdrop : null);
                      return (
                        <div
                          key={idx}
                          role="button"
                          tabIndex={0}
                          onKeyDown={event => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              event.currentTarget.click();
                            }
                          }}
                          onClick={() => !isResolving && handleSelectSearchResult(movie)}
                          style={{
                            background: T.isLight ? '#ffffff' : 'rgba(255, 255, 255, 0.03)',
                            border: isResolving ? '1px solid var(--fg)' : (T.isLight ? '1px solid rgba(0, 0, 0, 0.08)' : '1px solid rgba(255, 255, 255, 0.06)'),
                            borderRadius: '12px',
                            overflow: 'hidden',
                            cursor: isResolving ? 'wait' : 'pointer',
                            boxShadow: T.isLight ? '0 2px 8px rgba(0,0,0,0.04)' : 'none',
                            transition: 'all 0.2s ease',
                            display: 'flex',
                            flexDirection: 'column'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.borderColor = 'var(--fg)';
                            e.currentTarget.style.transform = 'translateY(-3px)';
                            if (T.isLight) e.currentTarget.style.boxShadow = '0 6px 18px var(--tint)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.borderColor = T.isLight ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.06)';
                            e.currentTarget.style.transform = 'translateY(0)';
                            if (T.isLight) e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.04)';
                          }}
                        >
                          <div style={{ width: '100%', aspectRatio: '2/3', background: '#121216', position: 'relative' }}>
                            {posterUrl ? (
                              <img src={posterUrl} alt={movie.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />
                            ) : (
                              <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #1e1b4b 0%, #0f172a 100%)' }}>
                                <Film size={28} color="var(--fg)" />
                              </div>
                            )}
                            <span
                              style={{
                                position: 'absolute',
                                top: '6px',
                                left: '6px',
                                background: 'rgba(0,0,0,0.78)',
                                backdropFilter: 'blur(4px)',
                                padding: '2px 6px',
                                borderRadius: '4px',
                                fontSize: '9px',
                                fontWeight: '700',
                                color: 'var(--fg)',
                                border: '1px solid var(--tint)'
                              }}
                            >
                              ✨ AI PICK
                            </span>
                            {movie.rating && (
                              <span
                                style={{
                                  position: 'absolute',
                                  top: '6px',
                                  right: '6px',
                                  background: 'rgba(0,0,0,0.78)',
                                  backdropFilter: 'blur(4px)',
                                  padding: '2px 6px',
                                  borderRadius: '6px',
                                  fontSize: '10px',
                                  fontWeight: '700',
                                  color: '#fbbf24',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '3px'
                                }}
                              >
                                <Star size={10} fill="#fbbf24" /> {movie.rating}
                              </span>
                            )}
                            {movie.year && (
                              <span
                                style={{
                                  position: 'absolute',
                                  bottom: '6px',
                                  right: '6px',
                                  background: 'rgba(0,0,0,0.75)',
                                  padding: '2px 5px',
                                  borderRadius: '4px',
                                  fontSize: '10px',
                                  fontWeight: '600',
                                  color: '#ffffff'
                                }}
                              >
                                {movie.year}
                              </span>
                            )}
                          </div>

                          <div style={{ padding: '8px 10px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                            <div>
                              <p
                                style={{
                                  fontSize: '12px',
                                  fontWeight: '700',
                                  color: T.isLight ? '#1a1208' : '#f4f4f5',
                                  lineHeight: '1.3',
                                  display: '-webkit-box',
                                  WebkitLineClamp: 2,
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden',
                                  margin: 0
                                }}
                                title={movie.title}
                              >
                                {cleanTitleText(movie.title)}
                              </p>
                              <p
                                style={{
                                  fontSize: '10px',
                                  color: T.isLight ? '#78716c' : '#a1a1aa',
                                  margin: '2px 0 0',
                                  display: '-webkit-box',
                                  WebkitLineClamp: 1,
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden'
                                }}
                                title={movie.whyWatch || movie.overview || movie.genre}
                              >
                                {movie.whyWatch || movie.genre || 'Recommended'}
                              </p>
                            </div>

                            <span
                              style={{
                                fontSize: '10.5px',
                                color: isResolving ? '#fbbf24' : 'var(--fg)',
                                marginTop: '8px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                                fontWeight: '700'
                              }}
                            >
                              {isResolving ? (
                                <>
                                  <RefreshCw size={10} className="spinning" /> Connecting...
                                </>
                              ) : (
                                <>
                                  <Play size={10} fill="var(--fg)" /> Play in Lounge
                                </>
                              )}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '30px 20px', color: T.isLight ? '#78716c' : '#a1a1aa' }}>
                  <Sparkles size={24} color="var(--fg)" style={{ margin: '0 auto 8px' }} />
                  <p style={{ fontSize: '13px', fontWeight: '600' }}>Type any vibe or choose a quick prompt above!</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: LOCAL 4K FILE */}
        {activeTab === 'local' && (
          <div style={{ textAlign: 'center', padding: '28px 20px', background: T.isLight ? '#ffffff' : 'rgba(255,255,255,0.02)', border: T.isLight ? '1px solid rgba(0,0,0,0.08)' : '1px solid rgba(255,255,255,0.06)', borderRadius: '14px', boxShadow: T.isLight ? '0 2px 8px rgba(0,0,0,0.03)' : 'none' }}>
            <HardDrive size={38} color="var(--fg)" style={{ margin: '0 auto 12px' }} />
            <h4 style={{ fontSize: '15px', fontWeight: '800', color: T.isLight ? '#1a1208' : '#f4f4f5', marginBottom: '8px', fontFamily: 'Manrope, sans-serif' }}>Stream Local Video to Room Members</h4>
            <p style={{ fontSize: '12px', color: T.isLight ? '#6b5a44' : '#a1a1aa', lineHeight: '1.5', marginBottom: '18px', maxWidth: '440px', margin: '0 auto 18px' }}>
              Select an MP4 (H.264 / AAC) or WebM video file from your device. It streams in real time with hardware acceleration and room-wide synchronization!
            </p>

            {codecWarning ? (
              <div style={{
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                borderRadius: '12px',
                padding: '16px',
                textAlign: 'left',
                margin: '0 auto 20px',
                maxWidth: '480px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#ef4444', fontWeight: '700', fontSize: '13px', marginBottom: '6px' }}>
                  <span>⚠️ Browser Codec Notice</span>
                </div>
                <p style={{ fontSize: '12px', color: '#fca5a5', lineHeight: '1.5', margin: '0 0 10px' }}>
                  <strong>"{codecWarning.fileName}"</strong> is in MKV / HEVC (x265) format. Web browsers do not support HEVC/AC3 decoding natively, which causes a <strong>black screen</strong>.
                </p>
                <p style={{ fontSize: '11px', color: '#e5e7eb', margin: '0 0 14px' }}>
                  Please select an <strong>MP4 (H.264 + AAC)</strong> or <strong>WebM</strong> video file, or test immediately with a 4K direct stream below:
                </p>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <label
                    style={{
                      padding: '8px 14px',
                      fontSize: '11.5px',
                      fontWeight: '700',
                      borderRadius: '8px',
                      background: 'var(--fg)',
                      color: '#fff',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    Select MP4 File Instead
                    <input
                      type="file"
                      accept="video/mp4,video/webm"
                      onChange={handleLocalFileChange}
                      style={{ display: 'none' }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectMedia({
                        sourceType: 'direct',
                        url: 'https://vjs.zencdn.net/v/oceans.mp4',
                        title: 'Oceans (4K Ultra HD)',
                        servers: [
                          { name: 'FastCDN Edge (Direct)', url: 'https://vjs.zencdn.net/v/oceans.mp4', sourceType: 'direct' },
                          { name: 'Server 2 (Secure Proxy)', url: '/api/stream/proxy?url=https%3A%2F%2Fvjs.zencdn.net%2Fv%2Foceans.mp4', sourceType: 'direct' }
                        ],
                        localBlobUrl: null,
                        isLocalSharedStream: false,
                        streamId: null
                      });
                      onClose();
                    }}
                    style={{
                      padding: '8px 14px',
                      fontSize: '11.5px',
                      fontWeight: '600',
                      borderRadius: '8px',
                      background: 'rgba(255,255,255,0.08)',
                      border: '1px solid rgba(255,255,255,0.2)',
                      color: '#fff',
                      cursor: 'pointer'
                    }}
                  >
                    Use 4K Demo Stream
                  </button>
                  <button
                    type="button"
                    onClick={() => proceedWithLocalStream(codecWarning.file)}
                    style={{
                      padding: '8px 10px',
                      fontSize: '11px',
                      fontWeight: '500',
                      borderRadius: '8px',
                      background: 'transparent',
                      border: 'none',
                      color: '#9ca3af',
                      cursor: 'pointer',
                      textDecoration: 'underline'
                    }}
                  >
                    Force Play MKV Anyway
                  </button>
                </div>
              </div>
            ) : (
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 22px',
                  fontSize: '12px',
                  fontWeight: '700',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, var(--fg) 0%, var(--fg) 100%)',
                  border: 'none',
                  color: '#ffffff',
                  boxShadow: '0 2px 10px var(--tint)',
                  cursor: 'pointer'
                }}
              >
                Select & Stream Video File (.mp4 / .webm)
                <input
                  type="file"
                  accept="video/*"
                  onChange={handleLocalFileChange}
                  style={{ display: 'none' }}
                />
              </label>
            )}

            {localFileName && (
              <p style={{ marginTop: '12px', fontSize: '12px', color: '#16a34a', fontWeight: '600' }}>
                Selected: {localFileName}
              </p>
            )}

            {/* Quick 1-Click Test Streams */}
            <div style={{ marginTop: '22px', paddingTop: '16px', borderTop: T.isLight ? '1px solid rgba(0,0,0,0.06)' : '1px solid rgba(255,255,255,0.06)' }}>
              <span style={{ fontSize: '11px', color: T.isLight ? '#78716c' : '#71717a', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Instant 4K Sync Test Streams
              </span>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginTop: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => {
                    onSelectMedia({
                      sourceType: 'direct',
                      url: 'https://vjs.zencdn.net/v/oceans.mp4',
                      title: 'Oceans (4K Ultra HD)',
                      servers: [
                        { name: 'FastCDN Edge (Direct)', url: 'https://vjs.zencdn.net/v/oceans.mp4', sourceType: 'direct' },
                        { name: 'Server 2 (Secure Proxy)', url: '/api/stream/proxy?url=https%3A%2F%2Fvjs.zencdn.net%2Fv%2Foceans.mp4', sourceType: 'direct' }
                      ],
                      localBlobUrl: null,
                      isLocalSharedStream: false,
                      streamId: null
                    });
                    onClose();
                  }}
                  style={{
                    padding: '6px 12px',
                    fontSize: '11.5px',
                    borderRadius: '8px',
                    background: 'var(--tint)',
                    border: '1px solid var(--tint)',
                    color: 'var(--fg)',
                    cursor: 'pointer',
                    fontWeight: '600'
                  }}
                >
                  Oceans (4K MP4)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSelectMedia({
                      sourceType: 'hls',
                      url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
                      title: 'Big Buck Bunny (HLS 4K 60FPS)',
                      servers: [
                        { name: 'Mux HLS Master', url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', sourceType: 'hls' },
                        { name: 'Server 2 (Secure Proxy)', url: '/api/stream/proxy?url=https%3A%2F%2Ftest-streams.mux.dev%2Fx36xhzz%2Fx36xhzz.m3u8', sourceType: 'hls' }
                      ],
                      localBlobUrl: null,
                      isLocalSharedStream: false,
                      streamId: null
                    });
                    onClose();
                  }}
                  style={{
                    padding: '6px 12px',
                    fontSize: '11.5px',
                    borderRadius: '8px',
                    background: 'var(--tint)',
                    border: '1px solid var(--tint)',
                    color: 'var(--fg)',
                    cursor: 'pointer',
                    fontWeight: '600'
                  }}
                >
                  Big Buck Bunny (HLS 4K)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSelectMedia({
                      sourceType: 'direct',
                      url: 'https://media.w3.org/2010/05/sintel/trailer.mp4',
                      title: 'Sintel (4K Cinema Trailer)',
                      servers: [
                        { name: 'W3C Primary CDN', url: 'https://media.w3.org/2010/05/sintel/trailer.mp4', sourceType: 'direct' },
                        { name: 'Server 2 (Secure Proxy)', url: '/api/stream/proxy?url=https%3A%2F%2Fmedia.w3.org%2F2010%2F05%2Fsintel%2Ftrailer.mp4', sourceType: 'direct' }
                      ],
                      localBlobUrl: null,
                      isLocalSharedStream: false,
                      streamId: null
                    });
                    onClose();
                  }}
                  style={{
                    padding: '6px 12px',
                    fontSize: '11.5px',
                    borderRadius: '8px',
                    background: 'var(--tint)',
                    border: '1px solid var(--tint)',
                    color: 'var(--fg)',
                    cursor: 'pointer',
                    fontWeight: '600'
                  }}
                >
                  Sintel (4K Trailer)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: CUSTOM LINK */}
        {activeTab === 'custom' && (
          <form onSubmit={handleCustomUrlSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ background: T.isLight ? 'var(--tint)' : 'rgba(245, 158, 11, 0.06)', border: T.isLight ? '1px solid var(--tint)' : '1px solid rgba(245, 158, 11, 0.2)', borderRadius: '10px', padding: '10px 14px' }}>
              <span style={{ fontSize: '12px', fontWeight: '700', color: T.isLight ? 'var(--fg)' : '#fbbf24', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Film size={14} /> HDHub4u & Custom Direct Streams Supported
              </span>
              <p style={{ fontSize: '11px', color: T.isLight ? '#78716c' : '#a1a1aa', marginTop: '4px', lineHeight: '1.4', margin: '4px 0 0' }}>
                Paste any online streaming link from HDHub4u (HubCloud, FilePress, DoodStream) or direct MP4/M3U8 link to stream in synchronized clarity!
              </p>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '11px', color: T.isLight ? '#524538' : '#a1a1aa', marginBottom: '6px', fontWeight: '600' }}>
                Paste Stream / Embed / MP4 URL:
              </label>
              <input
                type="url"
                required
                placeholder="https://hubcloud... or https://..."
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  fontSize: '13px',
                  background: T.isLight ? '#ffffff' : 'rgba(255, 255, 255, 0.04)',
                  border: T.isLight ? '1px solid rgba(0, 0, 0, 0.12)' : '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '8px',
                  color: T.isLight ? '#1a1208' : '#f4f4f5',
                  outline: 'none'
                }}
                onFocus={(e) => (e.target.style.borderColor = 'var(--fg)')}
                onBlur={(e) => (e.target.style.borderColor = T.isLight ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 255, 255, 0.1)')}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '11px', color: T.isLight ? '#524538' : '#a1a1aa', marginBottom: '6px', fontWeight: '600' }}>
                Movie Title (Optional):
              </label>
              <input
                type="text"
                placeholder="e.g. Stree 2 (HDHub4u)"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  fontSize: '13px',
                  background: T.isLight ? '#ffffff' : 'rgba(255, 255, 255, 0.04)',
                  border: T.isLight ? '1px solid rgba(0, 0, 0, 0.12)' : '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '8px',
                  color: T.isLight ? '#1a1208' : '#f4f4f5',
                  outline: 'none'
                }}
                onFocus={(e) => (e.target.style.borderColor = 'var(--fg)')}
                onBlur={(e) => (e.target.style.borderColor = T.isLight ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 255, 255, 0.1)')}
              />
            </div>
            <button
              type="submit"
              style={{
                marginTop: '8px',
                padding: '11px 16px',
                fontSize: '12px',
                fontWeight: '700',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, var(--fg) 0%, var(--fg) 100%)',
                border: 'none',
                color: '#ffffff',
                boxShadow: '0 2px 10px var(--tint)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px'
              }}
            >
              <Play size={14} fill="#ffffff" /> Load Stream for Lounge
            </button>
          </form>
        )}

      {/* Floating Command Dock (Bottom Center) */}
      <div className="viam-command-dock-wrap" style={{ marginTop: '-12px', paddingTop: 0 }}>
        <input
          ref={dockFileInputRef}
          type="file"
          accept="video/*"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) startDockUpload(file);
          }}
        />

        {dockUpload?.status === 'error' ? (
          <section className="ai-quota-card cinema-upload-notice" role="alert">
            <AlertCircle size={20} aria-hidden="true" />
            <div>
              <h3>{dockUpload.code === 'UPLOAD_QUOTA_EXHAUSTED' ? 'Upload limit reached' : 'Upload unavailable'}</h3>
              <p>{dockUpload.error}</p>
              {dockUpload.code === 'UPLOAD_QUOTA_EXHAUSTED' && Number.isFinite(dockUpload.resetAt) && (
                <p>Uploads reset {new Date(dockUpload.resetAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}.</p>
              )}
              {dockUpload.code === 'UPLOAD_QUOTA_EXHAUSTED' && <a className="btn outline" href="/?page=usage">View usage</a>}
            </div>
            <button type="button" className="btn outline" aria-label="Dismiss upload notice" onClick={handleDockCancelUpload}><X size={16} /></button>
          </section>
        ) : dockUpload ? (
          <div className="viam-command-dock" style={{ gap: '12px', padding: '8px 10px 8px 16px' }}>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', fontSize: '0.82rem', fontWeight: 600, color: T.textPrimary }}>
                <span role="status" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {dockUpload.status === 'ready' ? `Ready to play · ${dockUpload.fileName}` : `Uploading ${dockUpload.fileName}`}
                </span>
                <span style={{ flexShrink: 0, color: T.textMuted1 }}>
                  {dockUpload.percent}%
                </span>
              </div>
              <div style={{ width: '100%', height: '5px', borderRadius: '9999px', background: T.isLight ? 'rgba(29, 29, 31, 0.10)' : 'rgba(255, 255, 255, 0.12)', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${dockUpload.percent}%`,
                    height: '100%',
                    borderRadius: '9999px',
                    background: T.isLight ? '#1D1D1F' : '#F5F5F7',
                    transition: 'width 0.2s ease'
                  }}
                />
              </div>
            </div>

            {dockUpload.playable && (
              <button
                type="button"
                className="viam-spotlight-action"
                onClick={handleDockPlayUploaded}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <Play size={13} strokeWidth={1.5} />
                <span>Play</span>
              </button>
            )}
            {dockUpload.status !== 'ready' && (
              <button
                type="button"
                className="viam-command-dock-trigger"
                onClick={handleDockCancelUpload}
              >
                <X size={13} strokeWidth={1.5} />
                <span>Cancel</span>
              </button>
            )}
          </div>
        ) : (
          <form
            className="viam-command-dock"
            style={{
              background: T.isLight ? 'rgba(255, 255, 255, 0.78)' : 'rgba(28, 28, 34, 0.76)',
              border: T.isLight ? '1px solid rgba(255, 255, 255, 0.90)' : '1px solid rgba(255, 255, 255, 0.16)',
              boxShadow: T.isLight ? '0 8px 32px rgba(0, 0, 0, 0.06)' : '0 12px 36px rgba(0, 0, 0, 0.35)'
            }}
            onSubmit={(e) => {
              e.preventDefault();
              const trimmed = searchQuery.trim();
              if (isLinkQuery(trimmed)) {
                handleDirectLinkPlay(trimmed);
                return;
              }
              if (aiChatMode || isSceneOrChatQuery(trimmed)) {
                handleSendAiSceneQuery(trimmed);
                return;
              }
              if (activeTab !== 'search') setActiveTab('search');
              setAiChatMode(false);
              handleSearchSubmit(e);
            }}
          >
            <button
              type="button"
              aria-label="Upload movie or video"
              title="Upload movie or video"
              onClick={() => setConfirmUploadOpen(true)}
              style={{
                width: '32px',
                height: '32px',
                minHeight: '32px',
                borderRadius: '9999px',
                border: T.isLight ? '1px solid rgba(255, 255, 255, 0.90)' : '1px solid rgba(255, 255, 255, 0.16)',
                background: T.isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.10)',
                color: T.textMuted1,
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
                flexShrink: 0
              }}
            >
              <Plus size={15} strokeWidth={1.5} />
            </button>

            <input
              type="text"
              aria-label="Search a movie title, paste a link, or describe a scene to chat with AI"
              placeholder={
                typeof window !== 'undefined' && window.innerWidth <= 768
                  ? (aiChatMode ? 'Ask AI follow-up...' : 'Search movie or AI...')
                  : (aiChatMode ? 'Ask a follow-up or search another movie...' : 'Search a movie title, paste a link, or describe a scene to chat with AI...')
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />

            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchQuery('');
                  setSearchError('');
                  setSearchResults({ movies: [], youtube: [] });
                }}
                style={{
                  border: 0,
                  background: 'transparent',
                  color: T.textMuted1,
                  cursor: 'pointer',
                  display: 'grid',
                  placeItems: 'center',
                  padding: '4px'
                }}
              >
                <X size={15} strokeWidth={1.5} />
              </button>
            )}

            <button
              type="button"
              className="viam-command-dock-trigger"
              onClick={() => setActiveTab('custom')}
            >
              <Globe size={13} strokeWidth={1.5} />
              <span>Link</span>
            </button>

            <button type="submit" className="viam-spotlight-action" disabled={isSearching || isAiLoading} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              {isLinkQuery(searchQuery) ? (
                <>
                  <Play size={13} strokeWidth={1.5} />
                  <span>Play</span>
                </>
              ) : (aiChatMode || isSceneOrChatQuery(searchQuery)) ? (
                <>
                  <Sparkles size={13} strokeWidth={1.5} />
                  <span>{isAiLoading ? 'Thinking...' : 'Ask AI'}</span>
                </>
              ) : (
                <span>{isSearching ? 'Searching...' : 'Search'}</span>
              )}
            </button>
          </form>
        )}

        <div className="viam-dock-warning" style={{ marginTop: '10px', fontSize: '12px', color: '#C95B5B', fontWeight: 500, textAlign: 'center' }}>
          {typeof window !== 'undefined' && window.innerWidth <= 768
            ? 'Searched movies may not play reliably. Upload local file for best results.'
            : 'Searched movies may not always play reliably. For the best seamless experience, upload your local file.'}
        </div>
      </div>

      {/* Upload Confirmation Dialog */}
      {confirmUploadOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="upload-confirm-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmUploadOpen(false);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1200,
            display: 'grid',
            placeItems: 'center',
            padding: '16px',
            background: 'rgba(29, 29, 31, 0.25)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)'
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '400px',
              padding: '24px',
              borderRadius: '24px',
              background: T.isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(28, 28, 34, 0.90)',
              backdropFilter: 'blur(24px) saturate(180%)',
              WebkitBackdropFilter: 'blur(24px) saturate(180%)',
              border: T.isLight ? '1px solid rgba(255, 255, 255, 0.90)' : '1px solid rgba(255, 255, 255, 0.16)',
              boxShadow: T.isLight ? '0 16px 40px rgba(29, 29, 31, 0.10)' : '0 20px 48px rgba(0, 0, 0, 0.45)',
              color: T.textPrimary
            }}
          >
            <h3 id="upload-confirm-title" style={{ margin: '0 0 8px', fontSize: '1.1rem', fontWeight: 600 }}>
              Are you sure you want to upload a movie or video?
            </h3>
            <p style={{ margin: '0 0 20px', fontSize: '0.88rem', color: T.textMuted1, lineHeight: 1.5 }}>
              Select an MP4 (H.264 / AAC) or WebM video from your device to stream in sync with your lounge.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="btn outline sm"
                autoFocus
                onClick={() => setConfirmUploadOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn solid sm"
                onClick={() => {
                  setConfirmUploadOpen(false);
                  dockFileInputRef.current?.click();
                }}
              >
                Choose file
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
  );

  if (inline) {
    return (
      <div style={{ width: '100%', height: '100%', overflowY: 'auto', background: 'transparent', border: 'none', display: 'flex', flexDirection: 'column' }}>
        {content}
      </div>
    );
  }

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      style={{
        cursor: 'pointer',
        background: T.isLight ? 'rgba(0, 0, 0, 0.45)' : 'rgba(9, 10, 15, 0.88)',
        backdropFilter: 'blur(24px)'
      }}
    >
      {content}
    </div>
  );
}
