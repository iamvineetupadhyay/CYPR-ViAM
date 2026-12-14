const { RoomStore } = require('../services/roomStore');
const { createSocketRateLimiter } = require('../middleware/rateLimiter');
const GroqService = require('../services/groqService');
const DBService = require('../services/dbService');

// Anti-spam rate limiters for chat & reactions
const chatMsgLimiter = createSocketRateLimiter(8, 3000); // 8 messages per 3s
const reactionLimiter = createSocketRateLimiter(15, 3000); // 15 reactions per 3s

function sanitizeString(str, maxLength = 2000) {
  if (str === null || str === undefined) return '';
  const s = typeof str === 'string' ? str : String(str);
  return s.slice(0, maxLength).trim();
}

async function resolveMovieForPlay(queryOrUrl, email) {
  const q = (queryOrUrl || '').trim();
  if (!q) return null;

  // 1. Direct URL (YouTube, MP4, HLS, Stream)
  if (q.startsWith('http://') || q.startsWith('https://')) {
    const isYt = q.includes('youtube.com') || q.includes('youtu.be');
    return {
      sourceType: isYt ? 'youtube' : 'direct',
      url: q,
      title: isYt ? '▶️ YouTube Stream' : '⚡ Custom Stream: ' + q,
      servers: [
        { name: isYt ? '▶️ YouTube Stream' : '⚡ Direct Native Cinema Stream', url: q, sourceType: isYt ? 'youtube' : 'direct' }
      ]
    };
  }

  // 2. Search TMDB API
  try {
    const tmdbRes = await fetch(`https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(q)}&api_key=15d2ea6d0dc1d476efbca3eba2b9bbfb`, {
      signal: AbortSignal.timeout(3000)
    });
    const tmdbData = await tmdbRes.json();
    if (tmdbData?.results?.length > 0) {
      const m = tmdbData.results[0];
      const yearStr = m.release_date ? ` (${m.release_date.split('-')[0]})` : '';
      return {
        sourceType: 'embed',
        url: `https://autoembed.co/movie/tmdb/${m.id}`,
        title: `${m.title}${yearStr}`,
        tmdbId: m.id,
        poster: m.poster_path ? `https://image.tmdb.org/t/p/w500${m.poster_path}` : null,
        servers: [
          { name: '⚡ Server 1 (AutoEmbed CDN)', url: `https://autoembed.co/movie/tmdb/${m.id}`, speed: 'Fast' },
          { name: '🔥 Server 2 (VidSrc.to Pro)', url: `https://vidsrc.to/embed/movie/${m.id}`, speed: 'Ultra HD' },
          { name: '🎬 Server 3 (2Embed Multi)', url: `https://2embed.cc/embed/movie/${m.id}`, speed: 'High' }
        ]
      };
    }
  } catch (err) {
    console.warn('[Play Command TMDB Search Error]:', err.message);
  }

  // 3. Try Neural Search Resolver via Groq
  try {
    const matches = email && DBService.reserveAiCredit(email) && await GroqService.resolveNeuralSearch(q);
    if (matches && matches.length > 0) {
      const topMatch = matches[0];
      const tmdbRes = await fetch(`https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(topMatch.title)}&api_key=15d2ea6d0dc1d476efbca3eba2b9bbfb`, {
        signal: AbortSignal.timeout(3000)
      });
      const tmdbData = await tmdbRes.json();
      if (tmdbData?.results?.length > 0) {
        const m = tmdbData.results[0];
        const yearStr = m.release_date ? ` (${m.release_date.split('-')[0]})` : '';
        return {
          sourceType: 'embed',
          url: `https://autoembed.co/movie/tmdb/${m.id}`,
          title: `${m.title}${yearStr}`,
          tmdbId: m.id,
          poster: m.poster_path ? `https://image.tmdb.org/t/p/w500${m.poster_path}` : null,
          servers: [
            { name: '⚡ Server 1 (AutoEmbed CDN)', url: `https://autoembed.co/movie/tmdb/${m.id}`, speed: 'Fast' },
            { name: '🔥 Server 2 (VidSrc.to Pro)', url: `https://vidsrc.to/embed/movie/${m.id}`, speed: 'Ultra HD' }
          ]
        };
      }
    }
  } catch (err) {
    console.warn('[Play Command Neural Search Error]:', err.message);
  }

  // 4. Try YouTube Search as fallback
  try {
    const ytRes = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(q + ' trailer')}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      },
      signal: AbortSignal.timeout(3000)
    });
    const ytHtml = await ytRes.text();
    const match = ytHtml.match(/ytInitialData\s*=\s*({.+?});<\/script>/);
    if (match) {
      const data = JSON.parse(match[1]);
      const contents = data.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents[0]?.itemSectionRenderer?.contents || [];
      for (const item of contents) {
        if (item.videoRenderer) {
          const v = item.videoRenderer;
          const title = v.title?.runs?.[0]?.text || '';
          const words = q.toLowerCase().split(/\s+/).filter(w => w.length > 2);
          const hasMatch = words.length === 0 || words.some(w => title.toLowerCase().includes(w));
          if (hasMatch) {
            return {
              sourceType: 'youtube',
              url: `https://www.youtube.com/watch?v=${v.videoId}`,
              title: title || q,
              servers: [{ name: '▶️ YouTube Stream', url: `https://www.youtube.com/watch?v=${v.videoId}`, sourceType: 'youtube' }]
            };
          }
        }
      }
    }
  } catch (err) {
    console.warn('[Play Command YouTube Search Error]:', err.message);
  }

  return null;
}

function registerChatHandlers(io, socket, state) {
  function messageContext(id) {
    const room = state.currentRoom && RoomStore.getRoom(state.currentRoom);
    if (!room || !id) return null;
    const message = RoomStore.visibleMessages(room, socket).find(m => String(m.id) === String(id));
    if (!message) return null;
    const direct = message.recipientSocketId && message.recipientSocketId !== 'group';
    const targets = direct ? [...room.users.values()].filter(member =>
      member.id === message.authorAccountId || member.id === message.recipientAccountId
    ).map(member => member.socketId) : room.roomId;
    return { room, message, audience: io.to(targets) };
  }

  // Fetch Persistent Room Chat History on demand
  socket.on('get-chat-history', ({ roomId }) => {
    const cleanRoomId = String(roomId || state.currentRoom || '').toLowerCase().trim();
    if (!cleanRoomId || cleanRoomId !== state.currentRoom) return;
    const room = RoomStore.getRoom(cleanRoomId);
    socket.emit('initial-chat-history', RoomStore.visibleMessages(room, socket));
  });

  // Text message (Group or Direct 1-on-1)
  socket.on('chat-message', async (msg) => {
    if (!state.currentRoom) return;
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return;
    const room = RoomStore.getRoom(state.currentRoom);
    if (!room || !room.users.has(socket.id)) return;

    if (!chatMsgLimiter(socket.id)) {
      return socket.emit('rate-limit-warning', { message: 'Chatting too fast. Please slow down.' });
    }

    const cleanText = typeof msg.text === 'string' ? sanitizeString(msg.text, 5000) : '';
    const mediaType = ['image', 'file', 'voice', 'gif', 'sticker'].includes(msg.type);
    if (msg.recipientSocketId && msg.recipientSocketId !== 'group' && msg.recipientSocketId !== 'viam-ai-bot' && !room.users.has(msg.recipientSocketId)) return;
    const content = typeof msg.content === 'string' ? sanitizeString(msg.content, 8 * 1024 * 1024) : '';
    const isMedia = mediaType && Boolean(content);

    // Reject message only if neither text nor media content is present
    if (!cleanText && !isMedia) return;

    // Check for /play command (only for text messages)
    const direct = msg.recipientSocketId && msg.recipientSocketId !== 'group';
    if (!direct && cleanText && cleanText.toLowerCase().startsWith('/play')) {
      if (room.hostOnlyControl && room.hostSocketId !== socket.id) return socket.emit('rate-limit-warning', { message: 'Only the host can change playback.' });
      const targetQuery = cleanText.replace(/^\/play\s*/i, '').trim();

      if (!targetQuery) {
        const helpAiMsg = {
          id: 'ai_' + Date.now(),
          text: `🍿 **ViAM AI Cinema Play Command:**\n\nMovie chalane ke liye command aise likhein:\n- \`/play Inception\`\n- \`/play Interstellar\`\n- \`/play <Direct Video / YouTube / MP4 URL>\``,
          senderId: 'viam-ai-bot',
          senderName: 'ViAM',
          timestamp: Date.now(),
          isAI: true
        };
        socket.emit('chat-message-received', helpAiMsg);
        return;
      }

      // Show typing indicator
      socket.emit('partner-typing', { senderName: 'ViAM', senderSocketId: 'viam-ai-bot', isDirect: false });

      const resolved = await resolveMovieForPlay(targetQuery, socket.data.jwtUser?.email);

      if (state.currentRoom !== room.roomId || !room.users.has(socket.id) ||
          (room.hostOnlyControl && room.hostSocketId !== socket.id)) return;
      socket.emit('partner-typing-stop', { senderSocketId: 'viam-ai-bot' });
      if (resolved) {
        const newMedia = {
          ...resolved,
          updatedAt: Date.now(), syncMasterId: socket.id, senderSocketId: socket.id,
          hostOnlyControl: room.hostOnlyControl, hostSocketId: room.hostSocketId,
          currentTime: 0,
          isPlaying: true
        };
        if (room.mediaState?.streamId) require('../services/streamManager').trackRoomPlayback(room.mediaState.streamId, false);
        room.mediaState = newMedia;

        // Broadcast media-changed to everyone in the room in 0ms sync
        io.to(state.currentRoom).emit('media-changed', newMedia);

        const successAiMsg = {
          id: 'ai_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
          text: `🎬 **Ab shuru ho rahi hai: ${newMedia.title}**! 🍿\n\nRoom ke sabhi members ke liye Cinema mode me synchronized streaming start ho gayi hai! Enjoy the movie! ✨`,
          senderId: 'viam-ai-bot',
          senderName: 'ViAM',
          timestamp: Date.now(),
          isAI: true,
          target: 'group',
          chatId: 'group'
        };
        io.to(state.currentRoom).emit('chat-message-received', successAiMsg);
        RoomStore.addMessage(state.currentRoom, successAiMsg);
      } else {
        // Movie not found -> Ask user for direct stream link
        const failAiMsg = {
          id: 'ai_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
          text: `⚠️ **Arre! Mujhe "${targetQuery}" ka direct stream nahi mil paaya!** 🎬\n\nKya aapke paas is film ka koi direct streaming link, HDHub4u link ya MP4 URL hai? 🔗\n\nAap direct paste kar sakte hain: \`/play <link>\` aur main use sabhi members ke liye turant live synchronized play kar dunga! ✨`,
          senderId: 'viam-ai-bot',
          senderName: 'ViAM',
          timestamp: Date.now(),
          isAI: true,
          target: 'group',
          chatId: 'group'
        };
        io.to(state.currentRoom).emit('chat-message-received', failAiMsg);
        RoomStore.addMessage(state.currentRoom, failAiMsg);
      }
      return;
    }

    const preferences = DBService.getUserSettings(state.currentUser.email);
    const history = preferences.hist || '30d';
    const media = room.mediaState;
    const elapsed = media?.isPlaying && media.updatedAt ? Math.max(0, (Date.now() - media.updatedAt) / 1000) : 0;
    const days = history === '7d' ? 7 : 30;
    if (msg.id != null && (typeof msg.id !== 'string' && typeof msg.id !== 'number' || String(msg.id).length > 100)) return;
    if (msg.id && room.messages.some(message => String(message.id) === String(msg.id))) return;
    const outMsg = {
      ...msg,
      isAI: false, deleted: false, reactions: {}, userReactions: {},
      target: msg.recipientSocketId && msg.recipientSocketId !== 'group' ? 'direct' : 'group',
      chatId: msg.recipientSocketId && msg.recipientSocketId !== 'group' ? 'dm_' + msg.recipientSocketId : 'group',
      filmSeconds: preferences.tag && media?.url ? Math.floor((Number(media.currentTime) || 0) + elapsed) : null,
      authorAccountId: socket.data.jwtUser.id,
      recipientAccountId: room.users.get(msg.recipientSocketId)?.id || null,
      historyExpiresAt: history === 'forever' ? null : Date.now() + days * 86400000,
      id: msg.id || (Date.now() + '-' + Math.random().toString(36).substr(2, 6)),
      type: msg.type || 'text',
      text: cleanText,
      pollQuestion: msg.type === 'poll' ? sanitizeString(msg.pollQuestion || cleanText, 240) : undefined,
      pollOptions: msg.type === 'poll' && Array.isArray(msg.pollOptions)
        ? msg.pollOptions.slice(0, 6).map((opt, idx) => ({
            id: sanitizeString(String(opt?.id || `opt_${idx}`), 40),
            label: sanitizeString(String(opt?.label || `Option ${idx + 1}`), 120),
            votes: []
          }))
        : undefined,
      content: isMedia ? content : undefined,
      fileName: msg.fileName ? sanitizeString(msg.fileName, 255) : undefined,
      fileSize: msg.fileSize ? sanitizeString(msg.fileSize, 50) : undefined,
      duration: msg.duration ? sanitizeString(msg.duration, 50) : undefined,
      senderId: socket.id,
      senderName: state.currentUser?.name || msg.senderName || 'Anonymous',
      timestamp: Date.now()
    };

    if (msg.recipientSocketId && msg.recipientSocketId !== 'group') {
      // Direct 1-on-1 Message: route directly to recipient and echo back to sender
      if (msg.recipientSocketId !== 'viam-ai-bot') {
        io.to(msg.recipientSocketId).emit('chat-message-received', outMsg);
      }
      socket.emit('chat-message-received', outMsg);
      if (history !== 'none') RoomStore.addMessage(state.currentRoom, outMsg);
    } else {
      // Main Lounge Group Message: broadcast to everyone in the room
      const groupMsg = { ...outMsg, target: 'group', chatId: 'group' };
      io.to(state.currentRoom).emit('chat-message-received', groupMsg);
      if (history !== 'none') RoomStore.addMessage(state.currentRoom, groupMsg);
    }

    // AI Companion Bot Auto-Responder (/ai, @ai, @viam, or direct message to viam-ai-bot)
    const lowerText = cleanText ? cleanText.toLowerCase() : '';
    const isAiMention = lowerText && (lowerText.startsWith('/ai') || lowerText.includes('@ai') || lowerText.includes('@viam') || lowerText.startsWith('ai ') || lowerText.startsWith('hey ai') || msg.recipientSocketId === 'viam-ai-bot');

    if (isAiMention && (!direct || msg.recipientSocketId === 'viam-ai-bot')) {
      const email = socket.data.jwtUser?.email;
      if (!email || !DBService.reserveAiCredit(email)) {
        socket.emit('chat-message-received', { id: 'ai-limit-' + Date.now(), kind: 'quota', text: 'Free plan limit reached (10 AI messages per day, 70 per week).', senderId: 'viam-ai-bot', senderName: 'ViAM AI', timestamp: Date.now(), isAI: true, chatId: msg.recipientSocketId === 'viam-ai-bot' ? 'dm_viam-ai-bot' : 'group' });
        return;
      }
      const userPrompt = cleanText.replace(/^\/ai\s*/i, '').replace(/@ai|@viam-ai|@viam|hey ai/gi, '').trim();

      // Log AI chat activity for personalized AI memory

      // Emit typing indicator
      if (msg.recipientSocketId === 'viam-ai-bot') {
        socket.emit('partner-typing', { senderName: 'ViAM', senderSocketId: 'viam-ai-bot', isDirect: true });
      } else {
        io.to(state.currentRoom).emit('partner-typing', { senderName: 'ViAM', isDirect: false });
      }

      setTimeout(async () => {
        try {
          const aiReply = await GroqService.getCompanionResponse(
            userPrompt || 'Hey ViAM AI, what can you do?',
            [],
            room.mediaState
          );

          if (state.currentRoom !== room.roomId || !room.users.has(socket.id)) return;
          const aiMsg = {
            id: 'ai_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
            text: aiReply,
            senderId: 'viam-ai-bot',
            senderName: 'ViAM',
            avatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=200&q=80',
            timestamp: Date.now(),
            isAI: true
          };

          if (msg.recipientSocketId === 'viam-ai-bot') {
            socket.emit('partner-typing-stop', { senderSocketId: 'viam-ai-bot' });
            socket.emit('chat-message-received', { ...aiMsg, chatId: 'dm_viam-ai-bot', recipientSocketId: socket.id });
          } else {
            io.to(state.currentRoom).emit('partner-typing-stop', { senderSocketId: 'viam-ai-bot' });
            const groupAiMsg = { ...aiMsg, target: 'group', chatId: 'group' };
            io.to(state.currentRoom).emit('chat-message-received', groupAiMsg);
            if (history !== 'none') RoomStore.addMessage(room.roomId, groupAiMsg);
          }
        } catch (err) {
          console.error('[AI Chat Generation Error]:', err);
        }
      }, 350);
    }
  });

  // Rich media message (image, GIF, voice note, sticker)
  socket.on('chat-media', (msg) => {
    if (!state.currentRoom) return;
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return;
    const room = RoomStore.getRoom(state.currentRoom);
    if (!room || !room.users.has(socket.id)) return;

    if (!chatMsgLimiter(socket.id)) {
      return socket.emit('rate-limit-warning', { message: 'Media sharing rate limit reached.' });
    }

    if (!['image', 'file', 'voice', 'gif', 'sticker'].includes(msg.type) || typeof msg.content !== 'string' || msg.content.length > 8 * 1024 * 1024) return;
    if (msg.recipientSocketId && msg.recipientSocketId !== 'group' && !room.users.has(msg.recipientSocketId)) return;

    const history = DBService.getUserSettings(state.currentUser.email).hist || '30d';
    if (msg.id != null && (typeof msg.id !== 'string' && typeof msg.id !== 'number' || String(msg.id).length > 100)) return;
    if (msg.id && room.messages.some(message => String(message.id) === String(msg.id))) return;
    const outMsg = {
      ...msg,
      isAI: false, deleted: false, reactions: {}, userReactions: {},
      target: msg.recipientSocketId && msg.recipientSocketId !== 'group' ? 'direct' : 'group',
      chatId: msg.recipientSocketId && msg.recipientSocketId !== 'group' ? 'dm_' + msg.recipientSocketId : 'group',
      authorAccountId: socket.data.jwtUser.id,
      recipientAccountId: room.users.get(msg.recipientSocketId)?.id || null,
      historyExpiresAt: history === 'forever' ? null : Date.now() + (history === '7d' ? 7 : 30) * 86400000,
      content: sanitizeString(msg.content, 8 * 1024 * 1024),
      senderId: socket.id,
      senderName: state.currentUser?.name || msg.senderName || 'Anonymous',
      timestamp: Date.now()
    };

    if (msg.recipientSocketId && msg.recipientSocketId !== 'group') {
      io.to(msg.recipientSocketId).emit('chat-message-received', outMsg);
      socket.emit('chat-message-received', outMsg);
      if (history !== 'none') RoomStore.addMessage(state.currentRoom, outMsg);
    } else {
      const groupMsg = { ...outMsg, target: 'group', chatId: 'group' };
      io.to(state.currentRoom).emit('chat-message-received', groupMsg);
      if (history !== 'none') RoomStore.addMessage(state.currentRoom, groupMsg);
    }
  });

  // Typing indicator
  socket.on('typing-start', (data) => {
    if (!socket.data.jwtUser || DBService.getUserSettings(socket.data.jwtUser.email).typing === false) return;
    if (!state.currentRoom) return;
    const recipientSocketId = data?.recipientSocketId;
    if (recipientSocketId && recipientSocketId !== 'group') {
      if (!RoomStore.getRoom(state.currentRoom)?.users.has(recipientSocketId)) return;
      io.to(recipientSocketId).emit('partner-typing', {
        senderName: state.currentUser?.name,
        senderSocketId: socket.id,
        isDirect: true
      });
    } else {
      socket.to(state.currentRoom).emit('partner-typing', {
        senderName: state.currentUser?.name,
        senderSocketId: socket.id,
        isDirect: false
      });
    }
  });

  socket.on('typing-stop', (data) => {
    if (!socket.data.jwtUser || DBService.getUserSettings(socket.data.jwtUser.email).typing === false) return;
    if (!state.currentRoom) return;
    const recipientSocketId = data?.recipientSocketId;
    if (recipientSocketId && recipientSocketId !== 'group') {
      if (!RoomStore.getRoom(state.currentRoom)?.users.has(recipientSocketId)) return;
      io.to(recipientSocketId).emit('partner-typing-stop', {
        senderSocketId: socket.id
      });
    } else {
      socket.to(state.currentRoom).emit('partner-typing-stop', {
        senderSocketId: socket.id
      });
    }
  });

  // Message reaction
  socket.on('message-react', ({ messageId, emoji }) => {
    if (!state.currentRoom) return;
    const room = RoomStore.getRoom(state.currentRoom);
    if (!room || !room.users.has(socket.id)) return;

    if (!reactionLimiter(socket.id)) return;

    const cleanMsgId = sanitizeString(messageId, 100);
    const cleanEmoji = sanitizeString(emoji, 20);
    if (!cleanMsgId || !cleanEmoji) return;

    const context = messageContext(cleanMsgId);
    if (!context) return;
    const userId = socket.data.jwtUser.id;
    const updatedReactions = RoomStore.toggleReaction(state.currentRoom, cleanMsgId, cleanEmoji, userId);

    context.audience.emit('message-reacted', {
      messageId: cleanMsgId,
      reactions: updatedReactions || {},
      emoji: cleanEmoji,
      senderId: socket.id,
      senderName: state.currentUser?.name
    });
  });

  // Watch Poll Vote
  socket.on('poll-vote', ({ messageId, optionId }) => {
    if (!state.currentRoom) return;
    const room = RoomStore.getRoom(state.currentRoom);
    if (!room || !room.users.has(socket.id)) return;

    const cleanMsgId = sanitizeString(String(messageId || ''), 100);
    const cleanOptId = sanitizeString(String(optionId || ''), 40);
    if (!cleanMsgId || !cleanOptId) return;

    const context = messageContext(cleanMsgId);
    if (!context) return;
    const voter = {
      userId: socket.data.jwtUser?.id || state.currentUser?.email || socket.id,
      name: state.currentUser?.name || 'Guest',
      avatar: state.currentUser?.avatar || null
    };

    const updatedOptions = RoomStore.togglePollVote(state.currentRoom, cleanMsgId, cleanOptId, voter);
    if (updatedOptions) {
      context.audience.emit('poll-updated', {
        messageId: cleanMsgId,
        pollOptions: updatedOptions
      });
    }
  });

  // Floating reactions
  socket.on('send-reaction', (reaction) => {
    if (!state.currentRoom) return;
    const room = RoomStore.getRoom(state.currentRoom);
    if (!room || !room.users.has(socket.id)) return;

    if (!reactionLimiter(socket.id)) return;

    io.to(state.currentRoom).emit('reaction-received', {
      ...reaction,
      senderId: socket.id
    });
  });

  // WhatsApp Read Receipts (Delivered & Seen Ticks)
  socket.on('message-delivered', ({ messageId }) => {
    if (!state.currentRoom || !messageId) return;
    messageContext(messageId)?.audience.emit('message-status-update', { messageId, status: 'delivered' });
  });

  socket.on('message-seen', ({ messageId }) => {
    if (!socket.data.jwtUser || DBService.getUserSettings(socket.data.jwtUser.email).typing === false) return;
    if (!state.currentRoom || !messageId) return;
    messageContext(messageId)?.audience.emit('message-status-update', { messageId, status: 'seen' });
  });

  // Message Delete for Everyone
  socket.on('message-delete', ({ messageId }) => {
    if (!state.currentRoom || !messageId) return;
    const context = messageContext(messageId);
    if (!context || context.message.authorAccountId !== socket.data.jwtUser.id) return;
    try {
      DBService.deleteOwnMessage(context.room.roomId, String(messageId), socket.data.jwtUser.id);
    } catch {
      return socket.emit('rate-limit-warning', { message: 'Could not delete the message. Try again.' });
    }
    context.room.messages = context.room.messages.filter(message => message !== context.message);
    context.audience.emit('message-deleted', { messageId });
  });


  // Call Signaling
  socket.on('call-invite', ({ isVideo }) => {
    if (!state.currentRoom) return;
    socket.to(state.currentRoom).emit('call-invite', {
      from: socket.id,
      fromName: state.currentUser?.name,
      isVideo: !!isVideo
    });
  });

  socket.on('call-accepted', () => {
    if (!state.currentRoom || !RoomStore.getRoom(state.currentRoom)?.users.has(socket.id)) return;
    DBService.recordSystemEvent({ category: 'call', action: 'call_accepted', actorId: state.currentUser?.id });
    socket.to(state.currentRoom).emit('call-accepted', {
      fromSocketId: socket.id,
      fromName: state.currentUser?.name
    });
  });

  socket.on('call-declined', () => {
    if (!state.currentRoom) return;
    socket.to(state.currentRoom).emit('call-declined', {
      fromSocketId: socket.id
    });
  });

  socket.on('call-ended', (data) => {
    const targetRoom = state.currentRoom;
    if (!targetRoom) return;
    socket.to(targetRoom).emit('call-ended', {
      fromSocketId: socket.id
    });
  });

  // Video / Player 404 / Stream Playback Error Event
  socket.on('player-playback-error', ({ roomId, movieTitle, url, reason }) => {
    const targetRoom = state.currentRoom;
    if (roomId && roomId !== targetRoom) return;
    if (!targetRoom) return;

    const title = movieTitle || 'Yeh Movie / Video';
    console.warn(`⚠️ [Player Playback / 404 Error] Room "${targetRoom}": "${title}" failed to play. Reason: ${reason || 'Server 404 / Offline'}`);

    const aiAlertMsg = {
      id: 'ai_err_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
      text: `⚠️ **Video Playback Error / 404 Offline Alert!** 🎬\n\n"${title}" ka video stream load nahi ho pa raha hai ya server 404 offline hai!\n\n👉 **Kya aapke paas iska koi direct working link ya alternate URL hai?**\nBas chat me command likhein: \`/play <movie URL ya YouTube link>\`\n\nMain use turant sabhi room members ke liye live synchronized play kar dunga! ✨`,
      senderId: 'viam-ai-bot',
      senderName: 'ViAM',
      avatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=200&q=80',
      timestamp: Date.now(),
      isAI: true,
      target: 'group',
      chatId: 'group'
    };

    io.to(targetRoom).emit('chat-message-received', aiAlertMsg);
    RoomStore.addMessage(targetRoom, aiAlertMsg);
  });
}

module.exports = registerChatHandlers;
