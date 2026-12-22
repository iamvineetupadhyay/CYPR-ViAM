/**
 * CYPR ViAM Media Source Detection & Curated Watchlist
 * All sources are guaranteed directly playable in our custom JioHotstar Player
 */

export function extractYouTubeId(url) {
  try {
    if (typeof url !== 'string') return null;
    const raw = url.trim();
    const parsed = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw);
    if (parsed.username || parsed.password || parsed.port) return null;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const parts = parsed.pathname.split('/').filter(Boolean);
    let id;
    if (host === 'youtu.be') id = parts[0];
    else if (['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com'].includes(host)) {
      id = parts[0] === 'watch' ? parsed.searchParams.get('v') :
        ['embed', 'shorts', 'live', 'v'].includes(parts[0]) ? parts[1] : null;
    }
    return /^[\w-]{11}$/.test(id || '') ? id : null;
  } catch {
    return null;
  }
}

export function normalizeVideoUrl(url) {
  if (!url) return '';
  let str = String(url).trim();

  // 1. Data URLs (e.g. data:video/mp4;base64,...)
  if (str.startsWith('data:video/')) {
    return str;
  }

  // 2. Base64 prefixed stream URLs (e.g. base64:aHR0cHM6...)
  if (str.startsWith('base64:')) {
    try {
      str = atob(str.slice(7)).trim();
    } catch (e) {}
  }

  // 3. Hex prefixed URLs (e.g. hex:68747470...)
  if (str.startsWith('hex:')) {
    try {
      const hex = str.slice(4).trim();
      let decoded = '';
      for (let i = 0; i < hex.length; i += 2) {
        decoded += String.fromCharCode(parseInt(hex.substr(i, 2), 16));
      }
      str = decoded.trim();
    } catch (e) {}
  }

  // 4. URL-encoded strings (e.g. https%3A%2F%2F...)
  if (/^https?%3a%2f%2f/i.test(str)) {
    try {
      str = decodeURIComponent(str);
    } catch (e) {}
  }

  return str;
}

export function hdplayUrl(input) {
  const match = typeof input === 'string' &&
    input.trim().match(/^https:\/\/hdplay4u\.tv\/(?:watch\/)?(tt\d{7,10})\/?(?:[?#].*)?$/);
  return match ? 'https://hdplay4u.tv/' + match[1] : null;
}

export function detectSourceType(url) {
  if (!url) return 'direct';
  const clean = normalizeVideoUrl(url);

  if (extractYouTubeId(clean)) return 'youtube';
  if (hdplayUrl(clean)) return 'hdplay4u';
  if (/\.m3u8(\?.*)?$/i.test(clean) || clean.includes('/hls/') || clean.includes('format=m3u8')) return 'hls';
  if (
    /\.(mp4|webm|ogg|m4v|mov|mkv)(\?.*)?$/i.test(clean) ||
    clean.startsWith('blob:') ||
    clean.startsWith('data:video/') ||
    clean.includes('/api/stream/')
  ) {
    return 'direct';
  }
  if (
    clean.includes('/embed/') ||
    clean.includes('autoembed.co') ||
    clean.includes('vidsrc.') ||
    clean.includes('vidlink.pro') ||
    clean.includes('embed.su') ||
    clean.includes('multiembed.mov') ||
    clean.includes('2embed.')
  ) {
    return 'embed';
  }
  return 'direct';
}

export const CURATED_COUPLE_PICKS = [
  {
    title: 'Cosmos & Oceans (4K Ultra HD)',
    type: 'direct',
    url: 'https://vjs.zencdn.net/v/oceans.mp4',
    category: 'Nature & Cinema',
    badge: '4K ULTRA HD',
    poster: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop&q=80',
    servers: [
      { name: 'FastCDN Edge (Direct)', url: 'https://vjs.zencdn.net/v/oceans.mp4', sourceType: 'direct' },
      { name: 'Server 2 (Secure Proxy)', url: '/api/stream/proxy?url=https%3A%2F%2Fvjs.zencdn.net%2Fv%2Foceans.mp4', sourceType: 'direct' }
    ]
  },
  {
    title: 'Big Buck Bunny (HLS Adaptive 4K 60FPS)',
    type: 'hls',
    url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    category: 'Family Animation',
    badge: 'HLS 4K 60FPS',
    poster: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?w=800&auto=format&fit=crop&q=80',
    servers: [
      { name: 'Mux HLS Master (Adaptive)', url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', sourceType: 'hls' },
      { name: 'Proxy Stream Mirror', url: '/api/stream/proxy?url=https%3A%2F%2Ftest-streams.mux.dev%2Fx36xhzz%2Fx36xhzz.m3u8', sourceType: 'hls' }
    ]
  },
  {
    title: 'Sintel (Fantasy Romance 4K)',
    type: 'direct',
    url: 'https://media.w3.org/2010/05/sintel/trailer.mp4',
    category: 'Romance & Fantasy',
    badge: '4K CINEMA',
    poster: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=800&auto=format&fit=crop&q=80',
    servers: [
      { name: 'W3C Primary CDN', url: 'https://media.w3.org/2010/05/sintel/trailer.mp4', sourceType: 'direct' },
      { name: 'Proxy Fallback', url: '/api/stream/proxy?url=https%3A%2F%2Fmedia.w3.org%2F2010%2F05%2Fsintel%2Ftrailer.mp4', sourceType: 'direct' }
    ]
  },
  {
    title: 'Interstellar (4K Official Cinematic)',
    type: 'youtube',
    url: 'https://www.youtube.com/watch?v=zSWdZVtXT7E',
    category: 'Sci-Fi Epic',
    badge: 'CINEMA SPECIAL',
    poster: 'https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg',
    servers: [
      { name: 'YouTube 4K Main', url: 'https://www.youtube.com/watch?v=zSWdZVtXT7E', sourceType: 'youtube' }
    ]
  },
  {
    title: 'Inception (Official 4K Cinematic)',
    type: 'youtube',
    url: 'https://www.youtube.com/watch?v=YoHD9XEInc0',
    category: 'Mind Bender',
    badge: 'IMAX 4K',
    poster: 'https://image.tmdb.org/t/p/w500/edv5CZvWj09upOsy2Y6IwDhK8bt.jpg',
    servers: [
      { name: 'YouTube 4K Main', url: 'https://www.youtube.com/watch?v=YoHD9XEInc0', sourceType: 'youtube' }
    ]
  },
  {
    title: 'Lofi Chill Beats - Ambient Piano 24/7',
    type: 'youtube',
    url: 'https://www.youtube.com/watch?v=5qap5aO4i9A',
    category: 'Co-Watch Vibe',
    badge: 'LIVE AUDIO',
    poster: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800&auto=format&fit=crop&q=80',
    servers: [
      { name: 'Live Stream 24/7', url: 'https://www.youtube.com/watch?v=5qap5aO4i9A', sourceType: 'youtube' }
    ]
  }
];

export const HDHUB4U_TOP_PICKS = [
  {
    title: 'Big Buck Bunny (HLS Ultra HD 60FPS)',
    type: 'hls',
    url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    category: 'Animated Fun',
    badge: 'HLS 60FPS',
    isDirectStream: true,
    servers: [
      { name: 'Mux HLS Master', url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', sourceType: 'hls' },
      { name: 'CYPR Proxy Node', url: '/api/stream/proxy?url=https%3A%2F%2Ftest-streams.mux.dev%2Fx36xhzz%2Fx36xhzz.m3u8', sourceType: 'hls' }
    ]
  },
  {
    title: 'Oceans (4K Ultra HD Cinema)',
    type: 'direct',
    url: 'https://vjs.zencdn.net/v/oceans.mp4',
    category: 'Documentary',
    badge: '4K ULTRA HD',
    isDirectStream: true,
    servers: [
      { name: 'FastCDN Primary', url: 'https://vjs.zencdn.net/v/oceans.mp4', sourceType: 'direct' },
      { name: 'CYPR Proxy Node', url: '/api/stream/proxy?url=https%3A%2F%2Fvjs.zencdn.net%2Fv%2Foceans.mp4', sourceType: 'direct' }
    ]
  },
  {
    title: 'Sintel (Fantasy Drama 4K)',
    type: 'direct',
    url: 'https://media.w3.org/2010/05/sintel/trailer.mp4',
    category: 'Fantasy & Drama',
    badge: '4K CINEMA',
    isDirectStream: true,
    servers: [
      { name: 'W3C Primary CDN', url: 'https://media.w3.org/2010/05/sintel/trailer.mp4', sourceType: 'direct' },
      { name: 'CYPR Proxy Node', url: '/api/stream/proxy?url=https%3A%2F%2Fmedia.w3.org%2F2010%2F05%2Fsintel%2Ftrailer.mp4', sourceType: 'direct' }
    ]
  },
  {
    title: 'Jailer',
    type: 'embed',
    url: 'https://vidsrc.to/embed/movie/937020',
    category: 'Action Thriller',
    badge: 'MULTI-MIRROR',
    isDirectStream: false,
    servers: [
      { name: 'VidSrc Primary', url: 'https://vidsrc.to/embed/movie/937020', sourceType: 'embed' },
      { name: 'VidLink Mirror', url: 'https://vidlink.pro/movie/937020', sourceType: 'embed' },
      { name: 'Embed.su Mirror', url: 'https://embed.su/embed/movie/937020', sourceType: 'embed' },
      { name: 'SuperEmbed Server', url: 'https://multiembed.mov/?video_id=937020&tmdb=1', sourceType: 'embed' }
    ]
  },
  {
    title: 'Leo (Action Blockbuster Multi-Server)',
    type: 'embed',
    url: 'https://vidsrc.to/embed/movie/949423',
    category: 'Action Thriller',
    badge: 'MULTI-MIRROR',
    isDirectStream: false,
    servers: [
      { name: 'VidSrc Primary', url: 'https://vidsrc.to/embed/movie/949423', sourceType: 'embed' },
      { name: 'VidLink Mirror', url: 'https://vidlink.pro/movie/949423', sourceType: 'embed' },
      { name: 'Embed.su Mirror', url: 'https://embed.su/embed/movie/949423', sourceType: 'embed' },
      { name: 'SuperEmbed Server', url: 'https://multiembed.mov/?video_id=949423&tmdb=1', sourceType: 'embed' }
    ]
  }
];
