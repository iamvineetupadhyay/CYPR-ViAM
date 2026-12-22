const { RoomStore, roomsDB } = require('../services/roomStore');
const DBService = require('../services/dbService');
const { createSocketRateLimiter } = require('../middleware/rateLimiter');
const { randomInt } = require('node:crypto');
const joinLimiter = createSocketRateLimiter(30, 60000);
function generateRoomId() {
  const alphabet = 'abcdefghjklmnpqrstuvwxyz23456789';
  return 'viam-' + Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('');
}
const inviteLimiter = createSocketRateLimiter(4, 60000);

function registerRoomHandlers(io, socket, state) {
  // Waiting for approval never grants room membership.
  socket.data.roomState = state;
  function cancelKnock() {
    if (state.pendingRoom) RoomStore.getRoom(state.pendingRoom)?.waitingUsers.delete(socket.id);
    state.pendingRoom = null;
  }
  const roomEvents = new Set(['join-room', 'leave-room', 'get-my-rooms', 'get-room-details',
    'invite-user-by-handle', 'knock-accept', 'knock-deny', 'kick-user']);
  socket.use(([event, payload], next) => {
    if (typeof event !== 'string') return;
    if (socket.data.jwtUser?.exp && socket.data.jwtUser.exp * 1000 <= Date.now()) {
      socket.emit('auth-error', { message: 'Session expired. Sign in again.' });
      socket.disconnect(true);
      return;
    }
    if (roomEvents.has(event)) {
      if (payload && typeof payload === 'object' && !Array.isArray(payload)) next();
      return;
    }
    const room = state.currentRoom && RoomStore.getRoom(state.currentRoom);
    if (!room?.users.has(socket.id)) {
      if (event === 'media-change') return next();
      return;
    }
    if (/^(call-|cinema-cam-|webrtc-|peer-ready)/.test(event)) {
      if (room.avEnabled === false) return;
    } else if (!/^(media-|host-control-toggle)/.test(event) && room.chatEnabled === false) return;
    if (/^(get-chat-history|message-|poll-vote|call-invite|webrtc-|player-playback-error)/.test(event)
        && (!payload || typeof payload !== 'object' || Array.isArray(payload))) return;
    next();
  });

  socket.on('invite-user-by-handle', async ({ handle } = {}) => {
    const room = RoomStore.getRoom(state.currentRoom);
    if (!room || !room.users.has(socket.id) || !state.currentUser?.id) return socket.emit('room-invitation-result', { success: false, error: 'Join a room before inviting someone.' });
    if (!inviteLimiter(state.currentUser.id)) return socket.emit('room-invitation-result', { success: false, error: 'Wait a minute before sending another invitation.' });
    const target = DBService.getUserByHandle(handle, socket.data.jwtUser?.email, true);
    if (!target) return socket.emit('room-invitation-result', { success: false, error: 'That username is not available for invitations.' });
    if (target.id === state.currentUser.id) return socket.emit('room-invitation-result', { success: false, error: 'You cannot invite your own account.' });

    if (room.inviteeId && room.inviteeId !== target.id) {
      return socket.emit('room-invitation-result', { success: false, error: 'This invitation is limited to the original guest.' });
    }
    const sockets = await io.fetchSockets();
    const recipients = sockets.filter((client) => client.data?.jwtUser?.id === target.id);
    if (!recipients.length) return socket.emit('room-invitation-result', { success: false, error: 'That account is offline. Ask them to join with the room code.' });
    const invite = { roomId: room.roomId, from: state.currentUser.name, fromHandle: state.currentUser.handle || '', roomName: room.name || room.roomId };
    recipients.forEach((client) => client.emit('room-invitation', invite));
    DBService.recordSystemEvent({ category: 'room', action: 'username_invitation_sent', actorId: state.currentUser.id, targetId: target.id });
    socket.emit('room-invitation-result', { success: true, handle: target.handle });
  });

  socket.on('join-room', async (payload, acknowledge) => {
    const { roomId, passcode, maxCapacity, isCreateMode } = payload || {};
    const options = payload?.options || {};
    const creating = options.createOnly === true;
    const reply = creating && typeof acknowledge === 'function';
    const reject = (code, message) => reply
      ? acknowledge({ code, error: message }) : socket.emit('room-error', { code, message });
    const verifiedUser = socket.data.jwtUser;
    if (!verifiedUser) return reject('AUTH_REQUIRED', 'Sign in again to create or join a room.');
    if (creating && !reply) return reject('INVALID_REQUEST', 'Reload the page before creating a room.');
    try {
      if (!joinLimiter(verifiedUser.id)) return reject('JOIN_LIMIT', 'Wait a minute before trying again.');
      const account = DBService.getUserByEmail(verifiedUser.email);
      if (!account || account.id !== verifiedUser.id || account.status !== 'ACTIVE' ||
          (account.sessionVersion || 0) !== (verifiedUser.sessionVersion || 0)) {
        return reject('AUTH_REQUIRED', 'Sign in again to create or join a room.');
      }
      const requestId = creating ? options.requestId : null;
      if (requestId != null) {
        if (typeof requestId !== 'string' || !/^[a-f0-9]{32}$/.test(requestId)) return reject('INVALID_REQUEST', 'Reload the page and try again.');
        const saved = DBService.findRoomRequest(account.id, requestId);
        if (saved) {
          if (saved.inviteExpiresAt && saved.inviteExpiresAt <= Date.now()) return reject('INVITE_EXPIRED', 'This invitation has expired. Create a new room.');
          return acknowledge({ roomId: saved.roomId, startsAt: saved.startsAt, delivery: saved.inviteeId ? 'unknown' : null });
        }
      }
      const cleanRoomId = creating ? generateRoomId() : String(roomId || '').toLowerCase().trim();
      if (!/^[a-z0-9-]{4,40}$/.test(cleanRoomId)) return reject('INVALID_ROOM', 'Check the room code and try again.');
      if (!creating) {
        cancelKnock();
        if (state.currentRoom && state.currentRoom !== cleanRoomId) leaveRoom(state.currentRoom);
      }
      state.currentUser = {
        avatar: account.avatar || '',
        id: verifiedUser?.id || null,
        email: verifiedUser?.email || '',
        name: account.name,
        handle: account.handle || '',
        socketId: socket.id
      };

      // Get room state
      let room = RoomStore.getRoom(cleanRoomId);
      if (!room && !creating) {
        const saved = DBService.getRoomReservation(cleanRoomId);
        if (saved) room = Object.assign(RoomStore.createOrGetRoom(cleanRoomId, { maxCapacity: saved.maxCapacity }), saved);
      }
      if (options.createOnly && room) return reject('ROOM_EXISTS', 'This room already exists.');

      if (!room) {
        if (!isCreateMode || !creating) return reject('ROOM_NOT_FOUND', 'This room is unavailable. Ask the host for a current invite.');
        const access = options.accessType;
        if (!['invite', 'approve', 'pass'].includes(access)) return reject('INVALID_ACCESS', 'Choose a room access mode.');
        if (typeof options.name !== 'string' || options.name.trim().length < 3 || options.name.trim().length > 60) {
          return reject('INVALID_NAME', 'Use 3 to 60 characters for the room name.');
        }
        if (access === 'pass' && (typeof passcode !== 'string' || passcode.trim().length < 4 || Buffer.byteLength(passcode.trim()) > 72)) {
          return reject('INVALID_PASSWORD', 'Use at least 4 characters and at most 72 bytes for the room password.');
        }
        if (options.expiresIn != null && !['1h', '24h', 'never'].includes(options.expiresIn)) {
          return reject('INVALID_EXPIRY', 'Choose a valid invitation duration.');
        }
        const startsAt = options.startsAt == null ? null : Number(options.startsAt);
        if (startsAt !== null && (!Number.isFinite(startsAt) || startsAt <= Date.now() || startsAt > Date.now() + 365 * 86400000)) {
          return reject('INVALID_START', 'Choose a future start within the next year.');
        }
        const inviteOnly = access === 'invite';
        const target = inviteOnly && DBService.getUserByHandle(options.invitee, verifiedUser.email, true);
        if (inviteOnly && (!target || target.id === verifiedUser.id)) return reject('INVALID_INVITEE', 'Enter another account’s username that can receive invitations.');
        if (inviteOnly && !inviteLimiter(verifiedUser.id)) return reject('INVITE_LIMIT', 'Wait a minute before sending another invitation.');
        const tier = account.quotaResetAt > Date.now() && ['PRO', 'MEGA'].includes(account.tier) ? account.tier : 'FREE';
        if (tier === 'FREE' && RoomStore.countOwnedRooms(verifiedUser.id) >= 2) {
          return reject('ROOM_LIMIT', 'Free accounts can have up to two rooms. Join an existing room or wait for one to close.');
        }
        const photo = options.photo;
        if (photo && (typeof photo !== 'string' || photo.length > 350000 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(photo))) {
          return reject('INVALID_ROOM_PHOTO', 'Choose a JPG, PNG or WebP room photo up to 256 KB.');
        }
        let prefs = {};
        try { prefs = JSON.parse(account.settingsJson || '{}') || {}; } catch {}
        const allowed = tier === 'FREE' ? 2 : 8;
        room = RoomStore.createOrGetRoom(cleanRoomId, {
          maxCapacity: Math.min(allowed, Number(maxCapacity) || 2),
          isPublic: false,
          passcode: access === 'pass' ? passcode : '',
          hostSocketId: socket.id,
          hostUser: state.currentUser
        });
        room.hostOnlyControl = options?.hostOnlySeek ?? (prefs.ctl === 'host');
        room.photo = photo || null;
        room.name = typeof options.name === 'string' ? options.name.trim().slice(0, 60) : cleanRoomId;
        room.startsAt = startsAt;
        room.inviteeId = target?.id || null;
        room.requestId = requestId;
        room.chatEnabled = options.chatEnabled !== false;
        room.avEnabled = options.avEnabled !== false;
        room.requiresApproval = access === 'approve';
        room.emptyPolicy = prefs.empty || '1h';
        const expiry = options?.expiresIn || prefs.exp || '24h';
        room.inviteExpiresAt = expiry === 'never' ? null : (startsAt || Date.now()) + (expiry === '1h' ? 1 : 24) * 3600000;

        const recordCreation = () => {
          DBService.recordAnalytics('rooms_created');
          DBService.recordSystemEvent({ category: 'room', action: 'room_created', actorId: verifiedUser.id, targetId: cleanRoomId });
        };
        room.hostSocketId = null;
        room.reserved = true;
        try { DBService.saveRoomReservation(room); }
        catch {
          roomsDB.delete(cleanRoomId);
          return reject('SAVE_FAILED', 'Could not save the room. Try again.');
        }
        acknowledge({ roomId: cleanRoomId, startsAt, delivery: target ? 'pending' : null });
        recordCreation();
        let delivery = null;
        if (target) {
          try {
            const online = (await io.fetchSockets()).filter(client => client.data?.jwtUser?.id === target.id);
            if (online.length) {
              for (const client of online) client.emit('room-invitation', { roomId: cleanRoomId, from: verifiedUser.name, startsAt });
              delivery = 'notification';
            } else {
              const url = new URL('/', process.env.APP_URL || process.env.RENDER_EXTERNAL_URL);
              if (!['https:', 'http:'].includes(url.protocol)) throw new Error('Invalid app origin');
              url.searchParams.set('room', cleanRoomId);
              const safeUrl = url.href.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
              const result = await require('../services/mailerService').sendEmail(DBService.getAccountEmail(target.id),
                'Your CYPR VIAM room invitation', `<p>You have a private room invitation.</p>${startsAt ? `<p>Starts ${new Date(startsAt).toISOString()} (UTC).</p>` : ''}<p><a href="${safeUrl}">Open invitation</a></p>`);
              delivery = result.simulated || result.previewUrl ? 'failed' : 'email';
            }
          } catch { delivery = 'failed'; }
        }
        if (target) socket.emit('room-create-delivery', { roomId: cleanRoomId, delivery });
        return;
      }

      const isHost = room.hostSocketId === socket.id || room.originalHostUserId === verifiedUser.id;

      // Check if user is already an approved member (reconnecting/refreshing without needing to re-knock)
      const userKey = String(verifiedUser?.id || verifiedUser?.email || socket.id).toLowerCase().trim();
      const isAlreadyApproved = room.approvedMembers && userKey && room.approvedMembers.has(userKey);
      if (room.inviteeId && !isHost && room.inviteeId !== verifiedUser.id) return reject('INVITE_REQUIRED', 'This room requires an invitation to your account.');
      if (room.startsAt && Date.now() < room.startsAt) {
        return socket.emit('room-error', { code: 'ROOM_SCHEDULED', message: 'This room has a scheduled start.', startsAt: room.startsAt });
      }

      if (!isHost && !isAlreadyApproved && room.inviteExpiresAt && room.inviteExpiresAt <= Date.now()) {
        return socket.emit('room-error', { code: 'INVITE_EXPIRED', message: 'This invitation has expired. Ask the host for a new room.' });
      }
      // 1. STRICT PASSCODE CHECK FOR GUESTS (bypassed if already approved member reconnecting)
      if (room.passcodeHash && !isHost && !isAlreadyApproved) {
        const isPasscodeCorrect = RoomStore.verifyPasscode(cleanRoomId, passcode);
        if (!isPasscodeCorrect) {
          console.warn(`🔒 [Passcode Denied] Socket ${socket.id} entered an incorrect passcode for room "${cleanRoomId}".`);
          return socket.emit('room-error', {
            code: 'PASSCODE_INVALID',
            message: `Incorrect passcode for private lounge "${cleanRoomId}". Access denied.`
          });
        }
      }

      // 2. KNOCK & HOST APPROVAL MECHANISM FOR PRIVATE ROOMS
      // (Bypassed if user is Host OR already an approved member of this room!)
      if (!isHost && !isAlreadyApproved && room.requiresApproval !== false && !room.isPublic && !room.users.has(socket.id)) {
        if (!room.users.has(room.hostSocketId)) return reject('HOST_OFFLINE', 'The host must be in the room to approve your request. Try again when they join.');
        console.log(`🚪 [Knock Request] User "${state.currentUser.name}" is knocking to enter private room ${cleanRoomId}`);

        // Store in waiting queue
        state.pendingRoom = cleanRoomId;
        room.waitingUsers.set(socket.id, {
          socketId: socket.id,
          user: state.currentUser,
          timestamp: Date.now()
        });

        // Notify joining user that approval is pending
        socket.emit('knock-pending', {
          roomId: cleanRoomId,
          message: 'Waiting for Room Host approval to enter...'
        });

        // Notify host to approve or deny
        io.to(room.hostSocketId).emit('knock-request', {
          requestId: socket.id,
          user: RoomStore.publicMember(state.currentUser),
          roomId: cleanRoomId
        });

        return;
      }

      // Direct entry for Host, public room, or pre-approved users
      completeUserJoin(io, socket, room, state.currentUser, isHost);
    } catch (error) {
      console.error('[Room request failed]', error.code || error.name);
      return reject('ROOM_UNAVAILABLE', 'Room service is temporarily unavailable. Try again.');
    }
  });

  // Host Approves Knocking Guest
  socket.on('knock-accept', ({ targetSocketId }) => {
    const room = RoomStore.getRoom(state.currentRoom);
    if (!room || room.hostSocketId !== socket.id) return; // Only host can approve

    const waiting = room.waitingUsers.get(targetSocketId);
    if (waiting) {
      room.waitingUsers.delete(targetSocketId);
      const targetSocket = io.sockets.sockets.get(targetSocketId);
      if (targetSocket?.data.roomState?.pendingRoom === room.roomId) {
        targetSocket.data.roomState.pendingRoom = null;
        if (room.inviteExpiresAt && room.inviteExpiresAt <= Date.now()) {
          return targetSocket.emit('room-error', { code: 'INVITE_EXPIRED', message: 'The invitation expired while you were waiting.' });
        }
        if (room.users.size >= room.maxCapacity) {
          return targetSocket.emit('room-error', { code: 'ROOM_FULL', message: 'This room is full. Try again when a place opens.' });
        }

        targetSocket.emit('knock-approved', { roomId: room.roomId });
        completeUserJoin(io, targetSocket, room, waiting.user);
        console.log(`✅ [Knock Approved] Host approved ${waiting.user.name} into room ${room.roomId}`);
      }
    }
  });

  // Host Denies Knocking Guest
  socket.on('knock-deny', ({ targetSocketId }) => {
    const room = RoomStore.getRoom(state.currentRoom);
    if (!room || room.hostSocketId !== socket.id) return; // Only host can deny

    const waiting = room.waitingUsers.get(targetSocketId);
    if (waiting) {
      room.waitingUsers.delete(targetSocketId);
      const targetSocket = io.sockets.sockets.get(targetSocketId);
      if (targetSocket?.data.roomState?.pendingRoom === room.roomId) {
        targetSocket.data.roomState.pendingRoom = null;
        targetSocket.emit('knock-rejected', {
          message: 'The Room Host declined your request to join this private lounge.'
        });
        console.log(`❌ [Knock Denied] Host denied ${waiting.user.name} from room ${room.roomId}`);
      }
    }
  });

  // Explicit Leave Room Handler
  socket.on('leave-room', ({ roomId }) => {
    const id = String(roomId || state.pendingRoom || state.currentRoom || '').toLowerCase().trim();
    if (id === state.pendingRoom) cancelKnock();
    if (id && id === state.currentRoom) leaveRoom(id);
  });

  function leaveRoom(cleanRoomId) {
    socket.leave(cleanRoomId);
    state.currentRoom = null;

    const room = RoomStore.getRoom(cleanRoomId);
    const user = RoomStore.removeUserFromRoom(cleanRoomId, socket.id);
    if (user) DBService.recordSystemEvent({ category: 'room', action: 'member_left', actorId: user.id, targetId: cleanRoomId });

    if (room) {
      // If user explicitly left, revoke approved member cache so re-entry requires password/knock if private
      if (user && room.approvedMembers) {
        const uKey = String(user.id || user.email || socket.id).toLowerCase().trim();
        room.approvedMembers.delete(uKey);
      }

      if (user) {
        RoomStore.logActivity(cleanRoomId, {
          type: 'leave',
          userName: user.name,
          userEmail: user.email,
          avatar: user.avatar,
          timestamp: Date.now()
        });

        socket.to(cleanRoomId).emit('user-left', {
          socketId: socket.id,
          userName: user.name
        });
      }

      const userList = Array.from(room.users.values(), RoomStore.publicMember);
      io.to(cleanRoomId).emit('room-users-update', {
        users: userList,
        hostSocketId: room.hostSocketId,
        maxCapacity: room.maxCapacity,
        isPublic: room.isPublic
      });

      io.to(cleanRoomId).emit('room-activity-update', {
        activities: room.activityLogs || []
      });
      console.log(`👋 [User Left] ${user?.name || socket.id} left room ${cleanRoomId}`);
    }
  }

  // Host Kicks / Throws User Out of Room
  socket.on('kick-user', ({ roomId, targetSocketId }) => {
    const cleanRoomId = String(roomId || state.currentRoom || '').toLowerCase().trim();
    const room = RoomStore.getRoom(cleanRoomId);
    if (!room) return;

    const isHost = state.currentRoom === cleanRoomId && room.users.has(socket.id) && room.hostSocketId === socket.id;
    if (!isHost) {
      return socket.emit('room-error', { code: 'UNAUTHORIZED', message: 'Only the Room Host can throw/kick users.' });
    }

    const targetSocket = targetSocketId ? io.sockets.sockets.get(targetSocketId) : null;
    const targetUser = targetSocketId ? room.users.get(targetSocketId) : null;
    if (!targetUser || targetSocketId === socket.id) return;
    const kickedName = targetUser.name;

    if (targetSocketId) {
      RoomStore.removeUserFromRoom(cleanRoomId, targetSocketId);
      if (targetSocket) {
        targetSocket.data.roomState.currentRoom = null;
        targetSocket.leave(cleanRoomId);
        targetSocket.emit('kicked-from-room', {
          roomId: cleanRoomId,
          message: `You were removed from the lounge by Host "${state.currentUser?.name || 'Host'}".`
        });
      }
    }

    // Revoke approval cache for kicked user
    if (targetUser && room.approvedMembers) {
      if (targetUser.email) room.approvedMembers.delete(targetUser.email.toLowerCase().trim());
      if (targetUser.id) room.approvedMembers.delete(targetUser.id.toLowerCase().trim());
      room.approvedMembers.delete(String(targetSocketId).toLowerCase());
    }

    // Log kick activity
    RoomStore.logActivity(cleanRoomId, {
      type: 'kicked',
      userName: kickedName,
      userEmail: targetUser?.email || '',
      avatar: targetUser?.avatar || '',
      by: state.currentUser?.name || 'Host',
      timestamp: Date.now()
    });

    // Broadcast user update & activity update
    const userList = Array.from(room.users.values(), RoomStore.publicMember);
    io.to(cleanRoomId).emit('room-users-update', {
      users: userList,
      hostSocketId: room.hostSocketId,
      maxCapacity: room.maxCapacity,
      isPublic: room.isPublic
    });

    io.to(cleanRoomId).emit('room-activity-update', {
      activities: room.activityLogs || []
    });

    if (room.chatEnabled === false) return;
    // Announce kick in chat
    const kickNotice = {
      id: 'sys_' + Date.now(),
      text: `⚠️ **${kickedName}** was kicked from the lounge by Host **${state.currentUser?.name || 'Host'}**.`,
      senderId: 'system',
      senderName: 'CYPR ViAM System',
      timestamp: Date.now(),
      isAI: false,
      target: 'group',
      chatId: 'group'
    };
    io.to(cleanRoomId).emit('chat-message-received', kickNotice);
    RoomStore.addMessage(cleanRoomId, kickNotice);
    console.log(`⛔ [User Kicked] ${kickedName} kicked from ${cleanRoomId} by ${state.currentUser?.name}`);
  });

  // Query Room Details & Member Logs (for RoomsPage)
  socket.on('get-room-details', ({ roomId }) => {
    const targetRoomId = String(roomId || state.currentRoom || '').toLowerCase().trim();
    const room = RoomStore.getRoom(targetRoomId);
    if (!room || !room.users.has(socket.id)) return;
    const details = RoomStore.getRoomDetails(targetRoomId);
    if (details) {
      socket.emit('room-details-response', details);
    }
  });

  // Query All User Rooms (Active & Past History for RoomsPage)
  socket.on('get-my-rooms', ({ userEmail }) => {
    const cleanEmail = String(socket.data.jwtUser?.email || '').toLowerCase().trim();
    if (!cleanEmail) {
      socket.emit('my-rooms-response', { activeRooms: [], pastHistory: [] });
      return;
    }
    const activeRooms = RoomStore.getUserRoomsSummary(socket.data.jwtUser.id);
    const dbHistory = cleanEmail ? (DBService.getRoomHistory(cleanEmail, 30) || []) : [];
    socket.emit('my-rooms-response', {
      activeRooms,
      pastHistory: dbHistory
    });
  });

  // Disconnection handler
  socket.on('disconnect', () => {
    cancelKnock();
    if (state.currentRoom) {
      const room = RoomStore.getRoom(state.currentRoom);
      const user = RoomStore.removeUserFromRoom(state.currentRoom, socket.id);

      if (user && room) {
        RoomStore.logActivity(state.currentRoom, {
          type: 'leave',
          userName: user.name,
          userEmail: user.email,
          avatar: user.avatar,
          timestamp: Date.now()
        });

        socket.to(state.currentRoom).emit('user-left', {
          socketId: socket.id,
          userName: user.name
        });

        // Update remaining users about host change / user count
        const userList = Array.from(room.users.values(), RoomStore.publicMember);
        io.to(state.currentRoom).emit('room-users-update', {
          users: userList,
          hostSocketId: room.hostSocketId,
          maxCapacity: room.maxCapacity,
          isPublic: room.isPublic
        });

        io.to(state.currentRoom).emit('room-activity-update', {
          activities: room.activityLogs || []
        });
      }
    }
  });
}

function completeUserJoin(io, socket, room, user, isHost = false) {
  // STRICT CAPACITY CHECK
  if (room.users.size >= room.maxCapacity && !room.users.has(socket.id)) {
    console.warn(`[Room Denied] User "${user.name}" denied entry to room ${room.roomId} (Full: ${room.users.size}/${room.maxCapacity})`);
    return socket.emit('room-error', {
      code: 'ROOM_FULL',
      message: `Room "${room.roomId}" is full! Maximum capacity of ${room.maxCapacity} members reached.`
    });
  }

  if (isHost) {
    room.hostSocketId = socket.id;
    room.hostUser = user;
  }
  socket.data.roomState.currentRoom = room.roomId;
  socket.join(room.roomId);
  room.users.set(socket.id, user);
  DBService.recordSystemEvent({ category: 'room', action: 'member_joined', actorId: user.id, targetId: room.roomId });

  if (!room.approvedMembers) room.approvedMembers = new Set();
  const uKey = String(user.id || user.email || socket.id).toLowerCase().trim();
  if (uKey) room.approvedMembers.add(uKey);

  console.log(`[User Joined] ${user.name} joined room ${room.roomId} (Occupancy: ${room.users.size}/${room.maxCapacity})`);

  // Explicit confirmation to joining socket so client immediately redirects to room
  socket.emit('room-joined', {
    roomId: room.roomId,
    isHost: room.hostSocketId === socket.id,
    photo: room.photo || null,
    chatEnabled: room.chatEnabled !== false,
    avEnabled: room.avEnabled !== false,
    maxCapacity: room.maxCapacity,
    isPublic: room.isPublic
  });

  if (room.cleanupTimer) {
    clearTimeout(room.cleanupTimer);
    room.cleanupTimer = null;
    console.log(`⏱️ [Cleanup Cancelled] User "${user.name}" joined "${room.roomId}", 2-hour inactivity timer cancelled.`);
  }

  RoomStore.logActivity(room.roomId, {
    type: 'join',
    userName: user.name,
    userEmail: user.email,
    avatar: user.avatar,
    timestamp: Date.now()
  });

  if (user.email) {
    try {
      const DBService = require('../services/dbService');
      DBService.addRoomHistory({
        userEmail: user.email,
        roomId: room.roomId,
        isHost: room.hostSocketId === socket.id
      });
    } catch (e) {
      console.warn('[DB Add Room History Error]', e.message);
    }
  }

  // Notify all users in the room about current participants and capacity
  const userList = Array.from(room.users.values(), RoomStore.publicMember);
  io.to(room.roomId).emit('room-users-update', {
    users: userList,
    newUser: RoomStore.publicMember(user),
    hostSocketId: room.hostSocketId,
    maxCapacity: room.maxCapacity,
    isPublic: room.isPublic
  });

  io.to(room.roomId).emit('room-activity-update', {
    activities: room.activityLogs || []
  });

  // Send current media state and chat history to the newly joined/reconnected peer
  socket.emit('initial-media-state', room.mediaState?.sourceType === 'hdplay4u'
    ? require('./mediaHandler').mediaSnapshot(room) : room.mediaState);
  socket.emit('initial-chat-history', RoomStore.visibleMessages(room, socket));
}

module.exports = registerRoomHandlers;
