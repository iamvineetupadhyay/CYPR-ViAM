const test = require('node:test');
const assert = require('node:assert/strict');
const { searchHindi } = require('../services/hindiMovies');

test('Hindi aliases keep sequels separate during a catalog outage', async t => {
  t.mock.method(global, 'fetch', async () => { throw new Error('offline'); });
  const movies = await searchHindi('हेरा फेरी');
  assert.deepEqual(movies.map(m => m.title), ['Hera Pheri', 'Phir Hera Pheri']);
  assert.equal(new Set(movies.flatMap(m => m.servers.map(s => s.url))).size, 4);
  assert.ok((await searchHindi('Hindi dubbed')).every(m => m.title.includes('dubbed')));
});

test('publisher, duration, ID and embed checks run once per concurrent search', async t => {
  const video = (videoId, duration = '2:15:00', publisher = 'UCyoXW-Dse7fURq30EWl_CUA') => ({
    videoRenderer: { videoId, title: { runs: [{ text: 'Example Hindi full movie' }] },
      ownerText: { runs: [{ navigationEndpoint: { browseEndpoint: { browseId: publisher } } }] },
      lengthText: { simpleText: duration } }
  });
  const contents = [video('abcdefghijk'), video('abcdefghijk'), video('unavailable'),
    video('bogus/url!!'), video('short123456', '4:30'), video('unknown1234', '1:20:00', 'other')];
  const data = { contents: { twoColumnSearchResultsRenderer: { primaryContents: {
    sectionListRenderer: { contents: [{ itemSectionRenderer: { contents } }] }
  } } } };
  const request = t.mock.method(global, 'fetch', async url => {
    if (url.includes('/results?')) return new Response('ytInitialData = ' + JSON.stringify(data) + ';</script>');
    if (url.includes('unavailable')) return new Response(null, { status: 401 });
    return Response.json({ type: 'video' });
  });
  const [a, b] = await Promise.all([searchHindi('Example'), searchHindi('example')]);
  assert.deepEqual(a, b);
  assert.deepEqual(a.map(m => m.url), ['https://www.youtube.com/watch?v=abcdefghijk']);
  assert.equal(request.mock.callCount(), 3);
});
