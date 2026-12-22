const test = require('node:test');
const assert = require('node:assert/strict');
const { createCatalog, embedUrl } = require('../services/hdplay4u');

test('movie index uses fixed listing pages, filters destinations and deduplicates IMDb IDs', async () => {
  const requests = [];
  const card = (id, title, lang) => '<article data-title="' + title + '" data-langs="' + lang +
    '" data-year="2026"><a href="/watch/' + id + '"><img src="https://other.test/img.png"></a></article>';
  const cat = createCatalog(async url => {
    requests.push(url);
    return url.endsWith('page=2') ? card('tt1234567', 'The Film', 'hi') + card('tt2345678', 'Classic', 'en') :
      card('tt1234567', 'The Film', 'hi') + card('tt1234567?bad', 'Wrong', 'hi') +
      '<a href="/?type=movie&amp;page=2">2</a>';
  }, async () => {});
  await Promise.all([cat.warm(), cat.warm()]);
  assert.deepEqual(requests, ['https://hdplay4u.tv/?type=movie', 'https://hdplay4u.tv/?type=movie&page=2']);
  assert.equal((await cat.search('HDPlay4u')).length, 2);
  const [match] = await cat.search('the film hindi');
  assert.equal(match.url, 'https://hdplay4u.tv/tt1234567');
  assert.equal(match.poster, null);
  assert.equal((await cat.search('HDPlay4u tt2345678'))[0].title, 'Classic');
  assert.equal(embedUrl('https://hdplay4u.tv.other.test/tt1234567'), null);
  assert.equal(embedUrl('https://hdplay4u.tv/tt1234567?token=private'), null);
});

test('player accepts only the expected frame, applies pending pause, and never echoes seeks', async t => {
  const { connectHdplay } = await import('../../client/src/utils/hdplayBridge.js');
  const origin = 'https://hdplay4u.tv';
  const listeners = new Map();
  const sent = [];
  const controls = [];
  const socket = { id: 'viewer', connected: true,
    on: (event, fn) => listeners.set(event, fn), off: event => listeners.delete(event),
    emit: (...args) => sent.push(args) };
  const frame = { contentWindow: { postMessage: (message, target) => {
    assert.equal(target, origin);
    controls.push(message);
  } } };
  global.window = { addEventListener: socket.on, removeEventListener: socket.off };
  const bridge = connectHdplay({ frame, socket, media: {
    url: origin + '/tt1234567', syncMasterId: 'host', isPlaying: true
  }, display() {}, onError: assert.fail, now: () => 0 });
  t.after(() => { bridge.destroy(); delete global.window; });
  const event = (name, extra = {}) => listeners.get('message')({
    origin, source: frame.contentWindow, data: { type: 'PLAYER_EVENT', source: 'play4u',
      data: { event: name, imdbId: 'tt1234567', currentTime: 32, duration: 300 } }, ...extra
  });
  event('loaded', { origin: 'https://other.test' });
  event('loaded', { source: {} });
  listeners.get('media-paused')({ currentTime: 32, syncMasterId: 'host' });
  assert.equal(controls.length, 0);
  event('loaded');
  assert.equal(controls.at(-2).time, 32);
  assert.equal(controls.at(-1).command, 'pause');
  event('seeked');
  event('play');
  assert.equal(controls.at(-1).command, 'pause');
  listeners.get('media-played')({ currentTime: 32, syncMasterId: 'host' });
  event('play');
  const before = controls.length;
  listeners.get('media-heartbeat')({ currentTime: 32.6, syncMasterId: 'host' });
  assert.equal(controls.length, before);
  listeners.get('media-heartbeat')({ currentTime: 35, syncMasterId: 'host' });
  assert.equal(controls.at(-1).time, 35);
  assert.deepEqual(sent, []);
  bridge.toggle();
  assert.deepEqual(sent, [['media-pause', { currentTime: 35 }]]);
  bridge.destroy();
  assert.equal(listeners.size, 0);
});
