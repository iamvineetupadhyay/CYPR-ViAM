const catalogs = require('../services/movieCatalogs');
const { getLiveHdhubHost } = catalogs;

// 1. YouTube Search Scraper
async function searchYouTube(req, res) {
  const query = req.query.q;
  if (!query) return res.json({ results: [] });

  try {
    const response = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    });
    const html = await response.text();
    const match = html.match(/ytInitialData\s*=\s*({.+?});<\/script>/);

    const videos = [];
    if (match) {
      const data = JSON.parse(match[1]);
      const contents = data.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents[0]?.itemSectionRenderer?.contents || [];

      for (const item of contents) {
        if (item.videoRenderer) {
          const v = item.videoRenderer;
          videos.push({
            id: v.videoId,
            title: v.title?.runs?.[0]?.text || 'Video',
            url: `https://www.youtube.com/watch?v=${v.videoId}`,
            thumbnail: v.thumbnail?.thumbnails?.slice(-1)[0]?.url,
            duration: v.lengthText?.simpleText || '',
            type: 'youtube'
          });
          if (videos.length >= 8) break;
        }
      }
    }
    res.json({ results: videos });
  } catch (err) {
    console.error('[Search YouTube Error]', err);
    res.status(500).json({ error: 'Failed to search YouTube', results: [] });
  }
}

// 2. Open Movie Search & Embed Generator
async function searchMovies(req, res) {
  const query = req.query.q;
  if (!query) return res.json({ results: [] });

  try {
    const response = await fetch(`https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(query)}&api_key=15d2ea6d0dc1d476efbca3eba2b9bbfb`);
    const data = await response.json();

    const movies = (data.results || []).slice(0, 10).map((m) => ({
      id: m.id,
      tmdbId: m.id,
      title: m.title,
      year: m.release_date ? m.release_date.split('-')[0] : '',
      poster: m.poster_path ? `https://image.tmdb.org/t/p/w500${m.poster_path}` : null,
      overview: m.overview,
      rating: m.vote_average ? m.vote_average.toFixed(1) : null,
      type: 'embed',
      url: `https://autoembed.co/movie/tmdb/${m.id}`,
      servers: [
        { name: '⚡ Server 1 (AutoEmbed CDN)', url: `https://autoembed.co/movie/tmdb/${m.id}`, speed: 'Fast 1080p' },
        { name: '🔥 Server 2 (VidSrc.to Pro)', url: `https://vidsrc.to/embed/movie/${m.id}`, speed: 'Ultra 4K' },
        { name: '🌟 Server 3 (VidSrc.cc Multi)', url: `https://vidsrc.cc/v2/embed/movie/${m.id}`, speed: 'Full HD' },
        { name: '🚀 Server 4 (Embed.su HD)', url: `https://embed.su/embed/movie/${m.id}`, speed: 'Ultra Fast' },
        { name: '💎 Server 5 (VidLink Pro)', url: `https://vidlink.pro/movie/${m.id}`, speed: '4K Stream' },
        { name: '🎬 Server 6 (2Embed Multi)', url: `https://2embed.cc/embed/movie/${m.id}`, speed: 'High Speed' },
        { name: '🔮 Server 7 (SuperEmbed Direct)', url: `https://multiembed.mov/directstream.php?video_id=${m.id}&tmdb=1`, speed: 'Ultra HD' },
        { name: '🌸 Server 8 (WatchAnimeWorld HD)', url: `https://watchanimeworld.one/?s=${encodeURIComponent(m.title)}`, speed: 'Anime & Movies 4K' },
        { name: '🛡️ Server 9 (SmashyStream)', url: `https://embed.smashystream.com/playere.php?tmdb=${m.id}`, speed: 'Backup Server' },
        { name: '🌐 Server 10 (VidSrc.me Mirror)', url: `https://vidsrc.me/embed/movie?tmdb=${m.id}`, speed: 'Mirror HD' },
        { name: '🍿 Server 11 (MoviesAPI Club)', url: `https://moviesapi.club/movie/${m.id}`, speed: 'Fast' }
      ]
    }));

    res.json({ results: movies });
  } catch (err) {
    console.error('[Search Movie Error]', err);
    res.status(500).json({ error: 'Failed to search movies', results: [] });
  }
}

// 3. HDHub4u Live Search & Scrape Endpoint
async function searchHdhub4u(req, res) {
  const liveHost = await getLiveHdhubHost();
  const movies = await catalogs.search('hdhub4u', req.query.q || '');
  res.json({ liveHost, movies });
}

async function getHdhubHost(req, res) {
  const host = await getLiveHdhubHost();
  res.json({ liveHost: host });
}

async function resolveHdhub4u(req, res) {
  let pageUrl = req.query.url;
  const searchTitle = req.query.title;

  try {
    if (!pageUrl && searchTitle) {
      const matches = await catalogs.search('hdhub4u', searchTitle);
      pageUrl = matches[0]?.url;
    }

    const post = catalogs.allowedUrl(pageUrl, 'hdhub4u');
    let hdstreamUrl = catalogs.allowedUrl(pageUrl, 'player');
    if (!post && !hdstreamUrl) return res.status(400).json({ error: 'Choose a valid catalog result.' });
    pageUrl = post || hdstreamUrl;
    if (hdstreamUrl) hdstreamUrl = hdstreamUrl.replace('/file/', '/embed/');
    let html = '';
    let imdbId = null;
    let isSeries = false;
    let seasonNum = parseInt(req.query.season) || 1;
    let episodeNum = parseInt(req.query.episode) || 1;
    let totalEpisodes = 10;


    if (!hdstreamUrl) {
      html = await catalogs.readPage(pageUrl, 'hdhub4u');

      const imdbMatch = html.match(/imdb\.com\/title\/(tt\d+)/i);
      imdbId = imdbMatch ? imdbMatch[1] : null;

      isSeries = /season-?\d+|series|all-episodes|\bs\d{1,2}\b/i.test(pageUrl) || /<h1[^>]*>.*?(?:Season|Series|Episode|Episodes).*?<\/h1>/i.test(html);
      const seasonMatch = pageUrl.match(/season-?0?(\d+)/i) || html.match(/<h1[^>]*>.*?Season\s*0?(\d+).*?<\/h1>/i);
      seasonNum = parseInt(req.query.season) || (seasonMatch ? parseInt(seasonMatch[1]) : 1);
      episodeNum = parseInt(req.query.episode) || 1;

      const epMatches = [...html.matchAll(/(?:Episode|EP|Ep\.)\s*0?(\d{1,2})\b/gi)];
      const epsParsed = epMatches.map(m => parseInt(m[1])).filter(n => n > 0 && n <= 50);
      const epsFound = epsParsed.length > 0 ? Math.max(...epsParsed) : 10;
      totalEpisodes = Math.min(Math.max(epsFound, 8), 24);

      const hdstreamMatch = html.match(/href="([^"]*(?:hdstream4u|vidhide|streamhide)\.com\/(?:file|embed)\/[^"]*)"/i);
      hdstreamUrl = catalogs.allowedUrl(hdstreamMatch?.[1], 'player')?.replace('/file/', '/embed/');
    }

    const servers = [];
    if (servers.length === 0 && imdbId) {
      if (isSeries) {
        servers.push({ name: '⚡ Server 1 (AutoEmbed TV)', url: `https://autoembed.co/tv/imdb/${imdbId}/${seasonNum}/${episodeNum}`, sourceType: 'embed', speed: 'Fast 1080p' });
        servers.push({ name: '🔥 Server 2 (VidSrc.to TV)', url: `https://vidsrc.to/embed/tv/${imdbId}/${seasonNum}/${episodeNum}`, sourceType: 'embed', speed: 'Ultra 4K' });
        servers.push({ name: '🌟 Server 3 (VidSrc.cc TV)', url: `https://vidsrc.cc/v2/embed/tv/${imdbId}/${seasonNum}/${episodeNum}`, sourceType: 'embed', speed: 'Full HD' });
        servers.push({ name: '💎 Server 4 (VidLink TV)', url: `https://vidlink.pro/tv/${imdbId}/${seasonNum}/${episodeNum}`, sourceType: 'embed', speed: '4K Stream' });
      } else {
        servers.push({ name: '⚡ Server 1 (AutoEmbed CDN)', url: `https://autoembed.co/movie/imdb/${imdbId}`, sourceType: 'embed', speed: 'Fast 1080p' });
        servers.push({ name: '🔥 Server 2 (VidSrc.to Pro)', url: `https://vidsrc.to/embed/movie/${imdbId}`, sourceType: 'embed', speed: 'Ultra 4K' });
        servers.push({ name: '🌟 Server 3 (VidSrc.cc Multi)', url: `https://vidsrc.cc/v2/embed/movie/${imdbId}`, sourceType: 'embed', speed: 'Full HD' });
        servers.push({ name: '💎 Server 4 (VidLink Pro)', url: `https://vidlink.pro/movie/${imdbId}`, sourceType: 'embed', speed: '4K Stream' });
        servers.push({ name: '🚀 Server 5 (Embed.su HD)', url: `https://embed.su/embed/movie/${imdbId}`, sourceType: 'embed', speed: 'Ultra Fast' });
        servers.push({ name: '🔮 Server 6 (SuperEmbed Direct)', url: `https://multiembed.mov/directstream.php?video_id=${imdbId}`, sourceType: 'embed', speed: 'Ultra HD' });
      }
    }

    if (servers.length === 0) {
      // Try TMDB lookup by title or URL slug
      try {
        const rawSlug = pageUrl.split('/').filter(Boolean).pop() || '';
        const titleCandidate = searchTitle || rawSlug.replace(/-/g, ' ').replace(/\b(download|watch|online|free|full|movie|hindi|dubbed|480p|720p|1080p|2160p|4k|hdr|web dl|webrip|bluray|esub|hevc|all episodes|season \d+)\b/gi, '').trim();
        if (titleCandidate && titleCandidate.length > 2) {
          const tmdbRes = await fetch(`https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(titleCandidate)}&api_key=15d2ea6d0dc1d476efbca3eba2b9bbfb`, { signal: AbortSignal.timeout(3500) });
          const tmdbData = await tmdbRes.json();
          if (tmdbData.results && tmdbData.results.length > 0) {
            const topM = tmdbData.results[0];
            servers.push({ name: '⚡ Server 1 (AutoEmbed CDN)', url: `https://autoembed.co/movie/tmdb/${topM.id}`, sourceType: 'embed', speed: 'Fast 1080p' });
            servers.push({ name: '🔥 Server 2 (VidSrc.to Pro)', url: `https://vidsrc.to/embed/movie/${topM.id}`, sourceType: 'embed', speed: 'Ultra 4K' });
            servers.push({ name: '🌟 Server 3 (VidSrc.cc Multi)', url: `https://vidsrc.cc/v2/embed/movie/${topM.id}`, sourceType: 'embed', speed: 'Full HD' });
            servers.push({ name: '💎 Server 4 (VidLink Pro)', url: `https://vidlink.pro/movie/${topM.id}`, sourceType: 'embed', speed: '4K Stream' });
            servers.push({ name: '🚀 Server 5 (Embed.su HD)', url: `https://embed.su/embed/movie/${topM.id}`, sourceType: 'embed', speed: 'Ultra Fast' });
          }
        }
      } catch (e) {
        // Continue
      }
    }

    if (servers.length === 0 && hdstreamUrl) {
      servers.push({
        name: '🌐 Direct Embed Stream',
        url: hdstreamUrl,
        sourceType: 'embed',
        speed: 'Stream Player'
      });
    }

    const activeServer = servers[0];
    const finalActiveUrl = activeServer?.url || null;
    const finalSourceType = activeServer?.sourceType || (finalActiveUrl?.includes('.m3u8') ? 'hls' : 'embed');

    res.json({
      success: true,
      imdbId,
      isSeries,
      season: seasonNum,
      episode: episodeNum,
      totalEpisodes,
      sourceType: finalSourceType,
      subtitlesUrl: null,
      servers,
      activeUrl: finalActiveUrl
    });
  } catch (err) {
    console.error('[HDHub4u Resolve Error]', err);
    res.status(500).json({ error: err.message });
  }
}

function getSeriesServers(req, res) {
  const { imdbId, tmdbId, season = 1, episode = 1 } = req.query;
  const s = parseInt(season) || 1;
  const e = parseInt(episode) || 1;
  const id = imdbId || tmdbId;
  if (!id) return res.status(400).json({ error: 'Missing id' });

  const servers = [
    { name: '⚡ Server 1 (AutoEmbed TV)', url: `https://autoembed.co/tv/tmdb/${id}/${s}/${e}`, speed: 'Fast 1080p' },
    { name: '🔥 Server 2 (VidSrc.to Pro)', url: `https://vidsrc.to/embed/tv/${id}/${s}/${e}`, speed: 'Ultra 4K' },
    { name: '🌟 Server 3 (VidSrc.cc TV)', url: `https://vidsrc.cc/v2/embed/tv/${id}/${s}/${e}`, speed: 'Full HD' },
    { name: '🚀 Server 4 (Embed.su TV)', url: `https://embed.su/embed/tv/${id}/${s}/${e}`, speed: 'Ultra Fast' },
    { name: '💎 Server 5 (VidLink TV)', url: `https://vidlink.pro/tv/${id}/${s}/${e}`, speed: '4K Stream' },
    { name: '🎬 Server 6 (2Embed TV)', url: `https://2embed.cc/embed/tv/${id}&s=${s}&e=${e}`, speed: 'High Speed' },
    { name: '🔮 Server 7 (SuperEmbed TV)', url: `https://multiembed.mov/directstream.php?video_id=${id}&tmdb=1&s=${s}&e=${e}`, speed: 'Ultra HD' },
    { name: '🛡️ Server 8 (SmashyStream TV)', url: `https://embed.smashystream.com/playere.php?tmdb=${id}&season=${s}&episode=${e}`, speed: 'Backup' },
    { name: '🌐 Server 9 (VidSrc.me TV)', url: `https://vidsrc.me/embed/tv?imdb=${id}&season=${s}&episode=${e}`, speed: 'Mirror HD' },
    { name: '🍿 Server 10 (MoviesAPI Club)', url: `https://moviesapi.club/movie/${id}`, speed: 'Fast' }
  ];

  res.json({
    success: true,
    season: s,
    episode: e,
    servers,
    activeUrl: servers[0].url
  });
}

const DBService = require('../services/dbService');

async function searchAll(req, res) {
  const query = req.query.q;
  if (!query) return res.json({ movies: [], youtube: [] });

  // Log search activity for AI personalization
  if (req.user) DBService.logActivity(req.user.email, req.user.name, null, 'search', query);

  try {
    const fetchMoviePromise = fetch(`https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(query)}&api_key=15d2ea6d0dc1d476efbca3eba2b9bbfb`, {
      signal: AbortSignal.timeout(2500)
    }).then((r) => r.json()).catch(() => ({ results: [] }));

    const fetchYtPromise = fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      },
      signal: AbortSignal.timeout(3500)
    }).then((r) => r.text()).catch(() => '');

    const [moviesData, ytHtml, hindi] = await Promise.all([
      fetchMoviePromise, fetchYtPromise, require('../services/hindiMovies').searchHindi(query).catch(() => [])
    ]);

    let movies = [];
    if (Array.isArray(moviesData?.results)) {
      movies = moviesData.results.slice(0, 8).map((m) => ({
        id: m.id,
        tmdbId: m.id,
        title: m.title,
        year: m.release_date ? m.release_date.split('-')[0] : '',
        poster: m.poster_path ? `https://image.tmdb.org/t/p/w500${m.poster_path}` : null,
        rating: m.vote_average ? m.vote_average.toFixed(1) : null,
        type: 'embed',
        url: `https://autoembed.co/movie/tmdb/${m.id}`,
        servers: [
          { name: '⚡ Server 1 (AutoEmbed CDN)', url: `https://autoembed.co/movie/tmdb/${m.id}`, speed: 'Fast 1080p' },
          { name: '🔥 Server 2 (VidSrc.to Pro)', url: `https://vidsrc.to/embed/movie/${m.id}`, speed: 'Ultra 4K' },
          { name: '🌟 Server 3 (VidSrc.cc Multi)', url: `https://vidsrc.cc/v2/embed/movie/${m.id}`, speed: 'Full HD' },
          { name: '🚀 Server 4 (Embed.su HD)', url: `https://embed.su/embed/movie/${m.id}`, speed: 'Ultra Fast' },
          { name: '💎 Server 5 (VidLink Pro)', url: `https://vidlink.pro/movie/${m.id}`, speed: '4K Stream' },
          { name: '🎬 Server 6 (2Embed Multi)', url: `https://2embed.cc/embed/movie/${m.id}`, speed: 'High Speed' },
          { name: '🔮 Server 7 (SuperEmbed Direct)', url: `https://multiembed.mov/directstream.php?video_id=${m.id}&tmdb=1`, speed: 'Ultra HD' },
          { name: '🛡️ Server 8 (SmashyStream)', url: `https://embed.smashystream.com/playere.php?tmdb=${m.id}`, speed: 'Backup Server' },
          { name: '🌐 Server 9 (VidSrc.me Mirror)', url: `https://vidsrc.me/embed/movie?tmdb=${m.id}`, speed: 'Mirror HD' },
          { name: '🍿 Server 10 (MoviesAPI Club)', url: `https://moviesapi.club/movie/${m.id}`, speed: 'Fast' }
        ]
      }));
    }

    let youtube = [];
    if (ytHtml) {
      const match = ytHtml.match(/ytInitialData\s*=\s*({.+?});<\/script>/);
      if (match) {
        let data;
        try { data = JSON.parse(match[1]); } catch { data = {}; }
        const contents = data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents?.[0]?.itemSectionRenderer?.contents || [];
        for (const item of contents) {
          if (item.videoRenderer) {
            const v = item.videoRenderer;
            youtube.push({
              id: v.videoId,
              title: v.title?.runs?.[0]?.text || 'Video',
              url: `https://www.youtube.com/watch?v=${v.videoId}`,
              thumbnail: v.thumbnail?.thumbnails?.slice(-1)[0]?.url,
              duration: v.lengthText?.simpleText || '',
              type: 'youtube'
            });
            if (youtube.length >= 8) break;
          }
        }
      }
    }

    const featured = new Set(hindi.flatMap(m => m.servers.map(s => s.url)));
    // Voice commands play the first movie. Keep exact matches ahead of partial titles.
    const exact = hindi.find(m => m.title.toLowerCase() === query.trim().toLowerCase());
    const combined = exact ? [exact, ...movies, ...hindi.filter(m => m !== exact)] : [...movies, ...hindi];
    res.json({ movies: combined, youtube: youtube.filter(v => !featured.has(v.url)) });
  } catch (err) {
    console.error('[Combined Search Error]', err);
    res.status(500).json({ error: 'Search failed', movies: [], youtube: [] });
  }
}

// 8. Neural AI Semantic Search
async function searchNeural(req, res) {
  const query = req.query.q;
  if (!query || !query.trim()) {
    return res.json({ matches: [], movies: [], youtube: [] });
  }

  try {
    const GroqService = require('../services/groqService');
    const matches = await GroqService.resolveNeuralSearch(query.trim());

    if (matches && matches.length > 0) {
      // Search TMDB for all resolved candidates
      const moviePromises = matches.map(async (match) => {
        try {
          const tmdbRes = await fetch(
            `https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(match.title)}&api_key=15d2ea6d0dc1d476efbca3eba2b9bbfb`,
            { signal: AbortSignal.timeout(3500) }
          );
          if (tmdbRes.ok) {
            const data = await tmdbRes.json();
            const m = data.results?.[0];
            if (m) {
              return {
                id: m.id,
                tmdbId: m.id,
                title: m.title,
                year: m.release_date ? m.release_date.split('-')[0] : (match.year ? String(match.year) : ''),
                poster: m.poster_path ? `https://image.tmdb.org/t/p/w500${m.poster_path}` : null,
                backdrop: m.backdrop_path ? `https://image.tmdb.org/t/p/w780${m.backdrop_path}` : null,
                overview: m.overview || match.whyMatch,
                whyWatch: match.whyMatch,
                rating: m.vote_average ? m.vote_average.toFixed(1) : '8.0',
                type: 'embed',
                url: `https://autoembed.co/movie/tmdb/${m.id}`,
                servers: [
                  { name: '⚡ Server 1 (AutoEmbed CDN)', url: `https://autoembed.co/movie/tmdb/${m.id}`, speed: 'Fast 1080p' },
                  { name: '🔥 Server 2 (VidSrc.to Pro)', url: `https://vidsrc.to/embed/movie/${m.id}`, speed: 'Ultra 4K' },
                  { name: '🌟 Server 3 (VidSrc.cc Multi)', url: `https://vidsrc.cc/v2/embed/movie/${m.id}`, speed: 'Full HD' },
                  { name: '🚀 Server 4 (Embed.su HD)', url: `https://embed.su/embed/movie/${m.id}`, speed: 'Ultra Fast' }
                ]
              };
            }
          }
        } catch (e) {}
        return null;
      });

      const resolvedMovies = (await Promise.all(moviePromises)).filter(Boolean);
      if (resolvedMovies.length > 0) {
        return res.json({ movies: resolvedMovies, youtube: [], matches });
      }

      const topTitle = matches[0].title;
      req.query.q = topTitle;
      return searchAll(req, res);
    }

    return searchAll(req, res);
  } catch (err) {
    console.error('[Neural Search Controller Error]', err);
    res.status(500).json({ error: 'Neural search failed', matches: [], movies: [], youtube: [] });
  }
}

// 9. WatchAnimeWorld Dedicated Search & Scrape Endpoint
async function searchWatchAnimeWorld(req, res) {
  const anime = await catalogs.search('watchanimeworld', req.query.q || '');
  res.json({ anime });
}

// 10. WatchAnimeWorld Deep Page & Stream Resolver
async function resolveWatchAnimeWorld(req, res) {
  const pageUrl = req.query.url || '';
  const searchTitle = req.query.title || '';

  try {
    let extractedIframes = [];
    if (pageUrl) {
      if (!catalogs.allowedUrl(pageUrl, 'watchanimeworld')) return res.status(400).json({ error: 'Choose a valid catalog result.' });
      try {
        const html = await catalogs.readPage(pageUrl, 'watchanimeworld');
        extractedIframes = catalogs.playerFrames(html);
      } catch { /* Continue with the title search. */ }
    }

    // Clean title for TMDB matching
    let cleanTitle = (searchTitle || '').replace(/<[^>]+>/g, '').replace(/&#038;/g, '&');
    cleanTitle = cleanTitle.replace(/\s*[\(\[\{]?(?:Hindi|Tamil|Telugu|Japanese|Dubbed|Subbed|Download|Watch|Online|480p|720p|1080p|HD|Full Movie|Season \d+|Episodes?)[^\)\]\}]*[\)\]\}]?/gi, '').trim();
    cleanTitle = cleanTitle.replace(/\s*-\s*Watch Now.*/gi, '').trim();

    if (!cleanTitle && pageUrl) {
      const parts = pageUrl.split('/').filter(Boolean);
      cleanTitle = parts[parts.length - 1].replace(/-/g, ' ');
    }

    let tmdbMovie = null;
    let tmdbTv = null;
    if (cleanTitle) {
      try {
        const [resM, resT] = await Promise.all([
          fetch(`https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(cleanTitle)}&api_key=15d2ea6d0dc1d476efbca3eba2b9bbfb`, { signal: AbortSignal.timeout(3000) }).then(r => r.json()).catch(() => null),
          fetch(`https://api.themoviedb.org/3/search/tv?query=${encodeURIComponent(cleanTitle)}&api_key=15d2ea6d0dc1d476efbca3eba2b9bbfb`, { signal: AbortSignal.timeout(3000) }).then(r => r.json()).catch(() => null)
        ]);
        const normalizeTitle = value => String(value || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
        const matches = value => normalizeTitle(value) === normalizeTitle(cleanTitle);
        tmdbMovie = resM?.results?.find(m => matches(m.title) || matches(m.original_title));
        tmdbTv = resT?.results?.find(m => matches(m.name) || matches(m.original_name));
        if (pageUrl.includes('/series/')) tmdbMovie = null;
        if (pageUrl.includes('/movies/')) tmdbTv = null;
      } catch (err) {
        console.warn('[TMDB Search Warning]', err.message);
      }
    }

    const servers = [];

    // 1. Add direct iframe embeds extracted from WatchAnimeWorld post page
    extractedIframes.forEach((iframeUrl, idx) => {
      servers.push({
        name: `🌸 Server ${servers.length + 1} (WatchAnimeWorld Direct ${idx + 1})`,
        url: iframeUrl,
        sourceType: 'embed',
        speed: 'Anime Player'
      });
    });

    // 2. Add high-speed 4K/1080p Movie Embed Servers if TMDB Movie found
    if (tmdbMovie) {
      const mId = tmdbMovie.id;
      servers.push({ name: `⚡ Server ${servers.length + 1} (AutoEmbed 4K Anime)`, url: `https://autoembed.co/movie/tmdb/${mId}`, sourceType: 'embed', speed: 'Fast 1080p' });
      servers.push({ name: `🔥 Server ${servers.length + 1} (VidSrc.to Pro Anime)`, url: `https://vidsrc.to/embed/movie/${mId}`, sourceType: 'embed', speed: 'Ultra 4K' });
      servers.push({ name: `🌟 Server ${servers.length + 1} (VidSrc.cc Multi HD)`, url: `https://vidsrc.cc/v2/embed/movie/${mId}`, sourceType: 'embed', speed: 'Full HD' });
      servers.push({ name: `🚀 Server ${servers.length + 1} (Embed.su HD)`, url: `https://embed.su/embed/movie/${mId}`, sourceType: 'embed', speed: 'Ultra Fast' });
      servers.push({ name: `💎 Server ${servers.length + 1} (VidLink 4K)`, url: `https://vidlink.pro/movie/${mId}`, sourceType: 'embed', speed: '4K Stream' });
      servers.push({ name: `🎬 Server ${servers.length + 1} (2Embed Multi)`, url: `https://2embed.cc/embed/movie/${mId}`, sourceType: 'embed', speed: 'High Speed' });
      servers.push({ name: `🔮 Server ${servers.length + 1} (SuperEmbed Direct)`, url: `https://multiembed.mov/directstream.php?video_id=${mId}&tmdb=1`, sourceType: 'embed', speed: 'Ultra HD' });
      servers.push({ name: `🍿 Server ${servers.length + 1} (MoviesAPI Club)`, url: `https://moviesapi.club/movie/${mId}`, sourceType: 'embed', speed: 'Fast' });
    }

    // 3. Add TV Series Embed Servers if TMDB TV found
    if (tmdbTv) {
      const tId = tmdbTv.id;
      servers.push({ name: `📺 Server ${servers.length + 1} (AutoEmbed TV Series)`, url: `https://autoembed.co/tv/tmdb/${tId}/1/1`, sourceType: 'embed', speed: 'TV Fast 1080p' });
      servers.push({ name: `🔥 Server ${servers.length + 1} (VidSrc.to TV Series)`, url: `https://vidsrc.to/embed/tv/${tId}/1/1`, sourceType: 'embed', speed: 'TV Ultra 4K' });
      servers.push({ name: `🌟 Server ${servers.length + 1} (VidSrc.cc TV Series)`, url: `https://vidsrc.cc/v2/embed/tv/${tId}/1/1`, sourceType: 'embed', speed: 'TV Full HD' });
      servers.push({ name: `🚀 Server ${servers.length + 1} (Embed.su TV Series)`, url: `https://embed.su/embed/tv/${tId}/1/1`, sourceType: 'embed', speed: 'TV Ultra' });
      servers.push({ name: `💎 Server ${servers.length + 1} (VidLink TV Series)`, url: `https://vidlink.pro/tv/${tId}/1/1`, sourceType: 'embed', speed: 'TV 4K' });
    }

    if (!servers.length) return res.status(404).json({ error: 'No player found for this title.', servers: [] });

    const activeUrl = servers[0].url;

    res.json({
      success: true,
      title: cleanTitle || searchTitle || 'Anime Movie',
      url: activeUrl,
      activeUrl,
      servers
    });
  } catch (err) {
    console.error('[WatchAnimeWorld Resolve Error]', err);
    res.status(500).json({ error: 'Failed to resolve anime player', servers: [] });
  }
}

module.exports = {
  searchYouTube,
  searchMovies,
  searchHdhub4u,
  getHdhubHost,
  resolveHdhub4u,
  getSeriesServers,
  searchAll,
  searchNeural,
  searchWatchAnimeWorld,
  resolveWatchAnimeWorld
};

