const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomBytes } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { Server } = require('socket.io');
const { io } = require('../../client/node_modules/socket.io-client');

process.env.CYPR_DATA_DIR = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'viam-rooms-'));
delete process.env.TURSO_DATABASE_URL;
delete process.env.TURSO_AUTH_TOKEN;
process.env.JWT_SECRET = randomBytes(32).toString('hex');
const db = require('../services/dbService');
const { roomsDB } = require('../services/roomStore');
const { generateToken } = require('../utils/crypto');
const register = require('../sockets/roomHandler');
const server = new Server();
server.use(require('../middleware/socketAuth').socketAuthMiddleware);
server.on('connection', socket => register(server, socket, {}));
server.listen(0);
const clients = [];
test.after(async () => {
  clients.forEach(client => client.disconnect());
  await server.close();
  for (const room of roomsDB.values()) clearTimeout(room.cleanupTimer);
});

async function connect(id) {
  const account = { id, name: id, handle: id, email: id + '@example.test', password: 'unused', discoverable: true };
  if (id) db.createUser(account, { findme: 'everyone', inviteme: 'everyone', empty: 'never' });
  const client = io('http://127.0.0.1:' + server.httpServer.address().port, {
    transports: ['websocket'], auth: id ? { token: generateToken(account) } : {}
  });
  clients.push(client);
  await once(client, 'connect');
  return client;
}

const reserve = (client, options, passcode = '') => client.timeout(3000).emitWithAck('join-room', {
  isCreateMode: true, passcode, options: {
    createOnly: true, name: 'Film night', requestId: randomBytes(16).toString('hex'), ...options
  }
});

async function join(client, roomId, event, passcode) {
  const result = once(client, event, { signal: AbortSignal.timeout(3000) });
  client.emit('join-room', { roomId, passcode });
  return (await result)[0];
}

test('guest gets an immediate rejection', async () => {
  assert.equal((await reserve(await connect(), {})).code, 'AUTH_REQUIRED');
});

for (const accessType of ['invite', 'approve', 'pass']) {
  test(accessType + ' reservations, retries, schedule, access and free room limit', async () => {
    const host = await connect('host_' + accessType);
    const guest = await connect('guest_' + accessType);
    const other = await connect('other_' + accessType);
    const invitee = '@guest_' + accessType;
    const password = accessType === 'pass' ? '12345' : '';
    if (password) assert.equal((await reserve(host, { accessType }, '    ')).code, 'INVALID_PASSWORD');
    assert.equal((await reserve(host, { accessType, startsAt: Date.now() - 1 }, password)).code, 'INVALID_START');
    for (const later of [false, true]) {
      const startsAt = later ? Date.now() + 1200 : null;
      const options = { accessType, invitee, startsAt, requestId: randomBytes(16).toString('hex') };
      const invitation = accessType === 'invite' && once(guest, 'room-invitation', { signal: AbortSignal.timeout(3000) });
      const result = await reserve(host, options, password);
      assert.ifError(result.error);
      const { roomId } = result;
      assert.match(roomId, /^viam-[a-z2-9]{6}$/);
      if (invitation) assert.equal((await invitation)[0].roomId, roomId);
      roomsDB.delete(roomId);
      assert.equal((await reserve(host, options, password)).roomId, roomId);
      const listed = once(host, 'my-rooms-response', { signal: AbortSignal.timeout(3000) });
      host.emit('get-my-rooms', {});
      assert.ok((await listed)[0].activeRooms.some(r => r.roomId === roomId));
      if (later) {
        for (const client of [host, guest]) {
          assert.equal((await join(client, roomId, 'room-error', password)).code, 'ROOM_SCHEDULED');
        }
        await new Promise(resolve => setTimeout(resolve, startsAt - Date.now() + 15));
      }
      if (accessType === 'approve') assert.equal((await join(guest, roomId, 'room-error')).code, 'HOST_OFFLINE');
      assert.equal((await join(host, roomId, 'room-joined')).isHost, true);
      if (accessType === 'invite') assert.equal((await join(other, roomId, 'room-error')).code, 'INVITE_REQUIRED');
      if (password) assert.equal((await join(guest, roomId, 'room-error', 'wrong')).code, 'PASSCODE_INVALID');
      if (accessType === 'approve') {
        const request = once(host, 'knock-request', { signal: AbortSignal.timeout(3000) });
        await join(guest, roomId, 'knock-pending');
        const joined = once(guest, 'room-joined', { signal: AbortSignal.timeout(3000) });
        host.emit('knock-accept', { targetSocketId: (await request)[0].requestId });
        assert.equal((await joined)[0].roomId, roomId);
      } else {
        assert.equal((await join(guest, roomId, 'room-joined', password)).isHost, false);
      }
    }
    assert.equal((await reserve(host, { accessType, invitee }, password)).code, 'ROOM_LIMIT');
  });
}
