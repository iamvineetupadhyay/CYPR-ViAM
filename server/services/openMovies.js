const cache = new Map();
const pending = new Map();
const headers = { 'User-Agent': 'CYPR-VIAM/1.0 (https://cypr-viam.onrender.com)' };

async function json(url, signal) {
  const response = await fetch(url, { signal, headers });
  if (!response.ok) throw new Error('Catalog unavailable');
  return response.json();
}

function movie(id, title, source, poster, servers, year = '') {
  return { id, title, source, poster, year, type: 'direct', url: servers[0].url, servers };
}

async function archive(q, signal) {
  const params = new URLSearchParams({
    q: '(collection:feature_films OR (language:(hin OR hindi) AND licenseurl:*)) AND mediatype:movies AND title:("' + q + '")',
    'sort[]': 'downloads desc', rows: '3', output: 'json'
  });
  for (const field of ['identifier', 'title', 'year']) params.append('fl[]', field);
  const data = await json('https://archive.org/advancedsearch.php?' + params, signal);
  const results = await Promise.allSettled(data.response.docs.slice(0, 3).map(async doc => {
    const id = doc.identifier;
    if (!/^[\w-][\w.-]{0,160}$/.test(id) || typeof doc.title !== 'string') return;
    const item = await json('https://archive.org/metadata/' + id, signal);
    if (item.is_dark || item.metadata?.['access-restricted-item'] === 'true') return;
    const files = item.files.filter(f => !f.private && /\.(mp4|webm)$/i.test(f.name) &&
      !/[/\\]/.test(f.name) && Number(f.length) >= 300).sort((a,b) => b.length - a.length);
    if (!files.length) return;
    // Keep only alternate encodes of the same cut, never a trailer or another episode.
    const stem = f => f.name.replace(/(?:_512kb)?\.(mp4|webm)$/i, '');
    const servers = files.filter(f => stem(f) === stem(files[0]) && Math.abs(f.length - files[0].length) < 2)
      .slice(0, 3).map(f => ({
        name: /_512kb/i.test(f.name) ? 'Archive low bandwidth' : 'Internet Archive',
        url: 'https://archive.org/download/' + id + '/' + encodeURIComponent(f.name), sourceType: 'direct'
      }));
    return movie('ia-' + id, doc.title, 'Internet Archive', 'https://archive.org/services/img/' + id, servers, String(doc.year || ''));
  }));
  return results.map(r => r.value).filter(Boolean);
}

async function commons(q, signal) {
  const root = 'https://commons.wikimedia.org/';
  const { pages } = await json(root + 'w/rest.php/v1/search/page?' +
    new URLSearchParams({ q: q + ' filetype:video', limit: '5' }), signal);
  const ids = pages.filter(p => Number.isInteger(p.id) && p.title.startsWith('File:')).map(p => p.id);
  if (!ids.length) return [];
  const data = await json(root + 'w/api.php?' + new URLSearchParams({
    action: 'query', format: 'json', pageids: ids.join('|'), prop: 'videoinfo',
    viprop: 'url|size|mime|derivatives', viurlwidth: '360'
  }), signal);
  return ids.flatMap(id => {
    const page = data.query.pages[id];
    const v = page?.videoinfo?.[0];
    if (!v || !(v.duration >= 300)) return [];
    const title = page.title.slice(5).replace(/\.\w+$/, '');
    const words = title.normalize('NFKC').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim().toLowerCase();
    if (!(' ' + words + ' ').includes(' ' + q.toLowerCase() + ' ') ||
        /\b(trailer|excerpt|interview|news|speech|press conference)\b/i.test(words) ||
        words.length > q.length + 45) return [];
    const formats = [...(v.derivatives || []), { src: v.url, height: v.height }]
      .filter(f => /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/[^?#]+\.(webm|mp4)(\?|$)/i.test(f.src))
      .sort((a,b) => Math.abs(a.height - 720) - Math.abs(b.height - 720));
    const servers = [...new Set(formats.map(f => f.src))].slice(0, 4).map(url => ({
      name: 'Wikimedia Commons', url, sourceType: 'direct'
    }));
    if (!servers.length) return [];
    return [movie('wm-' + id, title, 'Wikimedia Commons', v.thumburl, servers)];
  });
}

// Only use progressive MP4 files. Never start a peer connection or embed a catalog page.
const libraries = new Map([
  ['vod.newellijay.tv', 'vod.newellijay.tv'],
  ['tube.pompat.us', 'tube.pompat.us'],
  ['peertube.watch', 'peertubewatch.b-cdn.net'],
  ['spectra.video', 'spectra-prod.us-east-1.linodeobjects.com']
]);

async function publicFilms(q, signal) {
  if (q.length < 3) return [];
  const params = new URLSearchParams({ search: q, count: '30', durationMin: '3600', nsfw: 'false' });
  const read = async url => {
    const response = await fetch(url, { signal, headers, redirect: 'error' });
    if (!response.ok) throw new Error('Film library unavailable');
    return response.json();
  };
  const matches = v => typeof v.name === 'string' && !v.nsfw && !v.isLive &&
    v.duration >= 3600 && v.licence?.id === 7 && [2, 10].includes(v.category?.id) &&
    v.name.toLowerCase().includes(q.toLowerCase());
  const { data } = await read('https://sepiasearch.org/api/v1/search/videos?' + params);
  const candidates = data.filter(v => libraries.has(v.channel?.host) && matches(v) &&
    /^[a-f0-9-]{36}$/.test(v.uuid)).slice(0, 3);
  const results = await Promise.allSettled(candidates.map(async v => {
    const host = v.channel.host;
    const item = await read('https://' + host + '/api/v1/videos/' + v.uuid);
    if (!matches(item) || item.uuid !== v.uuid || item.privacy?.id !== 1 || item.state?.id !== 1) return;
    const servers = item.files.filter(f => typeof f.fileUrl === 'string' &&
      f.fileUrl.startsWith('https://' + libraries.get(host) + '/') &&
      /^\/(?:static\/)?(?:web-videos|videos)\/[\w-]+\.mp4$/.test(new URL(f.fileUrl).pathname) &&
      !/[?#\\]/.test(f.fileUrl))
      .sort((a,b) => Math.abs(a.resolution.id - 720) - Math.abs(b.resolution.id - 720))
      .slice(0, 4).map(f => ({ name: host + ' ' + f.resolution.id + 'p', url: f.fileUrl, sourceType: 'direct' }));
    if (servers.length) return movie('pt-' + v.uuid, item.name.slice(0, 160), host, null, servers);
  }));
  return results.map(r => r.value).filter(Boolean);
}

async function searchOpenMovies(query) {
  const q = query.normalize('NFKC').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim().slice(0, 100);
  if (q.length < 2) return [];
  const key = q.toLowerCase();
  const hit = cache.get(key);
  if (hit?.expires > Date.now()) return hit.movies;
  if (pending.has(key)) return pending.get(key);
  if (pending.size >= 12) return [];
  const signal = AbortSignal.timeout(6000);
  const task = Promise.allSettled([archive(q, signal), commons(q, signal), publicFilms(q, signal)]).then(results => {
    const movies = results.flatMap(r => r.status === 'fulfilled' ? r.value : []);
    if (cache.size >= 120) cache.delete(cache.keys().next().value);
    cache.set(key, { movies, expires: Date.now() + (movies.length ? 300000 : 15000) });
    return movies;
  }).finally(() => pending.delete(key));
  pending.set(key, task);
  return task;
}

module.exports = { searchOpenMovies };
