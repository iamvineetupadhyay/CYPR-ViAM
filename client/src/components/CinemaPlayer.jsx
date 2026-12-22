import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  Volume1,
  VolumeX,
  Maximize,
  Minimize,
  Film,
  Subtitles,
  Upload,
  Settings,
  X,
  AlertTriangle,
  Sparkles,
  Zap,
  HardDrive,
  Radio,
  Sliders,
  Check,
  ChevronLeft,
  Tv,
  PictureInPicture2
} from 'lucide-react';
import Hls from 'hls.js';
import { extractYouTubeId, normalizeVideoUrl, detectSourceType, hdplayUrl } from '../utils/movieSources';
import { connectHdplay } from '../utils/hdplayBridge';
import { getActiveStream } from '../utils/localStreamer';
import { SERVER_URL } from '../utils/apiUrl';
import { encryptPayload, decryptPayload } from '../utils/cryptoUtils';

function parseTimestamp(timeStr) {
  if (!timeStr) return NaN;
  const parts = timeStr.replace(',', '.').trim().split(':');
  if (parts.length === 3) {
    const hours = parseFloat(parts[0]);
    const minutes = parseFloat(parts[1]);
    const seconds = parseFloat(parts[2]);
    return hours * 3600 + minutes * 60 + seconds;
  }
  return NaN;
}

function parseSRT(text) {
  if (!text) return [];
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blocks = normalized.split(/\n\n+/);
  const cues = [];

  for (const block of blocks) {
    const lines = block.trim().split('\n');
    if (lines.length >= 2) {
      const timeLineIndex = lines.findIndex(l => l.includes('-->'));
      if (timeLineIndex !== -1) {
        const [startStr, endStr] = lines[timeLineIndex].split('-->').map(s => s.trim());
        const start = parseTimestamp(startStr);
        const end = parseTimestamp(endStr);
        const textLines = lines.slice(timeLineIndex + 1).join('\n').replace(/<[^>]+>/g, '').trim();
        if (!isNaN(start) && !isNaN(end) && textLines) {
          cues.push({ start, end, text: textLines });
        }
      }
    }
  }
  return cues;
}

export default function CinemaPlayer({
  mediaState,
  socket,
  currentUser,
  roomId,
  onOpenSourcePicker,
  onMediaChange,
  children
}) {
  // Core Playback State
  const [isPlaying, setIsPlaying] = useState(Boolean(mediaState.isPlaying));
  const [currentTime, setCurrentTime] = useState(mediaState.currentTime || 0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [showRemainingTime, setShowRemainingTime] = useState(false);

  // Multi-Server & Resilient Native Stream States
  const [isServerMenuOpen, setIsServerMenuOpen] = useState(false);
  const [streamError, setStreamError] = useState(null);
  const [autoSwitchCountdown, setAutoSwitchCountdown] = useState(null);
  const [useProxyStream, setUseProxyStream] = useState(false);
  const [customInputUrl, setCustomInputUrl] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);

  // JioHotstar HUD Interactivity States
  const [hoverTime, setHoverTime] = useState(null);
  const [hoverPosition, setHoverPosition] = useState(0); // 0 to 100%
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [doubleTapRipple, setDoubleTapRipple] = useState(null); // 'left' | 'right' | null
  const [centerPlaySplash, setCenterPlaySplash] = useState(false);
  const [isSpeedMenuOpen, setIsSpeedMenuOpen] = useState(false);
  const [isSubtitleDrawerOpen, setIsSubtitleDrawerOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Playback Customization & Audio Boost
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [audioBoost, setAudioBoost] = useState(1); // 1 = 100%, 1.5 = 150%, 2 = 200%
  const [selectedQuality, setSelectedQuality] = useState('Auto (4K)');
  const [availableQualities, setAvailableQualities] = useState(['Auto (4K)', '1080p HD', '720p']);

  // Subtitles & CC
  const [subtitlesEnabled, setSubtitlesEnabled] = useState(false);
  const [subtitleCues, setSubtitleCues] = useState([]);
  const [currentSubtitleText, setCurrentSubtitleText] = useState('');
  const [subtitleOffset, setSubtitleOffset] = useState(0);
  const [subColor, setSubColor] = useState('yellow'); // Hotstar signature yellow or white
  const [subSize, setSubSize] = useState('medium'); // 'small' | 'medium' | 'large'
  const [subFileName, setSubFileName] = useState('');

  // Sync Status & Drift Tracking
  const [driftSeconds, setDriftSeconds] = useState(0);
  const [syncStatus, setSyncStatus] = useState('synced'); // 'synced' | 'gliding' | 'snapping'
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [streamProgress, setStreamProgress] = useState(null);
  const [isConnectingBuffer, setIsConnectingBuffer] = useState(false);
  const [isStalled, setIsStalled] = useState(false);
  const [unsupportedCodecAlert, setUnsupportedCodecAlert] = useState(null);

  // Element & Engine Refs
  const theaterRef = useRef(null);
  const videoRef = useRef(null);
  const scrubberTrackRef = useRef(null);
  const ytPlayerRef = useRef(null);
  const ytContainerRef = useRef(null);
  const hdFrame = useRef(null);
  const hdBridge = useRef(null);
  const [hdAttempt, setHdAttempt] = useState(0);
  const [hdAudio, setHdAudio] = useState(null);
  const hlsRef = useRef(null);
  const audioCtxRef = useRef(null);
  const gainNodeRef = useRef(null);
  const activityTimeoutRef = useRef(null);
  const isInternalUpdateRef = useRef(false);
  const internalUpdateUntilRef = useRef(0);
  const lastClickTimeRef = useRef(0);
  const clickTimerRef = useRef(null);
  const watchdogTimerRef = useRef(null);
  const driftGlideTimeoutRef = useRef(null);

  // Determine Source Types
  const canControl = !mediaState.hostOnlyControl || mediaState.hostSocketId === socket?.id;
  const isLocalStream = Boolean(mediaState.isLocalSharedStream || mediaState.sourceType === 'local');
  const isYouTube = !isLocalStream && (mediaState.sourceType === 'youtube' || Boolean(extractYouTubeId(mediaState.url)));
  const ytVideoId = isYouTube ? extractYouTubeId(mediaState.url) : null;
  const hdUrl = !isLocalStream && !isYouTube && hdplayUrl(mediaState.url);
  const isHls = !isLocalStream && !isYouTube && (mediaState.sourceType === 'hls' || mediaState.url?.includes('.m3u8'));
  const isEmbed = !hdUrl && !isYouTube && !isHls && !isLocalStream &&
    (mediaState.sourceType === 'embed' || detectSourceType(mediaState.url) === 'embed');

  // Determine Master Clock Authority (Strictly only emitter if this is genuinely a local stream!)
  const isLocalEmitter = Boolean(
    isLocalStream && (
      (mediaState?.senderSocketId && mediaState?.senderSocketId === socket?.id) ||
      (mediaState?.ownerSocketId && mediaState?.ownerSocketId === socket?.id)
    )
  );

  const normalizedSrcUrl = normalizeVideoUrl(mediaState.url);
  const [privateVideo, setPrivateVideo] = useState(null);
  const streamId = isLocalStream ? mediaState.streamId : null;
  const pendingPlayback = useRef(null);
  useEffect(() => {
    pendingPlayback.current = null;
    setStreamProgress(null);
  }, [streamId]);
  useEffect(() => {
    if (!streamId) return;
    const controller = new AbortController();
    let expiryTimer;
    let localUrl;
    const releaseFile = () => {
      if (localUrl) URL.revokeObjectURL(localUrl);
      localUrl = null;
    };
    const url = SERVER_URL + '/api/stream/video/' + encodeURIComponent(streamId);
    const token = sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token');
    fetch(url + '/access', { method: 'POST', credentials: 'include', signal: controller.signal,
      headers: { Authorization: 'Bearer ' + (token || '') } })
      .then(async response => {
        if (!response.ok) throw new Error('This room video is unavailable or has expired.');
        const { expiresAt } = await response.json();
        if (controller.signal.aborted) return;
        // Use the uploader's original file only after the room access check.
        // Keep this URL on this device and stable when the last chunk arrives.
        const upload = getActiveStream(streamId);
        if (upload?.file && !upload.aborted && upload.roomId === roomId &&
            currentUser?.id && upload.accountId === currentUser.id) {
          localUrl = URL.createObjectURL(upload.file);
        }
        setPrivateVideo({ id: streamId, url: localUrl || url });
        expiryTimer = setTimeout(() => {
          releaseFile();
          setPrivateVideo({ id: streamId, error: 'This room video has expired.' });
        }, Math.max(0, expiresAt - Date.now()));
      }).catch(error => {
        if (!controller.signal.aborted) setPrivateVideo({ id: streamId, error: error.message });
      });
    return () => { controller.abort(); clearTimeout(expiryTimer); releaseFile(); };
  }, [streamId, roomId, currentUser?.id]);
  const activeSrc = isLocalStream
    ? (privateVideo?.id === streamId ? privateVideo.url : undefined)
    : (isHls ? undefined : (useProxyStream ? `${SERVER_URL}/api/stream/proxy?url=${encodeURIComponent(normalizedSrcUrl)}` : normalizedSrcUrl));

  const soundOff = isMuted || autoplayBlocked || volume === 0;
  const playWithFallback = useCallback(async video => {
    try {
      await video.play();
    } catch (error) {
      if (video !== videoRef.current || error.name !== 'NotAllowedError') return;
      if (!video.muted && video.volume > 0) {
        setAutoplayBlocked(true);
        video.muted = true;
        try { await video.play(); } catch { setIsPlaying(false); }
      }
    }
  }, []);

  const isSyncMaster = Boolean(
    (mediaState?.syncMasterId && mediaState?.syncMasterId === socket?.id) ||
    isLocalEmitter ||
    (!mediaState?.syncMasterId && mediaState?.senderSocketId === socket?.id)
  );

  useEffect(() => {
    setStreamError(null);
    setAutoplayBlocked(false);
    setAutoSwitchCountdown(null);
    setDuration(0);
    setBufferedEnd(0);
    setCurrentTime(mediaState.currentTime || 0);
    setIsPlaying(false);
  }, [mediaState.url]);

  useEffect(() => {
    if (!hdUrl || !hdFrame.current) return;
    setIsMuted(true);
    setHdAudio(null);
    setVolume(0.85);
    setDuration(0);
    setStreamError(null);
    setShowControls(true);
    const bridge = connectHdplay({
      frame: hdFrame.current, socket, media: { ...mediaState, url: hdUrl },
      display: state => {
        if (state.audio) setHdAudio(state);
        if (state.duration) {
          setDuration(state.duration);
          setStreamError(null);
        }
        if (state.currentTime !== undefined) setCurrentTime(state.currentTime);
        if (state.playing !== undefined) setIsPlaying(state.playing);
      },
      onError: message => {
        setIsPlaying(false);
        setStreamError({ message });
      }
    });
    hdBridge.current = bridge;
    return () => {
      bridge.destroy();
      hdBridge.current = null;
      setIsMuted(false);
    };
  }, [hdUrl, socket, hdAttempt, mediaState.updatedAt]);

  // Codec inspection: check if media title or url indicates unsupported MKV/HEVC
  useEffect(() => {
    const rawName = (mediaState.title || mediaState.url || '').toLowerCase();
    if (rawName.endsWith('.mkv') || rawName.includes('x265') || rawName.includes('hevc')) {
      setUnsupportedCodecAlert({
        title: mediaState.title || 'Local MKV Video',
        reason: 'MKV / HEVC (x265) containers lack native hardware browser decoding, which causes a black screen.'
      });
    } else {
      setUnsupportedCodecAlert(null);
    }
  }, [mediaState.title, mediaState.url]);

  // Server Switching & Stream Failure Recovery Handlers
  const handleSwitchServer = (server, index) => {
    if (!canControl || !server?.url || server.url === mediaState.url) return;
    setIsServerMenuOpen(false);
    setStreamError(null);
    setAutoSwitchCountdown(null);
    setUseProxyStream(false);

    const targetUrl = server.url;
    const detectedType = server.sourceType || (isEmbed ? 'embed' : detectSourceType(targetUrl));

    const updated = {
      ...mediaState,
      url: targetUrl,
      sourceType: detectedType,
      activeServerName: server.name,
      currentServerIndex: index,
      previousSource: mediaState.url,
      currentTime: videoRef.current?.currentTime || ytPlayerRef.current?.getCurrentTime?.() || currentTime,
      isPlaying: true
    };

    onMediaChange?.(updated);

  };

  const handleStreamFailure = (errorDetails = 'Stream unavailable on current mirror') => {
    const servers = mediaState.servers || [];
    const currentIndex = servers.findIndex(s => s.url === mediaState.url);
    const nextIndex = canControl ? servers.findIndex((s, i) => i > currentIndex && s?.url &&
      !servers.slice(0, i).some(prev => prev?.url === s.url)) : -1;

    setStreamError({
      message: errorDetails,
      nextIndex,
      nextServer: nextIndex !== -1 ? servers[nextIndex] : null,
      servers
    });

    setAutoSwitchCountdown(nextIndex !== -1 && isSyncMaster ? 4 : null);
  };

  // Auto-switch countdown timer
  useEffect(() => {
    if (autoSwitchCountdown === null) return;
    if (autoSwitchCountdown <= 0) {
      if (isSyncMaster && streamError?.nextServer) {
        handleSwitchServer(streamError.nextServer, streamError.nextIndex);
      }
      setAutoSwitchCountdown(null);
      return;
    }
    const timer = setTimeout(() => {
      setAutoSwitchCountdown(prev => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [autoSwitchCountdown, streamError, isSyncMaster, canControl]);

    // Echo Blocker: Prevent local events from re-emitting remote updates
  const blockOutgoingSync = (durationMs = 1400) => {
    internalUpdateUntilRef.current = Date.now() + durationMs;
    isInternalUpdateRef.current = true;
    setTimeout(() => {
      if (Date.now() >= internalUpdateUntilRef.current) {
        isInternalUpdateRef.current = false;
      }
    }, durationMs);
  };

  const isBlockedBySync = () => isInternalUpdateRef.current || Date.now() < internalUpdateUntilRef.current;

  // Track Background Stream Upload Progress
  useEffect(() => {
    const handleProgress = (e) => {
      if (e.detail && (!mediaState?.streamId || e.detail.streamId === mediaState?.streamId)) {
        setStreamProgress(e.detail);
      }
    };
    window.addEventListener('cypr-stream-progress', handleProgress);
    return () => window.removeEventListener('cypr-stream-progress', handleProgress);
  }, [mediaState?.streamId]);

  // Auto-hide HUD on idle mouse/touch
  const handleUserActivity = useCallback(() => {
    setShowControls(true);
    if (activityTimeoutRef.current) clearTimeout(activityTimeoutRef.current);
    if (isPlaying) {
      activityTimeoutRef.current = setTimeout(() => {
        if (!isScrubbing && !isSubtitleDrawerOpen && !isSettingsOpen) {
          setShowControls(false);
          setIsSpeedMenuOpen(false);
        }
      }, 3200);
    }
  }, [isPlaying, isScrubbing, isSubtitleDrawerOpen, isSettingsOpen]);

  // Fullscreen change listener
  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  // Keyboard Shortcuts (Space, Left, Right, F, M)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (isEmbed || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey ||
          e.target.closest?.('input, textarea, select, button, a, [contenteditable="true"], [role="dialog"]')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        triggerSkipDelta(-10);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        triggerSkipDelta(10);
      } else if (e.code === 'KeyF') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        toggleMute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Watchdog Stall Detector: Prevent infinite spinning
  useEffect(() => {
    if (!isPlaying) {
      setIsStalled(false);
      return;
    }

    const checkInterval = setInterval(() => {
      if (isYouTube) {
        if (ytPlayerRef.current?.getPlayerState) {
          const state = ytPlayerRef.current.getPlayerState();
          setIsStalled(state === 3); // 3 = BUFFERING
        }
      } else if (videoRef.current) {
        const v = videoRef.current;
        const isWaiting = v.readyState < 3 && !v.paused;
        setIsStalled(isWaiting);

        // Update buffered range
        if (v.buffered && v.buffered.length > 0) {
          try {
            const end = v.buffered.end(v.buffered.length - 1);
            setBufferedEnd(end);
          } catch (e) {}
        }
      }
    }, 500);

    return () => clearInterval(checkInterval);
  }, [isPlaying, isYouTube]);

  // Smooth Time Tracking Loop (Scrubber & Duration)
  useEffect(() => {
    const interval = setInterval(() => {
      if (isScrubbing) return;

      if (isYouTube && ytPlayerRef.current?.getCurrentTime) {
        const cur = ytPlayerRef.current.getCurrentTime() || 0;
        const dur = ytPlayerRef.current.getDuration() || 0;
        setCurrentTime(cur);
        if (dur > 0) setDuration(dur);
        if (dur > 0 && ytPlayerRef.current?.getVideoLoadedFraction) {
          setBufferedEnd(dur * ytPlayerRef.current.getVideoLoadedFraction());
        }
      } else if (videoRef.current) {
        setCurrentTime(videoRef.current.currentTime || 0);
        if (videoRef.current.duration) setDuration(videoRef.current.duration);
      }
    }, 250);

    return () => clearInterval(interval);
  }, [isYouTube, isScrubbing]);

  // Subtitle Synchronization Loop
  useEffect(() => {
    if (!subtitlesEnabled || subtitleCues.length === 0) {
      setCurrentSubtitleText('');
      return;
    }

    const interval = setInterval(() => {
      const activeTime = (videoRef.current ? videoRef.current.currentTime : currentTime) + subtitleOffset;
      const match = subtitleCues.find(c => activeTime >= c.start && activeTime <= c.end);
      setCurrentSubtitleText(match ? match.text : '');
    }, 200);

    return () => clearInterval(interval);
  }, [subtitlesEnabled, subtitleCues, subtitleOffset, currentTime]);

  // Auto-load direct subtitles if available
  useEffect(() => {
    if (mediaState.subtitlesUrl) {
      fetch(mediaState.subtitlesUrl)
        .then(r => r.text())
        .then(text => {
          const cues = parseSRT(text);
          if (cues && cues.length > 0) {
            setSubtitleCues(cues);
            setSubtitlesEnabled(true);
            setSubFileName('English Subtitles (Auto-Loaded)');
          }
        })
        .catch(err => console.warn('[Auto-Subtitles Note]:', err));
    }
  }, [mediaState.subtitlesUrl]);

  // =========================================================================
  // 1. ENGINE: YOUTUBE HEADLESS PLAYER VIA JIOHOTSTAR CONTROLS
  // =========================================================================
  useEffect(() => {
    if (!isYouTube || !ytVideoId) {
      if (ytPlayerRef.current) {
        try { ytPlayerRef.current.destroy(); } catch (e) {}
        ytPlayerRef.current = null;
      }
      return;
    }

    let active = true;

    let timedOut = false;
    const readyTimer = setTimeout(() => {
      timedOut = true;
      handleStreamFailure('YouTube took too long to load. Try another source.');
    }, 12000);
    const initYouTube = () => {
      if (!active || !ytContainerRef.current) return;
      if (ytPlayerRef.current) {
        try { ytPlayerRef.current.destroy(); } catch (e) {}
        ytPlayerRef.current = null;
      }

      const frame = document.createElement('iframe');
      frame.title = 'YouTube movie player';
      // YouTube requires the embedding origin. Keep room codes and query parameters private.
      frame.referrerPolicy = 'strict-origin';
      frame.width = '100%';
      frame.height = '100%';
      frame.style.border = '0';
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      const params = new URLSearchParams({
        enablejsapi: '1', origin: window.location.origin, playsinline: '1',
        controls: '0', disablekb: '1', rel: '0', fs: '0',
        autoplay: mediaState.isPlaying ? '1' : '0',
        start: String(Math.floor(mediaState.currentTime || 0))
      });
      frame.src = `https://www.youtube.com/embed/${ytVideoId}?${params}`;
      ytContainerRef.current.replaceChildren(frame);

      try {
        ytPlayerRef.current = new window.YT.Player(frame, {
          events: {
            onReady: (event) => {
              if (!active) return;
              clearTimeout(readyTimer);
              if (timedOut) {
                setStreamError(null);
                setAutoSwitchCountdown(null);
              }
              event.target.setVolume(Math.min(100, Math.round(volume * 100 * audioBoost)));
              setDuration(event.target.getDuration() || 0);
              if (mediaState.isPlaying) {
                event.target.playVideo();
              }
            },
            onError: (err) => {
              if (!active) return;
              clearTimeout(readyTimer);
              timedOut = false;
              if (Number(err.data) === 153) {
                setIsPlaying(false);
                setAutoSwitchCountdown(null);
                setStreamError({ message: 'YouTube could not verify this site (153). Reload the page and check whether your browser blocks referrers.' });
                return;
              }
              const reason = {
                100: 'This video is private or unavailable. Choose another source.',
                101: 'The owner only allows playback on YouTube.',
                150: 'The owner only allows playback on YouTube.'
              };
              handleStreamFailure(reason[err.data] || 'YouTube could not play this video here. Choose another source.');
            },
            onAutoplayBlocked: () => {
              if (active) setIsPlaying(false);
            },
            onStateChange: (event) => {
              if (!active || isBlockedBySync()) return;
              if (event.data === 1) { // PLAYING
                setIsPlaying(true);
                socket?.emit('media-play', { currentTime: event.target.getCurrentTime() || 0 });
              } else if (event.data === 2) { // PAUSED
                setIsPlaying(false);
                socket?.emit('media-pause', { currentTime: event.target.getCurrentTime() || 0 });
              }
            }
          }
        });
      } catch (err) {
        clearTimeout(readyTimer);
        handleStreamFailure('YouTube could not start. Try another source.');
      }
    };

    if (window.YT && window.YT.Player) {
      initYouTube();
    } else {
      window.onYouTubeIframeAPIReady = initYouTube;
    }

    return () => {
      active = false;
      clearTimeout(readyTimer);
      if (window.onYouTubeIframeAPIReady === initYouTube) delete window.onYouTubeIframeAPIReady;
      if (ytPlayerRef.current) {
        try { ytPlayerRef.current.destroy(); } catch (e) {}
        ytPlayerRef.current = null;
      }
      if (ytContainerRef.current) {
        ytContainerRef.current.innerHTML = '';
      }
    };
  }, [isYouTube, ytVideoId, socket]);

  // =========================================================================
  // 2. ENGINE: HLS STREAM SUPPORT VIA HLS.JS
  // =========================================================================
  useEffect(() => {
    if (!isHls || !mediaState.url) {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      return;
    }

    const video = videoRef.current;
    if (!video) return;

    if (Hls.isSupported()) {
      let recoveries = 0;
      if (hlsRef.current) hlsRef.current.destroy();
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true
      });

      const streamSource = useProxyStream
        ? `${SERVER_URL}/api/stream/proxy?url=${encodeURIComponent(normalizedSrcUrl)}`
        : normalizedSrcUrl;
      hls.loadSource(streamSource);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (event, data) => {
        const levels = data.levels.map(l => `${l.height}p`);
        setAvailableQualities(['Auto (4K)', ...new Set(levels)]);
        if (mediaState.isPlaying) {
          video.play().catch(() => {});
        }
      });

      hls.on(Hls.Events.ERROR, (event, data) => {
        if (data.fatal) {
          if (++recoveries > 2) {
            hls.stopLoad();
            handleStreamFailure('The stream stopped responding. Choose another source or try again.');
            return;
          }
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              hls.startLoad();
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              hls.recoverMediaError();
              break;
            default:
              handleStreamFailure('This stream cannot be played in this browser.');
              break;
          }
        }
      });

      hlsRef.current = hls;
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = mediaState.url;
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [isHls, mediaState.url, useProxyStream]);

  // =========================================================================
  // 3. ENGINE: NATIVE HTML5 VIDEO LISTENERS
  // =========================================================================
  useEffect(() => {
    const video = videoRef.current;
    if (!video || isYouTube) return;

    const handleLoadedMetadata = () => {
      const playback = isLocalStream && pendingPlayback.current || mediaState;
      pendingPlayback.current = null;
      if (isLocalStream) setIsPlaying(Boolean(playback.isPlaying));
      video.volume = volume;
      video.muted = isMuted;
      video.playbackRate = playbackSpeed;
      setDuration(video.duration || 0);
      setIsConnectingBuffer(false);
      if (playback.currentTime || (isLocalStream && playback.currentTime === 0 && video.currentTime > 0.5)) {
        video.currentTime = playback.currentTime;
      }
      if (isLocalStream && !playback.isPlaying) video.pause();
      if (playback.isPlaying) playWithFallback(video);
    };

    const handlePlay = () => {
      setIsPlaying(true);
      if (isLocalStream || isBlockedBySync()) return;
      socket?.emit('media-play', { currentTime: video.currentTime || 0 });
    };

    const handlePause = () => {
      setIsPlaying(false);
      if (isLocalStream || isBlockedBySync()) return;
      socket?.emit('media-pause', { currentTime: video.currentTime || 0 });
    };

    const handleSeeked = () => {
      if (isLocalStream || isBlockedBySync()) return;
      socket?.emit('media-seek', { currentTime: video.currentTime || 0 });
    };

    const handleEnded = () => {
      if (isLocalStream && isSyncMaster) socket?.emit('media-pause', { currentTime: video.currentTime });
    };
    const handleWaiting = () => {
      setIsStalled(true);
    };

    const handlePlaying = () => {
      if (isLocalStream && !video.videoWidth && video.readyState >= 2) {
        video.pause();
        setStreamError({ audioOnly: true, message: 'This browser can only play the audio. Try another browser or ask the host to share an H.264 MP4 with AAC audio.' });
      }
      setIsStalled(false);
      if (!video.muted) setAutoplayBlocked(false);
    };

    if (isLocalStream && video.readyState >= 1) handleLoadedMetadata();
    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('seeked', handleSeeked);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('waiting', handleWaiting);
    video.addEventListener('playing', handlePlaying);

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('seeked', handleSeeked);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('waiting', handleWaiting);
      video.removeEventListener('playing', handlePlaying);
    };
  }, [activeSrc, mediaState.url, isYouTube, socket, mediaState.currentTime, mediaState.isPlaying]);

  // =========================================================================
  // 4. ENGINE: ROOM-WIDE SYNCHRONIZATION VIA SOCKET
  // =========================================================================
  useEffect(() => {
    if (!socket || hdUrl) return;

    const rememberWhileLoading = changes => {
      if (!isLocalStream || videoRef.current?.readyState >= 1) return false;
      pendingPlayback.current = { ...(pendingPlayback.current || mediaState), ...changes };
      return true;
    };

    const onMediaPlayed = (data) => {
      if (rememberWhileLoading({ isPlaying: true, currentTime: data?.currentTime })) return;
      const t = typeof data?.currentTime === 'number' ? data.currentTime : 0;
      blockOutgoingSync(1400);
      setIsPlaying(true);
      setCurrentTime(t);

      if (isYouTube && ytPlayerRef.current?.playVideo) {
        ytPlayerRef.current.seekTo(t, true);
        ytPlayerRef.current.playVideo();
      } else if (videoRef.current) {
        if (Math.abs((videoRef.current.currentTime || 0) - t) > 0.4) {
          videoRef.current.currentTime = t;
        }
        playWithFallback(videoRef.current);
      }
    };

    const onMediaPaused = (data) => {
      if (rememberWhileLoading({ isPlaying: false, currentTime: data?.currentTime })) return;
      const t = typeof data?.currentTime === 'number' ? data.currentTime : undefined;
      blockOutgoingSync(1400);
      setIsPlaying(false);
      if (t !== undefined) setCurrentTime(t);

      if (isYouTube && ytPlayerRef.current?.pauseVideo) {
        if (t !== undefined) ytPlayerRef.current.seekTo(t, true);
        ytPlayerRef.current.pauseVideo();
      } else if (videoRef.current) {
        if (Number.isFinite(t) && Math.abs(videoRef.current.currentTime - t) > 0.01) {
          videoRef.current.currentTime = t;
        }
        videoRef.current.pause();
      }
    };

    const onMediaSeeked = (data) => {
      if (rememberWhileLoading({ currentTime: data?.currentTime })) return;
      const t = typeof data?.currentTime === 'number' ? data.currentTime : 0;
      blockOutgoingSync(1400);
      setCurrentTime(t);

      if (isYouTube && ytPlayerRef.current?.seekTo) {
        ytPlayerRef.current.seekTo(t, true);
      } else if (videoRef.current) {
        videoRef.current.currentTime = t;
      }
    };

    // Authoritative Drift Sync: Soft Glide for minor drift, Hard Snap for major drift
    const onMediaHeartbeat = (data) => {
      if (isBlockedBySync() || isSyncMaster) return;
      const targetTime = typeof data?.currentTime === 'number' ? data.currentTime : 0;

      let localTime = 0;
      if (isYouTube && ytPlayerRef.current?.getCurrentTime) {
        localTime = ytPlayerRef.current.getCurrentTime() || 0;
      } else if (videoRef.current) {
        localTime = videoRef.current.currentTime || 0;
      }

      const drift = targetTime - localTime;
      const absDrift = Math.abs(drift);
      setDriftSeconds(Number(drift.toFixed(2)));

      // Tight Sync (<= 0.25s): Maintain standard playback rate
      if (absDrift <= 0.25) {
        setSyncStatus('synced');
        if (videoRef.current && videoRef.current.playbackRate !== playbackSpeed) {
          videoRef.current.playbackRate = playbackSpeed;
        }
        return;
      }

      // Soft Glide Sync (0.25s to 1.5s): Smoothly adjust rate without pausing or dropping frames
      if (absDrift > 0.25 && absDrift < 1.5) {
        setSyncStatus('gliding');
        if (videoRef.current) {
          const targetRate = drift > 0 ? playbackSpeed * 1.06 : playbackSpeed * 0.94;
          videoRef.current.playbackRate = Math.min(2.0, Math.max(0.5, targetRate));

          if (driftGlideTimeoutRef.current) clearTimeout(driftGlideTimeoutRef.current);
          driftGlideTimeoutRef.current = setTimeout(() => {
            if (videoRef.current) {
              videoRef.current.playbackRate = playbackSpeed;
              setSyncStatus('synced');
            }
          }, 2400);
        }
        return;
      }

      // Hard Snap Sync (>= 1.5s): Large desync, seek directly to master time
      setSyncStatus('snapping');
      blockOutgoingSync(1400);
      setCurrentTime(targetTime);
      if (isYouTube && ytPlayerRef.current?.seekTo) {
        ytPlayerRef.current.seekTo(targetTime, true);
      } else if (videoRef.current) {
        videoRef.current.currentTime = targetTime;
        videoRef.current.playbackRate = playbackSpeed;
      }
      setTimeout(() => setSyncStatus('synced'), 600);
    };

    socket.on('media-played', onMediaPlayed);
    socket.on('media-paused', onMediaPaused);
    socket.on('media-seeked', onMediaSeeked);
    socket.on('media-heartbeat', onMediaHeartbeat);

    return () => {
      socket.off('media-played', onMediaPlayed);
      socket.off('media-paused', onMediaPaused);
      socket.off('media-seeked', onMediaSeeked);
      socket.off('media-heartbeat', onMediaHeartbeat);
    };
  }, [socket, isYouTube, isSyncMaster, playbackSpeed, streamId, mediaState]);

  // Periodic heartbeat emitted ONLY by the designated Master Clock
  useEffect(() => {
    if (hdUrl || !isPlaying || !socket || !isSyncMaster) return;

    const interval = setInterval(() => {
      let t = 0;
      if (isYouTube && ytPlayerRef.current?.getCurrentTime) {
        t = ytPlayerRef.current.getCurrentTime() || 0;
      } else if (videoRef.current) {
        t = videoRef.current.currentTime || 0;
      }

      if (t > 0) {
        socket.emit('media-heartbeat', { currentTime: t, isPlaying: true });
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [isPlaying, isSyncMaster, isYouTube, socket, hdUrl]);

  // =========================================================================
  // 5. USER CONTROLS & GESTURES
  // =========================================================================
  const togglePlay = () => {
    if (!canControl) return;
    if (hdUrl) return hdBridge.current?.toggle();
    if (isYouTube) {
      const engine = ytPlayerRef.current;
      if (!engine?.getPlayerState) return;
      if (engine.getPlayerState() === 1) engine.pauseVideo();
      else engine.playVideo();
    } else {
      const video = videoRef.current;
      if (!video) return;
      if (video.paused && autoplayBlocked) enableSound();
      if (isLocalStream) {
        const play = video.paused;
        const send = () => socket?.emit(play ? 'media-play' : 'media-pause', { currentTime: video.currentTime });
        if (play) video.play().then(send).catch(error => {
          if (error.name === 'NotAllowedError') setAutoplayBlocked(true);
        });
        else { video.pause(); send(); }
        return;
      }
      if (!video.paused) video.pause();
      else video.play().catch(error => {
        if (error.name === 'NotAllowedError') setAutoplayBlocked(true);
      });
    }
  };

  const triggerSkipDelta = (deltaSecs) => {
    if (!canControl) return;
    let target = currentTime + deltaSecs;
    if (target < 0) target = 0;
    if (duration > 0 && target > duration) target = duration;
    if (hdUrl) return hdBridge.current?.seek(target);

    setCurrentTime(target);

    // Trigger visual ripple
    setDoubleTapRipple(deltaSecs < 0 ? 'left' : 'right');
    setTimeout(() => setDoubleTapRipple(null), 700);

    if (isYouTube && ytPlayerRef.current?.seekTo) {
      ytPlayerRef.current.seekTo(target, true);
    } else if (videoRef.current) {
      videoRef.current.currentTime = target;
    }

    if (isYouTube || isLocalStream) socket?.emit('media-seek', { currentTime: target });
  };

  // Screen Click / Double Click Handler (Left double-tap = -10s, Right double-tap = +10s)
  const handleViewportClick = (e) => {
    handleUserActivity();
    if (autoplayBlocked) {
      enableSound();
      return;
    }
    const now = Date.now();
    const isDoubleClick = now - lastClickTimeRef.current < 280;
    lastClickTimeRef.current = now;

    const rect = e.currentTarget.getBoundingClientRect();
    const clickXRatio = (e.clientX - rect.left) / rect.width;

    if (isDoubleClick) {
      if (clickTimerRef.current) clearTimeout(clickTimerRef.current);
      if (clickXRatio < 0.42) {
        triggerSkipDelta(-10);
      } else if (clickXRatio > 0.58) {
        triggerSkipDelta(10);
      } else {
        toggleFullscreen();
      }
    } else {
      clickTimerRef.current = setTimeout(() => {
        togglePlay();
      }, 290);
    }
  };

  const enableSound = () => {
    const level = volume || 0.85;
    setVolume(level);
    setIsMuted(false);
    setAutoplayBlocked(false);
    if (hdUrl) return hdBridge.current?.audio(level, false);
    if (isYouTube) {
      ytPlayerRef.current?.setVolume?.(Math.min(100, Math.round(level * 100 * audioBoost)));
      ytPlayerRef.current?.unMute?.();
    } else if (videoRef.current) {
      const video = videoRef.current;
      video.volume = level;
      video.muted = false;
      audioCtxRef.current?.resume().catch(() => {});
    }
  };

  const toggleMute = () => {
    if (soundOff || videoRef.current?.muted) return enableSound();
    setIsMuted(true);
    if (hdUrl) return hdBridge.current?.audio(volume, true);
    if (isYouTube) ytPlayerRef.current?.mute?.();
    else if (videoRef.current) videoRef.current.muted = true;
  };

  const handleVolumeChange = (e) => {
    const v = parseFloat(e.target.value);
    setAutoplayBlocked(false);
    setVolume(v);
    setIsMuted(v === 0);
    if (hdUrl) return hdBridge.current?.audio(v, v === 0);
    if (isYouTube && ytPlayerRef.current) {
      if (v > 0) ytPlayerRef.current.unMute?.();
      ytPlayerRef.current.setVolume?.(Math.min(100, Math.round(v * 100 * audioBoost)));
    } else if (videoRef.current) {
      videoRef.current.volume = v;
      videoRef.current.muted = v === 0;
    }
  };

  // Super Audio Boost (Web Audio API GainNode up to 200%)
  const handleAudioBoostCycle = () => {
    const nextBoost = audioBoost === 1 ? 1.5 : audioBoost === 1.5 ? 2.0 : 1.0;
    setAudioBoost(nextBoost);

    if (videoRef.current) {
      try {
        if (!audioCtxRef.current) {
          const AudioContext = window.AudioContext || window.webkitAudioContext;
          const ctx = new AudioContext();
          const source = ctx.createMediaElementSource(videoRef.current);
          const gainNode = ctx.createGain();
          source.connect(gainNode);
          gainNode.connect(ctx.destination);
          audioCtxRef.current = ctx;
          gainNodeRef.current = gainNode;
        }
        if (audioCtxRef.current.state === 'suspended') {
          audioCtxRef.current.resume();
        }
        if (gainNodeRef.current) {
          gainNodeRef.current.gain.setTargetAtTime(nextBoost, audioCtxRef.current.currentTime, 0.05);
        }
      } catch (err) {
        console.warn('[AudioBoost WebAudio Note]:', err);
      }
    }

    if (isYouTube && ytPlayerRef.current?.setVolume) {
      ytPlayerRef.current.setVolume(Math.min(100, Math.round(volume * 100 * nextBoost)));
    }
  };

  const handleSpeedChange = (speed) => {
    setPlaybackSpeed(speed);
    setIsSpeedMenuOpen(false);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    } else if (isYouTube && ytPlayerRef.current?.setPlaybackRate) {
      ytPlayerRef.current.setPlaybackRate(speed);
    }
  };

  const toggleFullscreen = () => {
    if (!theaterRef.current) return;
    if (!document.fullscreenElement) {
      theaterRef.current.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const togglePiP = async () => {
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (videoRef.current && document.pictureInPictureEnabled) {
        await videoRef.current.requestPictureInPicture();
      }
    } catch (e) {
      console.warn('[PiP Toggle Error]', e);
    }
  };

  // Scrubber Hover & Seeking
  const handleScrubberMouseMove = (e) => {
    if (!scrubberTrackRef.current || !duration) return;
    const rect = scrubberTrackRef.current.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverPosition(pos * 100);
    setHoverTime(pos * duration);
  };

  const handleScrubberMouseLeave = () => {
    setHoverTime(null);
  };

  const seekToTime = (targetTime) => {
    if (!canControl || !duration) return;
    if (hdUrl) return hdBridge.current?.seek(targetTime);
    setCurrentTime(targetTime);
    if (isYouTube && ytPlayerRef.current?.seekTo) {
      ytPlayerRef.current.seekTo(targetTime, true);
    } else if (videoRef.current) {
      videoRef.current.currentTime = targetTime;
    }
    if (isYouTube || isLocalStream) socket?.emit('media-seek', { currentTime: targetTime });
  };

  const handleSubtitleUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const cues = parseSRT(event.target.result);
      setSubtitleCues(cues);
      setSubtitlesEnabled(true);
    };
    reader.readAsText(file);
  };

  const formatTime = (secs) => {
    if (isNaN(secs) || secs < 0) return '00:00';
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = Math.floor(secs % 60);
    if (h > 0) {
      return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    }
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Force video reload whenever active source changes
  useEffect(() => {
    if (videoRef.current && activeSrc && !isLocalStream && !isYouTube && !isEmbed) {
      videoRef.current.load();
      if (mediaState.isPlaying) {
        videoRef.current.play().catch(() => {});
      }
    }
  }, [activeSrc, isYouTube, isEmbed]);

  return (
    <div
      ref={theaterRef}
      className={`hotstar-theater-container ${isFullscreen ? 'hotstar-fullscreen' : ''}`}
      onMouseMove={handleUserActivity}
      style={{
        width: '100%',
        height: '100%',
        background: '#101114',
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        userSelect: 'none'
      }}
    >
      {/* ========================================================================= */}
      {/* 1. MEDIA VIEWPORT (HTML5 Video & Headless YouTube & Embed Stream) */}
      {/* ========================================================================= */}
      <div
        onClick={handleViewportClick}
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: isPlaying && !showControls ? 'none' : 'pointer'
        }}
      >
        {hdUrl ? (
          <iframe
            ref={hdFrame}
            key={hdUrl + ':' + hdAttempt + ':' + mediaState.updatedAt}
            src={hdUrl}
            title="HDPlay4u movie"
            tabIndex={-1}
            referrerPolicy="strict-origin"
            allow="autoplay; fullscreen; camera 'none'; microphone 'none'; geolocation 'none'"
            style={{ width: '100%', height: '100%', border: 0, pointerEvents: 'none' }}
          />
        ) : isYouTube ? (
          /* Headless YouTube API Player */
          <div
            ref={ytContainerRef}
            style={{
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          />
        ) : isEmbed && mediaState.url ? (
          /* Web / Embed Stream Frame inside JioHotstar Theater */
          <iframe
            key={mediaState.url}
            src={/^https?:\/\//i.test(mediaState.url) ? mediaState.url : 'about:blank'}
            referrerPolicy="strict-origin-when-cross-origin"
            style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
            allowFullScreen
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            title="Cinema Player"
          />
        ) : isLocalStream && !activeSrc ? (
          <p role="status">{privateVideo?.id === streamId && privateVideo.error ? privateVideo.error : 'Connecting to room video…'}</p>
        ) : (activeSrc || isHls) ? (
          /* Direct 4K / MP4 / WebM / HLS Native Video */
          <video
            key={activeSrc || mediaState.url || 'cinema-video'}
            ref={videoRef}
            src={activeSrc || undefined}
            crossOrigin={isLocalStream ? 'use-credentials' : undefined}
            playsInline
            controls={false}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              display: 'block'
            }}
            onError={() => handleStreamFailure('This video could not be played. Choose another source or a browser-compatible file.')}
          />
        ) : (
          /* Standby Screen if No Source Active */
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '14px',
            color: '#9ca3af',
            padding: '24px',
            textAlign: 'center'
          }}>
            <Film size={44} color="#00d2ff" style={{ opacity: 0.8 }} />
            <div>
              <div style={{ color: '#ffffff', fontSize: '17px', fontWeight: 800 }}>Ready to Stream</div>
              <div style={{ fontSize: '12.5px', marginTop: '4px', maxWidth: '340px', color: '#9ca3af' }}>
                Select a movie from the library or choose a video to start synchronized room playback.
              </div>
            </div>
            {onOpenSourcePicker && (
              <button
                type="button"
                onClick={onOpenSourcePicker}
                style={{
                  marginTop: '6px',
                  background: 'linear-gradient(135deg, #00d2ff 0%, #0c58d0 100%)',
                  border: 'none',
                  borderRadius: '24px',
                  padding: '9px 22px',
                  color: '#ffffff',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: '0 4px 18px rgba(0, 210, 255, 0.35)'
                }}
              >
                🎬 Choose Movie / Stream
              </button>
            )}
          </div>
        )}

        {/* Floating In-Theater WebRTC Duo Webcams (survives fullscreen) */}
        {children && (
          <div style={{ position: 'absolute', zIndex: 35, pointerEvents: 'auto' }}>
            {children}
          </div>
        )}

        {/* Double-Tap 10s Rewind Ripple (Left Side) */}
        {doubleTapRipple === 'left' && (
          <div
            style={{
              position: 'absolute',
              left: '8%',
              top: '50%',
              transform: 'translateY(-50%)',
              zIndex: 40,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              width: '110px',
              height: '110px',
              borderRadius: '50%',
              background: 'rgba(12, 88, 208, 0.45)',
              backdropFilter: 'blur(16px)',
              border: '2px solid rgba(0, 210, 255, 0.7)',
              color: '#ffffff',
              boxShadow: '0 0 35px rgba(0, 210, 255, 0.5)',
              pointerEvents: 'none',
              animation: 'hotstarRipple 0.7s ease forwards'
            }}
          >
            <RotateCcw size={38} color="#00d2ff" />
            <span style={{ fontSize: '13px', fontWeight: '800', marginTop: '4px', letterSpacing: '0.5px' }}>
              10s
            </span>
          </div>
        )}

        {/* Double-Tap 10s Forward Ripple (Right Side) */}
        {doubleTapRipple === 'right' && (
          <div
            style={{
              position: 'absolute',
              right: '8%',
              top: '50%',
              transform: 'translateY(-50%)',
              zIndex: 40,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              width: '110px',
              height: '110px',
              borderRadius: '50%',
              background: 'rgba(12, 88, 208, 0.45)',
              backdropFilter: 'blur(16px)',
              border: '2px solid rgba(0, 210, 255, 0.7)',
              color: '#ffffff',
              boxShadow: '0 0 35px rgba(0, 210, 255, 0.5)',
              pointerEvents: 'none',
              animation: 'hotstarRipple 0.7s ease forwards'
            }}
          >
            <RotateCw size={38} color="#00d2ff" />
            <span style={{ fontSize: '13px', fontWeight: '800', marginTop: '4px', letterSpacing: '0.5px' }}>
              10s
            </span>
          </div>
        )}

        {/* Center Animated Play/Pause Splash Icon */}
        {centerPlaySplash && (
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              zIndex: 42,
              width: '84px',
              height: '84px',
              borderRadius: '50%',
              background: 'rgba(12, 88, 208, 0.7)',
              backdropFilter: 'blur(20px)',
              border: '2px solid rgba(0, 210, 255, 0.8)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 45px rgba(0, 210, 255, 0.6)',
              pointerEvents: 'none',
              animation: 'hotstarPlaySplash 0.5s ease forwards'
            }}
          >
            {isPlaying ? <Play size={40} fill="#ffffff" color="#ffffff" style={{ marginLeft: '4px' }} /> : <Pause size={40} fill="#ffffff" color="#ffffff" />}
          </div>
        )}

        {/* Subtitles Overlay */}
        {subtitlesEnabled && currentSubtitleText && (
          <div
            style={{
              position: 'absolute',
              bottom: isFullscreen ? '90px' : '75px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 38,
              maxWidth: '85%',
              textAlign: 'center',
              pointerEvents: 'none',
              padding: '6px 18px',
              background: 'rgba(0, 0, 0, 0.82)',
              borderRadius: '8px',
              backdropFilter: 'blur(8px)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              boxShadow: '0 4px 25px rgba(0, 0, 0, 0.95)'
            }}
          >
            <span
              style={{
                color: subColor === 'yellow' ? '#fde047' : '#ffffff',
                fontSize: subSize === 'large' ? '22px' : subSize === 'small' ? '14px' : '18px',
                fontWeight: '700',
                letterSpacing: '0.4px',
                textShadow: '0 2px 4px #000, 0 0 2px #000',
                lineHeight: 1.45,
                whiteSpace: 'pre-wrap'
              }}
            >
              {currentSubtitleText}
            </span>
          </div>
        )}

        {/* Connecting / Buffering Loader */}
        {!streamError && ((isStalled && isPlaying) || isConnectingBuffer) && (
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              zIndex: 39,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '12px',
              pointerEvents: 'none'
            }}
          >
            <div className="hotstar-spinner" />
            <span style={{ fontSize: '13px', fontWeight: '700', color: '#00d2ff', letterSpacing: '0.3px', textShadow: '0 2px 8px rgba(0,0,0,0.8)' }}>
              {isConnectingBuffer ? '📡 Connecting to Host Stream...' : 'Buffering...'}
            </span>
          </div>
        )}

        {streamError && (
          <section className="lounge-source-error" role="status" onClick={e => e.stopPropagation()}>
            <Film size={32} aria-hidden="true" />
            <h3>{streamError.audioOnly ? 'Video track unavailable' : 'Source unavailable in lounge'}</h3>
            <p>{streamError.message || 'Switch servers or choose a video from your library.'}</p>
            <div>
              {canControl && streamError.nextServer && <button onClick={() => handleSwitchServer(streamError.nextServer, streamError.nextIndex)}>Try next server</button>}
              {ytVideoId && <a href={'https://www.youtube.com/watch?v=' + ytVideoId} target="_blank" rel="noopener noreferrer">Open on YouTube</a>}
              {hdUrl && <button onClick={() => {
                setHdAttempt(n => n + 1);
                socket?.emit('media-sync-request');
              }}>Retry</button>}
              {onOpenSourcePicker && <button onClick={onOpenSourcePicker}>Open library</button>}
              <button aria-label="Dismiss playback error" onClick={() => { setAutoSwitchCountdown(null); setStreamError(null); }}><X size={16}/></button>
            </div>
            {autoSwitchCountdown !== null && <button onClick={() => setAutoSwitchCountdown(null)}>Cancel switch ({autoSwitchCountdown}s)</button>}
          </section>
        )}

        {/* Autoplay Audio Unlock Banner */}
        {autoplayBlocked && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              enableSound();
            }}
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              zIndex: 50,
              background: 'rgba(20,20,20,0.9)',
              color: '#ffffff',
              border: 'none',
              borderRadius: '24px',
              padding: '10px 24px',
              fontSize: '13px',
              fontWeight: '700',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              cursor: 'pointer'
            }}
          >
            <Volume2 size={16} />
            <span>Tap to enable sound</span>
          </button>
        )}

        {/* Codec Warning Alert Card (for MKV/HEVC black screen prevention) */}
        {unsupportedCodecAlert && (
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              zIndex: 48,
              background: 'rgba(9, 11, 19, 0.96)',
              backdropFilter: 'blur(24px)',
              border: '1.5px solid rgba(239, 68, 68, 0.5)',
              borderRadius: '16px',
              padding: '24px',
              maxWidth: '480px',
              width: '90%',
              textAlign: 'center',
              color: '#fff',
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.9), 0 0 35px rgba(239, 68, 68, 0.3)'
            }}
          >
            <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
              <AlertTriangle size={28} color="#ef4444" />
            </div>
            <h3 style={{ fontSize: '18px', fontWeight: '800', marginBottom: '8px', color: '#ffffff' }}>
              Unsupported Video Codec (Black Screen)
            </h3>
            <p style={{ fontSize: '13px', color: '#d1d5db', lineHeight: '1.5', marginBottom: '18px' }}>
              <strong>"{unsupportedCodecAlert.title}"</strong> is encoded in MKV / HEVC (x265). Browsers lack hardware decoders for HEVC, which causes a black screen.
            </p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => {
                  setUnsupportedCodecAlert(null);
                  onOpenSourcePicker?.();
                }}
                style={{
                  padding: '10px 18px',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, #00d2ff 0%, #0c58d0 100%)',
                  color: '#fff',
                  border: 'none',
                  fontSize: '12.5px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                Select MP4 or 4K stream
              </button>
              <button
                type="button"
                onClick={() => {
                  setUnsupportedCodecAlert(null);
                  setUseProxyStream(true);
                }}
                style={{
                  padding: '10px 16px',
                  borderRadius: '10px',
                  background: 'rgba(0, 210, 255, 0.2)',
                  color: '#00d2ff',
                  border: '1px solid rgba(0, 210, 255, 0.4)',
                  fontSize: '12.5px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                Stream via node proxy
              </button>
              <button
                type="button"
                onClick={() => setUnsupportedCodecAlert(null)}
                style={{
                  padding: '10px 16px',
                  borderRadius: '10px',
                  background: 'rgba(255,255,255,0.08)',
                  color: '#9ca3af',
                  border: '1px solid rgba(255,255,255,0.15)',
                  fontSize: '12.5px',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="lounge-player-bar lounge-titlebar" data-visible={isEmbed || showControls || !isPlaying}>
        {onOpenSourcePicker && <button onClick={onOpenSourcePicker} aria-label="Open movie library"><ChevronLeft size={16}/><span>Library</span></button>}
        <strong title={mediaState.title}>{mediaState.title || 'Cinema'}</strong>
        <small>{streamId && streamProgress?.streamId === streamId && !streamProgress.isComplete
          ? streamProgress.error || 'Uploading ' + streamProgress.percent + '%'
          : hdUrl ? (duration ? 'HDPlay4u' : 'Connecting') : isSyncMaster ? 'Host' : syncStatus === 'gliding' ? 'Syncing' : ''}</small>
        {mediaState.servers?.length > 1 && <select aria-label="Playback server" disabled={!canControl} title={canControl ? 'Change source' : 'Only the host can change playback'} value={mediaState.servers.findIndex(s => s.url === mediaState.url)}
          onChange={e => { const i = Number(e.target.value); handleSwitchServer(mediaState.servers[i], i); }}>
          {mediaState.servers.every(s => s.url !== mediaState.url) && <option value="-1">Current source</option>}
          {mediaState.servers.map((s,i) => <option key={i} value={i} title={s.name}>Server {i + 1}</option>)}
        </select>}
        <button onClick={toggleFullscreen} aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}>{isFullscreen ? <Minimize/> : <Maximize/>}</button>
      </div>
      {!isEmbed && <div className="lounge-player-bar lounge-transport" data-visible={showControls || !isPlaying || isSpeedMenuOpen}>
        <button disabled={!canControl || Boolean(hdUrl && !duration)} onClick={togglePlay} aria-label={isPlaying ? 'Pause' : 'Play'}>{isPlaying ? <Pause/> : <Play/>}</button>
        <button onClick={toggleMute} aria-label={soundOff ? 'Unmute' : 'Mute'}>{soundOff ? <VolumeX/> : <Volume2/>}</button>
        <input type="range" aria-label="Seek" min="0" max={duration || 0} step=".1" value={Math.min(currentTime, duration || 0)} disabled={!canControl || !duration} onChange={e => seekToTime(Number(e.target.value))}/>
        <button onClick={() => setShowRemainingTime(!showRemainingTime)} aria-label="Toggle remaining time">{formatTime(currentTime)} / {showRemainingTime ? '-' + formatTime(Math.max(0,duration-currentTime)) : formatTime(duration)}</button>
        <button aria-label="Playback options" aria-expanded={isSpeedMenuOpen} onClick={() => setIsSpeedMenuOpen(!isSpeedMenuOpen)}><Sliders/></button>
        {isSpeedMenuOpen && <div className="lounge-options">
          {hdUrl && hdAudio && <label>Audio
            <select value={hdAudio.index} style={{ maxWidth: '12rem' }} onChange={e => {
              const index = Number(e.target.value);
              hdBridge.current?.selectAudio(index);
              setHdAudio({ ...hdAudio, index });
            }}>
              {hdAudio.audio.map(track => <option key={track.index} value={track.index}>{track.name}</option>)}
            </select>
          </label>}
          {!hdUrl && <label>Speed <select value={playbackSpeed} onChange={e => handleSpeedChange(Number(e.target.value))}>{[0.5,0.75,1,1.25,1.5,2].map(n => <option key={n} value={n}>{n}×</option>)}</select></label>}
          <label>Volume <input type="range" aria-label="Volume" min="0" max="1" step=".05" value={soundOff ? 0 : volume} onChange={handleVolumeChange}/></label>
          {!hdUrl && <>
            <button onClick={handleAudioBoostCycle}>Audio boost {audioBoost}×</button>
            <button onClick={() => { setIsSpeedMenuOpen(false); setIsSubtitleDrawerOpen(true); }}>Subtitles</button>
            <button onClick={togglePiP}>Picture in picture</button>
          </>}
          <div><button disabled={!canControl} onClick={() => triggerSkipDelta(-10)}>Back 10s</button><button disabled={!canControl} onClick={() => triggerSkipDelta(10)}>Forward 10s</button></div>
        </div>}
      </div>}

      {/* ========================================================================= */}
      {isSubtitleDrawerOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            bottom: '75px',
            right: '24px',
            zIndex: 65,
            width: '320px',
            background: 'rgba(9, 11, 19, 0.97)',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            borderRadius: '14px',
            padding: '16px',
            backdropFilter: 'blur(24px)',
            boxShadow: '0 16px 40px rgba(0, 0, 0, 0.9)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '8px' }}>
            <span style={{ fontSize: '14px', fontWeight: '800', color: '#ffffff' }}>Subtitles & CC</span>
            <button
              onClick={() => setIsSubtitleDrawerOpen(false)}
              style={{ background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer' }}
            >
              <X size={16} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {/* Enable/Disable Toggle */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '12.5px', color: '#d1d5db', fontWeight: '600' }}>Show Subtitles</span>
              <button
                onClick={() => setSubtitlesEnabled(!subtitlesEnabled)}
                style={{
                  background: subtitlesEnabled ? '#00d2ff' : 'rgba(255,255,255,0.15)',
                  border: 'none',
                  borderRadius: '16px',
                  width: '42px',
                  height: '22px',
                  position: 'relative',
                  cursor: 'pointer'
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    top: '2px',
                    left: subtitlesEnabled ? '22px' : '2px',
                    width: '18px',
                    height: '18px',
                    borderRadius: '50%',
                    background: '#fff',
                    transition: 'left 0.2s ease'
                  }}
                />
              </button>
            </div>

            {/* Custom SRT File Upload */}
            <div>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.15)',
                  color: '#e5e7eb',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                <Upload size={14} />
                <span>{subFileName ? `Loaded: ${subFileName.slice(0, 18)}...` : 'Upload Custom .SRT / .VTT'}</span>
                <input
                  type="file"
                  accept=".srt,.vtt"
                  onChange={handleSubtitleUpload}
                  style={{ display: 'none' }}
                />
              </label>
            </div>

            {/* Timing Offset Slider */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: '#9ca3af', marginBottom: '4px' }}>
                <span>Sync Offset</span>
                <span style={{ color: '#00d2ff', fontWeight: '700' }}>{subtitleOffset > 0 ? `+${subtitleOffset}` : subtitleOffset}s</span>
              </div>
              <input
                type="range"
                min="-5"
                max="5"
                step="0.5"
                value={subtitleOffset}
                onChange={(e) => setSubtitleOffset(parseFloat(e.target.value))}
                style={{ width: '100%', height: '4px', accentColor: '#00d2ff', cursor: 'pointer' }}
              />
            </div>

            {/* Color & Size Choice */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  onClick={() => setSubColor('yellow')}
                  style={{
                    width: '22px',
                    height: '22px',
                    borderRadius: '50%',
                    background: '#fde047',
                    border: subColor === 'yellow' ? '2px solid #fff' : 'none',
                    cursor: 'pointer'
                  }}
                  title="Hotstar Yellow"
                />
                <button
                  onClick={() => setSubColor('white')}
                  style={{
                    width: '22px',
                    height: '22px',
                    borderRadius: '50%',
                    background: '#ffffff',
                    border: subColor === 'white' ? '2px solid #00d2ff' : 'none',
                    cursor: 'pointer'
                  }}
                  title="Porcelain White"
                />
              </div>

              <div style={{ display: 'flex', gap: '4px' }}>
                {['small', 'medium', 'large'].map((sz) => (
                  <button
                    key={sz}
                    onClick={() => setSubSize(sz)}
                    style={{
                      background: subSize === sz ? 'rgba(0, 210, 255, 0.2)' : 'transparent',
                      border: subSize === sz ? '1px solid rgba(0, 210, 255, 0.4)' : 'none',
                      color: subSize === sz ? '#00d2ff' : '#9ca3af',
                      fontSize: '11px',
                      fontWeight: '600',
                      padding: '2px 8px',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      textTransform: 'capitalize'
                    }}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
