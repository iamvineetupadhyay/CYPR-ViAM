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
server.on('connection', socket => {
  const state = {};
  register(server, socket, state);
  require('../sockets/chatHandler')(server, socket, state);
  require('../sockets/webrtcHandler')(server, socket, state);
  require('../sockets/mediaHandler')(server, socket, state);
});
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

async function history(client, roomId) {
  const received = once(client, 'initial-chat-history', { signal: AbortSignal.timeout(3000) });
  client.emit('get-chat-history', { roomId });
  return (await received)[0];
}

async function sync(client) {
  const response = once(client, 'initial-media-state', { signal: AbortSignal.timeout(3000) });
  client.emit('media-sync-request');
  return (await response)[0];
}

test('room switches remove prior membership, preserve disabled services and cancel old knocks', async () => {
  const owner = await connect('owner_switch');
  const guest = await connect('viewer_switch');
  const first = await reserve(owner, { accessType: 'approve' });
  const second = await reserve(owner, { accessType: 'pass', chatEnabled: false, avEnabled: false }, '2345');
  roomsDB.delete(second.roomId);
  await join(owner, first.roomId, 'room-joined');
  await join(guest, first.roomId, 'knock-pending');
  const guestState = server.sockets.sockets.get(guest.id).data.roomState;
  assert.ok(!guestState.currentRoom);
  const result = await join(guest, second.roomId, 'room-joined', '2345');
  assert.equal(result.chatEnabled, false);
  assert.equal(result.avEnabled, false);
  const previous = roomsDB.get(first.roomId);
  assert.equal(previous.waitingUsers.size, 0);
  await join(owner, second.roomId, 'room-joined');
  assert.equal(previous.users.size, 0);
  assert.equal(server.sockets.sockets.get(owner.id).rooms.has(first.roomId), false);
  const received = [];
  for (const event of ['chat-message-received', 'call-invite', 'cinema-cam-request']) {
    owner.on(event, () => received.push(event));
  }
  guest.emit('chat-message', { text: 'test' });
  guest.emit('call-invite', { isVideo: false });
  guest.emit('cinema-cam-request', {});
  await sync(guest);
  await sync(owner);
  assert.deepEqual(received, []);
  assert.equal(db.getRoomMessages(second.roomId).length, 0);
});

test('private messages stay private, only the author can delete, and kicks clear membership', async () => {
  const owner = await connect('owner_chat');
  const guest = await connect('viewer_chat');
  const { roomId } = await reserve(owner, { accessType: 'pass', hostOnlySeek: true }, '1234');
  await join(owner, roomId, 'room-joined');
  await join(guest, roomId, 'room-joined', '1234');
  const messageId = 'private-note';
  const received = once(guest, 'chat-message-received', { signal: AbortSignal.timeout(3000) });
  owner.emit('chat-message', { id: messageId, recipientSocketId: guest.id, text: '/play draft', isAI: true });
  assert.equal((await received)[0].isAI, false);
  guest.emit('message-delete', { messageId });
  assert.equal((await history(guest, roomId)).length, 1);
  assert.equal(db.getRoomMessages(roomId).length, 1);
  assert.equal((await sync(owner)).url, '');
  owner.emit('message-delete', { messageId });
  assert.deepEqual(await history(owner, roomId), []);
  assert.deepEqual(db.getRoomMessages(roomId), []);
  const removed = once(guest, 'kicked-from-room', { signal: AbortSignal.timeout(3000) });
  owner.emit('kick-user', { roomId, targetSocketId: guest.id });
  await removed;
  assert.equal(server.sockets.sockets.get(guest.id).data.roomState.currentRoom, null);
  assert.equal(roomsDB.get(roomId).users.has(guest.id), false);
});

test('switching sources preserves position and rejects stale or guest changes', async () => {
  const owner = await connect('owner_source');
  const guest = await connect('guest_source');
  const { roomId } = await reserve(owner, { accessType: 'pass', hostOnlySeek: true }, '1234');
  await join(owner, roomId, 'room-joined');
  await join(guest, roomId, 'room-joined', '1234');
  const servers = ['a', 'b'].map(name => ({ name, url: 'https://example.test/' + name + '.mp4', sourceType: 'direct' }));
  const movie = { title: 'Movie', url: servers[0].url, sourceType: 'direct', servers };
  const change = (user, data) => user.timeout(3000).emitWithAck('media-change', data);
  assert.ok((await change(owner, movie)).success);
  const replacement = { ...movie, url: servers[1].url, previousSource: movie.url, currentTime: 73 };
  assert.ok((await change(guest, replacement)).error);
  const received = once(guest, 'media-changed', { signal: AbortSignal.timeout(3000) });
  assert.ok((await change(owner, replacement)).success);
  const [state] = await received;
  assert.equal(state.url, replacement.url);
  assert.equal(state.currentTime, 73);
  assert.ok((await change(owner, replacement)).error);
});

test('HDPlay4u validates movie URLs, keeps host permissions and resumes a paused room on rejoin', async () => {
  const host = await connect('hd_host');
  const viewer = await connect('hd_guest');
  const { roomId } = await reserve(host, { accessType: 'pass', hostOnlySeek: true }, '1234');
  await join(host, roomId, 'room-joined');
  const change = (client, url) => client.timeout(3000).emitWithAck('media-change',
    { url, sourceType: 'hdplay4u', title: 'Test', servers: [{ url: 'https://other.test' }] });
  assert.ok((await change(host, 'https://other.test/tt1234567')).error);
  assert.ok((await change(host, 'https://hdplay4u.tv/watch/tt1234567')).success);
  host.emit('media-pause', { currentTime: 42 });
  await sync(host);
  const initial = once(viewer, 'initial-media-state', { signal: AbortSignal.timeout(3000) });
  await join(viewer, roomId, 'room-joined', '1234');
  const [media] = await initial;
  assert.equal(media.url, 'https://hdplay4u.tv/tt1234567');
  assert.equal(media.servers[0].url, media.url);
  assert.equal(media.currentTime, 42);
  assert.equal(media.isPlaying, false);
  assert.equal(media.hostSocketId, host.id);
  assert.ok((await change(viewer, media.url)).error);
  viewer.emit('media-play', { currentTime: 5 });
  viewer.emit('media-seek', { currentTime: 75 });
  const snapshot = await sync(viewer);
  assert.equal(snapshot.currentTime, 42);
  assert.equal(snapshot.isPlaying, false);
});

test('daily and weekly AI limits reset from the last credit spent', async t => {
  await connect('credit_test');
  const email = 'credit_test@example.test';
  let clock = Date.now();
  t.mock.method(Date, 'now', () => clock);
  for (let day = 0; day < 7; day++) {
    for (let i = 0; i < 10; i++) assert.equal(db.reserveAiCredit(email), true);
    assert.equal(db.reserveAiCredit(email), false);
    clock += 86400000;
  }
  assert.equal(db.reserveAiCredit(email), false);
  clock += 6 * 86400000;
  assert.equal(db.reserveAiCredit(email), true);
});
