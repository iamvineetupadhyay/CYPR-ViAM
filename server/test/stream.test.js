const test = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const express = require('express');

process.env.CYPR_DATA_DIR = require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'viam-stream-'));
for (const key of ['TURSO_DATABASE_URL', 'TURSO_AUTH_TOKEN', 'B2_KEY_ID', 'CLOUDFLARE_R2_ACCESS_KEY_ID']) delete process.env[key];
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.STREAM_CHUNK_SIZE_BYTES = '65536';
const db = require('../services/dbService');
const streams = require('../services/streamManager');
const { RoomStore } = require('../services/roomStore');
const { generateToken } = require('../utils/crypto');

test('private progressive playback waits for missing chunks and charges once', async t => {
  const app = express();
  app.use('/api/stream', require('../routes/streamRoutes'));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const root = 'http://127.0.0.1:' + server.address().port + '/api/stream';
  const id = randomBytes(16).toString('hex');
  t.after(async () => {
    server.close();
    server.closeAllConnections();
    await streams.cleanStream(id);
  });
  const room = RoomStore.createOrGetRoom('testroom', { maxCapacity: 2 });
  const users = {};
  for (const name of ['host', 'guest', 'outside']) {
    const user = { id: name, name, password: 'unused', email: name + '@example.test' };
    db.createUser(user);
    if (name !== 'outside') room.users.set(name, user);
    users[name] = { Authorization: 'Bearer ' + generateToken(user) };
  }
  const chunk = index => fetch(root + '/upload-chunk', {
    method: 'POST', body: Buffer.alloc(65536, index + 1),
    headers: { ...users.host, 'Content-Type': 'application/octet-stream', 'x-stream-id': id,
      'x-room-id': room.roomId, 'x-start-byte': String(index * 65536),
      'x-file-size': '196608', 'x-chunk-index': String(index), 'x-total-chunks': '3' }
  });
  for (const index of [0, 2, 2]) assert.equal((await chunk(index)).status, 200);
  assert.equal(db.getUserQuota('host@example.test').used, 1);
  const url = root + '/video/' + id;
  const access = headers => fetch(url + '/access', { method: 'POST', headers });
  assert.equal((await access(users.outside)).status, 403);
  assert.equal((await fetch(url)).status, 403);
  const grant = await access(users.guest);
  assert.equal(grant.status, 200);
  const cookie = grant.headers.get('set-cookie').split(';')[0];
  const read = range => fetch(url, { headers: { cookie, range }, signal: AbortSignal.timeout(4000) });
  assert.equal((await read('bytes=196608-')).status, 416);
  assert.equal(await (await read('bytes=-1')).text(), String.fromCharCode(3));
  const interrupted = await read('bytes=0-');
  const pending = assert.rejects(interrupted.arrayBuffer(), error => error.name === 'TypeError');
  RoomStore.removeUserFromRoom(room.roomId, 'guest');
  await pending;
  assert.equal((await read('bytes=0-')).status, 403);
  room.users.set('guest', { id: 'guest' });
  const response = await read('bytes=65535-131072');
  assert.equal(response.status, 206);
  const data = response.arrayBuffer();
  await new Promise(resolve => setTimeout(resolve, 50));
  assert.equal((await chunk(1)).status, 200);
  assert.deepEqual(Buffer.from(await data), Buffer.concat([Buffer.of(1), Buffer.alloc(65536, 2), Buffer.of(3)]));
  assert.equal(db.getVideoUsage('host@example.test')[0].uploadedBytes, 196608);
  RoomStore.removeUserFromRoom(room.roomId, 'guest');
  assert.equal((await read('bytes=0-')).status, 403);
});
