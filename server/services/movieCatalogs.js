const cache = new Map();
const pending = new Map();
const animeOrigin = 'https://watchanimeworld.one';
const hubOrigin = 'https://new18.hdhub4u.cl';
const feed = 'https://search.pingora.fyi/collections/post/documents/search';
const roots = {
  hdplay4u: /^hdplay4u\.tv$/,
  hdhub4u: /^(?:new\d+\.|www\.)?hdhub4u\.cl$/,
  watchanimeworld: /^(?:www\.)?watchanimeworld\.one$/,
  player: /^(?:www\.)?(?:hdstream4u|vidhide|streamhide)\.com$/
};

function allowedUrl(value, source, base) {
  if (typeof value !== 'string' || !value || value.length > 2048) return null;
  try {
    const url = new URL(value, base);
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
        !roots[source]?.test(url.hostname)) return null;
    if (source === 'hdplay4u' && (url.pathname !== '/' || url.searchParams.get('type') !== 'movie')) return null;
    if (source === 'player' && !/^\/(file|embed)\/[\w-]+/.test(url.pathname)) return null;
    return url.href;
  } catch { return null; }
}

async function read(url, signal) {
  const res = await fetch(url, { signal, redirect: 'error' });
  if (!res.ok) {
    await res.body?.cancel();
    throw new Error('Catalog unavailable');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    size += chunk.length;
    if (size > 2000000) throw new Error('Catalog response too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function readPage(url, source, signal = AbortSignal.timeout(5000)) {
  const target = allowedUrl(url, source);
  if (!target) throw new Error('Unsupported catalog URL');
  return read(target, signal);
}

let hostPromise;
let refreshAt = 0;
function getLiveHdhubHost() {
  if (!hostPromise || Date.now() >= refreshAt) {
    refreshAt = Date.now() + 600000;
    hostPromise = read('https://h4.suncdn.org/host/', AbortSignal.timeout(1600))
      .then(text => {
        const host = Buffer.from(JSON.parse(text).c, 'base64').toString();
        const allowed = allowedUrl(host, 'hdhub4u');
        return allowed ? new URL(allowed).origin : hubOrigin;
      }).catch(() => hubOrigin);
  }
  return hostPromise;
}

function playerFrames(html) {
  const urls = new Set();
  for (const [, src] of html.matchAll(/<iframe\b[^>]*?\s(?:data-)?src=["']([^"']+)["']/gi)) {
    const url = allowedUrl(src, 'player', animeOrigin);
    if (url) urls.add(url);
  }
  return [...urls].slice(0, 5);
}

const normalize = s => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim();
function parsePosts(html, source, base, query) {
  const results = new Map();
  const term = normalize(query);
  const blocks = source === 'hdhub4u' ? /<figure\b[^>]*>([\s\S]*?)<\/figure>/gi : /<article\b[^>]*>([\s\S]*?)<\/article>/gi;
  for (const [, block] of html.matchAll(blocks)) {
    const href = block.match(/<a\b[^>]*?\shref=["']([^"']+)["']/i)?.[1];
    const img = block.match(/<img\b[^>]*>/i)?.[0] || '';
    const title = block.match(/<h2\b[^>]*>(.*?)<\/h2>/is)?.[1] || img.match(/\salt=["']([^"']+)/i)?.[1];
    const poster = img.match(/\s(?:data-)?src=["']([^"']+)/i)?.[1];
    add(href, title, poster);
    if (results.size >= (source === 'hdhub4u' && !term ? 80 : 8)) break;
  }
  return [...results.values()];

  function add(href, title, poster) {
    const url = allowedUrl(href, source, base);
    if (!url || !title || /^\/(?:$|category\/|tag\/|wp-)/i.test(new URL(url).pathname)) return;
    const rawTitle = title.replace(/<[^>]*>/g, '').replace(/&(?:amp|#0*38);/g, '&').replace(/^(?:Image|Download)\s+/i, '').trim().slice(0, 220);
    if (!rawTitle || (term && !normalize(rawTitle).includes(term))) return;
    const year = rawTitle.match(/\(((?:19|20)\d{2})\)/)?.[1] || '';
    const name = rawTitle.split(/\s*(?:\((?:19|20)\d{2}\)|\[)/)[0].trim() || rawTitle;
    let image = null;
    try {
      const src = new URL(poster, base);
      if (src.protocol === 'https:' && (src.hostname === 'image.tmdb.org' || src.origin === base) && poster) image = src.href;
    } catch { /* Missing poster. */ }
    results.set(url, { id: url, url, title: name, year, rawTitle, poster: image, source, type: 'embed' });
  }
}

async function lookup(source, q) {
  const base = source === 'hdhub4u' ? await getLiveHdhubHost() : animeOrigin;
  const signal = AbortSignal.timeout(4500);
  if (source === 'hdhub4u' && q) {
    const params = new URLSearchParams({ q, query_by: 'post_title,category,stars,director,imdb_id', limit: '8', highlight_fields: 'none' });
    let data;
    try {
      data = JSON.parse(await read(feed + '?' + params, signal));
    } catch {
      // The public feed may be offline. Filter only posts from the public listing.
      const listing = await search('hdhub4u', '');
      return listing.filter(item => normalize(item.rawTitle).includes(normalize(q))).slice(0, 8);
    }
    return data.hits.slice(0, 8).flatMap(({ document: doc }) => {
      const url = allowedUrl(doc?.permalink, source, base);
      if (!url || typeof doc.post_title !== 'string' || new URL(url).pathname === '/') return [];
      const title = doc.post_title.replace(/<[^>]*>/g, '').trim().slice(0, 220);
      if (!normalize(title).includes(normalize(q))) return [];
      const poster = /^https:\/\/image\.tmdb\.org\//.test(doc.thumbnail) ? doc.thumbnail : null;
      return [{ id: url, url, title, rawTitle: title, poster, source, type: 'embed' }];
    });
  }
  const url = source === 'hdhub4u' ? base + '/?t=1' : base + (q ? '/?s=' + encodeURIComponent(q) : '/');
  return parsePosts(await readPage(url, source, signal), source, base, q);
}

async function search(source, query) {
  if (!['hdhub4u', 'watchanimeworld'].includes(source) || typeof query !== 'string') return [];
  const q = query.trim().slice(0, 100);
  if (q && !normalize(q)) return [];
  const key = source + ':' + q.toLowerCase();
  const hit = cache.get(key);
  if (hit?.expires > Date.now()) return hit.items;
  if (pending.has(key)) return pending.get(key);
  if (pending.size >= 12) return [];
  const task = lookup(source, q).catch(() => []).then(items => {
    if (cache.size >= 100) cache.delete(cache.keys().next().value);
    cache.set(key, { items, expires: Date.now() + (items.length ? 180000 : 30000) });
    return items;
  }).finally(() => pending.delete(key));
  pending.set(key, task);
  return task;
}

module.exports = { allowedUrl, getLiveHdhubHost, playerFrames, readPage, search, parsePosts };
