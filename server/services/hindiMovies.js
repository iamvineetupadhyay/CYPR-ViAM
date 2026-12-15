// Publisher IDs stay stable across channel renames.
const publishers = new Map([
  ['UCyoXW-Dse7fURq30EWl_CUA', 'Goldmines'],
  ['UCOF23vGxkbhN4wl7ROrgXsA', 'Goldmines Bollywood'],
  ['UC9Gc7V2a2y6nScxIVnrN1Tg', 'Goldmines Comedy'],
  ['UCvUctuMp58UD_kQtcWcNCjw', 'Goldmines Premiere'],
  ['UCu7Hg0f3rxqZ6qs-188ZbjQ', 'Goldmines Dishoom'],
  ['UCCrw5RBWF9i8VPt4IxL8IsQ', 'Goldmines Cineplex'],
  ['UCkv0CuXfQcPXqXW9nidO6gA', 'Goldmines Multiplex'],
  ['UCF1JIbMUs6uqoZEY1Haw0GQ', 'Shemaroo'],
  ['UCBOmfqgTZi7yDp4-3Lr_3lA', 'Shemaroo Movies'],
  ['UC0PKLLmL8pIJLjOI1gBH_pA', 'Shemaroo Comedy'],
  ['UCttswd4LKpAop_8zjebr8jg', 'Shemaroo 2000s'],
  ['UC3ar28GS6o1p0m_wabfk2zw', 'Pen Movies'],
  ['UCxz2c50dBGCGDbbbZ8LesNQ', 'Zee Cinema'],
  ['UCEKWXRsfUHkan-D_ljU8Asw', 'Rajshri'],
  ['UCmL1WlDI8UkXDXCXcBQN9CA', 'Ultra Bollywood'],
  ['UC6FvHUSDY5e_VVNVAYaNsAw', 'Ultra Movie World'],
  ['UCO7oJs9vrfYIN_rDYjlN7Ig', 'Ultra Cinema'],
  ['UCkl4PpjvRdCYThDPDlfzcQQ', 'Ultra Action Hits'],
  ['UCX3wXnsJnWxHZfqle6fLZKw', 'RDC Movie'],
  ['UCX52tYZiEh_mHoFja3Veciw', 'Eros Universe'],
  ['UCjBwQ6M9QyCgO5Pp-TQRFUA', 'RKD Studios'],
  ['UC_Qan_w2z9EVG-NS0f2g6XQ', 'Soham Rockstar'],
  ['UCvv-gzXIoMY68hCr82TXelg', 'DRJ Records'],
  ['UCy-AB5ehLFqh1FtCVIH4Q3A', 'Eagle Home Entertainments'],
  ['UCMXMp7LDQXeQnoBnbze_hpA', 'PlayMovies'],
  ['UCkVF2PNHACXdkSHO6fLtezg', '2000s Ki Filmein'],
  ['UC0Efi3WTrX8wZNvloFvZLiA', 'Filmy Deewane']
]);

// Only pair manually matched cuts. Similar titles may be remakes or sequels.
const backups = new Map([
  ['9etEvaXxWE0', ['_9L7dS8lzWY', 'Goldmines Comedy']],
  ['Us6pVG4NK8Q', ['N7AXTu0Qfkw', 'Shemaroo']]
]);

function film(id, title, source, duration = '') {
  const versions = [[id, source]];
  if (backups.has(id)) versions.push(backups.get(id));
  const servers = versions.map(([videoId, name]) => ({
    name, sourceType: 'youtube', url: 'https://www.youtube.com/watch?v=' + videoId
  }));
  return { id, title, source, duration, type: 'youtube', servers, url: servers[0].url,
    poster: 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg' };
}

// Search remains useful when the upstream results page is unavailable.
const picks = [
  ['9etEvaXxWE0', 'Hera Pheri', 'Goldmines', 'हेरा फेरी'],
  ['Us6pVG4NK8Q', 'Phir Hera Pheri', 'Shemaroo Movies', 'फिर हेरा फेरी'],
  ['6olmUpDMLnQ', 'Nail Polish', 'Zee Cinema', 'नेल पॉलिश'],
  ['w849fnZIuPk', 'Pati Patni', 'Rajshri', 'पति पत्नी'],
  ['d_1Q7DaSnBU', 'Chatrapathi', 'Pen Movies', 'छत्रपति'],
  ['SQIEJUnTYSE', 'Waaris', 'Goldmines Bollywood', 'वारिस'],
  ['pVypRGz6aUs', 'Tanu Weds Manu Returns', 'Ultra Bollywood', 'तनु वेड्स मनु रिटर्न्स'],
  ['SG0bvpT101c', 'Ardh', 'Shemaroo Movies', 'अर्ध'],
  ['2kPcIC3-bPs', 'Sarfira', 'RKD Studios', 'सरफिरा'],
  ['LkxBlce895c', 'Dhruva (Hindi dubbed)', 'Goldmines Premiere', 'ध्रुवा'],
  ['1odS6ynbWNo', 'World Famous Lover (Hindi dubbed)', 'Goldmines', 'वर्ल्ड फेमस लवर'],
  ['xeCBD7RXYXw', 'Red (Hindi dubbed)', 'Goldmines Dishoom', 'रेड'],
  ['BZ4X90ULloM', 'King No 1 (Hindi dubbed)', 'Goldmines Multiplex', 'किंग नंबर 1']
];

const normalize = s => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
const includesTitle = (title, term) => (' ' + normalize(title) + ' ').includes(' ' + term + ' ');
const cache = new Map();
const pending = new Map();

async function lookup(q, term) {
  const signal = AbortSignal.timeout(3300);
  const params = new URLSearchParams({ search_query: q + ' Hindi full movie', gl: 'IN', hl: 'en' });
  const res = await fetch('https://www.youtube.com/results?' + params, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' },
    signal, redirect: 'error'
  });
  if (!res.ok) return [];
  const raw = (await res.text()).match(/ytInitialData\s*=\s*({.+?});<\/script>/);
  if (!raw) return [];
  const sections = JSON.parse(raw[1]).contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
  const candidates = new Map();
  for (const section of sections) {
    for (const { videoRenderer: v } of section.itemSectionRenderer?.contents || []) {
      const publisher = publishers.get(v?.ownerText?.runs?.[0]?.navigationEndpoint?.browseEndpoint?.browseId);
      const title = v?.title?.runs?.[0]?.text;
      const duration = v?.lengthText?.simpleText;
      if (!publisher || !/^[\w-]{11}$/.test(v.videoId) || !/^[1-4]:\d\d:\d\d$/.test(duration) ||
          typeof title !== 'string' || (term && !includesTitle(title, term)) ||
          /\b(trailer|teaser|review|explained|compilation|jukebox|part [12])\b/i.test(title)) continue;
      candidates.set(v.videoId, film(v.videoId, title.slice(0, 160), publisher, duration));
    }
  }
  const checked = await Promise.allSettled([...candidates.values()].slice(0, 5).map(async item => {
    const response = await fetch('https://www.youtube.com/oembed?' + new URLSearchParams({ url: item.url, format: 'json' }),
      { signal, redirect: 'error' });
    if (response.ok && (await response.json()).type === 'video') return item;
  }));
  return checked.map(r => r.value).filter(Boolean);
}

async function searchHindi(query) {
  const q = normalize(query).slice(0, 100);
  if (q.length < 2) return [];
  const term = q.replace(/\b(hindi|full movie|bollywood|dubbed|movies?)\b/g, ' ').replace(/हिन्दी|हिंदी/g, ' ').replace(/\s+/g, ' ').trim();
  const local = picks.filter(([, title, , alias]) => term ? includesTitle(title, term) || includesTitle(alias, term)
    : !q.includes('dubbed') || title.includes('dubbed'))
    .sort((a,b) => Number(normalize(b[1]) === term) - Number(normalize(a[1]) === term))
    .map(([id, title, source]) => film(id, title, source));
  if (local.length > 3 || (!term && !local.length) || q.length < 3) return local;
  if (cache.get(q)?.expires > Date.now()) return cache.get(q).movies;
  if (pending.has(q)) return pending.get(q);
  if (pending.size >= 6) return local;
  const task = lookup(q, term).catch(() => []).then(found => {
    const known = new Set(local.flatMap(m => m.servers.map(s => s.url)));
    const movies = [...local, ...found.filter(m => !known.has(m.url))];
    if (cache.size >= 150) cache.delete(cache.keys().next().value);
    cache.set(q, { movies, expires: Date.now() + (found.length ? 600000 : 30000) });
    return movies;
  }).finally(() => pending.delete(q));
  pending.set(q, task);
  return task;
}

module.exports = { searchHindi };
