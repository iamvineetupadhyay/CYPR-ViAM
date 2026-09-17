/**
 * CYPR ViAM Media Source Detection & Curated Watchlist
 * All sources are guaranteed directly playable in our custom JioHotstar Player
 */

export function extractYouTubeId(url) {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11) ? match[2] : null;
}

export function detectSourceType(url) {
  if (!url) return 'direct';
  if (extractYouTubeId(url)) return 'youtube';
  if (/\.m3u8(\?.*)?$/i.test(url)) return 'hls';
  if (/\.(mp4|webm|ogg|m4v|mov)(\?.*)?$/i.test(url) || url.startsWith('blob:') || url.includes('/api/stream/video/')) return 'direct';
  return 'embed';
}

export const CURATED_COUPLE_PICKS = [
  {
    title: 'Tears of Steel (Sci-Fi 4K Cinema)',
    type: 'direct',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
    category: 'Sci-Fi Action',
    badge: '4K ULTRA HD',
    poster: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=800&auto=format&fit=crop&q=80'
  },
  {
    title: 'Sintel (Fantasy Romance 4K)',
    type: 'direct',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
    category: 'Romance & Fantasy',
    badge: '4K CINEMA',
    poster: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop&q=80'
  },
  {
    title: 'Big Buck Bunny (Animation 4K)',
    type: 'direct',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    category: 'Family Animation',
    badge: '4K 60FPS',
    poster: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?w=800&auto=format&fit=crop&q=80'
  },
  {
    title: 'Elephants Dream (Sci-Fi 1080p)',
    type: 'direct',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
    category: 'Sci-Fi Mystery',
    badge: '1080p HD',
    poster: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=800&auto=format&fit=crop&q=80'
  },
  {
    title: 'Interstellar (4K Official Cinematic)',
    type: 'youtube',
    url: 'https://www.youtube.com/watch?v=zSWdZVtXT7E',
    category: 'Sci-Fi Epic',
    badge: 'HOTSTAR SPECIAL',
    poster: 'https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg'
  },
  {
    title: 'Inception (Official 4K Cinematic)',
    type: 'youtube',
    url: 'https://www.youtube.com/watch?v=YoHD9XEInc0',
    category: 'Mind Bender',
    badge: 'IMAX 4K',
    poster: 'https://image.tmdb.org/t/p/w500/edv5CZvWj09upOsy2Y6IwDhK8bt.jpg'
  },
  {
    title: 'Lofi Chill Beats - Ambient Piano 24/7',
    type: 'youtube',
    url: 'https://www.youtube.com/watch?v=5qap5aO4i9A',
    category: 'Co-Watch Vibe',
    badge: 'LIVE AUDIO',
    poster: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800&auto=format&fit=crop&q=80'
  }
];

export const HDHUB4U_TOP_PICKS = [
  {
    title: 'Tears of Steel (Sci-Fi 4K Cinema)',
    type: 'direct',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
    category: 'Sci-Fi Action',
    badge: '4K ULTRA HD',
    isDirectStream: true
  },
  {
    title: 'Sintel (Fantasy Drama 4K)',
    type: 'direct',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
    category: 'Fantasy & Drama',
    badge: '4K CINEMA',
    isDirectStream: true
  },
  {
    title: 'Big Buck Bunny (Ultra HD 4K 60FPS)',
    type: 'direct',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    category: 'Animated Fun',
    badge: '4K 60FPS',
    isDirectStream: true
  },
  {
    title: 'Elephants Dream (Sci-Fi Classic)',
    type: 'direct',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
    category: 'Sci-Fi Drama',
    badge: '1080p HD',
    isDirectStream: true
  },
  {
    title: 'For Bigger Blazes (Action Demo)',
    type: 'direct',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    category: 'Action Thriller',
    badge: '1080p HDR',
    isDirectStream: true
  },
  {
    title: 'For Bigger Escapes (Adventure 4K)',
    type: 'direct',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    category: 'Adventure',
    badge: '4K HDR',
    isDirectStream: true
  }
];
