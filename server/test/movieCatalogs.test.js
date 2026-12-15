const test = require('node:test');
const assert = require('node:assert/strict');
const catalogs = require('../services/movieCatalogs');

test('catalog cards keep their own title, image and post link', () => {
  const html = `<figure><a href="/"><img alt="Logo"></a></figure>
    <article><h2>Example series</h2><img src="//image.tmdb.org/a.jpg"><a href="/series/example/"></a></article>
    <article><h2>Another show</h2><a href="/series/another/"></a></article>
    <article><h2>Example ad</h2><a href="https://example.org/ad"></a></article>`;
  const cards = catalogs.parsePosts(html, 'watchanimeworld', 'https://watchanimeworld.one', 'example');
  assert.equal(cards.length, 1);
  assert.equal(cards[0].title, 'Example series');
  assert.equal(cards[0].poster, 'https://image.tmdb.org/a.jpg');
  assert.equal(cards[0].url, 'https://watchanimeworld.one/series/example/');
});

test('catalog page requests and frames use explicit HTTPS origins', () => {
  assert.equal(catalogs.allowedUrl('https://watchanimeworld.one.example.org/film', 'watchanimeworld'), null);
  assert.equal(catalogs.allowedUrl('http://new18.hdhub4u.cl/title', 'hdhub4u'), null);
  assert.equal(catalogs.allowedUrl('https://new18.hdhub4u.cl/title', 'hdhub4u'), 'https://new18.hdhub4u.cl/title');
  const frames = catalogs.playerFrames('<iframe src="https://example.org/ad"></iframe><iframe data-src="https://vidhide.com/embed/movie"></iframe>');
  assert.deepEqual(frames, ['https://vidhide.com/embed/movie']);
});

test('concurrent searches share requests and skip inaccessible sources', async t => {
  const request = t.mock.method(global, 'fetch', async () => new Response('unavailable', { status: 403 }));
  const search = () => catalogs.search('watchanimeworld', 'Test series');
  assert.deepEqual(await Promise.all([search(), search()]), [[], []]);
  assert.deepEqual(await search(), []);
  assert.equal(request.mock.callCount(), 1);
});

test('a blocked search feed falls back to matching listings only', async t => {
  t.mock.method(global, 'fetch', async url => {
    if (url.includes('suncdn.org')) return Response.json({ c: Buffer.from('https://new18.hdhub4u.cl/').toString('base64') });
    if (url.includes('pingora.fyi')) return new Response('', { status: 403 });
    return new Response('<figure><a href="/example/"><img alt="Example (2025)"></a></figure>');
  });
  const results = await catalogs.search('hdhub4u', 'Example');
  assert.equal(results[0].year, '2025');
  assert.equal(results[0].url, 'https://new18.hdhub4u.cl/example/');
  assert.deepEqual(await catalogs.search('hdhub4u', 'Different film'), []);
});
