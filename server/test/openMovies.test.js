const test = require('node:test');
const assert = require('node:assert/strict');
const { searchOpenMovies } = require('../services/openMovies');

test('archive alternatives stay on the same cut when Commons is unavailable', async t => {
  const request = t.mock.method(global, 'fetch', async url => {
    if (url.includes('commons.wikimedia.org')) throw new Error('offline');
    if (url.includes('advancedsearch')) return Response.json({ response: { docs: [
      { identifier: 'example', title: 'An example film' }, { identifier: '../other', title: 'Unexpected' }
    ] } });
    return Response.json({ files: [
      { name: 'Film.mp4', length: '640.5' },
      { name: 'Film_512kb.mp4', length: '640' },
      { name: 'Other.mp4', length: '640' },
      { name: 'Film.webm', length: '440' },
      { name: 'Private.mp4', length: '1200', private: true }
    ] });
  });
  const [first, second] = await Promise.all([searchOpenMovies('An example film'), searchOpenMovies('An example film')]);
  assert.deepEqual(first, second);
  assert.equal(first.length, 1);
  assert.deepEqual(first[0].servers.map(s => s.url), [
    'https://archive.org/download/example/Film.mp4',
    'https://archive.org/download/example/Film_512kb.mp4'
  ]);
  await searchOpenMovies('AN EXAMPLE FILM');
  assert.equal(request.mock.callCount(), 3);
});

test('Commons results survive Archive failure and exclude unrelated or external files', async t => {
  t.mock.method(global, 'fetch', async url => {
    if (url.includes('archive.org')) return new Response(null, { status: 503 });
    const pages = ['File:Test film.webm', 'File:Test film trailer.webm', 'File:Other.webm']
      .map((title, id) => ({ id, title, videoinfo: [{ duration: 600, height: 720, derivatives: [
        { src: 'https://upload.wikimedia.org/wikipedia/commons/test.webm', height: 720 },
        { src: 'https://example.test/wrong.mp4', height: 720 }
      ] }] }));
    return Response.json({ pages, query: { pages } });
  });
  const movies = await searchOpenMovies('Test film');
  assert.equal(movies.length, 1);
  assert.equal(movies[0].servers.length, 1);
  assert.equal(movies[0].url, 'https://upload.wikimedia.org/wikipedia/commons/test.webm');
});
