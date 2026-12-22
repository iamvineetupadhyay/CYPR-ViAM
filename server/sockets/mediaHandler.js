const { RoomStore } = require('../services/roomStore');
const { createSocketRateLimiter } = require('../middleware/rateLimiter');
const StreamManager = require('../services/streamManager');
const { embedUrl } = require('../services/hdplay4u');

// Rate limiter to prevent media flood attacks (e.g. seek / play / pause spamming)
const mediaControlLimiter = createSocketRateLimiter(6, 1000); // max 6 actions per second

function sanitizeTime(time) {
  const num = Number(time);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

const DBService = require('../services/dbService');

function mediaSnapshot(room) {
  const media = room.mediaState;
  const elapsed = media.isPlaying && media.updatedAt ? (Date.now() - media.updatedAt) / 1000 : 0;
  return {
    ...media,
    currentTime: Math.max(0, (media.currentTime || 0) + elapsed),
    hostSocketId: room.hostSocketId,
    hostOnlyControl: Boolean(room.hostOnlyControl),
    syncMasterId: media.sourceType === 'hdplay4u' && (room.hostOnlyControl || !room.users.has(media.syncMasterId))
      ? room.hostSocketId : media.syncMasterId
  };
}

function registerMediaHandlers(io, socket, state) {
  socket.on('media-change', (newMedia, ack) => {
    const respond = result => { if (typeof ack === 'function') ack(result); };
    const room = state.currentRoom && RoomStore.getRoom(state.currentRoom);
    if (!room?.users.has(socket.id)) return respond({ error: 'Reconnect to the room and try again.' });
    if (room.hostOnlyControl && room.hostSocketId !== socket.id) return respond({ error: 'Only the host can change the movie.' });
    if (!mediaControlLimiter(socket.id)) return respond({ error: 'Wait a moment and try again.' });

    if (!newMedia || typeof newMedia !== 'object' || Array.isArray(newMedia)) {
      return respond({ error: 'Select a valid movie.' });
    }
    const isLocal = Boolean(newMedia?.isLocalSharedStream || newMedia?.sourceType === 'local' || newMedia?.localBlobUrl);
    const embed = embedUrl(newMedia.url);
    if (newMedia.sourceType === 'hdplay4u' || embed) {
      if (!embed || isLocal) return respond({ error: 'Choose a valid HDPlay4u movie.' });
      newMedia = {
        sourceType: 'hdplay4u', url: embed, previousSource: newMedia.previousSource,
        currentTime: newMedia.currentTime,
        title: typeof newMedia.title === 'string' ? newMedia.title.slice(0, 220) : 'HDPlay4u',
        servers: [{ name: 'HDPlay4u', sourceType: 'hdplay4u', url: embed }]
      };
    }
    const stream = isLocal && StreamManager.getStream(newMedia.streamId);
    if (isLocal && (!stream || !(stream.ready || stream.expiresAt) || stream.roomId !== state.currentRoom)) {
      return respond({ error: 'This upload is not available in this room.' });
    }
    const previous = room.mediaState;
    const switching = Boolean(newMedia.previousSource && !isLocal && !previous?.streamId &&
      previous?.url === newMedia.previousSource && previous.title === newMedia.title &&
      Array.isArray(previous.servers) && previous.servers.some(s => s?.url === newMedia.url));
    if (newMedia.previousSource && !switching) return respond({ error: 'Playback changed. Select the source again.' });
    if (room.mediaState?.streamId && (!isLocal || room.mediaState.streamId !== newMedia?.streamId)) {
      StreamManager.trackRoomPlayback(room.mediaState.streamId, false);
    }

    if (stream) {
      StreamManager.onPlaybackStarted(stream.streamId);
      StreamManager.trackRoomPlayback(stream.streamId, true);
    }
    room.mediaState = {
      ...newMedia,
      hostOnlyControl: Boolean(room.hostOnlyControl),
      hostSocketId: room.hostSocketId,
      localBlobUrl: null,
      url: isLocal ? '/api/stream/video/' + stream.streamId : newMedia.url,
      isLocalSharedStream: isLocal,
      streamId: isLocal ? (newMedia.streamId || null) : null,
      currentTime: switching ? sanitizeTime(newMedia.currentTime) : 0,
      isPlaying: true,
      senderSocketId: socket.id,
      syncMasterId: socket.id,
      updatedAt: Date.now()
    };

    delete room.mediaState.previousSource;
    io.to(state.currentRoom).emit('media-changed', room.mediaState);
    respond({ success: true });
    if (switching) return;
    // Log watch activity to DB for AI personalization & memory
    if (newMedia && newMedia.title && newMedia.title !== 'No movie selected') {
      DBService.logActivity(state.currentUser?.email, state.currentUser?.name, state.currentRoom, 'watch', newMedia.title);
      DBService.recordAnalytics('movies_played');
      DBService.recordSystemEvent({ category: 'playback', action: 'movie_started', actorId: state.currentUser?.id, targetId: state.currentRoom, details: { sourceType: String(newMedia.sourceType || 'unknown').slice(0, 32) } });
      if (state.currentUser?.email) {
        try { DBService.addWatchHistory({ userEmail: state.currentUser.email, roomId: state.currentRoom, movieTitle: newMedia.title, moviePoster: newMedia.poster, sourceType: newMedia.sourceType, url: room.mediaState.url }); }
        catch (err) { console.warn('[Watch history]', err.code || err.name); }
      }
    }
  });

  socket.on('media-play', (payload) => {
    if (!state.currentRoom) return;
    const room = RoomStore.getRoom(state.currentRoom);
    if (!room || !room.users.has(socket.id)) return;

    if (room.hostOnlyControl && room.hostSocketId !== socket.id) return;
    if (!mediaControlLimiter(socket.id)) return;

    const timeVal = payload?.currentTime !== undefined ? payload.currentTime : payload;
    const safeTime = sanitizeTime(timeVal);
    room.mediaState.isPlaying = true;
    if (room.mediaState.streamId) StreamManager.trackRoomPlayback(room.mediaState.streamId, true);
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

    if (room.hostOnlyControl && room.hostSocketId !== socket.id) return;
    if (!mediaControlLimiter(socket.id)) return;

    const timeVal = payload?.currentTime !== undefined ? payload.currentTime : payload;
    const safeTime = sanitizeTime(timeVal);
    room.mediaState.isPlaying = false;
    if (room.mediaState.streamId) StreamManager.trackRoomPlayback(room.mediaState.streamId, false);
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

    if (room.hostOnlyControl && room.hostSocketId !== socket.id) return;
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

    if (room.hostOnlyControl && room.hostSocketId !== socket.id) return;
    if (!room.mediaState?.isPlaying || !mediaControlLimiter(socket.id)) return;

    // Deduplicate: If another active member is the designated Sync Master, ignore heartbeats from non-masters
    const currentMaster = room.mediaState.syncMasterId || room.mediaState.senderSocketId;
    if (room.hostOnlyControl && room.mediaState.sourceType === 'hdplay4u') {
      room.mediaState.syncMasterId = room.hostSocketId;
    } else if (currentMaster && currentMaster !== socket.id) {
      if (room.users.has(currentMaster)) {
        // Master is still connected and active; ignore non-master heartbeat to prevent ping-pong fight
        return;
      }
      // If previous master disconnected, elect current sender as new master
      room.mediaState.syncMasterId = socket.id;
    }

    const now = Date.now();
    const previous = room.lastWatchSample || now;
    room.lastWatchSample = now;
    if (room.mediaState.isPlaying && room.mediaState.url) {
      const watchSeconds = Math.floor(Math.max(0, Math.min(10, (now - previous) / 1000)));
      if (watchSeconds) {
        const accountIds = new Set([...room.users.values()].map(user => user.id).filter(Boolean));
        for (const accountId of accountIds) DBService.trackPlatform({ accountId, service: 'watch', watchSeconds });
      }
    }
    const timeVal = payload?.currentTime !== undefined ? payload.currentTime : payload;
    const safeTime = sanitizeTime(timeVal);
    room.mediaState.currentTime = safeTime;
    room.mediaState.updatedAt = Date.now();

    socket.to(state.currentRoom).emit('media-heartbeat', {
      currentTime: safeTime,
      isPlaying: room.mediaState.isPlaying,
      senderId: socket.id,
      syncMasterId: room.mediaState.syncMasterId || socket.id
    });
  });

  socket.on('host-control-toggle', (payload) => {
    if (!state.currentRoom) return;
    const room = RoomStore.getRoom(state.currentRoom);
    if (!room || !room.users.has(socket.id)) return;

    if (room.hostSocketId !== socket.id) return;
    room.hostOnlyControl = Boolean(payload?.hostOnly);
    if (room.hostOnlyControl && room.mediaState?.sourceType === 'hdplay4u') {
      room.mediaState.syncMasterId = socket.id;
    }
    io.to(state.currentRoom).emit('host-control-updated', {
      hostOnly: room.hostOnlyControl,
      senderId: socket.id
    });
  });

  socket.on('media-sync-request', () => {
    if (!state.currentRoom) return;
    const room = RoomStore.getRoom(state.currentRoom);
    if (room?.users.has(socket.id) && room.mediaState) {
      socket.emit('initial-media-state', mediaSnapshot(room));
    }
  });
}

module.exports = registerMediaHandlers;
module.exports.mediaSnapshot = mediaSnapshot;
