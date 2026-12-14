import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { DoorOpen } from 'lucide-react';
import ConnectPage from './pages/ConnectPage';
import FriendsPage from './pages/FriendsPage';
import HomePage from './pages/HomePage';
import ChatPage from './pages/ChatPage';
import CinemaPage from './pages/CinemaPage';
import ProfilePage from './pages/ProfilePage';
import CallPage from './pages/CallPage';
import AiPage from './pages/AiPage';
import RoomsPage from './pages/RoomsPage';
import UpgradePage from './pages/UpgradePage';
import FloatingCallWindow from './components/FloatingCallWindow';
import GlobalIncomingCallModal from './components/GlobalIncomingCallModal';
import RoomPasscodeModal from './components/RoomPasscodeModal';
import MobileBottomNav from './components/MobileBottomNav';
import UpiPaymentModal from './components/UpiPaymentModal';
import QuotaWidget from './components/QuotaWidget';
import AuthModal from './components/AuthModal';
import AdminPage from './pages/AdminPage';
import CreateRoomPage from './pages/CreateRoomPage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import { useWebRTC } from './hooks/useWebRTC';
import { SERVER_URL, searchRequest } from './utils/apiUrl';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error('[CYPR VIAM Error Boundary]', error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          background: 'var(--bg, #0a0a0a)',
          color: 'var(--fg, #fafafa)',
          textAlign: 'center',
          position: 'relative',
          zIndex: 99999
        }}>
          <div className="card" style={{ maxWidth: '440px', padding: '32px', borderRadius: '16px' }}>
            <h2 style={{ fontFamily: 'var(--mont)', fontSize: '20px', fontWeight: 600, marginBottom: '8px' }}>
              Something paused your session
            </h2>
            <p style={{ color: 'var(--mut)', fontSize: '14px', lineHeight: 1.6, marginBottom: '24px' }}>
              We encountered a minor display hiccup. Return to the lounge or reload to resume.
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button
                type="button"
                className="btn solid"
                onClick={() => {
                  this.setState({ hasError: false, error: null });
                  window.location.href = '/';
                }}
              >
                Return to home
              </button>
              <button
                type="button"
                className="btn outline"
                onClick={() => window.location.reload()}
              >
                Reload page
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

import UsagePage from './pages/UsagePage';

export default function App() {
  const pendingRoomJoin = useRef(null);
  const [socket, setSocket] = useState(null);
  const [joinedRoom, setJoinedRoom] = useState(null);
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const userStr = localStorage.getItem('cypr_user_account');
      if (!userStr) return null;
      const parsed = JSON.parse(userStr);
      if (parsed?.lock || !(sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token'))) {
        for (const key of ['cypr_auth_token', 'cypr_user_account', 'cypr_user_name']) localStorage.removeItem(key);
        sessionStorage.removeItem('cypr_auth_token');
        sessionStorage.removeItem('cypr_active_room');
        return null;
      }
      return (parsed && (parsed.id || parsed.email || parsed.name)) ? parsed : null;
    } catch {
      return null;
    }
  });
  const [roomId, setRoomId] = useState(() => {
    try {
      const pathname = window.location.pathname || '';
      const requestedPage = new URLSearchParams(window.location.search).get('page');
      if (requestedPage === 'usage' || (pathname === '/usage' && !requestedPage)) return 'usage';
      if (pathname.startsWith('/room/')) {
        return pathname.replace('/room/', '').split('/')[0].toLowerCase().trim();
      }
      if (pathname.startsWith('/join/')) {
        return pathname.replace('/join/', '').split('/')[0].toLowerCase().trim();
      }
      const params = new URLSearchParams(window.location.search);
      return (params.get('room') || params.get('join') || sessionStorage.getItem('cypr_active_room') || '').toLowerCase().trim();
    } catch {
      return '';
    }
  });
  const [roomUsers, setRoomUsers] = useState([]);
  const [page, setPage] = useState(() => {
    try {
      const pathname = window.location.pathname || '';
      if (pathname.startsWith('/room/') || pathname.startsWith('/join/')) return 'cinema';
      if (pathname === '/login') return 'login';
      if (pathname === '/signup') return 'signup';
      if (pathname === '/rooms/new' || pathname === '/create-room') return 'create-room';
      if (pathname === '/chat') return 'chat';
      if (pathname === '/cinema') return 'cinema';
      if (pathname === '/ai') return 'ai';
      if (pathname === '/upgrade') return 'upgrade';
      if (pathname === '/admin') return 'admin';
      if (pathname === '/settings' || pathname === '/profile') return 'profile';
      if (pathname === '/rooms') return 'rooms';

      const params = new URLSearchParams(window.location.search);
      const urlPage = params.get('page');
      if (urlPage && ['home', 'cinema', 'chat', 'rooms', 'profile', 'settings', 'ai', 'call', 'connect', 'friends', 'upgrade', 'pricing', 'admin', 'login', 'signup', 'create-room'].includes(urlPage)) {
        if (urlPage === 'settings') return 'profile';
        if (urlPage === 'pricing') return 'upgrade';
        return urlPage;
      }
      const hasRoom = (params.get('room') || params.get('join') || sessionStorage.getItem('cypr_active_room') || '').trim();
      const savedPage = sessionStorage.getItem('cypr_active_page');
      if (hasRoom && savedPage && savedPage !== 'connect') {
        return savedPage;
      }
    } catch {}
    return 'connect';
  });
  const [callIsVideo, setCallIsVideo] = useState(true);
  const [callIsInitiator, setCallIsInitiator] = useState(false);
  const [isCallActive, setIsCallActive] = useState(false);
  const [isCallMinimized, setIsCallMinimized] = useState(false);
  const [incomingCall, setIncomingCall] = useState(null);
  const [passcodeModal, setPasscodeModal] = useState({ isOpen: false, roomId: '', error: '' });
  const [knockPending, setKnockPending] = useState(false);
  const [knockRequests, setKnockRequests] = useState([]);
  const [isUpiModalOpen, setIsUpiModalOpen] = useState(false);
  const [upiInitialPlanId, setUpiInitialPlanId] = useState('plus');

  // Global listener for opening the UPI Upgrade modal from any component
  useEffect(() => {
    const handleOpenUpgrade = (e) => {
      setUpiInitialPlanId(e?.detail?.planId || 'plus');
      setIsUpiModalOpen(true);
    };
    window.addEventListener('open-upi-upgrade', handleOpenUpgrade);
    return () => window.removeEventListener('open-upi-upgrade', handleOpenUpgrade);
  }, []);

  // Preserve active page across refresh
  useEffect(() => {
    if (page && page !== 'connect') {
      sessionStorage.setItem('cypr_active_page', page);
    }
  }, [page]);

  // Shared WebRTC instance attached at App root
  const webrtc = useWebRTC(socket, roomId, currentUser);

  // Shared media state — synced between Chat & Cinema page
  const [mediaState, setMediaState] = useState({
    sourceType: 'direct',
    url: '',
    title: 'No movie selected',
    currentTime: 0,
    isPlaying: false
  });

  const [theme, setTheme] = useState(() => localStorage.getItem('viam-theme') || localStorage.getItem('cypr_theme') || 'light');
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [authPageMode, setAuthPageMode] = useState('login');
  const accountId = currentUser?.id;
  useEffect(() => {
    if (!accountId) return;
    let request;
    const refresh = async () => {
      const token = sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token');
      if (!token) return;
      request?.abort();
      const controller = new AbortController();
      request = controller;
      const cached = localStorage.getItem('cypr_user_account');
      try {
        const res = await fetch(SERVER_URL + '/api/auth/profile', {
          headers: { Authorization: 'Bearer ' + token }, cache: 'no-store', signal: controller.signal
        });
        if (!res.ok) return;
        const { user } = await res.json();
        if (controller.signal.aborted || user?.id !== accountId || cached !== localStorage.getItem('cypr_user_account')) return;
        localStorage.setItem('cypr_user_account', JSON.stringify(user));
        setCurrentUser(previous => previous?.id === accountId ? { ...previous, ...user } : previous);
        if (['light','dark'].includes(user.theme)) setTheme(user.theme);
      } catch { /* Keep the cached preferences while offline. */ }
    };
    refresh();
    window.addEventListener('focus', refresh);
    return () => { request?.abort(); window.removeEventListener('focus', refresh); };
  }, [accountId]);

  const pendingServiceRef = useRef(null);
  const pendingDestinationRef = useRef(null);

  const permissions = joinedRoom?.roomId === roomId ? joinedRoom : null;
  const chatEnabled = permissions?.chatEnabled !== false;
  const avEnabled = permissions?.avEnabled !== false;
  const unavailable = target => (target === 'chat' && !chatEnabled) || (target === 'call' && !avEnabled);

  const navigateTo = (target) => {
    if (unavailable(target)) {
      setNotice({ text: target === 'chat' ? 'Chat is off in this room.' : 'Voice and video are off in this room.' });
      return;
    }
    const roomServices = ['cinema', 'chat', 'ai', 'call'];
    const accountPages = [...roomServices, 'rooms', 'profile', 'upgrade', 'pricing', 'usage'];
    if (accountPages.includes(target) && !currentUser) {
      pendingDestinationRef.current = target;
      pendingServiceRef.current = roomServices.includes(target) ? target : null;
      setAuthPageMode('login');
      setPage('login');
      return;
    }
    if (roomServices.includes(target) && !roomId && !sessionStorage.getItem('cypr_active_room')) {
      pendingDestinationRef.current = target;
      pendingServiceRef.current = target;
      setPage('create-room');
      return;
    }
    if (page === 'cinema' && target === 'home' && window.history.state?.loungePage === 'cinema') {
      window.history.back();
      return;
    }
    setPage(target);
  };

  useEffect(() => {
    if (page === 'cinema' && roomId && currentUser && window.history.state?.loungePage !== 'cinema') {
      const base = '/?room=' + encodeURIComponent(roomId);
      window.history.replaceState({ loungePage: 'home', roomId }, '', base + '&page=home');
      window.history.pushState({ loungePage: 'cinema', roomId }, '', base + '&page=cinema');
    }
    const onBack = event => {
      if (!currentUser || !roomId || event.state?.roomId !== roomId) return;
      const target = event.state.loungePage;
      if (['home','cinema','chat','rooms','ai','call','profile','connect'].includes(target)) {
        setPage(target === 'connect' ? 'home' : target);
      }
    };
    window.addEventListener('popstate', onBack);
    return () => window.removeEventListener('popstate', onBack);
  }, [currentUser, roomId, page]);

  const handleAuthenticated = (user) => {
    if (!user) return;
    setCurrentUser(user);
    if (user.theme === 'dark' || user.theme === 'light') setTheme(user.theme);
    localStorage.setItem('cypr_user_account', JSON.stringify(user));
    localStorage.setItem('cypr_user_name', user.name || '');
    if (['/login', '/signup'].includes(window.location.pathname)) window.history.replaceState({}, '', '/');
    const pendingRoom = sessionStorage.getItem('cypr_pending_room');
    if (pendingRoom) {
      sessionStorage.removeItem('cypr_pending_room');
      setPage('home');
      handleConnect({ name: user.name || 'User', roomId: pendingRoom, maxCapacity: 2, isPublic: false, isCreateMode: false });
      return;
    }
    const token = sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token');
    if (socket && token && (socket.auth?.token !== token || !socket.connected)) {
      socket.auth = { token };
      socket.disconnect().connect();
    }
    if (pendingServiceRef.current) setPage('create-room');
    else setPage(pendingDestinationRef.current || 'home');
  };

  useEffect(() => {
    if (['login', 'signup', 'create-room', 'admin'].includes(page)) {
      const params = new URLSearchParams(window.location.search);
      params.set('page', page);
      window.history.replaceState({}, '', `${window.location.pathname}?${params.toString()}`);
    }
  }, [page]);

  useEffect(() => {
    if ((page === 'login' || page === 'signup') && currentUser) {
      setPage('home');
      return;
    }
    const roomServices = ['cinema', 'chat', 'ai', 'call'];
    const accountPages = [...roomServices, 'rooms', 'profile', 'upgrade', 'pricing', 'usage'];
    if (!accountPages.includes(page)) return;
    if (!currentUser) {
      pendingDestinationRef.current = page;
      pendingServiceRef.current = roomServices.includes(page) ? page : null;
      setAuthPageMode('login');
      setPage('login');
    } else if (roomServices.includes(page) && !roomId && !sessionStorage.getItem('cypr_active_room')) {
      pendingServiceRef.current = page;
      pendingDestinationRef.current = page;
      setPage('create-room');
    }
  }, [page, currentUser, roomId]);

  const [notice, setNotice] = useState(null);
  useEffect(() => {
    if ((page === 'chat' && !chatEnabled) || (page === 'call' && !avEnabled)) {
      setPage('home');
    }
  }, [page, chatEnabled, avEnabled]);
  useEffect(() => {
    setRoomUsers([]);
    setIncomingCall(null);
    setIsCallActive(false);
    setMediaState({ sourceType: 'none', url: '', title: 'No movie selected', currentTime: 0, isPlaying: false });
  }, [roomId]);
  useEffect(() => {
    if (!socket || !currentUser) return;
    let timeout;
    const notify = (text, invite) => {
      setNotice({ text, invite });
      clearTimeout(timeout);
      timeout = setTimeout(() => setNotice(null), invite ? 20000 : 4500);
      if (currentUser.ns && navigator.userActivation?.hasBeenActive) {
        try {
          const context = new AudioContext();
          const tone = context.createOscillator();
          const gain = context.createGain();
          tone.connect(gain); gain.connect(context.destination);
          gain.gain.value = 0.025; tone.frequency.value = 520;
          tone.onended = () => context.close();
          tone.start(); tone.stop(context.currentTime + 0.1);
        } catch {}
      }
    };
    const message = data => {
      if (page === 'chat' || data.senderId === socket.id) return;
      setUnreadChatCount(count => count + 1);
      if (currentUser.nm !== false) notify('New message from ' + (data.senderName || 'a room member'));
    };
    const invite = data => {
      if (currentUser.ni !== false) {
        const starts = data.startsAt ? ' Opens ' + new Date(data.startsAt).toLocaleString() + '.' : '';
        notify((data.from || 'A member') + ' invited you to watch.' + starts, data.roomId);
      }
    };
    socket.on('chat-message-received', message);
    socket.on('room-invitation', invite);
    return () => {
      clearTimeout(timeout);
      setNotice(null);
      socket.off('chat-message-received', message);
      socket.off('room-invitation', invite);
    };
  }, [socket, currentUser, page]);

  useEffect(() => {
    if (page === 'chat') {
      setUnreadChatCount(0);
    }
  }, [page]);

  // Handle Theme switching on root element
  useEffect(() => {
    localStorage.setItem('cypr_theme', theme);
    localStorage.setItem('viam-theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
    if (theme === 'light') {
      document.body.classList.add('light-theme');
      document.body.classList.remove('dark-theme');
    } else {
      document.body.classList.remove('light-theme');
      document.body.classList.add('dark-theme');
    }
  }, [theme]);

  // Global listener for cypr-toggle-theme custom event
  useEffect(() => {
    const handleCustomToggle = () => {
      setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
    };
    window.addEventListener('cypr-toggle-theme', handleCustomToggle);
    return () => window.removeEventListener('cypr-toggle-theme', handleCustomToggle);
  }, []);

  // Speech TTS Output Helper
  const speakText = (text) => {
    if ('speechSynthesis' in window && text) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.05;
        utterance.pitch = 1.0;
        window.speechSynthesis.speak(utterance);
      } catch (e) {
        console.warn('[Speech Synthesis Error]', e);
      }
    }
  };

  // Global AI Voice Intent Executor
  const handleGlobalVoiceAction = async (parsed) => {
    if (!parsed) return;

    if (parsed.action === 'SWITCH_THEME') {
      const newTheme = parsed.theme === 'toggle' ? (theme === 'dark' ? 'light' : 'dark') : parsed.theme;
      setTheme(newTheme);
      speakText(`Switched to ${newTheme} theme!`);
      return { handled: true, success: true, feedback: `🎨 Switched to ${newTheme} theme!` };
    }

    if (parsed.action === 'NAVIGATE' || parsed.action === 'SEARCH_AND_PLAY') {
      const savedAccountStr = localStorage.getItem('cypr_user_account');
      let savedAccount = null;
      try { savedAccount = savedAccountStr ? JSON.parse(savedAccountStr) : null; } catch {}
      const isLoggedIn = Boolean(savedAccount && (savedAccount.email || savedAccount.name));
      const activeRoom = (roomId || sessionStorage.getItem('cypr_active_room') || '').trim();

      // 1. Guest user check: "agr user guest user h to Login and signup ko bole"
      if (!isLoggedIn) {
        const msg = "Please log in or sign up first to access this page.";
        speakText(msg);
        return {
          handled: true,
          success: false,
          feedback: "🔒 Pehle Login ya Signup karein! (Please Log In / Sign Up)"
        };
      }

      // If user is logged in and asks for personal profile
      if (parsed.action === 'NAVIGATE' && parsed.page === 'profile') {
        const msg = "Opening User Profile";
        speakText(msg);
        setPage('profile');
        return { handled: true, success: true, feedback: `👤 ${msg}` };
      }

      // 2. User logged in, but room not created/joined: "agr user login h aur room nhi banaya to room banane ko bole"
      if (!activeRoom) {
        const msg = "Please create or join a room first to access this page.";
        speakText(msg);
        return {
          handled: true,
          success: false,
          feedback: "🚪 Kripya pehle room banayein! (Please create a room first)"
        };
      }

      // 3. User logged in AND room created: "agr login bhi h room bhi created h to redirect kr do!!"
      if (parsed.action === 'NAVIGATE') {
        setPage(parsed.page);
        const pageNames = { chat: 'Messenger Chat', cinema: '4K Cinema Player', home: 'Home Hub', ai: 'ViAM AI Companion', profile: 'User Profile', rooms: 'Rooms Management' };
        const msg = `Opening ${pageNames[parsed.page] || parsed.page}`;
        speakText(msg);
        return { handled: true, success: true, feedback: `🚀 ${msg}` };
      }

      if (parsed.action === 'SEARCH_AND_PLAY') {
        speakText(`Searching and playing ${parsed.query} now.`);
        navigateTo('cinema');

        try {
          const isAnime = /anime|naruto|doraemon|solo leveling|one piece|dragon ball|pokemon|beyblade|jujutsu|bleach|attack on titan/i.test(parsed.query);
          const endpoint = isAnime
            ? `watchanimeworld/resolve?title=${encodeURIComponent(parsed.query)}`
            : `all?q=${encodeURIComponent(parsed.query)}`;

          const res = await searchRequest(endpoint);
          const data = await res.json();

          if (isAnime && data.servers && data.servers.length > 0) {
            const newMedia = {
              sourceType: 'embed',
              url: data.activeUrl || data.servers[0].url,
              title: data.title || parsed.query,
              servers: data.servers,
              isPlaying: true
            };
            socket?.emit('media-change', newMedia);
          } else if (data.movies && data.movies.length > 0) {
            const top = data.movies[0];
            const newMedia = {
              sourceType: top.type || 'embed',
              url: top.url,
              title: top.title,
              servers: top.servers,
              isPlaying: true
            };
            socket?.emit('media-change', newMedia);
          } else if (data.youtube && data.youtube.length > 0) {
            const yt = data.youtube[0];
            const newMedia = {
              sourceType: 'youtube',
              url: yt.url,
              title: yt.title,
              isPlaying: true
            };
            socket?.emit('media-change', newMedia);
          }
        } catch (err) {
          console.error('[Voice Play Error]', err);
        }

        return { handled: true, success: true, feedback: `🎬 Playing ${parsed.query}...` };
      }
    } else if (parsed.action === 'AI_QUERY') {
      try {
        const res = await fetch(`${SERVER_URL}/api/ai/chat`, {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + (sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token') || ''), 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: parsed.query, currentMovie: mediaState })
        });
        const data = await res.json();
        const reply = data.reply || data.error || "Try again in a moment.";
        speakText(reply);
      } catch (e) {
        speakText("I processed your query.");
      }
    }
  };

  // Initialize socket connection
  useEffect(() => {
    const newSocket = io(SERVER_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      auth: { token: sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token') || '' }
    });
    setSocket(newSocket);

    // Auto-reconnect on page load / refresh if in room or URL has ?room=
    newSocket.on('connect', () => {
      if (pendingRoomJoin.current) {
        const payload = pendingRoomJoin.current;
        pendingRoomJoin.current = null;
        newSocket.emit('join-room', payload);
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const urlRoom = (params.get('room') || params.get('join') || sessionStorage.getItem('cypr_active_room') || '').trim().toLowerCase();
      
      if (urlRoom) {
        const savedAccountStr = localStorage.getItem('cypr_user_account');
        let savedAccount = null;
        try { savedAccount = savedAccountStr ? JSON.parse(savedAccountStr) : null; } catch {}

        // MANDATORY ACCOUNT CHECK: If guest has no account, DO NOT auto-join! Stay on connect page so AuthModal opens.
        if (!savedAccount) {
          sessionStorage.setItem('cypr_pending_room', urlRoom);
          setPage('login');
          console.log('🔒 [Lounge Entry Restricted] Guest must create an account to join room:', urlRoom);
          return;
        }

        const savedName = savedAccount?.name || 'User';
        const savedPasscode = sessionStorage.getItem(`cypr_passcode_${urlRoom}`) || '';

        const userObj = { name: savedName, socketId: newSocket.id, avatar: savedAccount?.avatar, email: savedAccount?.email };
        setCurrentUser({ ...savedAccount, ...userObj });
        setRoomId(urlRoom);
        sessionStorage.setItem('cypr_active_room', urlRoom);

        newSocket.emit('join-room', {
          roomId: urlRoom,
          user: userObj,
          passcode: savedPasscode,
          isCreateMode: false
        });
      }
    });

    newSocket.on('room-users-update', ({ users }) => {
      setRoomUsers(users);
      setKnockPending(false);
      setPasscodeModal({ isOpen: false, roomId: '', error: '' });

      // Only navigate if user has an active room session (prevents bounce-back when user clicked Leave)
      const activeRoom = sessionStorage.getItem('cypr_active_room');
      if (!activeRoom) return;

      const savedPage = sessionStorage.getItem('cypr_active_page');
      setPage((prevPage) => (prevPage === 'connect' ? (savedPage && savedPage !== 'connect' ? savedPage : 'home') : prevPage));
    });

    newSocket.on('room-joined', ({ roomId, photo, chatEnabled, avEnabled }) => {
      setJoinedRoom({ roomId, photo, chatEnabled, avEnabled });
      if (sessionStorage.getItem('cypr_active_room') === roomId) {
        const destination = pendingServiceRef.current || 'home';
        pendingServiceRef.current = null;
        pendingDestinationRef.current = null;
        setPage(page => page === 'create-room' ? destination : page);
      }
      setKnockPending(false);
      setPasscodeModal({ isOpen: false, roomId: '', error: '' });
      const savedPage = sessionStorage.getItem('cypr_active_page');
      setPage((prevPage) => (prevPage === 'connect' ? (savedPage && savedPage !== 'connect' ? savedPage : 'home') : prevPage));
    });

    newSocket.on('initial-media-state', (state) => { if (state) setMediaState(state); });
    newSocket.on('media-changed', state => {
      setMediaState(state);
      if (state?.isLocalSharedStream && state.senderSocketId !== newSocket.id &&
          sessionStorage.getItem('cypr_active_room')) {
        setPage(previous => previous === 'home' ? 'cinema' : previous);
      }
    });

    // Security Knock & Approval Handlers
    newSocket.on('knock-pending', () => {
      setKnockPending(true);
      setPasscodeModal({ isOpen: false, roomId: '', error: '' });
    });

    newSocket.on('knock-approved', () => {
      setKnockPending(false);
      setPasscodeModal({ isOpen: false, roomId: '', error: '' });
      const savedPage = sessionStorage.getItem('cypr_active_page');
      setPage((prevPage) => (prevPage === 'connect' ? (savedPage && savedPage !== 'connect' ? savedPage : 'home') : prevPage));
    });

    newSocket.on('knock-rejected', ({ message }) => {
      setKnockPending(false);
      setPasscodeModal({ isOpen: false, roomId: '', error: '' });
      sessionStorage.removeItem('cypr_active_room');
      alert(`🔒 Access Denied: ${message || 'The Room Host declined your request.'}`);
      setPage('connect');
      setRoomId('');
      window.history.pushState({}, '', window.location.pathname);
    });

    newSocket.on('knock-request', (req) => {
      setKnockRequests((prev) => [...prev.filter((r) => r.requestId !== req.requestId), req]);
    });

    newSocket.on('room-error', ({ code, message, startsAt }) => {
      setKnockPending(false);
      if (code === 'PASSCODE_INVALID') {
        const params = new URLSearchParams(window.location.search);
        const targetRoom = (params.get('room') || params.get('join') || sessionStorage.getItem('cypr_active_room') || roomId || '').trim().toLowerCase();
        setPasscodeModal((prev) => ({
          isOpen: true,
          roomId: targetRoom,
          error: prev.isOpen ? '⚠️ Incorrect passcode. Please check with the room host.' : ''
        }));
        return;
      }
      sessionStorage.removeItem('cypr_active_room');
      if (code === 'ROOM_SCHEDULED') {
        setRoomId('');
        setPage('home');
        setNotice({ text: 'This room opens ' + new Date(startsAt).toLocaleString() + '. Open the invite again at the scheduled time.' });
        return;
      }
      alert(`⚠️ ${message}`);
      setPage('connect');
      setRoomId('');
      window.history.pushState({}, '', window.location.pathname);
    });

    // Global Incoming Call Signaling (Active across Cinema, Home, Profile, AI, and Chat)
    newSocket.on('call-invite', ({ from, fromName, isVideo }) => {
      console.log('📞 [Global Call Received]', { from, fromName, isVideo });
      setIncomingCall({ from, fromName, isVideo });
    });

    newSocket.on('call-ended', () => {
      setIsCallActive(false);
      setIsCallMinimized(false);
      setIncomingCall(null);
    });

    newSocket.on('call-declined', () => {
      setIsCallActive(false);
      setIsCallMinimized(false);
      setIncomingCall(null);
    });

    // Forced kick from Host
    newSocket.on('kicked-from-room', ({ roomId, message }) => {
      sessionStorage.removeItem('cypr_active_room');
      sessionStorage.removeItem('cypr_active_page');
      if (roomId) sessionStorage.removeItem(`cypr_passcode_${roomId}`);
      alert(`⛔ ${message || 'You have been kicked from the lounge by the Host.'}`);
      setPage('home');
      setRoomId('');
      setIsCallActive(false);
      setIncomingCall(null);
      setRoomUsers([]);
      window.history.pushState({}, '', window.location.pathname);
    });

    return () => newSocket.disconnect();
  }, []);

  const handleConnect = ({ name, roomId: joinedRoomId, passcode, maxCapacity, isPublic, isCreateMode, options }) => {
    const cleanId = (joinedRoomId || 'cypr-lounge').toLowerCase().trim();
    const savedAccountStr = localStorage.getItem('cypr_user_account');
    let savedAccount = null;
    try { savedAccount = savedAccountStr ? JSON.parse(savedAccountStr) : null; } catch {}
    const finalName = name || savedAccount?.name || localStorage.getItem('cypr_user_name') || 'Host';
    const userObj = { name: finalName, socketId: socket?.id, avatar: savedAccount?.avatar, email: savedAccount?.email };
    setCurrentUser({ ...savedAccount, ...userObj });
    setRoomId(cleanId);
    
    // Remember room & passcode in session storage so page refresh retains access
    sessionStorage.setItem('cypr_active_room', cleanId);
    sessionStorage.setItem('cypr_active_page', 'home');
    if (passcode) {
      sessionStorage.setItem(`cypr_passcode_${cleanId}`, passcode);
    }

    // If creating a room, redirect Host to Home Hub immediately
    if (isCreateMode) {
      const nextPage = pendingServiceRef.current ? pendingDestinationRef.current : 'home';
      pendingServiceRef.current = null;
      pendingDestinationRef.current = null;
      setPage(nextPage || 'home');
    }

    if (socket) {
      const joinPayload = { roomId: cleanId, user: userObj, passcode, maxCapacity, isPublic, isCreateMode, options };
      const token = sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token') || '';
      if (token && socket.auth?.token !== token) {
        socket.auth = { ...socket.auth, token };
        pendingRoomJoin.current = joinPayload;
        socket.disconnect();
        socket.connect();
      } else if (socket.connected) {
        socket.emit('join-room', joinPayload);
      } else {
        pendingRoomJoin.current = joinPayload;
      }
    }
    const newUrl = `/?room=${encodeURIComponent(cleanId)}`;
    window.history.pushState({}, '', newUrl);
  };

  const handleAcceptKnock = (requestId) => {
    if (socket) socket.emit('knock-accept', { targetSocketId: requestId });
    setKnockRequests((prev) => prev.filter((r) => r.requestId !== requestId));
  };

  const handleDenyKnock = (requestId) => {
    if (socket) socket.emit('knock-deny', { targetSocketId: requestId });
    setKnockRequests((prev) => prev.filter((r) => r.requestId !== requestId));
  };

  // Exit active room (keeps user logged in)
  const handleLeaveRoom = () => {
    if (isCallActive) handleEndCall();
    setIncomingCall(null);
    setPasscodeModal({ isOpen: false, roomId: '', error: '' });
    const leavingRoom = roomId || sessionStorage.getItem('cypr_active_room');
    sessionStorage.removeItem('cypr_active_room');
    sessionStorage.removeItem('cypr_active_page');
    if (leavingRoom) {
      sessionStorage.removeItem(`cypr_passcode_${leavingRoom}`);
    }
    setRoomUsers([]);
    setRoomId('');
    if (socket && leavingRoom) {
      socket.emit('leave-room', { roomId: leavingRoom });
    }
    window.history.pushState({}, '', window.location.pathname);
    setPage(currentUser ? 'home' : 'connect');
  };

  // Full User Sign out
  const handleLogout = () => {
    if (isCallActive) handleEndCall();
    setIncomingCall(null);
    setPasscodeModal({ isOpen: false, roomId: '', error: '' });
    const leavingRoom = roomId || sessionStorage.getItem('cypr_active_room');
    sessionStorage.removeItem('cypr_active_room');
    sessionStorage.removeItem('cypr_active_page');
    sessionStorage.removeItem('cypr_auth_token');
    localStorage.removeItem('cypr_auth_token');
    localStorage.removeItem('cypr_user_account');
    localStorage.removeItem('cypr_user_name');
    if (leavingRoom) {
      sessionStorage.removeItem(`cypr_passcode_${leavingRoom}`);
    }
    setCurrentUser(null);
    setRoomUsers([]);
    setRoomId('');
    pendingRoomJoin.current = null;
    if (socket) {
      if (leavingRoom) socket.emit('leave-room', { roomId: leavingRoom });
      socket.auth = { token: '' };
      socket.disconnect().connect();
    }
    window.history.pushState({}, '', window.location.pathname);
    setPage('connect');
  };

  const logoutRef = useRef(handleLogout);
  logoutRef.current = handleLogout;
  useEffect(() => {
    document.documentElement.toggleAttribute('data-calm', Boolean(currentUser?.motion));
    const sizes = { sm: '13px', md: '15px', lg: '18px' };
    document.documentElement.style.setProperty('--chat-message-size', sizes[currentUser?.size] || sizes.md);
  }, [currentUser?.motion, currentUser?.size]);
  useEffect(() => {
    const minutes = Number(currentUser?.idle);
    if (![15, 60].includes(minutes)) return;
    let timer;
    let deadline;
    const reset = () => {
      if (deadline && Date.now() >= deadline) return logoutRef.current();
      clearTimeout(timer);
      deadline = Date.now() + minutes * 60000;
      timer = setTimeout(() => logoutRef.current(), minutes * 60000);
    };
    reset();
    const events = ['pointerdown', 'keydown', 'focus'];
    events.forEach(event => window.addEventListener(event, reset));
    return () => { clearTimeout(timer); events.forEach(event => window.removeEventListener(event, reset)); };
  }, [currentUser?.id, currentUser?.idle]);

  // Alias for backward compatibility
  const handleLeave = handleLeaveRoom;

  const handlePasscodeSubmit = (enteredPasscode) => {
    const targetRoom = (passcodeModal.roomId || roomId || '').toLowerCase().trim();
    if (!enteredPasscode || !targetRoom) return;

    sessionStorage.setItem(`cypr_passcode_${targetRoom}`, enteredPasscode);
    const savedAccountStr = localStorage.getItem('cypr_user_account');
    let savedAccount = null;
    try { savedAccount = savedAccountStr ? JSON.parse(savedAccountStr) : null; } catch {}
    const savedName = savedAccount?.name || localStorage.getItem('cypr_user_name') || 'Guest User';
    const userObj = { name: savedName, socketId: socket?.id, avatar: savedAccount?.avatar, email: savedAccount?.email };
    setCurrentUser({ ...savedAccount, ...userObj });
    setRoomId(targetRoom);

    if (socket) {
      socket.emit('join-room', {
        roomId: targetRoom,
        user: userObj,
        passcode: enteredPasscode,
        maxCapacity: 2,
        isPublic: false,
        isCreateMode: false
      });
    }
  };

  const handlePasscodeCancel = () => {
    setPasscodeModal({ isOpen: false, roomId: '', error: '' });
    handleLeave();
  };

  const handleOpenCall = (isVideo = true, isInitiator = true) => {
    if (!permissions || !avEnabled) return navigateTo('call');
    setCallIsVideo(isVideo);
    setCallIsInitiator(isInitiator);
    setIsCallActive(true);
    setIsCallMinimized(false);
    navigateTo('call');
  };

  const handleAcceptIncomingCall = (callData) => {
    const isVideo = callData?.isVideo !== false;
    setCallIsVideo(isVideo);
    setIncomingCall(null);
    handleOpenCall(isVideo, false);
  };

  const handleDeclineIncomingCall = (callData) => {
    if (socket) {
      socket.emit('call-declined', { to: callData?.from || roomId });
    }
    setIncomingCall(null);
  };

  const handleEndCall = () => {
    if (socket) socket.emit('call-ended', { to: roomId });
    webrtc.stopLocalMedia();
    setIsCallActive(false);
    setIsCallMinimized(false);
    setIncomingCall(null);
    setPage('chat');
  };

  // Shared props
  const sharedProps = {
    currentUser,
    roomId,
    socket,
    roomUsers,
    webrtc,
    onGlobalVoiceAction: handleGlobalVoiceAction,
    theme,
    onToggleTheme: () => setTheme(t => t === 'dark' ? 'light' : 'dark')
  };

  return (
    <div className="cypr-app-shell" style={{ position: 'relative', minHeight: '100vh', background: 'var(--bg)', color: 'var(--fg)', overflowX: 'hidden' }}>
      {/* Persistent ChaiUI Hexagon Grid Background */}
      <div className="bg" aria-hidden="true"><i className="g"></i><i className="h"></i></div>

      {notice && <aside className="app-notice" role="status">
        {notice.text}
        {notice.invite && <button onClick={() => handleConnect({ roomId: notice.invite, isCreateMode: false })}>Join room</button>}
        <button onClick={() => setNotice(null)}>Dismiss</button>
      </aside>}
      <ErrorBoundary>
      <div key={page} className="viam-page-transition">

      {page === 'connect' && (
        <ConnectPage
          socket={socket}
          onConnect={handleConnect}
          onAuthenticated={handleAuthenticated}
          currentUser={currentUser}
          onLogout={handleLogout}
          onOpenAuthPage={(mode = 'login') => { setAuthPageMode(mode); setPage(mode); }}
          onOpenCreateRoom={() => {
            setPage('create-room');
          }}
          onNavigateService={navigateTo}
          onOpenProfile={() => setPage('profile')}
          onToggleTheme={sharedProps.onToggleTheme}
          theme={theme}
          onGlobalVoiceAction={sharedProps.onGlobalVoiceAction}
        />
      )}

      {page === 'login' && (
        <LoginPage
          currentUser={currentUser}
          onAuthenticated={handleAuthenticated}
          onNavigate={navigateTo}
          theme={theme}
          onToggleTheme={sharedProps.onToggleTheme}
        />
      )}

      {page === 'signup' && (
        <SignupPage
          currentUser={currentUser}
          onAuthenticated={handleAuthenticated}
          onNavigate={navigateTo}
          theme={theme}
          onToggleTheme={sharedProps.onToggleTheme}
        />
      )}

      {page === 'create-room' && (
        <CreateRoomPage
          socket={socket}
          currentUser={currentUser}
          roomId={roomId}
          onJoinRoom={handleConnect}
          onNavigate={navigateTo}
          onLogout={handleLogout}
          theme={theme}
          onToggleTheme={sharedProps.onToggleTheme}
        />
      )}

      {page === 'home' && (
        <HomePage
          {...sharedProps}
          mediaState={mediaState}
          onNavigate={navigateTo}
          onOpenCinema={() => navigateTo('cinema')}
          onOpenChat={() => navigateTo('chat')}
          onOpenAI={() => navigateTo('ai')}
          onOpenRooms={() => setPage('rooms')}
          onOpenCall={handleOpenCall}
          onOpenProfile={() => setPage('profile')}
          onLeave={handleLeave}
        />
      )}

      {page === 'rooms' && (
        <RoomsPage
          {...sharedProps}
          onNavigate={navigateTo}
          onBack={() => setPage(roomId ? 'home' : 'connect')}
          onRejoinRoom={(code) => handleConnect({ name: currentUser?.name || 'User', roomId: code })}
          onOpenCreateRoom={() => {
            setPage('create-room');
          }}
          onOpenProfile={() => setPage('profile')}
          onLogout={handleLogout}
        />
      )}

      {page === 'usage' && currentUser && <UsagePage {...sharedProps} onNavigate={navigateTo} />}
      {page === 'profile' && (
        <ProfilePage
          userAccount={currentUser}
          roomId={roomId}
          onSaved={user => setCurrentUser(previous => ({ ...previous, ...user }))}
          onBack={() => setPage(currentUser ? 'home' : 'connect')}
          onLogout={handleLogout}
          onOpenRooms={() => setPage('rooms')}
          onRejoinRoom={(code) => handleConnect({ name: currentUser?.name || 'User', roomId: code })}
          onPlayShow={() => navigateTo('cinema')}
          theme={theme}
          onToggleTheme={sharedProps.onToggleTheme}
          onGlobalVoiceAction={sharedProps.onGlobalVoiceAction}
          onNavigate={navigateTo}
        />
      )}

      {(page === 'upgrade' || page === 'pricing') && (
        <UpgradePage
          {...sharedProps}
          onBack={() => setPage(roomId ? 'home' : 'connect')}
          onNavigate={navigateTo}
          currentUser={currentUser}
          theme={theme}
          onToggleTheme={sharedProps.onToggleTheme}
        />
      )}

      {page === 'admin' && <AdminPage onBack={() => setPage(currentUser ? 'home' : 'connect')} />}

      {page === 'friends' && (
        <FriendsPage
          currentUser={currentUser}
          roomId={roomId}
          socket={socket}
          theme={theme}
          onToggleTheme={sharedProps.onToggleTheme}
          onNavigate={navigateTo}
          onOpenHome={() => setPage(currentUser ? 'home' : 'connect')}
          onOpenProfile={() => setPage('profile')}
          onLogout={handleLeave}
        />
      )}

      {page === 'cinema' && (
        <CinemaPage
          key={roomId}
          chatEnabled={chatEnabled}
          avEnabled={avEnabled}
          onNavigate={navigateTo}
          {...sharedProps}
          mediaState={mediaState}
          onBack={() => {
            if (window.history.state?.loungePage === 'cinema') window.history.back();
            else setPage('home');
          }}
          onLeave={handleLeave}
          onOpenChat={() => navigateTo('chat')}
          onOpenAI={() => navigateTo('ai')}
          onOpenRooms={() => setPage('rooms')}
          onMediaChange={setMediaState}
          onOpenProfile={() => setPage('profile')}
        />
      )}

      {page === 'ai' && (
        <AiPage
          {...sharedProps}
          mediaState={mediaState}
          onNavigate={navigateTo}
          onOpenHome={() => setPage('home')}
          onOpenCinema={() => navigateTo('cinema')}
          onOpenChat={() => navigateTo('chat')}
          onOpenRooms={() => setPage('rooms')}
          onOpenProfile={() => setPage('profile')}
          onLeave={handleLeave}
        />
      )}

      {page === 'call' && permissions && avEnabled && (
        <CallPage
          {...sharedProps}
          webrtc={webrtc}
          onCallFinished={() => {
            setIsCallActive(false);
            setIsCallMinimized(false);
            setPage('chat');
          }}
          initialIsVideo={callIsVideo}
          isInitiator={callIsInitiator}
          onBackToChat={() => {
            setIsCallMinimized(true);
            setPage('chat');
          }}
          onMinimizeCall={() => {
            setIsCallMinimized(true);
            setPage('home');
          }}
        />
      )}

      {page === 'chat' && chatEnabled && (
        <ChatPage
          key={roomId}
          roomPhoto={joinedRoom?.roomId === roomId ? joinedRoom?.photo : null}
          {...sharedProps}
          mediaState={mediaState}
          onMediaChange={setMediaState}
          onOpenHome={() => setPage('home')}
          onOpenCinema={() => navigateTo('cinema')}
          onOpenAI={() => navigateTo('ai')}
          onOpenRooms={() => setPage('rooms')}
          onOpenProfile={() => setPage('profile')}
          onOpenCall={handleOpenCall}
          onLeave={handleLeave}
        />
      )}

      {/* Floating Video Call Window */}
      {isCallActive && isCallMinimized && page !== 'call' && (
        <FloatingCallWindow
          localStream={webrtc.localStream}
          remoteStream={webrtc.remoteStream}
          isMicMuted={webrtc.isMicMuted}
          isCamOff={webrtc.isCamOff}
          isVideoCall={callIsVideo}
          partnerName={webrtc.peerName}
          isCallConnected={webrtc.isCallConnected}
          toggleMic={webrtc.toggleMic}
          toggleCam={webrtc.toggleCam}
          onExpand={() => {
            setIsCallMinimized(false);
            setPage('call');
          }}
          onEndCall={handleEndCall}
        />
      )}

      {/* KNOCK PENDING WAITING OVERLAY (For Guest) */}
      {knockPending && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 99999,
          background: 'rgba(5, 5, 8, 0.75)', backdropFilter: 'blur(20px)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          padding: '24px', textAlign: 'center', color: 'var(--fg)'
        }}>
          <div style={{
            background: 'var(--card)', border: '1px solid var(--line)', borderRadius: '1.25rem',
            padding: '36px 32px', maxWidth: '420px', width: '100%',
            backdropFilter: 'blur(20px)', color: 'var(--fg)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px', color: 'var(--fg)' }}><DoorOpen size={48} /></div>
            <h3 style={{ fontFamily: 'var(--mont)', fontSize: '20px', fontWeight: 600, marginBottom: '8px', color: 'var(--fg)' }}>
              Waiting for Host Approval
            </h3>
            <p style={{ fontSize: '14px', color: 'var(--mut)', lineHeight: '1.6', marginBottom: '24px' }}>
              This private lounge is strictly protected. Your knock request has been sent to the room host.
            </p>
            <button
              onClick={handleLeave}
              className="btn outline sm"
              style={{ width: '100%', justifyContent: 'center' }}
            >
              Cancel request
            </button>
          </div>
        </div>
      )}

      {/* HOST KNOCK APPROVAL NOTIFICATION MODALS (For Host) */}
      {knockRequests.length > 0 && (currentUser?.nj !== false || page === 'rooms') && (
        <div style={{
          position: 'fixed', top: '24px', right: '24px', zIndex: 99999,
          display: 'flex', flexDirection: 'column', gap: '12px', maxWidth: '380px', width: '100%'
        }}>
          {knockRequests.map((req) => (
            <div
              key={req.requestId}
              className="card"
              style={{
                borderRadius: '1.15rem',
                padding: '18px 20px',
                color: 'var(--fg)', display: 'flex', flexDirection: 'column', gap: '12px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{
                  width: '40px', height: '40px', borderRadius: '50%', background: 'var(--card)',
                  border: '1px solid var(--line)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--fg)'
                }}>
                  <DoorOpen size={20} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: 'var(--mont)', fontSize: '14px', fontWeight: 600, color: 'var(--fg)' }}>
                    {req.user?.name || 'Guest User'}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--mut)' }}>
                    is knocking to enter your private lounge.
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <button
                  onClick={() => handleAcceptKnock(req.requestId)}
                  className="btn solid sm"
                  style={{ justifyContent: 'center' }}
                >
                  Approve
                </button>
                <button
                  onClick={() => handleDenyKnock(req.requestId)}
                  className="btn outline sm"
                  style={{ justifyContent: 'center' }}
                >
                  Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* GLOBAL INCOMING CALL MODAL WITH SYNTHESIZED RINGTONE (Active across ALL pages: Cinema, Home, Profile, AI, Chat) */}
      <GlobalIncomingCallModal
        incomingCall={incomingCall}
        onAccept={handleAcceptIncomingCall}
        onDecline={handleDeclineIncomingCall}
      />

      {/* PRIVATE ROOM PASSCODE / PIN POPUP MODAL */}
      <RoomPasscodeModal
        isOpen={passcodeModal.isOpen}
        roomId={passcodeModal.roomId}
        errorMessage={passcodeModal.error}
        onSubmit={handlePasscodeSubmit}
        onCancel={handlePasscodeCancel}
        theme={theme}
      />

      {/* UPI QR & UTR UPGRADE MODAL */}
      <UpiPaymentModal
        isOpen={isUpiModalOpen}
        onClose={() => setIsUpiModalOpen(false)}
        initialPlanId={upiInitialPlanId}
        theme={theme}
      />
      </div>
      </ErrorBoundary>
    </div>
  );
}
