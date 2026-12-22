const { readPage } = require('./movieCatalogs');

const origin = 'https://hdplay4u.tv';
const normalize = text => text.normalize('NFKC').toLowerCase()
  .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim();

function embedUrl(input) {
  const match = typeof input === 'string' && input.match(/^https:\/\/hdplay4u\.tv\/(?:watch\/)?(tt\d{7,10})\/?$/);
  return match ? origin + '/' + match[1] : null;
}

function parseListing(html) {
  const movies = [];
  for (const [, card] of html.matchAll(/<article\b([^>]*>[\s\S]*?)<\/article>/gi)) {
    const title = card.match(/\bdata-title="([^"]{1,200})"/i)?.[1]
      ?.replace(/&quot;/g, '"').replace(/&#0*39;|&apos;/g, "'").replace(/&amp;/g, '&').trim();
    const id = card.match(/<a\b[^>]*\shref="\/watch\/(tt\d{7,10})"/i)?.[1];
    if (!title || !id) continue;
    const url = embedUrl(origin + '/' + id);
    if (!url) continue;
    const year = card.match(/data-year="(\d{4})"/)?.[1] || '';
    const poster = card.match(/\ssrc="(https:\/\/image\.tmdb\.org\/t\/p\/(?:w\d+|original)\/[\w-]+\.(?:jpg|webp|png))"/i)?.[1] || null;
    const hindi = (card.match(/data-langs="([a-z, ]+)"/)?.[1] || '').split(/,\s*/).includes('hi');
    movies.push({ id, title, year, poster, hindi, url, type: 'hdplay4u', source: 'HDPlay4u',
      servers: [{ name: 'HDPlay4u', url, sourceType: 'hdplay4u' }] });
  }
  const pages = [...html.matchAll(/href="\/\?type=movie&amp;page=(\d+)"/g)].map(m => Number(m[1]));
  return { movies, pages: Math.min(50, Math.max(1, ...pages)) };
}

// One shared index. Never send a user's search or room details to the provider.
function createCatalog(read = readPage, wait = () => new Promise(resolve => setTimeout(resolve, 1100))) {
  let index = new Map();
  let refresh;
  let next = 0;
  let ready = false;
  async function update() {
    const fresh = new Map();
    let pages = 1;
    for (let page = 1; page <= pages; page++) {
      if (page > 1) await wait();
      const html = await read(origin + '/?type=movie' + (page > 1 ? '&page=' + page : ''), 'hdplay4u');
      const parsed = parseListing(html);
      if (!parsed.movies.length) throw new Error('Movie listings unavailable');
      if (page === 1) pages = parsed.pages;
      for (const movie of parsed.movies) fresh.set(movie.id, movie);
      if (!index.size) index = fresh;
    }
    index = fresh;
    ready = true;
    next = Date.now() + 30 * 60_000;
  }

  function warm() {
    if (!refresh && Date.now() >= next) {
      refresh = update().catch(() => { next = Date.now() + 60_000; })
        .finally(() => { refresh = null; });
    }
    return refresh;
  }

  async function search(query) {
    const term = normalize(query).replace(/^hdplay4u\b/, '').trim();
    const task = warm();
    if (!index.size && task) {
      await Promise.race([task, new Promise(resolve => setTimeout(resolve, 1200))]);
    }
    if (!term && !/^hdplay4u\b/i.test(query.trim())) return [];
    const score = m => (normalize(m.title) === term ? 4 : 0) + (m.hindi ? 2 : 0) +
      (normalize(m.title).startsWith(term) ? 1 : 0);
    return [...index.values()].filter(m => !term || m.id === term ||
      normalize(m.title + ' ' + m.year + (m.hindi ? ' hindi' : '')).includes(term) ||
      (m.hindi && normalize(m.title + ' hindi').includes(term)))
      .sort((a,b) => score(b) - score(a));
  }
  return { warm, search, updating: () => !ready && Boolean(refresh), unavailable: () => !index.size && !refresh };
}

module.exports = { ...createCatalog(), createCatalog, parseListing, embedUrl };
