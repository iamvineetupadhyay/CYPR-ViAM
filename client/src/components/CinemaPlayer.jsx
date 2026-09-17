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
import { extractYouTubeId } from '../utils/movieSources';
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
  const isYouTube = mediaState.sourceType === 'youtube' || Boolean(extractYouTubeId(mediaState.url));
  const ytVideoId = isYouTube ? extractYouTubeId(mediaState.url) : null;
  const isHls = !isYouTube && (mediaState.sourceType === 'hls' || mediaState.url?.includes('.m3u8'));
  const isLocalStream = Boolean(mediaState.isLocalSharedStream || mediaState.sourceType === 'local');
  const isEmbed = !isYouTube && !isHls && !isLocalStream && (
    mediaState.sourceType === 'embed' ||
    Boolean(mediaState.url && !mediaState.url.includes('.mp4') && !mediaState.url.includes('.webm') && !mediaState.url.includes('.ogg') && !mediaState.url.startsWith('blob:') && !mediaState.url.includes('/api/stream/video/'))
  );

  // Determine Master Clock Authority (Strictly only emitter if this is genuinely a local stream!)
  const isLocalEmitter = Boolean(
    isLocalStream && (
      mediaState?.localBlobUrl ||
      (mediaState?.senderSocketId && mediaState?.senderSocketId === socket?.id) ||
      (mediaState?.ownerSocketId && mediaState?.ownerSocketId === socket?.id)
    )
  );

  const isSyncMaster = Boolean(
    (mediaState?.syncMasterId && mediaState?.syncMasterId === socket?.id) ||
    isLocalEmitter ||
    (!mediaState?.syncMasterId && mediaState?.senderSocketId === socket?.id)
  );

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
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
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

    const initYouTube = () => {
      if (!active || !ytContainerRef.current) return;
      if (ytPlayerRef.current) {
        try { ytPlayerRef.current.destroy(); } catch (e) {}
        ytPlayerRef.current = null;
      }

      ytContainerRef.current.innerHTML = '<div id="yt-headless-slot" style="width:100%;height:100%;"></div>';

      try {
        ytPlayerRef.current = new window.YT.Player('yt-headless-slot', {
          videoId: ytVideoId,
          playerVars: {
            autoplay: mediaState.isPlaying ? 1 : 0,
            controls: 0,
            modestbranding: 1,
            rel: 0,
            showinfo: 0,
            iv_load_policy: 3,
            disablekb: 1,
            fs: 0,
            start: Math.floor(mediaState.currentTime || 0)
          },
          events: {
            onReady: (event) => {
              if (!active) return;
              event.target.setVolume(Math.min(100, Math.round(volume * 100 * audioBoost)));
              setDuration(event.target.getDuration() || 0);
              if (mediaState.isPlaying) {
                event.target.playVideo();
              }
            },
            onError: (err) => {
              console.warn('[YouTube Headless Error]', err);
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
        console.warn('[YouTube Initialization Exception]:', err);
      }
    };

    if (window.YT && window.YT.Player) {
      initYouTube();
    } else {
      window.onYouTubeIframeAPIReady = initYouTube;
    }

    return () => {
      active = false;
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
      if (hlsRef.current) hlsRef.current.destroy();
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true
      });

      hls.loadSource(mediaState.url);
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
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              hls.startLoad();
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              hls.recoverMediaError();
              break;
            default:
              hls.destroy();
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
  }, [isHls, mediaState.url]);

  // =========================================================================
  // 3. ENGINE: NATIVE HTML5 VIDEO LISTENERS
  // =========================================================================
  useEffect(() => {
    const video = videoRef.current;
    if (!video || isYouTube) return;

    const handleLoadedMetadata = () => {
      setDuration(video.duration || 0);
      setIsConnectingBuffer(false);
      if (mediaState.currentTime) {
        video.currentTime = mediaState.currentTime;
      }
      if (mediaState.isPlaying) {
        video.play().catch((err) => {
          if (err.name === 'NotAllowedError') {
            setAutoplayBlocked(true);
            video.muted = true;
            video.play().catch(() => {});
          }
        });
      }
    };

    const handlePlay = () => {
      if (isBlockedBySync()) return;
      setIsPlaying(true);
      socket?.emit('media-play', { currentTime: video.currentTime || 0 });
    };

    const handlePause = () => {
      if (isBlockedBySync()) return;
      setIsPlaying(false);
      socket?.emit('media-pause', { currentTime: video.currentTime || 0 });
    };

    const handleSeeked = () => {
      if (isBlockedBySync()) return;
      socket?.emit('media-seek', { currentTime: video.currentTime || 0 });
    };

    const handleWaiting = () => {
      setIsStalled(true);
    };

    const handlePlaying = () => {
      setIsStalled(false);
      setAutoplayBlocked(false);
    };

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('seeked', handleSeeked);
    video.addEventListener('waiting', handleWaiting);
    video.addEventListener('playing', handlePlaying);

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('seeked', handleSeeked);
      video.removeEventListener('waiting', handleWaiting);
      video.removeEventListener('playing', handlePlaying);
    };
  }, [isYouTube, socket, mediaState.currentTime, mediaState.isPlaying]);

  // =========================================================================
  // 4. ENGINE: ROOM-WIDE SYNCHRONIZATION VIA SOCKET
  // =========================================================================
  useEffect(() => {
    if (!socket) return;

    const onMediaPlayed = (data) => {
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
        videoRef.current.play().catch((err) => {
          if (err.name === 'NotAllowedError') {
            setAutoplayBlocked(true);
            videoRef.current.muted = true;
            videoRef.current.play().catch(() => {});
          }
        });
      }
    };

    const onMediaPaused = (data) => {
      const t = typeof data?.currentTime === 'number' ? data.currentTime : undefined;
      blockOutgoingSync(1400);
      setIsPlaying(false);
      if (t !== undefined) setCurrentTime(t);

      if (isYouTube && ytPlayerRef.current?.pauseVideo) {
        if (t !== undefined) ytPlayerRef.current.seekTo(t, true);
        ytPlayerRef.current.pauseVideo();
      } else if (videoRef.current) {
        if (t !== undefined && Math.abs((videoRef.current.currentTime || 0) - t) > 0.4) {
          videoRef.current.currentTime = t;
        }
        videoRef.current.pause();
      }
    };

    const onMediaSeeked = (data) => {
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
  }, [socket, isYouTube, isSyncMaster, playbackSpeed]);

  // Periodic heartbeat emitted ONLY by the designated Master Clock
  useEffect(() => {
    if (!isPlaying || !socket || !isSyncMaster) return;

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
  }, [isPlaying, isSyncMaster, isYouTube, socket]);

  // =========================================================================
  // 5. USER CONTROLS & GESTURES
  // =========================================================================
  const togglePlay = () => {
    const nextState = !isPlaying;
    setIsPlaying(nextState);
    setCenterPlaySplash(true);
    setTimeout(() => setCenterPlaySplash(false), 500);

    let t = currentTime;
    if (isYouTube && ytPlayerRef.current) {
      t = ytPlayerRef.current.getCurrentTime() || currentTime;
      if (nextState) {
        ytPlayerRef.current.playVideo();
        socket?.emit('media-play', { currentTime: t });
      } else {
        ytPlayerRef.current.pauseVideo();
        socket?.emit('media-pause', { currentTime: t });
      }
    } else if (videoRef.current) {
      t = videoRef.current.currentTime || currentTime;
      if (nextState) {
        videoRef.current.play().catch(() => {});
        socket?.emit('media-play', { currentTime: t });
      } else {
        videoRef.current.pause();
        socket?.emit('media-pause', { currentTime: t });
      }
    }
  };

  const triggerSkipDelta = (deltaSecs) => {
    let target = currentTime + deltaSecs;
    if (target < 0) target = 0;
    if (duration > 0 && target > duration) target = duration;

    setCurrentTime(target);

    // Trigger visual ripple
    setDoubleTapRipple(deltaSecs < 0 ? 'left' : 'right');
    setTimeout(() => setDoubleTapRipple(null), 700);

    if (isYouTube && ytPlayerRef.current?.seekTo) {
      ytPlayerRef.current.seekTo(target, true);
    } else if (videoRef.current) {
      videoRef.current.currentTime = target;
    }

    socket?.emit('media-seek', { currentTime: target });
  };

  // Screen Click / Double Click Handler (Left double-tap = -10s, Right double-tap = +10s)
  const handleViewportClick = (e) => {
    handleUserActivity();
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

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    if (isYouTube && ytPlayerRef.current) {
      if (next) ytPlayerRef.current.mute();
      else ytPlayerRef.current.unMute();
    } else if (videoRef.current) {
      videoRef.current.muted = next;
    }
  };

  const handleVolumeChange = (e) => {
    const v = parseFloat(e.target.value);
    setVolume(v);
    setIsMuted(v === 0);
    if (isYouTube && ytPlayerRef.current) {
      ytPlayerRef.current.setVolume(Math.min(100, Math.round(v * 100 * audioBoost)));
    } else if (videoRef.current) {
      videoRef.current.volume = v;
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

  const handleScrubSeek = (e) => {
    if (!scrubberTrackRef.current || !duration) return;
    const rect = scrubberTrackRef.current.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetTime = pos * duration;

    setCurrentTime(targetTime);
    if (isYouTube && ytPlayerRef.current?.seekTo) {
      ytPlayerRef.current.seekTo(targetTime, true);
    } else if (videoRef.current) {
      videoRef.current.currentTime = targetTime;
    }
    socket?.emit('media-seek', { currentTime: targetTime });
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

  const activeSrc = (isLocalStream && isLocalEmitter && mediaState.localBlobUrl)
    ? mediaState.localBlobUrl
    : (isHls ? undefined : mediaState.url);

  // Force video reload whenever active source changes
  useEffect(() => {
    if (videoRef.current && activeSrc && !isYouTube && !isEmbed) {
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
        background: '#030712',
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        userSelect: 'none'
      }}
    >
      {/* Ambient Cinematic Backlight */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          opacity: isPlaying ? 0.8 : 0.3,
          background: 'radial-gradient(ellipse at center, rgba(12, 88, 208, 0.25) 0%, rgba(3, 7, 18, 0.95) 75%)',
          transition: 'opacity 0.6s ease'
        }}
      />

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
        {isYouTube ? (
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
            src={mediaState.url}
            style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
            allowFullScreen
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            title="Cinema Player"
          />
        ) : (activeSrc || isHls) ? (
          /* Direct 4K / MP4 / WebM / HLS Native Video */
          <video
            key={activeSrc || mediaState.url || 'cinema-video'}
            ref={videoRef}
            src={activeSrc || undefined}
            playsInline
            controls={false}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              display: 'block'
            }}
            onError={(e) => {
              const err = videoRef.current?.error;
              console.warn('[JioHotstar Video Error]', {
                code: err?.code,
                message: err?.message,
                activeSrc,
                sourceType: mediaState.sourceType,
                url: mediaState.url
              });

              // 1. If multiple servers exist, auto-try next server
              if (mediaState.servers && mediaState.servers.length > 1) {
                const currentIndex = mediaState.servers.findIndex(s => s.url === activeSrc || s.url === mediaState.url);
                const nextServer = mediaState.servers[currentIndex + 1];
                if (nextServer && nextServer.url !== activeSrc) {
                  console.log(`[JioHotstar] Switching to fallback server: ${nextServer.name}`);
                  onMediaChange?.({
                    ...mediaState,
                    url: nextServer.url,
                    sourceType: nextServer.sourceType || (nextServer.url.includes('.m3u8') ? 'hls' : (nextServer.url.includes('.mp4') ? 'direct' : 'embed'))
                  });
                  return;
                }
              }

              // 2. If direct playback of an online URL fails, try universal embed
              if (mediaState.url && !isLocalStream && !isYouTube && !isEmbed) {
                console.log('[JioHotstar] Direct stream unsupported natively, trying universal embed mode');
                onMediaChange?.({
                  ...mediaState,
                  sourceType: 'embed'
                });
              }
            }}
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
        {(isStalled || isConnectingBuffer) && (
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

        {/* Autoplay Audio Unlock Banner */}
        {autoplayBlocked && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setAutoplayBlocked(false);
              if (videoRef.current) {
                videoRef.current.muted = false;
                videoRef.current.play().catch(() => {});
              }
            }}
            style={{
              position: 'absolute',
              top: '20px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 50,
              background: 'linear-gradient(135deg, #00d2ff 0%, #0c58d0 100%)',
              boxShadow: '0 4px 25px rgba(0, 210, 255, 0.55)',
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
            <span>🔊 Tap to Unmute & Sync Sound</span>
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
                onClick={onOpenSourcePicker}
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
                🎬 Select MP4 or 4K Stream
              </button>
              <button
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

      {/* ========================================================================= */}
      {/* 2. JIOHOTSTAR TOP HUD BAR */}
      {/* ========================================================================= */}
      <div
        className="hotstar-top-bar"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 32,
          padding: '18px 24px',
          background: 'linear-gradient(to bottom, rgba(3, 7, 18, 0.95) 0%, rgba(3, 7, 18, 0.6) 60%, transparent 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          opacity: (showControls || !isPlaying) ? 1 : 0,
          transform: (showControls || !isPlaying) ? 'translateY(0)' : 'translateY(-10px)',
          transition: 'opacity 0.3s ease, transform 0.3s ease',
          pointerEvents: (showControls || !isPlaying) ? 'auto' : 'none'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Cluster: Back / Source Picker + Title */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
          <button
            onClick={onOpenSourcePicker}
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.18)',
              borderRadius: '20px',
              padding: '6px 14px',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: '700',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              backdropFilter: 'blur(12px)',
              transition: 'background 0.15s'
            }}
            title="Browse Movie & Stream Library"
          >
            <ChevronLeft size={16} />
            <span>Library</span>
          </button>

          <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  fontSize: '15px',
                  fontWeight: '800',
                  color: '#ffffff',
                  letterSpacing: '-0.2px',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: '320px'
                }}
              >
                {mediaState.title || 'CYPR Cinema'}
              </span>
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: '800',
                  color: '#00d2ff',
                  background: 'rgba(0, 210, 255, 0.15)',
                  border: '1px solid rgba(0, 210, 255, 0.4)',
                  padding: '2px 6px',
                  borderRadius: '6px',
                  letterSpacing: '0.4px'
                }}
              >
                {isYouTube ? 'YOUTUBE 4K' : isHls ? 'HLS LIVE' : '4K ULTRA HD'}
              </span>
            </div>
          </div>
        </div>

        {/* Center/Right Cluster: Live Sync Badge + Audio Boost + Fullscreen */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {/* Live Room Synchronization Badge */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '5px 12px',
              borderRadius: '20px',
              background: isSyncMaster
                ? 'rgba(168, 85, 247, 0.18)'
                : syncStatus === 'gliding'
                ? 'rgba(234, 179, 8, 0.18)'
                : 'rgba(16, 185, 129, 0.18)',
              border: isSyncMaster
                ? '1px solid rgba(168, 85, 247, 0.45)'
                : syncStatus === 'gliding'
                ? '1px solid rgba(234, 179, 8, 0.45)'
                : '1px solid rgba(16, 185, 129, 0.45)',
              backdropFilter: 'blur(12px)',
              fontSize: '11px',
              fontWeight: '700',
              color: isSyncMaster ? '#c084fc' : syncStatus === 'gliding' ? '#fde047' : '#34d399'
            }}
          >
            <span
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                background: isSyncMaster ? '#c084fc' : syncStatus === 'gliding' ? '#fde047' : '#34d399',
                boxShadow: `0 0 8px ${isSyncMaster ? '#c084fc' : syncStatus === 'gliding' ? '#fde047' : '#34d399'}`
              }}
            />
            <span>
              {isSyncMaster
                ? '👑 Room Master'
                : syncStatus === 'gliding'
                ? `🔄 Gliding (${driftSeconds > 0 ? '+' : ''}${driftSeconds}s)`
                : '⚡ Live Synced'}
            </span>
          </div>

          {/* Super Audio Boost Toggle Button */}
          <button
            onClick={handleAudioBoostCycle}
            style={{
              background: audioBoost > 1 ? 'rgba(0, 210, 255, 0.22)' : 'rgba(255, 255, 255, 0.08)',
              border: audioBoost > 1 ? '1px solid rgba(0, 210, 255, 0.6)' : '1px solid rgba(255, 255, 255, 0.15)',
              borderRadius: '20px',
              padding: '5px 12px',
              color: audioBoost > 1 ? '#00d2ff' : '#d1d5db',
              fontSize: '11px',
              fontWeight: '700',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              cursor: 'pointer',
              backdropFilter: 'blur(12px)',
              transition: 'all 0.15s ease'
            }}
            title="Super Audio Boost (Web Audio API Amplification)"
          >
            <Zap size={12} color={audioBoost > 1 ? '#00d2ff' : '#d1d5db'} />
            <span>{Math.round(audioBoost * 100)}% Boost</span>
          </button>

          {/* Fullscreen Button */}
          <button
            onClick={toggleFullscreen}
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.18)',
              borderRadius: '50%',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
              cursor: 'pointer',
              backdropFilter: 'blur(12px)'
            }}
            title={isFullscreen ? 'Exit Fullscreen (F)' : 'Fullscreen (F)'}
          >
            {isFullscreen ? <Minimize size={15} /> : <Maximize size={15} />}
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. JIOHOTSTAR BOTTOM SCRUBBER & CONTROLS HUD */}
      {/* ========================================================================= */}
      <div
        className="hotstar-bottom-bar"
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 32,
          padding: '24px 24px 18px',
          background: 'linear-gradient(to top, rgba(3, 7, 18, 0.98) 0%, rgba(3, 7, 18, 0.75) 60%, transparent 100%)',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          opacity: (showControls || !isPlaying) ? 1 : 0,
          transform: (showControls || !isPlaying) ? 'translateY(0)' : 'translateY(10px)',
          transition: 'opacity 0.3s ease, transform 0.3s ease',
          pointerEvents: (showControls || !isPlaying) ? 'auto' : 'none'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* JioHotstar Multi-Layer Interactive Scrubber Timeline */}
        <div
          ref={scrubberTrackRef}
          className="hotstar-scrubber-wrapper"
          onMouseMove={handleScrubberMouseMove}
          onMouseLeave={handleScrubberMouseLeave}
          onClick={handleScrubSeek}
          style={{
            position: 'relative',
            width: '100%',
            height: '24px',
            display: 'flex',
            alignItems: 'center',
            cursor: 'pointer',
            touchAction: 'none'
          }}
        >
          {/* Hover Time Bubble Tooltip */}
          {hoverTime !== null && (
            <div
              style={{
                position: 'absolute',
                left: `${hoverPosition}%`,
                bottom: '26px',
                transform: 'translateX(-50%)',
                background: 'rgba(3, 7, 18, 0.95)',
                border: '1px solid rgba(0, 210, 255, 0.5)',
                borderRadius: '6px',
                padding: '4px 8px',
                color: '#ffffff',
                fontSize: '11px',
                fontWeight: '700',
                pointerEvents: 'none',
                boxShadow: '0 4px 15px rgba(0, 0, 0, 0.8)',
                whiteSpace: 'nowrap',
                backdropFilter: 'blur(10px)'
              }}
            >
              {formatTime(hoverTime)}
            </div>
          )}

          {/* Layer 1: Background Track */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              height: '4px',
              borderRadius: '3px',
              background: 'rgba(255, 255, 255, 0.2)',
              overflow: 'hidden'
            }}
          >
            {/* Layer 2: Buffered Track */}
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: 0,
                width: `${duration > 0 ? (bufferedEnd / duration) * 100 : 0}%`,
                background: 'rgba(255, 255, 255, 0.45)',
                transition: 'width 0.2s linear'
              }}
            />

            {/* Layer 3: Played Track (JioHotstar Cyan-Blue Gradient) */}
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: 0,
                width: `${duration > 0 ? (currentTime / duration) * 100 : 0}%`,
                background: 'linear-gradient(90deg, #00d2ff 0%, #0c58d0 100%)'
              }}
            />
          </div>

          {/* Layer 4: Glowing Scrubber Thumb Knob */}
          <div
            style={{
              position: 'absolute',
              left: `${duration > 0 ? (currentTime / duration) * 100 : 0}%`,
              transform: 'translateX(-50%)',
              width: '14px',
              height: '14px',
              borderRadius: '50%',
              background: '#00d2ff',
              boxShadow: '0 0 14px #00d2ff, 0 0 4px #ffffff',
              transition: 'transform 0.1s ease',
              pointerEvents: 'none'
            }}
          />
        </div>

        {/* Bottom HUD Controls Row */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          {/* Left Controls Cluster */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            {/* Play / Pause Button */}
            <button
              onClick={togglePlay}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#ffffff',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                transition: 'transform 0.15s ease'
              }}
              onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.15)')}
              onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1.0)')}
              title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            >
              {isPlaying ? <Pause size={24} fill="#ffffff" /> : <Play size={24} fill="#ffffff" style={{ marginLeft: '2px' }} />}
            </button>

            {/* 10s Rewind */}
            <button
              onClick={() => triggerSkipDelta(-10)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#e5e7eb',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative'
              }}
              title="Rewind 10s (Left Arrow)"
            >
              <RotateCcw size={20} />
              <span style={{ position: 'absolute', fontSize: '8px', fontWeight: '800', top: '7px' }}>10</span>
            </button>

            {/* 10s Forward */}
            <button
              onClick={() => triggerSkipDelta(10)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#e5e7eb',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative'
              }}
              title="Forward 10s (Right Arrow)"
            >
              <RotateCw size={20} />
              <span style={{ position: 'absolute', fontSize: '8px', fontWeight: '800', top: '7px' }}>10</span>
            </button>

            {/* Volume Control */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                onClick={toggleMute}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#e5e7eb',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center'
                }}
                title={isMuted ? 'Unmute (M)' : 'Mute (M)'}
              >
                {isMuted || volume === 0 ? <VolumeX size={20} /> : volume < 0.5 ? <Volume1 size={20} /> : <Volume2 size={20} />}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                style={{
                  width: '75px',
                  height: '4px',
                  accentColor: '#00d2ff',
                  cursor: 'pointer'
                }}
              />
            </div>

            {/* Elapsed / Total Duration Time Readout */}
            <button
              onClick={() => setShowRemainingTime(!showRemainingTime)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#9ca3af',
                fontSize: '12px',
                fontWeight: '600',
                cursor: 'pointer',
                padding: '2px 4px',
                fontVariantNumeric: 'tabular-nums'
              }}
              title="Click to toggle remaining time"
            >
              <span style={{ color: '#ffffff' }}>{formatTime(currentTime)}</span>
              {' / '}
              <span>
                {showRemainingTime && duration > 0
                  ? `-${formatTime(Math.max(0, duration - currentTime))}`
                  : formatTime(duration)}
              </span>
            </button>
          </div>

          {/* Right Controls Cluster */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', position: 'relative' }}>
            {/* Playback Speed Switcher */}
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => setIsSpeedMenuOpen(!isSpeedMenuOpen)}
                style={{
                  background: playbackSpeed !== 1 ? 'rgba(0, 210, 255, 0.18)' : 'transparent',
                  border: playbackSpeed !== 1 ? '1px solid rgba(0, 210, 255, 0.4)' : '1px solid rgba(255, 255, 255, 0.15)',
                  borderRadius: '6px',
                  padding: '4px 8px',
                  color: playbackSpeed !== 1 ? '#00d2ff' : '#e5e7eb',
                  fontSize: '11.5px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
                title="Playback Speed"
              >
                {playbackSpeed}x
              </button>

              {isSpeedMenuOpen && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: '36px',
                    right: 0,
                    background: 'rgba(9, 11, 19, 0.96)',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    borderRadius: '10px',
                    padding: '6px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    backdropFilter: 'blur(20px)',
                    zIndex: 60,
                    boxShadow: '0 10px 30px rgba(0, 0, 0, 0.8)'
                  }}
                >
                  {[0.5, 0.75, 1, 1.25, 1.5, 2].map((s) => (
                    <button
                      key={s}
                      onClick={() => handleSpeedChange(s)}
                      style={{
                        background: playbackSpeed === s ? 'rgba(0, 210, 255, 0.2)' : 'transparent',
                        border: 'none',
                        color: playbackSpeed === s ? '#00d2ff' : '#e5e7eb',
                        fontSize: '12px',
                        fontWeight: '600',
                        padding: '6px 14px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        textAlign: 'left'
                      }}
                    >
                      {s}x {playbackSpeed === s && '✓'}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Subtitles / CC Toggle */}
            <button
              onClick={() => setIsSubtitleDrawerOpen(!isSubtitleDrawerOpen)}
              style={{
                background: subtitlesEnabled ? 'rgba(0, 210, 255, 0.18)' : 'transparent',
                border: subtitlesEnabled ? '1px solid rgba(0, 210, 255, 0.4)' : 'none',
                borderRadius: '6px',
                padding: '4px',
                color: subtitlesEnabled ? '#00d2ff' : '#e5e7eb',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center'
              }}
              title="Subtitles & Audio Settings"
            >
              <Subtitles size={19} />
            </button>

            {/* Picture in Picture */}
            <button
              onClick={togglePiP}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#e5e7eb',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center'
              }}
              title="Picture-in-Picture (PiP)"
            >
              <PictureInPicture2 size={19} />
            </button>

            {/* Fullscreen Button */}
            <button
              onClick={toggleFullscreen}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#ffffff',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center'
              }}
              title={isFullscreen ? 'Exit Fullscreen (F)' : 'Fullscreen (F)'}
            >
              {isFullscreen ? <Minimize size={20} /> : <Maximize size={20} />}
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 4. SUBTITLES & AUDIO DRAWER MODAL */}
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
