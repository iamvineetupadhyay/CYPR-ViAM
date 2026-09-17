const { RoomStore } = require('../services/roomStore');
const { createSocketRateLimiter } = require('../middleware/rateLimiter');
const StreamManager = require('../services/streamManager');

// Rate limiter to prevent media flood attacks (e.g. seek / play / pause spamming)
const mediaControlLimiter = createSocketRateLimiter(6, 1000); // max 6 actions per second

function sanitizeTime(time) {
  const num = Number(time);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

const DBService = require('../services/dbService');

function registerMediaHandlers(io, socket, state) {
  socket.on('media-change', (newMedia) => {
    if (!state.currentRoom) return;
    const room = RoomStore.getRoom(state.currentRoom);
    if (!room || !room.users.has(socket.id)) return;

    if (!mediaControlLimiter(socket.id)) return;

    // Clean up old local stream if replaced by another stream or an online movie
    const isLocal = Boolean(newMedia?.isLocalSharedStream || newMedia?.localBlobUrl);
    if (room.mediaState?.streamId && (!isLocal || room.mediaState.streamId !== newMedia?.streamId)) {
      StreamManager.cleanStream(room.mediaState.streamId);
    }

    room.mediaState = {
      ...newMedia,
      localBlobUrl: isLocal ? newMedia.localBlobUrl : null,
      isLocalSharedStream: isLocal,
      streamId: isLocal ? (newMedia.streamId || null) : null,
      currentTime: 0,
      isPlaying: true,
      senderSocketId: socket.id,
      syncMasterId: socket.id,
      updatedAt: Date.now()
    };

    // Log watch activity to DB for AI personalization & memory
    if (newMedia && newMedia.title && newMedia.title !== 'No movie selected') {
      DBService.logActivity(state.currentUser?.email, state.currentUser?.name, state.currentRoom, 'watch', newMedia.title);
    }

    io.to(state.currentRoom).emit('media-changed', room.mediaState);
  });

  socket.on('media-play', (payload) => {
    if (!state.currentRoom) return;
    const room = RoomStore.getRoom(state.currentRoom);
    if (!room || !room.users.has(socket.id)) return;

    if (!mediaControlLimiter(socket.id)) return;

    const timeVal = payload?.currentTime !== undefined ? payload.currentTime : payload;
    const safeTime = sanitizeTime(timeVal);
    room.mediaState.isPlaying = true;
    room.mediaState.currentTime = safeTime;
    room.mediaState.syncMasterId = socket.id;
    room.mediaState.updatedAt = Date.now();

    socket.to(state.currentRoom).emit('media-played', {
      currentTime: safeTime,
      senderId: socket.id,
      senderName: state.currentUser?.name,
      syncMasterId: socket.id
    });
  });

  socket.on('media-pause', (payload) => {
    if (!state.currentRoom) return;
    const room = RoomStore.getRoom(state.currentRoom);
    if (!room || !room.users.has(socket.id)) return;

    if (!mediaControlLimiter(socket.id)) return;

    const timeVal = payload?.currentTime !== undefined ? payload.currentTime : payload;
    const safeTime = sanitizeTime(timeVal);
    room.mediaState.isPlaying = false;
    room.mediaState.currentTime = safeTime;
    room.mediaState.syncMasterId = socket.id;
    room.mediaState.updatedAt = Date.now();

    socket.to(state.currentRoom).emit('media-paused', {
      currentTime: safeTime,
      senderId: socket.id,
      senderName: state.currentUser?.name,
      syncMasterId: socket.id
    });
  });

  socket.on('media-seek', (payload) => {
    if (!state.currentRoom) return;
    const room = RoomStore.getRoom(state.currentRoom);
    if (!room || !room.users.has(socket.id)) return;

    if (!mediaControlLimiter(socket.id)) return;

    const timeVal = payload?.currentTime !== undefined ? payload.currentTime : payload;
    const safeTime = sanitizeTime(timeVal);
    room.mediaState.currentTime = safeTime;
    room.mediaState.syncMasterId = socket.id;
    room.mediaState.updatedAt = Date.now();

    socket.to(state.currentRoom).emit('media-seeked', {
      currentTime: safeTime,
      senderId: socket.id,
      senderName: state.currentUser?.name,
      syncMasterId: socket.id
    });
  });

  // Authoritative drift synchronization heartbeat
  socket.on('media-heartbeat', (payload) => {
    if (!state.currentRoom) return;
    const room = RoomStore.getRoom(state.currentRoom);
    if (!room || !room.users.has(socket.id)) return;

    // Deduplicate: If another active member is the designated Sync Master, ignore heartbeats from non-masters
    const currentMaster = room.mediaState.syncMasterId || room.mediaState.senderSocketId;
    if (currentMaster && currentMaster !== socket.id) {
      if (room.users.has(currentMaster)) {
        // Master is still connected and active; ignore non-master heartbeat to prevent ping-pong fight
        return;
      }
      // If previous master disconnected, elect current sender as new master
      room.mediaState.syncMasterId = socket.id;
    }

    const timeVal = payload?.currentTime !== undefined ? payload.currentTime : payload;
    const safeTime = sanitizeTime(timeVal);
    room.mediaState.currentTime = safeTime;
    if (payload?.isPlaying !== undefined) {
      room.mediaState.isPlaying = !!payload.isPlaying;
    }
    room.mediaState.updatedAt = Date.now();

    socket.to(state.currentRoom).emit('media-heartbeat', {
      currentTime: safeTime,
      isPlaying: room.mediaState.isPlaying,
      senderId: socket.id,
      syncMasterId: room.mediaState.syncMasterId || socket.id
    });
  });

  socket.on('media-sync-request', () => {
    if (!state.currentRoom) return;
    const room = RoomStore.getRoom(state.currentRoom);
    if (room && room.mediaState) {
      // Calculate real-time elapsed position if stream was playing
      let currentPosition = room.mediaState.currentTime || 0;
      if (room.mediaState.isPlaying && room.mediaState.updatedAt) {
        const elapsed = (Date.now() - room.mediaState.updatedAt) / 1000;
        currentPosition = Math.max(0, currentPosition + elapsed);
      }
      socket.emit('initial-media-state', {
        ...room.mediaState,
        currentTime: currentPosition
      });
    }
  });
}

module.exports = registerMediaHandlers;
