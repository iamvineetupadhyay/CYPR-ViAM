const { RoomStore, roomsDB } = require('../services/roomStore');
const DBService = require('../services/dbService');
const { createSocketRateLimiter } = require('../middleware/rateLimiter');
const inviteLimiter = createSocketRateLimiter(4, 60000);

function registerRoomHandlers(io, socket, state) {

  socket.on('invite-user-by-handle', async ({ handle } = {}) => {
    const room = RoomStore.getRoom(state.currentRoom);
    if (!room || !room.users.has(socket.id) || !state.currentUser?.id) return socket.emit('room-invitation-result', { success: false, error: 'Join a room before inviting someone.' });
    if (!inviteLimiter(socket.id)) return socket.emit('room-invitation-result', { success: false, error: 'Wait a minute before sending another invitation.' });
    const target = DBService.getUserByHandle(handle, socket.data.jwtUser?.email, true);
    if (!target) return socket.emit('room-invitation-result', { success: false, error: 'That username is not available for invitations.' });
    if (target.id === state.currentUser.id) return socket.emit('room-invitation-result', { success: false, error: 'You cannot invite your own account.' });

    const sockets = await io.fetchSockets();
    const recipients = sockets.filter((client) => client.data?.jwtUser?.id === target.id);
    if (!recipients.length) return socket.emit('room-invitation-result', { success: false, error: 'That account is offline. Ask them to join with the room code.' });
    const invite = { roomId: room.roomId, from: state.currentUser.name, fromHandle: state.currentUser.handle || '', roomName: room.name || room.roomId };
    recipients.forEach((client) => client.emit('room-invitation', invite));
    DBService.recordSystemEvent({ category: 'room', action: 'username_invitation_sent', actorId: state.currentUser.id, targetId: target.id });
    socket.emit('room-invitation-result', { success: true, handle: target.handle });
  });
  
  socket.on('join-room', async ({ roomId, user, passcode, maxCapacity, isPublic, isCreateMode, options = {} }, acknowledge) => {
    const reject = (code, message) => options.createOnly && typeof acknowledge === 'function'
      ? acknowledge({ error: message }) : socket.emit('room-error', { code, message });
    const verifiedUser = socket.data.jwtUser || null;
    if (!verifiedUser) {
      socket.emit('auth-error', { message: 'Sign in to create or join a room.' });
      return;
    }
    const cleanRoomId = (roomId || 'default').toLowerCase().trim();
    const suppliedUser = user || {};
    state.currentUser = {
      avatar: suppliedUser.avatar || '',
      id: verifiedUser?.id || null,
      email: verifiedUser?.email || '',
      name: DBService.getUserByEmail(verifiedUser.email)?.name || verifiedUser.name,
      handle: verifiedUser?.handle || suppliedUser.handle || '',
      socketId: socket.id
    };

    // Get room state
    let room = RoomStore.getRoom(cleanRoomId);
    if (!room) {
      const saved = DBService.getRoomReservation(cleanRoomId);
      if (saved) room = Object.assign(RoomStore.createOrGetRoom(cleanRoomId, { maxCapacity: saved.maxCapacity }), saved);
    }
    if (options.createOnly && room) return reject('ROOM_EXISTS', 'This room already exists.');

    if (!room) {
      if (!isCreateMode) return reject('ROOM_NOT_FOUND', 'This room is unavailable. Ask the host for a current invite.');
      const startsAt = options.startsAt == null ? null : Number(options.startsAt);
      if (startsAt !== null && (!Number.isFinite(startsAt) || startsAt <= Date.now() || startsAt > Date.now() + 365 * 86400000)) {
        return reject('INVALID_START', 'Choose a future start within the next year.');
      }
      const inviteOnly = options.accessType === 'invite';
      const target = inviteOnly && DBService.getUserByHandle(options.invitee, verifiedUser.email, true);
      if (inviteOnly && (!target || target.id === verifiedUser.id)) return reject('INVALID_INVITEE', 'Enter another account’s username that can receive invitations.');
      if (inviteOnly && !inviteLimiter(socket.id)) return reject('INVITE_LIMIT', 'Wait a minute before sending another invitation.');
      const tier = DBService.getUserQuota(verifiedUser.email).tier;
      if (tier === 'FREE' && RoomStore.countOwnedRooms(verifiedUser.id) >= 2) {
        return reject('ROOM_LIMIT', 'Free accounts can have up to two rooms. Join an existing room or wait for one to close.');
      }
      const photo = isCreateMode ? options?.photo : null;
      if (photo && (typeof photo !== 'string' || photo.length > 350000 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(photo))) {
        return reject('INVALID_ROOM_PHOTO', 'Choose a JPG, PNG or WebP room photo up to 256 KB.');
      }
      if (isCreateMode) {
        DBService.recordAnalytics('rooms_created');
      }
      // Room does not exist yet; initialize it and make the joining user the Host!
      const prefs = DBService.getUserSettings(verifiedUser.email);
      const allowed = tier === 'FREE' ? 2 : 8;
      room = RoomStore.createOrGetRoom(cleanRoomId, {
        maxCapacity: Math.min(allowed, Number(maxCapacity) || 2),
        isPublic: !!isPublic,
        passcode: passcode || '',
        hostSocketId: socket.id,
        hostUser: state.currentUser
      });
      room.hostOnlyControl = options?.hostOnlySeek ?? (prefs.ctl === 'host');
      room.photo = photo || null;
      room.name = typeof options.name === 'string' ? options.name.trim().slice(0, 60) : cleanRoomId;
      room.startsAt = startsAt;
      room.inviteeId = target?.id || null;
      DBService.recordSystemEvent({ category: 'room', action: 'room_created', actorId: verifiedUser.id, targetId: cleanRoomId });
      room.requiresApproval = options?.accessType ? options.accessType === 'approve' : prefs.appr !== false;
      room.emptyPolicy = prefs.empty || '1h';
      const expiry = options?.expiresIn || prefs.exp || '24h';
      room.inviteExpiresAt = expiry === 'never' ? null : (startsAt || Date.now()) + (expiry === '1h' ? 1 : 24) * 3600000;

      if (options.createOnly && typeof acknowledge === 'function') {
        room.hostSocketId = null;
        room.reserved = true;
        try { DBService.saveRoomReservation(room); }
        catch {
          roomsDB.delete(cleanRoomId);
          return reject('SAVE_FAILED', 'Could not save the room. Try again.');
        }
        acknowledge({ delivery: target ? 'pending' : null });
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
    } else {
      // If the reconnecting user is the original host (or room has no active host), restore host permissions
      const isOriginalHost = Boolean(verifiedUser && (
        (room.originalHostUserId && room.originalHostUserId === verifiedUser.id) ||
        (room.originalHostEmail && room.originalHostEmail.toLowerCase() === String(verifiedUser.email || '').toLowerCase())
      ));
      if (isOriginalHost) {
        room.hostSocketId = socket.id;
        room.hostUser = state.currentUser;
      }
    }

    const isHost = room.hostSocketId === socket.id || Boolean(verifiedUser && (
      (room.originalHostUserId && room.originalHostUserId === verifiedUser.id) ||
      (room.originalHostEmail && room.originalHostEmail.toLowerCase() === String(verifiedUser.email || '').toLowerCase())
    ));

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
    if (!isHost && !isAlreadyApproved && room.requiresApproval !== false && !room.isPublic && room.hostSocketId && !room.users.has(socket.id)) {
      console.log(`🚪 [Knock Request] User "${state.currentUser.name}" is knocking to enter private room ${cleanRoomId}`);
      
      // Store in waiting queue
      state.currentRoom = cleanRoomId;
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
        user: state.currentUser,
        roomId: cleanRoomId
      });

      return;
    }

    // Direct entry for Host, public room, or pre-approved users
    state.currentRoom = cleanRoomId;
    completeUserJoin(io, socket, room, state.currentUser);
  });

  // Host Approves Knocking Guest
  socket.on('knock-accept', ({ targetSocketId }) => {
    const room = RoomStore.getRoom(state.currentRoom);
    if (!room || room.hostSocketId !== socket.id) return; // Only host can approve

    const waiting = room.waitingUsers.get(targetSocketId);
    if (waiting) {
      room.waitingUsers.delete(targetSocketId);
      const targetSocket = io.sockets.sockets.get(targetSocketId);
      if (targetSocket) {
        if (!room.approvedMembers) room.approvedMembers = new Set();
        const approvedKey = String(waiting.user.id || waiting.user.email || targetSocketId).toLowerCase().trim();
        if (approvedKey) room.approvedMembers.add(approvedKey);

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
      if (targetSocket) {
        targetSocket.emit('knock-rejected', {
          message: 'The Room Host declined your request to join this private lounge.'
        });
        console.log(`❌ [Knock Denied] Host denied ${waiting.user.name} from room ${room.roomId}`);
      }
    }
  });

  // Explicit Leave Room Handler
  socket.on('leave-room', ({ roomId }) => {
    const cleanRoomId = (roomId || state.currentRoom || '').toLowerCase().trim();
    if (!cleanRoomId) return;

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

      const userList = Array.from(room.users.values());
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
  });

  // Host Kicks / Throws User Out of Room
  socket.on('kick-user', ({ roomId, targetSocketId, targetUserName }) => {
    const cleanRoomId = (roomId || state.currentRoom || '').toLowerCase().trim();
    const room = RoomStore.getRoom(cleanRoomId);
    if (!room) return;

    const verifiedUser = socket.data.jwtUser || null;
    const isHost = room.hostSocketId === socket.id || Boolean(verifiedUser && (
      (room.originalHostUserId && room.originalHostUserId === verifiedUser.id) ||
      (room.originalHostEmail && room.originalHostEmail.toLowerCase() === String(verifiedUser.email || '').toLowerCase())
    ));

    if (!isHost) {
      return socket.emit('room-error', { code: 'UNAUTHORIZED', message: 'Only the Room Host can throw/kick users.' });
    }

    const targetSocket = targetSocketId ? io.sockets.sockets.get(targetSocketId) : null;
    const targetUser = targetSocketId ? room.users.get(targetSocketId) : null;
    const kickedName = targetUser?.name || targetUserName || 'Member';

    if (targetSocketId) {
      RoomStore.removeUserFromRoom(cleanRoomId, targetSocketId);
      if (targetSocket) {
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
    const userList = Array.from(room.users.values());
    io.to(cleanRoomId).emit('room-users-update', {
      users: userList,
      hostSocketId: room.hostSocketId,
      maxCapacity: room.maxCapacity,
      isPublic: room.isPublic
    });

    io.to(cleanRoomId).emit('room-activity-update', {
      activities: room.activityLogs || []
    });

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
    const targetRoomId = (roomId || state.currentRoom || '').toLowerCase().trim();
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
    const activeRooms = RoomStore.getUserRoomsSummary(cleanEmail);
    const dbHistory = cleanEmail ? (DBService.getRoomHistory(cleanEmail, 30) || []) : [];
    socket.emit('my-rooms-response', {
      activeRooms,
      pastHistory: dbHistory
    });
  });

  // Disconnection handler
  socket.on('disconnect', () => {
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
        const userList = Array.from(room.users.values());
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

function completeUserJoin(io, socket, room, user) {
  // STRICT CAPACITY CHECK
  if (room.users.size >= room.maxCapacity && !room.users.has(socket.id)) {
    console.warn(`[Room Denied] User "${user.name}" denied entry to room ${room.roomId} (Full: ${room.users.size}/${room.maxCapacity})`);
    return socket.emit('room-error', {
      code: 'ROOM_FULL',
      message: `Room "${room.roomId}" is full! Maximum capacity of ${room.maxCapacity} members reached.`
    });
  }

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
  const userList = Array.from(room.users.values());
  io.to(room.roomId).emit('room-users-update', {
    users: userList,
    newUser: user,
    hostSocketId: room.hostSocketId,
    maxCapacity: room.maxCapacity,
    isPublic: room.isPublic
  });

  io.to(room.roomId).emit('room-activity-update', {
    activities: room.activityLogs || []
  });

  // Send current media state and chat history to the newly joined/reconnected peer
  socket.emit('initial-media-state', room.mediaState);
  socket.emit('initial-chat-history', RoomStore.visibleMessages(room, socket));
}

module.exports = registerRoomHandlers;
