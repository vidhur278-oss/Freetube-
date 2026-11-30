import React, { useRef, useState, useEffect, useMemo, useCallback } from 'react';
import {
  PlayIcon,
  PauseIcon,
  SkipBack10Icon,
  SkipForward10Icon,
  VolumeOnIcon,
  VolumeMutedIcon,
  FullscreenEnterIcon,
  FullscreenExitIcon,
  PipIcon,
  SettingsIcon,
  CaptionsIcon,
  RepeatIcon,
  MinimizeChevronIcon,
  CommentsIcon,
  ThumbsUpIcon,
  ThumbsDownIcon,
  ShareIcon,
  CheckIcon,
  DownloadIcon,
  SponsorBoltIcon,
  ShieldIcon,
  ExternalLinkIcon,
  StreamGlobeIcon,
  LayersIcon,
  CloseIcon,
  FastForwardIcon,
  ChaptersListIcon,
  SeriesFilmIcon,
  ChevronLeftIcon,
  QueueAddIcon,
  PlaylistsIcon,
  HeadphonesIcon,
  SpinnerIcon,
  TrashIcon,
} from './AppIcons';
import {
  Video,
  PlaybackSettings,
  SponsorBlockSegment,
  RYDData,
  SeriesEpisodeData,
  ThemeMode,
  FreeTubePreferences,
  Comment,
} from '../types';
import { apiFetch } from '../services/api';

// Singleton loader for official YouTube IFrame Player API
let ytApiPromise: Promise<any> | null = null;
function loadYouTubeIframeAPI(): Promise<any> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if ((window as any).YT && (window as any).YT.Player) {
    return Promise.resolve((window as any).YT);
  }
  if (!ytApiPromise) {
    ytApiPromise = new Promise((resolve) => {
      const prevReady = (window as any).onYouTubeIframeAPIReady;
      (window as any).onYouTubeIframeAPIReady = () => {
        if (typeof prevReady === 'function') prevReady();
        resolve((window as any).YT);
      };
      if (!document.getElementById('youtube-iframe-api-script')) {
        const tag = document.createElement('script');
        tag.id = 'youtube-iframe-api-script';
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.async = true;
        document.head.appendChild(tag);
      }
      // Poll safeguard in case script was already loaded
      const checkInterval = setInterval(() => {
        if ((window as any).YT && (window as any).YT.Player) {
          clearInterval(checkInterval);
          resolve((window as any).YT);
        }
      }, 250);
      setTimeout(() => clearInterval(checkInterval), 12000);
    });
  }
  return ytApiPromise;
}

interface VideoChapter {
  timeSeconds: number;
  timeDisplay: string;
  title: string;
}

function parseChaptersFromDescription(desc: string): VideoChapter[] {
  if (!desc) return [];
  const lines = desc.split('\n');
  const list: VideoChapter[] = [];
  const regex = /(?:^|\s)(\d{1,2}:\d{2}(?::\d{2})?)\s+(?:[-–—]\s*)?([^\n\r]+)/;

  for (const line of lines) {
    const match = line.match(regex);
    if (match) {
      const timeStr = match[1];
      const title = match[2].trim().slice(0, 45);
      const parts = timeStr.split(':').map((p) => parseInt(p, 10) || 0);
      let seconds = 0;
      if (parts.length === 3) seconds = parts[0] * 3600 + parts[1] * 60 + parts[2];
      else if (parts.length === 2) seconds = parts[0] * 60 + parts[1];
      list.push({ timeSeconds: seconds, timeDisplay: timeStr, title });
    }
  }
  return list.sort((a, b) => a.timeSeconds - b.timeSeconds);
}

function renderTextWithClickableTimestamps(text: string, onSeek: (secs: number) => void) {
  const timestampRegex = /(\b\d{1,2}:\d{2}(?::\d{2})?\b)/g;
  const parts = text.split(timestampRegex);

  return parts.map((part, i) => {
    if (part.match(/^\d{1,2}:\d{2}(?::\d{2})?$/)) {
      const segs = part.split(':').map((p) => parseInt(p, 10) || 0);
      let secs = 0;
      if (segs.length === 3) secs = segs[0] * 3600 + segs[1] * 60 + segs[2];
      else if (segs.length === 2) secs = segs[0] * 60 + segs[1];
      return (
        <button
          key={i}
          onClick={(e) => {
            e.stopPropagation();
            onSeek(secs);
          }}
          className="text-sky-400 hover:text-sky-300 font-mono font-bold px-1.5 py-0.5 rounded-md bg-sky-500/15 hover:bg-sky-500/25 transition-colors inline-flex items-center gap-0.5 cursor-pointer mx-0.5"
          title={`Jump to ${part}`}
        >
          {part}
        </button>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function formatTime(secs: number) {
  if (!Number.isFinite(secs) || secs < 0) return '0:00';
  const minutes = Math.floor(secs / 60);
  const seconds = Math.floor(secs % 60);
  const hours = Math.floor(minutes / 60);
  if (hours > 0) {
    return `${hours}:${(minutes % 60).toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

function formatCompactMetric(num: number): string {
  if (!Number.isFinite(num) || num <= 0) return '0';
  if (num >= 1_000_000_000) {
    const val = num / 1_000_000_000;
    return `${val >= 10 ? Math.round(val) : val.toFixed(1).replace(/\.0$/, '')}B`;
  }
  if (num >= 1_000_000) {
    const val = num / 1_000_000;
    return `${val >= 10 ? Math.round(val) : val.toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (num >= 1_000) {
    const val = num / 1_000;
    return `${val >= 10 ? Math.round(val) : val.toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(Math.round(num));
}

function formatPublishDateParts(rawDate: string, fallbackRelative: string): { primary: string; secondary: string; full: string } {
  const trimmed = (rawDate || '').trim();
  if (trimmed) {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      const day = parsed.getDate();
      const month = parsed.toLocaleString('en-US', { month: 'short' });
      const year = String(parsed.getFullYear());
      return { primary: `${day} ${month}`, secondary: year, full: `${day} ${month} ${year}` };
    }
    const commaParts = trimmed.split(',').map((s) => s.trim());
    if (commaParts.length === 2) {
      return { primary: commaParts[0], secondary: commaParts[1], full: trimmed };
    }
    return { primary: trimmed, secondary: 'Uploaded', full: trimmed };
  }
  const rel = (fallbackRelative || '').trim() || 'Recent';
  return { primary: rel, secondary: 'Uploaded', full: rel };
}

function renderFormattedDescription(text: string, onSeek: (secs: number) => void) {
  const tokenRegex = /(\b\d{1,2}:\d{2}(?::\d{2})?\b|#[a-zA-Z0-9_]+)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, i) => {
    if (/^\d{1,2}:\d{2}(?::\d{2})?$/.test(part)) {
      const segs = part.split(':').map((p) => parseInt(p, 10) || 0);
      const secs = segs.length === 3 ? segs[0] * 3600 + segs[1] * 60 + segs[2] : segs[0] * 60 + segs[1];
      return (
        <button
          key={i}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSeek(secs);
          }}
          className="text-sky-400 hover:text-sky-300 font-mono font-semibold px-1 py-0.5 rounded bg-sky-500/15 hover:bg-sky-500/25 mx-0.5"
        >
          {part}
        </button>
      );
    }
    if (/^#[a-zA-Z0-9_]+$/.test(part)) {
      return (
        <span key={i} className="text-sky-400 font-medium">
          {part}
        </span>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

interface VideoPlayerProps {
  video: Video;
  onClose?: () => void;
  onMinimize?: () => void;
  onToggleFavorite?: (id: string) => void;
  onToggleLike?: (video: Video) => void;
  isLiked?: boolean;
  onToggleWatchLater?: (video: Video) => void;
  inWatchLater?: boolean;
  onToggleSubscribe?: (channelId: string) => void;
  isSubscribed?: boolean;
  onSelectRelatedVideo?: (video: Video) => void;
  relatedVideos: Video[];
  isMini?: boolean;
  onRestoreFromMini?: () => void;
  onOpenChannel?: (channelId: string, channelTitle: string, channelAvatar?: string) => void;
  onUpdateProgress?: (videoId: string, progress: number) => void;
  onOpenDownload?: (video: Video) => void;
  onOpenPlaylistPicker?: (video: Video) => void;
  playQueue?: Video[];
  onPlayNextInQueue?: () => void;
  onRemoveFromQueue?: (videoId: string) => void;
  onClearQueue?: () => void;
  onAddToQueue?: (video: Video) => void;
  hideComments?: boolean;
  hideRelated?: boolean;
  hideDislikes?: boolean;
  hideViews?: boolean;
  theme?: ThemeMode;
  preferences?: FreeTubePreferences;
  isIncognito?: boolean;
  // Live Quick Settings Controls Sync
  externalVolume?: number;
  ambientGlow?: boolean;
  loopVideo?: boolean;
  audioOnly?: boolean;
  onToggleAudioOnly?: () => void;
  onPlayingStateChange?: (playing: boolean) => void;
  playerCommand?: { type: 'toggle' | 'pause' | 'play'; seq: number } | null;
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  video,
  onClose,
  onMinimize,
  onToggleFavorite,
  onToggleLike,
  isLiked: propIsLiked,
  onToggleWatchLater,
  inWatchLater: propInWatchLater,
  onToggleSubscribe,
  isSubscribed = false,
  onSelectRelatedVideo,
  relatedVideos,
  isMini = false,
  onRestoreFromMini,
  onOpenChannel,
  onUpdateProgress,
  onOpenDownload,
  onOpenPlaylistPicker,
  playQueue = [],
  onPlayNextInQueue,
  onRemoveFromQueue,
  onClearQueue,
  onAddToQueue,
  hideComments = false,
  hideRelated = false,
  hideDislikes = false,
  hideViews = false,
  theme = 'dark',
  preferences,
  isIncognito = false,
  externalVolume = 0.85,
  ambientGlow = true,
  loopVideo = false,
  audioOnly = false,
  onToggleAudioOnly,
  onPlayingStateChange,
  playerCommand,
}) => {
  const isLight = theme === 'light';
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const ytContainerRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<any>(null);
  const ytReadyRef = useRef<boolean>(false);
  const skippedSegmentsRef = useRef<Set<string>>(new Set());

  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const touchDeltaYRef = useRef<number>(0);

  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(
    video.watchedProgress ? (video.durationSeconds || 0) * (video.watchedProgress / 100) : 0
  );
  const [duration, setDuration] = useState<number>(video.durationSeconds || 100);
  const [volume, setVolume] = useState<number>(externalVolume);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showControls, setShowControls] = useState<boolean>(true);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [showComments, setShowComments] = useState<boolean>(false);
  const [showDescription, setShowDescription] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [likeCount, setLikeCount] = useState<number | null>(video.likes > 0 ? video.likes : null);
  const [isLiked, setIsLiked] = useState<boolean>(Boolean(propIsLiked ?? video.isFavorite));
  const [dislikeCount, setDislikeCount] = useState<number | null>(null);
  const [rydUnavailable, setRydUnavailable] = useState<boolean>(false);
  const [isDisliked, setIsDisliked] = useState<boolean>(false);

  const [sponsorSegments, setSponsorSegments] = useState<SponsorBlockSegment[]>([]);
  const [sponsorNotice, setSponsorNotice] = useState<string | null>(null);

  const [commentInput, setCommentInput] = useState<string>('');
  const [commentsList, setCommentsList] = useState<Comment[]>(video.comments || []);
  const [isLoadingComments, setIsLoadingComments] = useState<boolean>(false);

  const [dragTranslateY, setDragTranslateY] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const isDraggingRef = useRef<boolean>(false);
  const [swipeUpHint, setSwipeUpHint] = useState(false);
  const [swipeDownHint, setSwipeDownHint] = useState(false);

  // Stream engine preference
  const [streamSource, setStreamSource] = useState<'youtube' | 'invidious' | 'piped'>(
    preferences?.streamEngine || 'youtube'
  );
  const [showStreamAlert, setShowStreamAlert] = useState<boolean>(false);

  const isYouTube =
    !video.videoUrl ||
    video.videoUrl.includes('youtube.com') ||
    video.videoUrl.includes('youtu.be') ||
    (Boolean(video.id) && !video.videoUrl?.endsWith('.mp4'));

  const [playbackSettings, setPlaybackSettings] = useState<PlaybackSettings>({
    quality: (preferences?.defaultQuality as any) || '1080p',
    speed: 1,
    captions: false,
    loop: loopVideo,
    autoplay: preferences?.autoPlayNext ?? true,
    audioOnly,
  });

  // Series & Next Episode state
  const [seriesData, setSeriesData] = useState<SeriesEpisodeData | null>(null);
  const [autoplayCountdown, setAutoplayCountdown] = useState<number | null>(null);
  const [showEpisodesModal, setShowEpisodesModal] = useState<boolean>(false);

  // Enriched live stream metadata (real subscriber count, full description, publish date, real Up Next related videos)
  const [liveSubscriberCount, setLiveSubscriberCount] = useState<string>('');
  const [liveDescription, setLiveDescription] = useState<string>('');
  const [livePublishDate, setLivePublishDate] = useState<string>('');
  const [liveViews, setLiveViews] = useState<number>(video.views || 0);
  const [fetchedRelatedVideos, setFetchedRelatedVideos] = useState<Video[]>([]);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState<boolean>(false);

  // Keep latest callbacks in refs for YT event handlers
  const loopRef = useRef(loopVideo);
  const queueRef = useRef(playQueue);
  const seriesRef = useRef(seriesData);
  const autoPlayNextRef = useRef(preferences?.autoPlayNext ?? true);
  const onPlayNextInQueueRef = useRef(onPlayNextInQueue);
  const onSelectRelatedRef = useRef(onSelectRelatedVideo);

  useEffect(() => { loopRef.current = loopVideo || playbackSettings.loop; }, [loopVideo, playbackSettings.loop]);
  useEffect(() => { queueRef.current = playQueue; }, [playQueue]);
  useEffect(() => { seriesRef.current = seriesData; }, [seriesData]);
  useEffect(() => { autoPlayNextRef.current = preferences?.autoPlayNext ?? true; }, [preferences?.autoPlayNext]);
  useEffect(() => { onPlayNextInQueueRef.current = onPlayNextInQueue; }, [onPlayNextInQueue]);
  useEffect(() => { onSelectRelatedRef.current = onSelectRelatedVideo; }, [onSelectRelatedVideo]);

  // Sync external playback state props
  useEffect(() => {
    setVolume(externalVolume);
    if (videoRef.current) {
      videoRef.current.volume = externalVolume;
    }
    if (ytPlayerRef.current && ytReadyRef.current) {
      try {
        ytPlayerRef.current.setVolume(Math.round(externalVolume * 100));
        if (externalVolume === 0) ytPlayerRef.current.mute();
        else ytPlayerRef.current.unMute();
      } catch {}
    }
  }, [externalVolume]);

  useEffect(() => {
    setPlaybackSettings((prev) => ({
      ...prev,
      loop: loopVideo,
      audioOnly,
      quality: (preferences?.defaultQuality as any) || prev.quality,
      autoplay: preferences?.autoPlayNext ?? true,
    }));
  }, [loopVideo, audioOnly, preferences?.defaultQuality, preferences?.autoPlayNext]);

  useEffect(() => {
    onPlayingStateChange?.(isPlaying);
  }, [isPlaying, onPlayingStateChange]);

  // Respond to external stream engine preference when switching videos
  useEffect(() => {
    setStreamSource(preferences?.streamEngine || 'youtube');
    skippedSegmentsRef.current.clear();
  }, [video.id, preferences?.streamEngine]);

  // Fetch Return YouTube Dislike (RYD) data — honest display on unavailable
  useEffect(() => {
    let isCancelled = false;
    setDislikeCount(null);
    setRydUnavailable(false);
    setLikeCount(video.likes > 0 ? video.likes : null);

    async function fetchRYD() {
      try {
        const res = await apiFetch(`/api/ryd/${encodeURIComponent(video.id)}`);
        if (res.ok) {
          const data: RYDData = await res.json();
          if (!isCancelled) {
            if (data.unavailable) {
              setRydUnavailable(true);
            } else {
              if (typeof data.dislikes === 'number') setDislikeCount(data.dislikes);
              if (typeof data.likes === 'number' && data.likes > 0) setLikeCount(data.likes);
            }
          }
        }
      } catch {
        if (!isCancelled) setRydUnavailable(true);
      }
    }
    fetchRYD();
    return () => { isCancelled = true; };
  }, [video.id, video.likes]);

  // Fetch real YouTube comments from /api/comments/:videoId
  useEffect(() => {
    let isCancelled = false;
    setCommentsList(video.comments || []);
    if (hideComments) return;

    async function fetchComments() {
      setIsLoadingComments(true);
      try {
        const res = await apiFetch(`/api/comments/${encodeURIComponent(video.id)}`);
        if (res.ok) {
          const data = await res.json();
          if (!isCancelled && Array.isArray(data.comments)) {
            setCommentsList(data.comments);
          }
        }
      } catch {
        // Keep empty list quietly
      } finally {
        if (!isCancelled) setIsLoadingComments(false);
      }
    }
    fetchComments();
    return () => { isCancelled = true; };
  }, [video.id, hideComments]);

  // Fetch SponsorBlock segments
  useEffect(() => {
    let isCancelled = false;
    setSponsorSegments([]);
    setSponsorNotice(null);
    if (preferences && preferences.sponsorBlockEnabled === false) return;

    async function fetchSponsorBlock() {
      try {
        const res = await apiFetch(`/api/sponsorblock/${encodeURIComponent(video.id)}`);
        if (res.ok) {
          const data = await res.json();
          if (!isCancelled && Array.isArray(data.segments) && data.segments.length > 0) {
            setSponsorSegments(data.segments);
          }
        }
      } catch {}
    }
    fetchSponsorBlock();
    return () => { isCancelled = true; };
  }, [video.id, preferences?.sponsorBlockEnabled]);

  // Auto-fetch series episodes
  useEffect(() => {
    let isCancelled = false;
    setSeriesData(null);
    setAutoplayCountdown(null);
    async function fetchSeriesEpisodes() {
      try {
        const res = await apiFetch('/api/series-episodes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            videoId: video.id,
            title: video.title,
            channelTitle: video.channelTitle,
            channelId: video.channelId,
          }),
        });
        if (res.ok) {
          const data: SeriesEpisodeData = await res.json();
          if (!isCancelled) setSeriesData(data);
        }
      } catch {}
    }
    fetchSeriesEpisodes();
    return () => { isCancelled = true; };
  }, [video.id, video.title, video.channelTitle, video.channelId]);

  // Fetch enriched metadata & genuine YouTube related videos from /api/stream-info/:videoId
  useEffect(() => {
    let isCancelled = false;
    setLiveSubscriberCount('');
    setLiveDescription('');
    setLivePublishDate('');
    setLiveViews(video.views || 0);
    setFetchedRelatedVideos([]);
    setShowDescription(false);
    setIsDescriptionExpanded(false);

    if (!isYouTube || !video.id) return;

    async function fetchEnrichedMeta() {
      try {
        const res = await apiFetch(`/api/stream-info/${encodeURIComponent(video.id)}`);
        if (!res.ok || isCancelled) return;
        const data = await res.json();
        if (isCancelled) return;
        if (data.subscriberCount && data.subscriberCount !== 'Subscribers') {
          setLiveSubscriberCount(String(data.subscriberCount));
        }
        if (data.description) {
          setLiveDescription(String(data.description));
        }
        if (data.publishDate) {
          setLivePublishDate(String(data.publishDate));
        }
        if (typeof data.views === 'number' && data.views > 0) {
          setLiveViews(data.views);
        }
        if (typeof data.likes === 'number' && data.likes > 0) {
          setLikeCount((prev) => (prev !== null && prev > 0 ? prev : data.likes));
        }
        if (Array.isArray(data.relatedVideos) && data.relatedVideos.length > 0) {
          setFetchedRelatedVideos(data.relatedVideos);
        }
      } catch {}
    }
    fetchEnrichedMeta();
    return () => { isCancelled = true; };
  }, [video.id, video.views, isYouTube]);

  // Handle video end (Loop -> Play Queue -> Series Next Episode)
  const handleMediaEnded = useCallback(() => {
    if (loopRef.current) {
      if (ytPlayerRef.current && ytReadyRef.current) {
        try {
          ytPlayerRef.current.seekTo(0, true);
          ytPlayerRef.current.playVideo();
          return;
        } catch {}
      }
      if (videoRef.current) {
        videoRef.current.currentTime = 0;
        videoRef.current.play().catch(() => {});
        return;
      }
    }

    if (queueRef.current.length > 0 && onPlayNextInQueueRef.current) {
      onPlayNextInQueueRef.current();
      return;
    }

    if (autoPlayNextRef.current && seriesRef.current?.nextEpisode) {
      setAutoplayCountdown(4);
    } else {
      setIsPlaying(false);
    }
  }, []);

  // Mount & manage official YouTube IFrame Player API when streamSource === 'youtube'
  useEffect(() => {
    if (!isYouTube || streamSource !== 'youtube') {
      if (ytPlayerRef.current) {
        try { ytPlayerRef.current.destroy(); } catch {}
        ytPlayerRef.current = null;
        ytReadyRef.current = false;
      }
      return;
    }

    let cancelled = false;
    const startSec =
      video.watchedProgress && video.watchedProgress > 5 && video.watchedProgress < 92 && video.durationSeconds
        ? Math.floor((video.durationSeconds * video.watchedProgress) / 100)
        : 0;

    async function initYTPlayer() {
      const YT = await loadYouTubeIframeAPI();
      if (cancelled || !YT || !ytContainerRef.current) return;

      // Destroy previous player instance cleanly
      if (ytPlayerRef.current) {
        try { ytPlayerRef.current.destroy(); } catch {}
        ytPlayerRef.current = null;
        ytReadyRef.current = false;
      }

      // Create fresh mount node inside container so React reconciler isn't disrupted by YT replacing the div with iframe
      ytContainerRef.current.innerHTML = '';
      const mountEl = document.createElement('div');
      mountEl.className = 'w-full h-full';
      ytContainerRef.current.appendChild(mountEl);

      const syncHistoryWithYouTube = !isIncognito && preferences?.syncYouTubeHistory !== false;
      ytPlayerRef.current = new YT.Player(mountEl, {
        host: syncHistoryWithYouTube ? 'https://www.youtube.com' : 'https://www.youtube-nocookie.com',
        videoId: video.id,
        width: '100%',
        height: '100%',
        playerVars: {
          autoplay: 1,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          enablejsapi: 1,
          start: startSec > 0 ? startSec : undefined,
          origin: typeof window !== 'undefined' ? window.location.origin : undefined,
        },
        events: {
          onReady: (ev: any) => {
            if (cancelled) return;
            ytReadyRef.current = true;
            try {
              ev.target.setVolume(Math.round(volume * 100));
              const dur = ev.target.getDuration?.();
              if (dur && dur > 0) setDuration(dur);
              ev.target.playVideo?.();
            } catch {}
          },
          onStateChange: (ev: any) => {
            if (cancelled) return;
            const state = ev.data;
            if (state === 1) {
              setIsPlaying(true);
            } else if (state === 2) {
              setIsPlaying(false);
            } else if (state === 0) {
              handleMediaEnded();
            }
          },
          onError: () => {
            if (!cancelled) {
              setShowStreamAlert(true);
            }
          },
        },
      });
    }

    initYTPlayer();

    return () => {
      cancelled = true;
      if (ytPlayerRef.current) {
        try { ytPlayerRef.current.destroy(); } catch {}
        ytPlayerRef.current = null;
        ytReadyRef.current = false;
      }
    };
  }, [video.id, isYouTube, streamSource, handleMediaEnded, isIncognito, preferences?.syncYouTubeHistory]);

  // 1-second real telemetry & SponsorBlock auto-skip poller for YouTube IFrame API
  useEffect(() => {
    if (!isYouTube || streamSource !== 'youtube') return;

    const interval = setInterval(() => {
      const player = ytPlayerRef.current;
      if (!player || !ytReadyRef.current) return;

      try {
        const curr = typeof player.getCurrentTime === 'function' ? player.getCurrentTime() : 0;
        const dur = typeof player.getDuration === 'function' ? player.getDuration() : video.durationSeconds || 0;

        if (Number.isFinite(curr) && curr >= 0) {
          setCurrentTime(curr);
        }
        if (Number.isFinite(dur) && dur > 0) {
          setDuration(dur);
          if (onUpdateProgress) {
            const pct = Math.min(100, Math.round((curr / dur) * 100));
            onUpdateProgress(video.id, pct);
          }
        }

        // Real SponsorBlock auto-skipping!
        const sbEnabled = preferences?.sponsorBlockEnabled ?? true;
        if (sbEnabled && sponsorSegments.length > 0 && Number.isFinite(curr)) {
          const cats = preferences?.sponsorCategories;
          for (const seg of sponsorSegments) {
            const catAllowed = !cats || (cats as any)[seg.category] !== false;
            if (!catAllowed || !Array.isArray(seg.segment)) continue;
            const [segStart, segEnd] = seg.segment;
            const segKey = seg.UUID || `${seg.category}-${segStart}-${segEnd}`;
            if (curr >= segStart && curr < segEnd - 0.5 && !skippedSegmentsRef.current.has(segKey)) {
              skippedSegmentsRef.current.add(segKey);
              player.seekTo(segEnd, true);
              setSponsorNotice(
                `Skipped ${seg.category} segment (${formatTime(segStart)} → ${formatTime(segEnd)})`
              );
              setTimeout(() => setSponsorNotice(null), 4000);
              break;
            }
          }
        }
      } catch {}
    }, 1000);

    return () => clearInterval(interval);
  }, [
    isYouTube,
    streamSource,
    video.id,
    video.durationSeconds,
    sponsorSegments,
    preferences?.sponsorBlockEnabled,
    preferences?.sponsorCategories,
    onUpdateProgress,
  ]);

  // Execute external play/pause commands from Quick Settings or Sleep Timer
  useEffect(() => {
    if (!playerCommand) return;
    const { type } = playerCommand;

    const doPlay = () => {
      if (ytPlayerRef.current && ytReadyRef.current) {
        try { ytPlayerRef.current.playVideo(); } catch {}
      } else if (videoRef.current) {
        videoRef.current.play().catch(() => {});
      }
      setIsPlaying(true);
    };

    const doPause = () => {
      if (ytPlayerRef.current && ytReadyRef.current) {
        try { ytPlayerRef.current.pauseVideo(); } catch {}
      } else if (videoRef.current) {
        videoRef.current.pause();
      }
      setIsPlaying(false);
    };

    if (type === 'play') doPlay();
    else if (type === 'pause') doPause();
    else if (type === 'toggle') {
      if (isPlaying) doPause();
      else doPlay();
    }
  }, [playerCommand]);

  // Autoplay countdown timer
  useEffect(() => {
    if (autoplayCountdown === null) return;
    if (autoplayCountdown <= 0) {
      if (seriesData?.nextEpisode) {
        onSelectRelatedVideo?.(seriesData.nextEpisode);
      }
      setAutoplayCountdown(null);
      return;
    }
    const timer = setTimeout(() => {
      setAutoplayCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [autoplayCountdown, seriesData, onSelectRelatedVideo]);

  const resolvedDescription = liveDescription || video.description || '';
  const rawSubLabel = liveSubscriberCount || video.subscriberCount || '';
  const resolvedSubscriberCount =
    rawSubLabel && rawSubLabel.trim().toLowerCase() !== 'subscribers' ? rawSubLabel.trim() : '';
  const resolvedViews = liveViews > 0 ? liveViews : video.views;

  const resolvedRelatedVideos = useMemo(() => {
    if (fetchedRelatedVideos.length > 0) {
      return fetchedRelatedVideos.filter((v) => v && v.id !== video.id).slice(0, 10);
    }
    // Smart local fallback: match same channel or category/title keywords instead of arbitrary array order
    const titleWords = new Set(
      (video.title || '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 3)
    );
    return [...relatedVideos]
      .filter((v) => v && v.id !== video.id)
      .sort((a, b) => {
        let sa = 0;
        let sb = 0;
        if (a.channelId === video.channelId || a.channelTitle === video.channelTitle) sa += 10;
        if (b.channelId === video.channelId || b.channelTitle === video.channelTitle) sb += 10;
        if (a.category && a.category === video.category) sa += 4;
        if (b.category && b.category === video.category) sb += 4;
        for (const w of titleWords) {
          if (a.title?.toLowerCase().includes(w)) sa += 2;
          if (b.title?.toLowerCase().includes(w)) sb += 2;
        }
        return sb - sa;
      })
      .slice(0, 10);
  }, [fetchedRelatedVideos, relatedVideos, video.id, video.channelId, video.channelTitle, video.category, video.title]);

  const parsedChapters = useMemo(
    () => parseChaptersFromDescription(resolvedDescription),
    [resolvedDescription]
  );

  const handleSeekToSeconds = (seconds: number) => {
    const clamped = Math.max(0, Math.min(duration || 36000, seconds));
    setCurrentTime(clamped);
    if (ytPlayerRef.current && ytReadyRef.current) {
      try {
        ytPlayerRef.current.seekTo(clamped, true);
        ytPlayerRef.current.playVideo();
        setIsPlaying(true);
        return;
      } catch {}
    }
    if (videoRef.current) {
      videoRef.current.currentTime = clamped;
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
      return;
    }
    const frame = document.getElementById('freetube-proxy-stream-frame') as HTMLIFrameElement;
    if (frame && isYouTube) {
      const base = getProxyEmbedUrl(Math.floor(clamped));
      frame.src = base;
    }
  };

  // Sync like/metadata when video prop changes
  useEffect(() => {
    setIsPlaying(true);
    setCurrentTime(video.watchedProgress ? (video.durationSeconds || 0) * (video.watchedProgress / 100) : 0);
    setDuration(video.durationSeconds || 100);
    setIsLiked(Boolean(propIsLiked ?? video.isFavorite));
    setIsDisliked(false);
    setShowDescription(false);
    setShowComments(false);

    if (videoRef.current) {
      videoRef.current.currentTime = video.watchedProgress ? (video.durationSeconds || 0) * (video.watchedProgress / 100) : 0;
      videoRef.current.play().catch(() => setIsPlaying(false));
    }
  }, [video.id, propIsLiked, video.isFavorite]);

  // Fullscreen change listeners
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = Boolean(
        document.fullscreenElement ||
          (document as any).webkitFullscreenElement ||
          (document as any).mozFullScreenElement ||
          (document as any).msFullscreenElement
      );
      setIsFullscreen(isCurrentlyFullscreen);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, []);

  const handleUserActivity = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    if (isPlaying) {
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
        setShowSettingsModal(false);
      }, 3500);
    }
  };

  const togglePlay = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (ytPlayerRef.current && ytReadyRef.current) {
      try {
        if (isPlaying) {
          ytPlayerRef.current.pauseVideo();
          setIsPlaying(false);
        } else {
          ytPlayerRef.current.playVideo();
          setIsPlaying(true);
        }
        return;
      } catch {}
    }
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
        setIsPlaying(false);
        setShowControls(true);
      } else {
        videoRef.current.play().catch(() => {});
        setIsPlaying(true);
        handleUserActivity();
      }
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      const curr = videoRef.current.currentTime;
      const dur = videoRef.current.duration || video.durationSeconds || 100;
      setCurrentTime(curr);
      if (videoRef.current.duration && !isNaN(videoRef.current.duration)) {
        setDuration(videoRef.current.duration);
      }
      if (dur > 0 && onUpdateProgress) {
        const pct = Math.min(100, Math.round((curr / dur) * 100));
        onUpdateProgress(video.id, pct);
      }
      // SponsorBlock for native HTML5 video
      if ((preferences?.sponsorBlockEnabled ?? true) && sponsorSegments.length > 0) {
        const cats = preferences?.sponsorCategories;
        for (const seg of sponsorSegments) {
          if (cats && (cats as any)[seg.category] === false) continue;
          const [segStart, segEnd] = seg.segment;
          const segKey = seg.UUID || `${seg.category}-${segStart}-${segEnd}`;
          if (curr >= segStart && curr < segEnd - 0.5 && !skippedSegmentsRef.current.has(segKey)) {
            skippedSegmentsRef.current.add(segKey);
            videoRef.current.currentTime = segEnd;
            setSponsorNotice(`Skipped ${seg.category} segment (${formatTime(segStart)} → ${formatTime(segEnd)})`);
            setTimeout(() => setSponsorNotice(null), 4000);
            break;
          }
        }
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    handleSeekToSeconds(newTime);
  };

  const skipTime = (seconds: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    handleSeekToSeconds(currentTime + seconds);
    handleUserActivity();
  };

  const toggleMute = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (videoRef.current) videoRef.current.muted = nextMuted;
    if (ytPlayerRef.current && ytReadyRef.current) {
      try {
        if (nextMuted) ytPlayerRef.current.mute();
        else ytPlayerRef.current.unMute();
      } catch {}
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVolume = parseFloat(e.target.value);
    setVolume(newVolume);
    if (videoRef.current) {
      videoRef.current.volume = newVolume;
      videoRef.current.muted = newVolume === 0;
    }
    if (ytPlayerRef.current && ytReadyRef.current) {
      try {
        ytPlayerRef.current.setVolume(Math.round(newVolume * 100));
        if (newVolume === 0) ytPlayerRef.current.mute();
        else ytPlayerRef.current.unMute();
      } catch {}
    }
    setIsMuted(newVolume === 0);
  };

  const enterFullscreenMode = async () => {
    try {
      if (containerRef.current) {
        if (containerRef.current.requestFullscreen) {
          await containerRef.current.requestFullscreen();
        } else if ((containerRef.current as any).webkitRequestFullscreen) {
          await (containerRef.current as any).webkitRequestFullscreen();
        }
      }
      setIsFullscreen(true);
      try {
        await (screen.orientation as any)?.lock?.('landscape');
      } catch {}
    } catch {
      setIsFullscreen(true);
    }
  };

  const exitFullscreenMode = async () => {
    try {
      (screen.orientation as any)?.unlock?.();
    } catch {}
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if ((document as any).webkitFullscreenElement) {
        await (document as any).webkitExitFullscreen();
      }
    } catch {}
    setIsFullscreen(false);
  };

  const startDrag = (clientY: number, clientX: number) => {
    isDraggingRef.current = true;
    setIsDragging(true);
    touchStartYRef.current = clientY;
    touchStartXRef.current = clientX;
    touchDeltaYRef.current = 0;
  };

  const updateDrag = (clientY: number, clientX: number) => {
    if (!isDraggingRef.current || touchStartYRef.current === null) return;
    const deltaY = clientY - touchStartYRef.current;
    const deltaX = clientX - (touchStartXRef.current ?? clientX);

    if (Math.abs(deltaY) > Math.abs(deltaX)) {
      touchDeltaYRef.current = deltaY;
      if (deltaY < -25 && !isFullscreen) {
        setSwipeUpHint(true);
        setSwipeDownHint(false);
      } else if (deltaY > 25 && isFullscreen) {
        setSwipeDownHint(true);
        setSwipeUpHint(false);
      } else if (deltaY > 25 && !isFullscreen) {
        setDragTranslateY(Math.min(deltaY * 0.9, 280));
        setSwipeDownHint(true);
        setSwipeUpHint(false);
      } else {
        setSwipeUpHint(false);
        setSwipeDownHint(false);
      }
    }
  };

  const finishDrag = () => {
    if (!isDraggingRef.current) return;
    const deltaY = touchDeltaYRef.current;

    if (!isFullscreen && deltaY < -40) {
      enterFullscreenMode();
    } else if (isFullscreen && deltaY > 40) {
      exitFullscreenMode();
    } else if (!isFullscreen && deltaY > 45) {
      onMinimize?.();
    }

    setDragTranslateY(0);
    setSwipeUpHint(false);
    setSwipeDownHint(false);
    isDraggingRef.current = false;
    setIsDragging(false);
    touchStartYRef.current = null;
    touchStartXRef.current = null;
    touchDeltaYRef.current = 0;
  };

  const getProxyEmbedUrl = (startSeconds?: number) => {
    const startParam = startSeconds && startSeconds > 0 ? `&t=${startSeconds}` : '';
    const invBase = (preferences?.invidiousInstance || 'https://inv.nadeko.net').replace(/\/$/, '');
    const pipedBase = (preferences?.pipedInstance || 'https://piped.video').replace(/\/$/, '');
    if (streamSource === 'invidious') {
      return `${invBase}/embed/${video.id}?autoplay=1${startParam}`;
    }
    return `${pipedBase}/embed/${video.id}?autoplay=1${startParam}`;
  };

  const handleTouchStart = (e: React.TouchEvent) => startDrag(e.touches[0].clientY, e.touches[0].clientX);
  const handleTouchMove = (e: React.TouchEvent) => updateDrag(e.touches[0].clientY, e.touches[0].clientX);
  const handleTouchEnd = () => finishDrag();

  const handleMouseDown = (e: React.MouseEvent) => {
    startDrag(e.clientY, e.clientX);
    const onMouseMove = (moveEvent: MouseEvent) => updateDrag(moveEvent.clientY, moveEvent.clientX);
    const onMouseUp = () => {
      finishDrag();
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  const toggleFullscreen = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!isFullscreen) await enterFullscreenMode();
    else await exitFullscreenMode();
  };

  const [pipNotice, setPipNotice] = useState<string | null>(null);

  const showBriefPipNotice = useCallback((msg: string) => {
    setPipNotice(msg);
    setTimeout(() => setPipNotice(null), 2600);
  }, []);

  const togglePictureInPicture = async (e?: React.MouseEvent) => {
    e?.stopPropagation();

    // 1. Android Kotlin WebView PiP bridge (MainActivity @JavascriptInterface)
    try {
      const androidBridge = (window as any).Android || (window as any).AndroidInterface;
      if (androidBridge) {
        const startSec = Math.floor(currentTime || 0);
        if (typeof androidBridge.enterPipMode === 'function') {
          androidBridge.enterPipMode(video.id, startSec, isPlaying);
          showBriefPipNotice('Entering Android Picture-in-Picture');
          return;
        }
        if (typeof androidBridge.enterPictureInPicture === 'function') {
          androidBridge.enterPictureInPicture(video.id, startSec);
          showBriefPipNotice('Entering Android Picture-in-Picture');
          return;
        }
      }
    } catch {}

    // 2. Native HTML5 <video> Picture-in-Picture
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        return;
      }
      if (!isYouTube && videoRef.current && typeof videoRef.current.requestPictureInPicture === 'function') {
        await videoRef.current.requestPictureInPicture();
        return;
      }
    } catch {}

    // 3. Desktop Document Picture-in-Picture API (OS always-on-top floating window)
    try {
      const docPip = (window as any).documentPictureInPicture;
      if (docPip && typeof docPip.requestWindow === 'function') {
        if (docPip.window) {
          docPip.window.close();
          return;
        }
        const pipWin: Window = await docPip.requestWindow({ width: 420, height: 236 });
        pipWin.document.documentElement.style.cssText = 'margin:0;padding:0;background:#000;height:100%;overflow:hidden;';
        pipWin.document.body.style.cssText = 'margin:0;padding:0;background:#000;height:100%;overflow:hidden;font-family:system-ui,sans-serif;';
        const startAt = Math.floor(currentTime || 0);
        const embedHost = !isIncognito && preferences?.syncYouTubeHistory !== false ? 'www.youtube.com' : 'www.youtube-nocookie.com';
        const frame = pipWin.document.createElement('iframe');
        frame.src = `https://${embedHost}/embed/${encodeURIComponent(video.id)}?autoplay=1&playsinline=1&rel=0&start=${startAt}`;
        frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
        frame.allowFullscreen = true;
        frame.style.cssText = 'width:100%;height:100%;border:0;display:block;';
        pipWin.document.body.appendChild(frame);

        // Pause main player so audio does not double up
        if (ytPlayerRef.current && ytReadyRef.current) {
          try { ytPlayerRef.current.pauseVideo(); } catch {}
          setIsPlaying(false);
        }
        pipWin.addEventListener('pagehide', () => {
          if (ytPlayerRef.current && ytReadyRef.current) {
            try { ytPlayerRef.current.playVideo(); } catch {}
          }
        });
        return;
      }
    } catch {}

    // 4. Fallback: In-app draggable & resizable floating miniplayer
    if (!isMini && onMinimize) {
      onMinimize();
    } else {
      showBriefPipNotice('Drag or resize floating player anywhere');
    }
  };

  const changeSpeed = (speed: number) => {
    setPlaybackSettings((prev) => ({ ...prev, speed }));
    if (videoRef.current) videoRef.current.playbackRate = speed;
    if (ytPlayerRef.current && ytReadyRef.current) {
      try { ytPlayerRef.current.setPlaybackRate(speed); } catch {}
    }
    setShowSettingsModal(false);
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentInput.trim()) return;
    const newComment: Comment = {
      id: `c-${Date.now()}`,
      author: 'You (Local Note)',
      authorAvatar: 'https://ui-avatars.com/api/?name=You&background=ef4444&color=ffffff',
      text: commentInput.trim(),
      likes: 0,
      timeAgo: 'Just now',
    };
    setCommentsList([newComment, ...commentsList]);
    setCommentInput('');
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(`https://www.youtube.com/watch?v=${video.id}`);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  // MINI PLAYER DRAG & RESIZE STATE (Persistent 16:9 Live Floating Player)
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() =>
    typeof window !== 'undefined' ? { w: window.innerWidth, h: window.innerHeight } : { w: 390, h: 844 }
  );
  const [miniWidth, setMiniWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? (window.innerWidth < 640 ? 228 : 320) : 300
  );
  const [miniPos, setMiniPos] = useState<{ x: number; y: number } | null>(null);
  const [isCurrentlyMiniDragging, setIsCurrentlyMiniDragging] = useState(false);
  const [isCurrentlyMiniResizing, setIsCurrentlyMiniResizing] = useState(false);
  const [miniHudVisible, setMiniHudVisible] = useState(true);

  const isMiniDraggingRef = useRef(false);
  const miniDragMovedRef = useRef(false);
  const miniDragStartRef = useRef({ startX: 0, startY: 0, initialX: 0, initialY: 0 });
  const isMiniResizingRef = useRef(false);
  const miniResizeStartRef = useRef({ startX: 0, startY: 0, initialWidth: 240, initialX: 0, initialY: 0 });
  const pinchStartRef = useRef<{ dist: number; initialWidth: number } | null>(null);
  const miniHudTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isMobileViewport = viewport.w < 640;
  const minMiniWidth = 176;
  const maxMiniWidth = Math.max(240, Math.min(540, viewport.w - 24));
  const clampedMiniWidth = Math.max(minMiniWidth, Math.min(maxMiniWidth, miniWidth));
  const miniHeight = Math.round(clampedMiniWidth * (9 / 16));
  const bottomSafeOffset = isMobileViewport ? 76 : 20;

  const clampMiniCoordinates = useCallback(
    (x: number, y: number, w: number, vw: number, vh: number) => {
      const h = Math.round(w * (9 / 16));
      const minMargin = 10;
      const bottomMargin = vw < 640 ? 76 : 16;
      const maxX = Math.max(minMargin, vw - w - minMargin);
      const maxY = Math.max(minMargin, vh - h - bottomMargin);
      return {
        x: Math.round(Math.max(minMargin, Math.min(maxX, x))),
        y: Math.round(Math.max(minMargin, Math.min(maxY, y))),
      };
    },
    []
  );

  // Track viewport size & keep miniplayer clamped cleanly on rotation/resize
  useEffect(() => {
    const onResize = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport({ w: vw, h: vh });
      setMiniWidth((prevW) => {
        const capped = Math.max(176, Math.min(Math.max(240, Math.min(540, vw - 24)), prevW));
        setMiniPos((prevP) => (prevP ? clampMiniCoordinates(prevP.x, prevP.y, capped, vw, vh) : prevP));
        return capped;
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [clampMiniCoordinates]);

  // Initialize default bottom-right position above BottomNav
  useEffect(() => {
    if (isMini && miniPos === null && typeof window !== 'undefined') {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const defaultW = vw < 640 ? 228 : 320;
      setMiniWidth(defaultW);
      setMiniPos(clampMiniCoordinates(vw - defaultW - 14, vh - Math.round(defaultW * (9 / 16)) - (vw < 640 ? 76 : 20), defaultW, vw, vh));
    }
  }, [isMini, miniPos, clampMiniCoordinates]);

  const bumpMiniHud = useCallback(() => {
    setMiniHudVisible(true);
    if (miniHudTimerRef.current) clearTimeout(miniHudTimerRef.current);
    if (isPlaying) {
      miniHudTimerRef.current = setTimeout(() => {
        setMiniHudVisible(false);
      }, 2600);
    }
  }, [isPlaying]);

  useEffect(() => {
    if (isMini) bumpMiniHud();
    return () => {
      if (miniHudTimerRef.current) clearTimeout(miniHudTimerRef.current);
    };
  }, [isMini, isPlaying, bumpMiniHud]);

  const miniX = miniPos?.x ?? Math.max(10, viewport.w - clampedMiniWidth - 14);
  const miniY = miniPos?.y ?? Math.max(12, viewport.h - miniHeight - bottomSafeOffset);

  const handleMiniPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button') || (e.target as HTMLElement).closest('[data-resize-handle]')) {
      return;
    }
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    isMiniDraggingRef.current = true;
    miniDragMovedRef.current = false;
    setIsCurrentlyMiniDragging(true);
    setMiniHudVisible(true);

    miniDragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initialX: miniX,
      initialY: miniY,
    };
  };

  const handleMiniPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isMiniResizingRef.current) {
      const deltaX = e.clientX - miniResizeStartRef.current.startX;
      const deltaY = e.clientY - miniResizeStartRef.current.startY;
      // Bottom-right corner grows when dragging right/down
      const projectedDelta = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY * (16 / 9);
      const nextWidth = Math.max(
        minMiniWidth,
        Math.min(maxMiniWidth, Math.round(miniResizeStartRef.current.initialWidth + projectedDelta))
      );
      setMiniWidth(nextWidth);
      setMiniPos(clampMiniCoordinates(miniResizeStartRef.current.initialX, miniResizeStartRef.current.initialY, nextWidth, viewport.w, viewport.h));
      return;
    }

    if (!isMiniDraggingRef.current) return;
    const deltaX = e.clientX - miniDragStartRef.current.startX;
    const deltaY = e.clientY - miniDragStartRef.current.startY;
    if (Math.hypot(deltaX, deltaY) > 6) {
      miniDragMovedRef.current = true;
    }

    const nextPos = clampMiniCoordinates(
      miniDragStartRef.current.initialX + deltaX,
      miniDragStartRef.current.initialY + deltaY,
      clampedMiniWidth,
      viewport.w,
      viewport.h
    );
    setMiniPos(nextPos);
  };

  const handleMiniPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isMiniResizingRef.current) {
      isMiniResizingRef.current = false;
      setIsCurrentlyMiniResizing(false);
      try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
      bumpMiniHud();
      return;
    }
    if (!isMiniDraggingRef.current) return;
    isMiniDraggingRef.current = false;
    setIsCurrentlyMiniDragging(false);
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}

    if (!miniDragMovedRef.current) {
      setMiniHudVisible((v) => !v);
    } else {
      // Gentle magnetic edge snap when dropped near left/right edge
      const snapThreshold = 42;
      const rightEdgeX = viewport.w - clampedMiniWidth - 10;
      setMiniPos((prev) => {
        if (!prev) return prev;
        let snappedX = prev.x;
        if (prev.x < snapThreshold) snappedX = 10;
        else if (rightEdgeX - prev.x < snapThreshold) snappedX = Math.max(10, rightEdgeX);
        return clampMiniCoordinates(snappedX, prev.y, clampedMiniWidth, viewport.w, viewport.h);
      });
      bumpMiniHud();
    }
  };

  const handleMiniResizeStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    isMiniResizingRef.current = true;
    setIsCurrentlyMiniResizing(true);
    setMiniHudVisible(true);
    miniResizeStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initialWidth: clampedMiniWidth,
      initialX: miniX,
      initialY: miniY,
    };
  };

  const handleMiniPinchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartRef.current = { dist: Math.hypot(dx, dy), initialWidth: clampedMiniWidth };
      setIsCurrentlyMiniResizing(true);
    }
  };

  const handleMiniPinchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartRef.current && pinchStartRef.current.dist > 10) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const scale = dist / pinchStartRef.current.dist;
      const nextWidth = Math.max(minMiniWidth, Math.min(maxMiniWidth, Math.round(pinchStartRef.current.initialWidth * scale)));
      setMiniWidth(nextWidth);
      setMiniPos((prev) => (prev ? clampMiniCoordinates(prev.x, prev.y, nextWidth, viewport.w, viewport.h) : prev));
    }
  };

  const handleMiniPinchEnd = () => {
    if (pinchStartRef.current) {
      pinchStartRef.current = null;
      setIsCurrentlyMiniResizing(false);
    }
  };

  const cycleMiniSize = (e: React.MouseEvent) => {
    e.stopPropagation();
    const small = 192;
    const med = isMobileViewport ? 256 : 320;
    const large = Math.min(maxMiniWidth, isMobileViewport ? viewport.w - 24 : 440);
    const nextW = clampedMiniWidth < med - 18 ? med : clampedMiniWidth < large - 24 ? large : small;
    setMiniWidth(nextW);
    setMiniPos(clampMiniCoordinates(miniX, miniY, nextW, viewport.w, viewport.h));
    bumpMiniHud();
  };

  const miniSizeLabel =
    clampedMiniWidth >= Math.min(maxMiniWidth, isMobileViewport ? viewport.w - 32 : 410)
      ? 'L'
      : clampedMiniWidth >= 240
        ? 'M'
        : 'S';

  return (
    <>
      {/* Fullscreen Iframe Pointer-Shield while actively dragging or resizing floating PiP */}
      {isMini && (isCurrentlyMiniDragging || isCurrentlyMiniResizing) && (
        <div
          className={`fixed inset-0 z-[54] bg-transparent select-none ${
            isCurrentlyMiniResizing ? 'cursor-nwse-resize' : 'cursor-grabbing'
          }`}
          onPointerMove={handleMiniPointerMove}
          onPointerUp={handleMiniPointerUp}
          onPointerCancel={handleMiniPointerUp}
        />
      )}

      {pipNotice && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[95] px-4 py-2 rounded-2xl bg-slate-950/95 border border-white/15 text-xs font-semibold text-white shadow-2xl backdrop-blur-xl">
          {pipNotice}
        </div>
      )}

      <div
        id={isMini ? 'freetube-mini-player-shell' : 'freetube-video-view'}
        onPointerDown={isMini ? handleMiniPointerDown : undefined}
        onPointerMove={isMini ? handleMiniPointerMove : undefined}
        onPointerUp={isMini ? handleMiniPointerUp : undefined}
        onPointerCancel={isMini ? handleMiniPointerUp : undefined}
        onTouchStart={isMini ? handleMiniPinchStart : undefined}
        onTouchMove={isMini ? handleMiniPinchMove : undefined}
        onTouchEnd={isMini ? handleMiniPinchEnd : undefined}
        onMouseEnter={isMini ? () => setMiniHudVisible(true) : undefined}
        style={
          isMini
            ? {
                position: 'fixed',
                top: 0,
                left: 0,
                width: `${clampedMiniWidth}px`,
                transform: `translate3d(${miniX}px, ${miniY}px, 0)`,
                zIndex: 55,
                touchAction: 'none',
                transition: isCurrentlyMiniDragging || isCurrentlyMiniResizing ? 'none' : 'transform 0.18s cubic-bezier(0.2, 0.9, 0.2, 1), width 0.16s ease-out',
              }
            : {
                transform: dragTranslateY > 0 ? `translateY(${dragTranslateY}px) scale(${1 - dragTranslateY / 750})` : undefined,
                opacity: dragTranslateY > 0 ? Math.max(0.2, 1 - dragTranslateY / 300) : 1,
                transition: isDraggingRef.current ? 'none' : 'transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease',
                transformOrigin: 'bottom right',
              }
        }
        className={
          isMini
            ? `rounded-2xl bg-black border shadow-[0_18px_48px_rgba(0,0,0,0.65)] overflow-hidden select-none group/mini ${
                isCurrentlyMiniDragging || isCurrentlyMiniResizing
                  ? 'border-red-500 ring-2 ring-red-500/50 cursor-grabbing'
                  : 'border-white/20 hover:border-red-500/70 cursor-grab'
              }`
            : `w-full ${isFullscreen ? 'fixed inset-0 z-50 bg-black' : 'max-w-6xl mx-auto'}`
        }
      >
        {/* Drag shield when dragging full player */}
        {!isMini && isDragging && (
          <div
            className="fixed inset-0 z-50 cursor-grabbing bg-transparent select-none"
            onMouseMove={(e) => updateDrag(e.clientY, e.clientX)}
            onMouseUp={finishDrag}
            onTouchMove={(e) => updateDrag(e.touches[0].clientY, e.touches[0].clientX)}
            onTouchEnd={finishDrag}
          />
        )}

        {/* Sticky Video Dock Wrapper (keeps 16:9 player pinned below Header on mobile so scroll never collides with Search) */}
        <div
          className={
            !isMini && !isFullscreen
              ? `sticky top-16 z-20 -mx-3 sm:mx-0 md:static pb-1 md:pb-0 ${
                  isLight ? 'bg-[#f8fafc]' : theme === 'oled' ? 'bg-black' : 'bg-[#0b0d12]'
                }`
              : undefined
          }
        >
        {/* PERSISTENT 16:9 VIDEO STAGE — NEVER UNMOUNTED BETWEEN MINI & FULL MODE */}
        <div
          ref={containerRef}
          id="video-player-container"
          onMouseMove={handleUserActivity}
          onTouchStart={(e) => {
            handleUserActivity();
            if (!isMini) handleTouchStart(e);
          }}
          onTouchMove={(e) => {
            if (!isMini) handleTouchMove(e);
          }}
          onTouchEnd={() => {
            if (!isMini) handleTouchEnd();
          }}
          className={`relative w-full bg-black overflow-hidden select-none group ${
            isMini
              ? 'aspect-video'
              : isFullscreen
                ? 'h-screen w-screen flex items-center justify-center'
                : 'aspect-video sm:rounded-xl md:rounded-2xl shadow-2xl border-b sm:border border-white/[0.08]'
          }`}
        >
          {/* Ambient Glow (respects Quick Settings toggle!) */}
          {!isMini && !isFullscreen && ambientGlow && (
            <div
              className="absolute -inset-4 bg-red-600/15 blur-3xl rounded-full pointer-events-none -z-10 transition-opacity duration-500"
              style={{ opacity: isPlaying ? 0.75 : 0.2 }}
            />
          )}

        {/* Stream Layer: Official YT IFrame API | Proxy Mirror | Native HTML5 Video */}
        {isYouTube ? (
          streamSource === 'youtube' ? (
            <div ref={ytContainerRef} className="w-full h-full" />
          ) : (
            <iframe
              id="freetube-proxy-stream-frame"
              src={getProxyEmbedUrl()}
              title={video.title}
              className="w-full h-full border-0"
              referrerPolicy="origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          )
        ) : (
          <video
            ref={videoRef}
            src={video.videoUrl}
            className={`w-full h-full ${isFullscreen ? 'object-contain' : 'object-contain md:object-cover'}`}
            playsInline
            poster={video.thumbnail}
            onClick={togglePlay}
            onTimeUpdate={handleTimeUpdate}
            onEnded={handleMediaEnded}
            loop={playbackSettings.loop}
            muted={isMuted}
          />
        )}

        {/* Audio-Only Mode Cover Overlay (keeps live stream playing audio uninterrupted!) */}
        {playbackSettings.audioOnly && (
          <div className="absolute inset-0 z-30 bg-gradient-to-br from-slate-950 via-slate-900 to-black flex flex-col items-center justify-center p-4 text-center">
            <img
              src={video.thumbnail}
              alt={video.title}
              className={`${isMini ? 'w-14 h-14' : 'w-28 h-28 sm:w-36 sm:h-36'} rounded-2xl object-cover shadow-2xl border border-white/15 mb-3`}
            />
            {!isMini && (
              <>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-600/20 border border-red-500/40 text-red-300 text-[11px] font-bold mb-1.5">
                  <HeadphonesIcon size={13} />
                  <span>Audio-Only Mode Active</span>
                </div>
                <p className="text-sm font-bold text-white line-clamp-1 max-w-md">{video.title}</p>
                <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                  {video.channelTitle} · {formatTime(currentTime)} / {formatTime(duration)}
                </p>
                <div className="flex items-center gap-2 mt-4">
                  <button
                    onClick={togglePlay}
                    className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg active:scale-95 transition-all"
                  >
                    {isPlaying ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
                    <span>{isPlaying ? 'Pause' : 'Resume'}</span>
                  </button>
                  <button
                    onClick={() => {
                      if (onToggleAudioOnly) onToggleAudioOnly();
                      else setPlaybackSettings((p) => ({ ...p, audioOnly: false }));
                    }}
                    className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-semibold transition-all"
                  >
                    Show Video
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Autoplay Next Episode Floating Countdown Overlay (works on BOTH YouTube & HTML5!) */}
        {!isMini && autoplayCountdown !== null && seriesData?.nextEpisode && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-900/95 border border-red-500/60 shadow-2xl backdrop-blur-xl animate-in fade-in duration-200">
            <div className="w-8 h-8 rounded-full border-2 border-red-500 flex items-center justify-center text-xs font-black text-red-400 tabular-nums">
              {autoplayCountdown}
            </div>
            <div className="text-left">
              <p className="text-[11px] text-red-400 font-bold uppercase tracking-wide flex items-center gap-1">
                <FastForwardIcon size={12} /> Next Episode in {autoplayCountdown}s
              </p>
              <p className="text-xs text-white font-medium truncate max-w-[180px] sm:max-w-xs">
                {seriesData.nextEpisode.title}
              </p>
            </div>
            <div className="flex items-center gap-1.5 ml-1">
              <button
                onClick={() => {
                  if (seriesData.nextEpisode) onSelectRelatedVideo?.(seriesData.nextEpisode);
                  setAutoplayCountdown(null);
                }}
                className="px-3 py-1.5 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-bold"
              >
                Play
              </button>
              <button
                onClick={() => setAutoplayCountdown(null)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white"
                title="Cancel"
              >
                <CloseIcon size={14} />
              </button>
            </div>
          </div>
        )}

        {/* Full-Mode Top Control Strip (z-20 inside overflow-hidden stage so it never overlaps global Header) */}
        {!isMini && !isFullscreen && (
          <div className="absolute top-0 left-0 right-0 h-14 z-20 flex items-center justify-between px-3 bg-gradient-to-b from-black/75 via-black/25 to-transparent pointer-events-none">
            <button
              id="player-minimize-btn"
              onClick={(e) => { e.stopPropagation(); (onMinimize || onClose)?.(); }}
              title="Minimize to floating mini-player"
              className="pointer-events-auto yt-press w-9 h-9 rounded-full bg-black/60 hover:bg-black/90 text-white backdrop-blur-md border border-white/15 flex items-center justify-center shadow-lg"
            >
              <MinimizeChevronIcon size={19} />
            </button>

            <div
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onMouseDown={handleMouseDown}
              className="pointer-events-auto hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/15 text-[11px] text-white/90 select-none shadow-md cursor-grab active:cursor-grabbing"
            >
              <div className="w-5 h-1 rounded-full bg-white/70" />
              <span>Swipe up fullscreen · down minimize</span>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5">
              {isYouTube && (
                <button
                  id="player-stream-switch-pill"
                  onClick={() => setShowStreamAlert((prev) => !prev)}
                  className={`yt-press w-8 h-8 rounded-full backdrop-blur-md border flex items-center justify-center ${
                    streamSource !== 'youtube'
                      ? 'bg-emerald-600/85 text-white border-emerald-400/50'
                      : 'bg-black/60 hover:bg-black/85 text-white/90 border-white/15'
                  }`}
                  title={`Stream engine: ${streamSource} (tap to switch mirror)`}
                >
                  <StreamGlobeIcon size={15} />
                </button>
              )}

              <button
                id="player-pip-btn"
                onClick={togglePictureInPicture}
                className="yt-press w-8 h-8 rounded-full bg-black/60 hover:bg-black/85 text-white backdrop-blur-md border border-white/15 flex items-center justify-center"
                title="Picture-in-Picture (Floating / Android PiP)"
              >
                <PipIcon size={15} />
              </button>

              <button
                onClick={toggleFullscreen}
                className="yt-press w-8 h-8 rounded-full bg-black/60 hover:bg-black/85 text-white backdrop-blur-md border border-white/15 flex items-center justify-center"
                title="Fullscreen"
              >
                <FullscreenEnterIcon size={15} />
              </button>
            </div>
          </div>
        )}

        {/* Gesture hints */}
        {!isMini && swipeUpHint && (
          <div className="absolute inset-x-0 bottom-16 z-50 flex justify-center pointer-events-none">
            <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-red-600/95 text-white text-xs font-bold shadow-2xl border border-white/30">
              <FullscreenEnterIcon size={14} />
              <span>Release for Full Screen</span>
            </div>
          </div>
        )}

        {!isMini && swipeDownHint && (
          <div className="absolute inset-x-0 top-16 z-50 flex justify-center pointer-events-none">
            <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-slate-900/95 text-white text-xs font-bold shadow-2xl border border-white/30">
              <MinimizeChevronIcon size={15} className="text-red-500" />
              <span>{isFullscreen ? 'Release to exit Full Screen' : 'Release to minimize'}</span>
            </div>
          </div>
        )}

        {/* Fullscreen Exit Pill */}
        {!isMini && isFullscreen && (
          <div
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onClick={exitFullscreenMode}
            className="absolute top-0 left-0 right-0 h-16 z-50 flex items-start justify-center pt-3 cursor-pointer bg-gradient-to-b from-black/75 to-transparent"
          >
            <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/80 text-white text-xs font-semibold border border-white/20">
              <MinimizeChevronIcon size={15} className="text-red-500" />
              <span>Exit full screen</span>
            </div>
          </div>
        )}

        {/* Native HTML5 Controls Overlay (only for non-YouTube MP4 streams) */}
        {!isMini && !isYouTube && (
          <div
            className={`absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/70 flex flex-col justify-between p-3 md:p-6 transition-opacity duration-300 ${
              showControls ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
            }`}
            onClick={(e) => {
              if (e.target === e.currentTarget) togglePlay();
            }}
          >
            <div className="flex items-center justify-end gap-2 text-white mt-8">
              <button
                onClick={() => setPlaybackSettings((p) => ({ ...p, captions: !p.captions }))}
                className={`p-2 rounded-xl backdrop-blur-md ${playbackSettings.captions ? 'bg-red-600 text-white' : 'bg-black/50 text-slate-300'}`}
                title="Captions"
              >
                <CaptionsIcon size={18} />
              </button>
              <div className="relative">
                <button
                  onClick={() => setShowSettingsModal(!showSettingsModal)}
                  className="p-2 rounded-xl bg-black/50 hover:bg-black/70 text-slate-200"
                  title="Playback Settings"
                >
                  <SettingsIcon size={18} />
                </button>
                {showSettingsModal && (
                  <div className="absolute right-0 top-12 w-56 bg-slate-900/95 border border-slate-700/80 rounded-2xl shadow-2xl p-3 z-50 text-xs text-slate-200">
                    <span className="text-[11px] text-slate-400 block mb-1.5">Speed</span>
                    <div className="grid grid-cols-4 gap-1 mb-2">
                      {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((spd) => (
                        <button
                          key={spd}
                          onClick={() => changeSpeed(spd)}
                          className={`py-1 rounded-lg font-medium ${playbackSettings.speed === spd ? 'bg-red-600 text-white' : 'bg-slate-800 text-slate-300'}`}
                        >
                          {spd}x
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => setPlaybackSettings((p) => ({ ...p, loop: !p.loop }))}
                      className="w-full flex items-center justify-between px-1 py-1.5 rounded-lg hover:bg-slate-800"
                    >
                      <span className="flex items-center gap-1.5"><RepeatIcon size={14} /> Loop</span>
                      <span className={playbackSettings.loop ? 'text-red-400 font-semibold' : 'text-slate-500'}>
                        {playbackSettings.loop ? 'On' : 'Off'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-center gap-6 text-white">
              <button onClick={(e) => skipTime(-10, e)} className="p-3 rounded-full bg-black/45 hover:bg-white/20 transition-colors" title="Rewind 10s">
                <SkipBack10Icon size={22} />
              </button>
              <button onClick={togglePlay} className="w-14 h-14 rounded-full bg-black/60 hover:bg-red-600 border border-white/20 flex items-center justify-center shadow-xl transition-colors" title={isPlaying ? 'Pause' : 'Play'}>
                {isPlaying ? <PauseIcon size={24} /> : <PlayIcon size={24} className="ml-0.5" />}
              </button>
              <button onClick={(e) => skipTime(10, e)} className="p-3 rounded-full bg-black/45 hover:bg-white/20 transition-colors" title="Forward 10s">
                <SkipForward10Icon size={22} />
              </button>
            </div>

            <div className="space-y-2">
              <input
                type="range"
                min={0}
                max={duration || 100}
                step={0.1}
                value={currentTime}
                onChange={handleSeek}
                className="w-full h-1.5 bg-white/25 rounded-lg accent-red-600 cursor-pointer"
              />
              <div className="flex items-center justify-between text-xs text-slate-200">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[11px] tabular-nums">{formatTime(currentTime)} / {formatTime(duration)}</span>
                  <button onClick={toggleMute} title={isMuted ? 'Unmute' : 'Mute'}>
                    {isMuted || volume === 0 ? <VolumeMutedIcon size={17} /> : <VolumeOnIcon size={17} />}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isMuted ? 0 : volume}
                    onChange={handleVolumeChange}
                    className="w-16 h-1 bg-white/25 rounded-lg accent-red-600 hidden sm:block"
                  />
                </div>
                <div className="flex items-center gap-2">
                  {typeof document !== 'undefined' && document.pictureInPictureEnabled && (
                    <button onClick={togglePictureInPicture} title="Picture-in-Picture" className="p-1 hover:text-white">
                      <PipIcon size={17} />
                    </button>
                  )}
                  <button onClick={toggleFullscreen} title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'} className="p-1 hover:text-white">
                    {isFullscreen ? <FullscreenExitIcon size={17} /> : <FullscreenEnterIcon size={17} />}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Floating Miniplayer Overlay HUD, Corner Resize Handle & Progress Bar */}
        {isMini && (
          <>
            {/* Drag / Tap surface over iframe so dragging anywhere moves the floating player smoothly */}
            <div
              onClick={() => {
                if (!miniDragMovedRef.current) bumpMiniHud();
              }}
              className="absolute inset-0 z-30"
            />

            {/* Floating HUD Controls (auto-fades while playing, stays shown when paused or tapped) */}
            <div
              className={`absolute inset-0 z-40 bg-gradient-to-t from-black/75 via-black/15 to-black/65 transition-opacity duration-200 pointer-events-none flex flex-col justify-between p-2 ${
                miniHudVisible || !isPlaying || isCurrentlyMiniDragging || isCurrentlyMiniResizing
                  ? 'opacity-100'
                  : 'opacity-0 group-hover/mini:opacity-100'
              }`}
            >
              {/* Top Row: Expand title chip & Close */}
              <div className="flex items-center justify-between gap-1.5 pointer-events-auto">
                <button
                  type="button"
                  id="mini-restore-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRestoreFromMini?.();
                  }}
                  className="px-2 py-1 rounded-full bg-black/75 hover:bg-black/90 border border-white/15 text-[10px] font-semibold text-white truncate max-w-[65%] flex items-center gap-1 backdrop-blur-md transition-colors"
                  title="Expand to full player"
                >
                  <FullscreenEnterIcon size={11} className="flex-shrink-0 text-red-400" />
                  <span className="truncate">{video.title}</span>
                </button>

                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    type="button"
                    id="mini-pip-btn"
                    onClick={togglePictureInPicture}
                    className="w-6 h-6 rounded-full bg-black/75 hover:bg-black/95 border border-white/20 text-white flex items-center justify-center transition-colors backdrop-blur-md"
                    title="System / Android PiP"
                  >
                    <PipIcon size={11} />
                  </button>
                  <button
                    type="button"
                    id="mini-close-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onClose?.();
                    }}
                    className="w-6 h-6 rounded-full bg-black/80 hover:bg-red-600 border border-white/20 text-white flex items-center justify-center transition-colors backdrop-blur-md"
                    title="Close player"
                  >
                    <CloseIcon size={12} />
                  </button>
                </div>
              </div>

              {/* Center Play/Pause Button */}
              <div className="flex items-center justify-center pointer-events-auto">
                <button
                  type="button"
                  id="mini-play-btn"
                  onClick={togglePlay}
                  className="w-10 h-10 rounded-full bg-black/75 hover:bg-red-600 border border-white/25 text-white flex items-center justify-center shadow-xl backdrop-blur-md active:scale-90 transition-all"
                  title={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? <PauseIcon size={17} /> : <PlayIcon size={17} className="ml-0.5" />}
                </button>
              </div>

              {/* Bottom Row: Size Cycle Pill + Resize Handle */}
              <div className="flex items-center justify-between gap-2 pb-0.5 pointer-events-auto">
                <button
                  type="button"
                  id="mini-size-cycle-btn"
                  onClick={cycleMiniSize}
                  className="px-2 py-0.5 rounded-full bg-black/75 hover:bg-white/20 border border-white/20 text-[10px] font-bold text-white/90 backdrop-blur-md transition-colors"
                  title="Resize floating player (S / M / L)"
                >
                  {miniSizeLabel} · {clampedMiniWidth}px
                </button>

                <div
                  data-resize-handle="true"
                  onPointerDown={handleMiniResizeStart}
                  onPointerMove={handleMiniPointerMove}
                  onPointerUp={handleMiniPointerUp}
                  onPointerCancel={handleMiniPointerUp}
                  title="Drag to resize (16:9)"
                  className="w-6 h-6 rounded-lg bg-black/75 hover:bg-red-600/80 border border-white/20 flex items-center justify-center cursor-nwse-resize text-white/80 touch-none"
                >
                  <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
                    <path d="M9 1L1 9M9 5L5 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Bottom-most Crimson Live Progress Bar */}
            <div className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-white/25 z-40 pointer-events-none">
              <div
                className="bg-red-600 h-full transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(2, (currentTime / (duration || 1)) * 100))}%` }}
              />
            </div>
          </>
        )}
      </div>
      </div>

      {/* METADATA, QUEUE, CHAPTERS, COMMENTS & RELATED (Hidden when minimized or fullscreen) */}
      {!isMini && !isFullscreen && (
        <div className="mt-3 px-1 sm:px-0 space-y-3.5">
          {/* Stream Mirror Switcher Banner (shown on toggle or playback error) */}
          {isYouTube && showStreamAlert && (
            <div className={`p-3.5 rounded-2xl border shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs ${
              isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-900/90 border-white/10 text-slate-200'
            }`}>
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-red-500/15 text-red-400 border border-red-500/30 flex-shrink-0">
                  <ShieldIcon size={17} />
                </div>
                <div>
                  <p className="font-bold">
                    Stream Engine: <span className="text-red-500 uppercase">{streamSource}</span>
                  </p>
                  <p className={`text-[11px] mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                    Official YouTube embed supports SponsorBlock auto-skip, live progress, and browser YouTube history sync. Switch to Invidious/Piped to bypass region or embed locks.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
                {(['youtube', 'invidious', 'piped'] as const).map((engine) => (
                  <button
                    key={engine}
                    onClick={() => setStreamSource(engine)}
                    className={`px-3 py-1.5 rounded-xl font-bold capitalize transition-all ${
                      streamSource === engine
                        ? 'bg-red-600 text-white shadow-sm'
                        : isLight ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' : 'bg-white/10 text-slate-300 hover:bg-white/15'
                    }`}
                  >
                    {engine}
                  </button>
                ))}
                <a
                  href={`https://www.youtube.com/watch?v=${video.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-600/20 text-red-400 border border-red-500/30 font-bold"
                >
                  <ExternalLinkIcon size={13} />
                  <span>YouTube</span>
                </a>
                <button
                  onClick={() => setShowStreamAlert(false)}
                  className="text-slate-400 hover:text-red-400 p-1"
                  title="Close"
                >
                  <CloseIcon size={15} />
                </button>
              </div>
            </div>
          )}

          {/* SponsorBlock Live Skip Toast */}
          {sponsorNotice && (
            <div className="p-3 rounded-2xl bg-indigo-950/90 border border-indigo-500/40 text-indigo-100 text-xs flex items-center justify-between gap-2 shadow-lg animate-in fade-in">
              <div className="flex items-center gap-2">
                <SponsorBoltIcon size={15} className="text-amber-400" />
                <span className="font-medium">{sponsorNotice}</span>
              </div>
              <button
                onClick={() => setSponsorNotice(null)}
                className="text-slate-300 hover:text-white text-[11px] px-2 py-0.5 rounded-lg bg-white/10"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Dedicated YouTube-Style Description Sheet (below pinned 16:9 video) vs Normal Watch View */}
          {showDescription ? (
            <div className="space-y-4 pb-8 animate-in fade-in slide-in-from-bottom-2 duration-200">
              {/* Top Title + Sticky Close X */}
              <div className="flex items-start justify-between gap-3">
                <h1 className={`text-lg sm:text-xl font-bold leading-snug tracking-tight ${isLight ? 'text-slate-950' : 'text-white'}`}>
                  {video.title}
                </h1>
                <button
                  id="close-description-sheet-btn"
                  type="button"
                  onClick={() => {
                    setShowDescription(false);
                    setIsDescriptionExpanded(false);
                  }}
                  aria-label="Close description"
                  className={`yt-press flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center ${
                    isLight
                      ? 'bg-zinc-200/80 hover:bg-zinc-300 text-zinc-900'
                      : 'bg-white/[0.1] hover:bg-white/[0.18] text-white'
                  }`}
                >
                  <CloseIcon size={18} />
                </button>
              </div>

              {/* Channel Mini-Row */}
              <button
                type="button"
                onClick={() => {
                  setShowDescription(false);
                  onOpenChannel?.(video.channelId, video.channelTitle, video.channelAvatar);
                }}
                className="yt-press-subtle flex items-center gap-2.5 text-left"
              >
                <img
                  src={video.channelAvatar}
                  alt={video.channelTitle}
                  className="w-6 h-6 rounded-full object-cover border border-white/15 flex-shrink-0"
                />
                <span className={`text-sm font-semibold ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
                  {video.channelTitle}
                </span>
              </button>

              {/* 3-Column Metrics Row: Likes · Views · Upload Date */}
              {(() => {
                const dateParts = formatPublishDateParts(livePublishDate, video.publishedAt);
                return (
                  <>
                    <div className={`grid ${hideViews ? 'grid-cols-2' : 'grid-cols-3'} gap-2 py-2.5 text-center`}>
                      <div>
                        <p className={`text-lg sm:text-xl font-bold tabular-nums leading-tight ${isLight ? 'text-zinc-950' : 'text-white'}`}>
                          {likeCount !== null && likeCount > 0 ? formatCompactMetric(likeCount) : '—'}
                        </p>
                        <p className={`text-xs mt-0.5 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>Likes</p>
                      </div>

                      {!hideViews && (
                        <div>
                          <p className={`text-lg sm:text-xl font-bold tabular-nums leading-tight ${isLight ? 'text-zinc-950' : 'text-white'}`}>
                            {resolvedViews > 0 ? formatCompactMetric(resolvedViews) : '—'}
                          </p>
                          <p className={`text-xs mt-0.5 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>Views</p>
                        </div>
                      )}

                      <div>
                        <p className={`text-lg sm:text-xl font-bold tabular-nums leading-tight ${isLight ? 'text-zinc-950' : 'text-white'}`}>
                          {dateParts.primary}
                        </p>
                        <p className={`text-xs mt-0.5 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>{dateParts.secondary}</p>
                      </div>
                    </div>

                    {/* Description Text Card with See more / Show less */}
                    <div
                      className={`relative rounded-2xl border p-4 text-[13px] leading-relaxed ${
                        isLight
                          ? 'bg-zinc-100 border-zinc-200 text-zinc-800'
                          : 'bg-white/[0.06] border-white/[0.08] text-zinc-200'
                      }`}
                    >
                      <div
                        className={`whitespace-pre-line break-words transition-all duration-300 ${
                          !isDescriptionExpanded && resolvedDescription.length > 210
                            ? 'max-h-36 overflow-hidden'
                            : ''
                        }`}
                      >
                        {resolvedDescription
                          ? renderFormattedDescription(resolvedDescription, (secs) => {
                              handleSeekToSeconds(secs);
                            })
                          : 'No description provided.'}
                      </div>

                      {resolvedDescription.length > 210 && (
                        !isDescriptionExpanded ? (
                          <div
                            className={`pt-8 -mt-10 relative flex justify-center bg-gradient-to-t ${
                              isLight
                                ? 'from-zinc-100 via-zinc-100/90 to-transparent'
                                : 'from-[#161922] via-[#161922]/90 to-transparent'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setIsDescriptionExpanded(true)}
                              className={`yt-press px-5 py-1.5 rounded-full text-xs font-semibold ${
                                isLight
                                  ? 'bg-zinc-200 hover:bg-zinc-300 text-zinc-900'
                                  : 'bg-white/[0.12] hover:bg-white/[0.2] text-white'
                              }`}
                            >
                              See more
                            </button>
                          </div>
                        ) : (
                          <div className="mt-3 pt-2 border-t border-white/[0.08] flex justify-start">
                            <button
                              type="button"
                              onClick={() => setIsDescriptionExpanded(false)}
                              className={`yt-press px-4 py-1.5 rounded-full text-xs font-semibold ${
                                isLight
                                  ? 'bg-zinc-200 hover:bg-zinc-300 text-zinc-900'
                                  : 'bg-white/[0.1] hover:bg-white/[0.18] text-zinc-200'
                              }`}
                            >
                              Show less
                            </button>
                          </div>
                        )
                      )}
                    </div>

                    {/* Channel Card + Quick Videos / About Links */}
                    <div className={`pt-3 border-t space-y-3 ${isLight ? 'border-zinc-200' : 'border-white/[0.08]'}`}>
                      <div className="flex items-center justify-between gap-3">
                        <div
                          onClick={() => {
                            setShowDescription(false);
                            onOpenChannel?.(video.channelId, video.channelTitle, video.channelAvatar);
                          }}
                          className="yt-press-subtle flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                        >
                          <img
                            src={video.channelAvatar}
                            alt={video.channelTitle}
                            className="w-10 h-10 rounded-full object-cover border border-white/15 flex-shrink-0"
                          />
                          <div className="min-w-0">
                            <p className={`text-sm font-bold truncate ${isLight ? 'text-zinc-950' : 'text-white'}`}>
                              {video.channelTitle}
                            </p>
                            {resolvedSubscriberCount && (
                              <p className={`text-xs truncate ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                                {resolvedSubscriberCount}
                              </p>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onToggleSubscribe?.(video.channelId)}
                          className={`yt-press flex-shrink-0 px-4 py-2 rounded-full text-xs font-semibold ${
                            isSubscribed
                              ? isLight ? 'bg-zinc-200 text-zinc-900' : 'bg-white/15 text-zinc-100'
                              : isLight ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-950'
                          }`}
                        >
                          {isSubscribed ? 'Subscribed' : 'Subscribe'}
                        </button>
                      </div>

                      <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setShowDescription(false);
                            onOpenChannel?.(video.channelId, video.channelTitle, video.channelAvatar);
                          }}
                          className={`yt-press flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold border flex-shrink-0 ${
                            isLight
                              ? 'bg-white border-zinc-300 text-zinc-800 hover:bg-zinc-100'
                              : 'bg-white/[0.06] border-white/[0.12] text-zinc-100 hover:bg-white/[0.12]'
                          }`}
                        >
                          <PlayIcon size={13} />
                          <span>Videos</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowDescription(false);
                            onOpenChannel?.(video.channelId, video.channelTitle, video.channelAvatar);
                          }}
                          className={`yt-press flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold border flex-shrink-0 ${
                            isLight
                              ? 'bg-white border-zinc-300 text-zinc-800 hover:bg-zinc-100'
                              : 'bg-white/[0.06] border-white/[0.12] text-zinc-100 hover:bg-white/[0.12]'
                          }`}
                        >
                          <SeriesFilmIcon size={13} />
                          <span>About</span>
                        </button>
                      </div>
                    </div>

                    {/* Video Details Exact Metadata Rows */}
                    <div className={`pt-3 border-t space-y-2.5 ${isLight ? 'border-zinc-200' : 'border-white/[0.08]'}`}>
                      <h3 className={`text-sm font-bold ${isLight ? 'text-zinc-950' : 'text-white'}`}>
                        Video details
                      </h3>
                      <div className="space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-4 py-1">
                          <span className={isLight ? 'text-zinc-500' : 'text-zinc-400'}>Date</span>
                          <span className={`font-semibold tabular-nums ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
                            {dateParts.full}
                          </span>
                        </div>
                        {!hideViews && resolvedViews > 0 && (
                          <div className="flex items-center justify-between gap-4 py-1">
                            <span className={isLight ? 'text-zinc-500' : 'text-zinc-400'}>Views</span>
                            <span className={`font-semibold tabular-nums ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
                              {resolvedViews.toLocaleString()}
                            </span>
                          </div>
                        )}
                        {likeCount !== null && likeCount > 0 && (
                          <div className="flex items-center justify-between gap-4 py-1">
                            <span className={isLight ? 'text-zinc-500' : 'text-zinc-400'}>Likes</span>
                            <span className={`font-semibold tabular-nums ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
                              {likeCount.toLocaleString()}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          ) : (
            <>
          {/* Title & Metadata Trigger (tapping opens the Description sheet below the pinned video) */}
          <div className="rounded-2xl">
            <button
              id="player-title-description-toggle"
              type="button"
              onClick={() => setShowDescription(true)}
              aria-expanded={showDescription}
              className={`w-full text-left rounded-xl px-1.5 py-1 -mx-1.5 yt-press-subtle cursor-pointer ${
                isLight ? 'active:bg-slate-200/60' : 'active:bg-white/[0.06]'
              }`}
            >
              <h1 className={`text-base sm:text-xl font-bold leading-snug tracking-tight ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
                {video.title}
              </h1>
              <div className={`flex flex-wrap items-center gap-1.5 mt-1 text-xs ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
                {!hideViews && resolvedViews > 0 && (
                  <span>{formatCompactMetric(resolvedViews)} views</span>
                )}
                {!hideViews && resolvedViews > 0 && video.publishedAt && <span aria-hidden="true">·</span>}
                {video.publishedAt && <span>{video.publishedAt}</span>}
                {sponsorSegments.length > 0 && (preferences?.sponsorBlockEnabled ?? true) && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-emerald-500 font-medium">
                      <SponsorBoltIcon size={11} />
                      <span>{sponsorSegments.length} skips</span>
                    </span>
                  </>
                )}
                <span className={`font-semibold ml-1 ${isLight ? 'text-zinc-900' : 'text-zinc-200'}`}>
                  more
                </span>
              </div>
            </button>
          </div>

          {/* Channel Bar & Horizontal Scrolling Engagement Pills */}
          <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2.5 border-y ${isLight ? 'border-slate-200' : 'border-slate-800/80'}`}>
            <div className="flex items-center justify-between sm:justify-start gap-3 min-w-0">
              <div
                onClick={() => onOpenChannel?.(video.channelId, video.channelTitle, video.channelAvatar)}
                className="flex items-center gap-2.5 cursor-pointer group/ch min-w-0 flex-1 yt-press-subtle"
              >
                <img
                  src={video.channelAvatar}
                  alt={video.channelTitle}
                  className="w-10 h-10 rounded-full object-cover border border-slate-700/60 shadow-sm flex-shrink-0 group-hover/ch:border-red-500 transition-colors"
                />
                <div className="min-w-0">
                  <p className={`text-sm font-semibold truncate group-hover/ch:text-red-500 transition-colors ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
                    {video.channelTitle}
                  </p>
                  {resolvedSubscriberCount && (
                    <p className={`text-[11px] truncate ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      {resolvedSubscriberCount}
                    </p>
                  )}
                </div>
              </div>

              <button
                id="channel-subscribe-btn"
                onClick={() => onToggleSubscribe?.(video.channelId)}
                className={`yt-press flex-shrink-0 px-4 py-2 rounded-full text-xs font-semibold tracking-wide ${
                  isSubscribed
                    ? isLight ? 'bg-zinc-200 hover:bg-zinc-300 text-zinc-900' : 'bg-white/10 hover:bg-white/15 text-zinc-200'
                    : 'bg-red-600 hover:bg-red-500 text-white shadow-sm'
                }`}
              >
                {isSubscribed ? 'Subscribed' : 'Subscribe'}
              </button>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
              {/* Like & Honest RYD Dislike Pill */}
              <div className={`flex items-center rounded-full border p-0.5 flex-shrink-0 ${
                isLight ? 'bg-zinc-100 border-zinc-200' : 'bg-white/[0.06] border-white/[0.1]'
              }`}>
                <button
                  id="like-video-btn"
                  onClick={() => {
                    const nextLiked = !isLiked;
                    setIsLiked(nextLiked);
                    if (likeCount !== null) {
                      setLikeCount((prev) => (prev !== null ? (nextLiked ? prev + 1 : Math.max(0, prev - 1)) : null));
                    }
                    if (isDisliked && nextLiked) {
                      setIsDisliked(false);
                      if (dislikeCount !== null) setDislikeCount((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
                    }
                    if (onToggleLike) onToggleLike(video);
                    else onToggleFavorite?.(video.id);
                  }}
                  className={`yt-press flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium tabular-nums ${
                    isLiked
                      ? 'bg-red-600 text-white font-semibold'
                      : isLight ? 'text-zinc-700 hover:text-zinc-950' : 'text-zinc-200 hover:text-white'
                  }`}
                  title="Like video"
                >
                  <ThumbsUpIcon size={15} filled={isLiked} />
                  <span className="text-[11px]">{likeCount !== null && likeCount > 0 ? formatCompactMetric(likeCount) : 'Like'}</span>
                </button>

                {!hideDislikes && (
                  <>
                    <div className={`w-[1px] h-4 mx-0.5 ${isLight ? 'bg-zinc-300' : 'bg-white/15'}`} />
                    <button
                      id="dislike-video-btn"
                      onClick={() => {
                        const nextDisliked = !isDisliked;
                        setIsDisliked(nextDisliked);
                        if (dislikeCount !== null) {
                          setDislikeCount((prev) => (prev !== null ? (nextDisliked ? prev + 1 : Math.max(0, prev - 1)) : null));
                        }
                        if (isLiked && nextDisliked) {
                          setIsLiked(false);
                          if (likeCount !== null) setLikeCount((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
                        }
                      }}
                      className={`yt-press flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium tabular-nums ${
                        isDisliked
                          ? 'bg-zinc-700 text-red-400 font-semibold'
                          : isLight ? 'text-zinc-500 hover:text-zinc-900' : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                      title={rydUnavailable ? 'Return YouTube Dislike count unavailable' : 'Dislike (Return YouTube Dislike)'}
                    >
                      <ThumbsDownIcon size={15} filled={isDisliked} />
                      {dislikeCount !== null && dislikeCount > 0 && (
                        <span className="text-[11px]">{formatCompactMetric(dislikeCount)}</span>
                      )}
                    </button>
                  </>
                )}
              </div>

              <button
                id="player-download-media-btn"
                onClick={() => onOpenDownload?.(video)}
                className={`yt-press flex-shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium border ${
                  isLight
                    ? 'bg-red-50 hover:bg-red-100 text-red-700 border-red-200'
                    : 'bg-red-600/15 hover:bg-red-600/25 text-red-400 border-red-500/30'
                }`}
                title="Inspect formats & download media"
              >
                <DownloadIcon size={15} />
                <span>Download</span>
              </button>

              {onOpenPlaylistPicker && (
                <button
                  id="player-save-playlist-btn"
                  onClick={() => onOpenPlaylistPicker(video)}
                  className={`yt-press flex-shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium ${
                    isLight ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-200' : 'bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 border border-white/[0.08]'
                  }`}
                  title="Save to playlist or Watch Later"
                >
                  <PlaylistsIcon size={15} />
                  <span>Save</span>
                </button>
              )}

              <button
                id="share-video-btn"
                onClick={handleShare}
                className={`yt-press flex-shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium ${
                  isLight ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-200' : 'bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 border border-white/[0.08]'
                }`}
              >
                {copiedLink ? <CheckIcon size={15} className="text-emerald-500" /> : <ShareIcon size={15} />}
                <span>{copiedLink ? 'Copied' : 'Share'}</span>
              </button>
            </div>
          </div>

          {/* YouTube Mobile Style Comments Preview Card */}
          {!hideComments && (
            <div
              className={`rounded-2xl border overflow-hidden transition-colors ${
                isLight ? 'bg-zinc-100/80 border-zinc-200' : 'bg-white/[0.05] border-white/[0.08]'
              }`}
            >
              <button
                id="comments-toggle-btn"
                type="button"
                onClick={() => setShowComments((prev) => !prev)}
                className={`w-full text-left p-3.5 yt-press-subtle cursor-pointer ${
                  isLight ? 'hover:bg-zinc-200/60' : 'hover:bg-white/[0.04]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span className={`text-sm font-semibold ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
                      Comments
                    </span>
                    {commentsList.length > 0 && (
                      <span className={`text-xs font-normal tabular-nums ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                        {formatCompactMetric(commentsList.length)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {showComments ? (
                      <span className="text-[11px] font-semibold text-red-500">Close</span>
                    ) : (
                      <div className="flex items-center gap-1">
                        <span className={`w-2.5 h-1.5 rounded-full ${isLight ? 'bg-zinc-900' : 'bg-zinc-100'}`} />
                        <span className={`w-1.5 h-1.5 rounded-full ${isLight ? 'bg-zinc-400' : 'bg-zinc-500'}`} />
                      </div>
                    )}
                  </div>
                </div>

                {!showComments && (
                  <div className="flex items-center gap-2.5 mt-2">
                    {isLoadingComments ? (
                      <span className={`text-xs ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>Loading comments...</span>
                    ) : commentsList[0] ? (
                      <>
                        <img
                          src={commentsList[0].authorAvatar}
                          alt={commentsList[0].author}
                          className="w-6 h-6 rounded-full object-cover flex-shrink-0"
                        />
                        <p className={`text-xs truncate ${isLight ? 'text-zinc-700' : 'text-zinc-200'}`}>
                          {commentsList[0].text}
                        </p>
                      </>
                    ) : (
                      <p className={`text-xs ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                        Tap to view comments or add a note
                      </p>
                    )}
                  </div>
                )}
              </button>

              {showComments && (
                <div className={`px-3.5 pb-4 pt-2 border-t space-y-3 ${isLight ? 'border-zinc-200 bg-white/70' : 'border-white/[0.08] bg-black/20'}`}>
                  <form onSubmit={handleAddComment} className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Add a timestamp note (e.g. 02:15)..."
                      value={commentInput}
                      onChange={(e) => setCommentInput(e.target.value)}
                      className={`flex-1 border rounded-xl px-3 py-2 text-xs outline-none focus:border-red-500 ${
                        isLight
                          ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                          : 'bg-slate-800/90 border-slate-700/80 text-slate-100 placeholder-slate-500'
                      }`}
                    />
                    <button
                      type="submit"
                      disabled={!commentInput.trim()}
                      className="yt-press px-4 py-2 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold"
                    >
                      Post
                    </button>
                  </form>

                  {isLoadingComments ? (
                    <div className="py-5 flex items-center justify-center gap-2 text-xs text-slate-400">
                      <SpinnerIcon size={16} className="text-red-500" />
                      <span>Loading YouTube comments...</span>
                    </div>
                  ) : commentsList.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-3">No comments available for this video.</p>
                  ) : (
                    <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                      {commentsList.map((c) => (
                        <div
                          key={c.id}
                          className={`flex items-start gap-2.5 p-2.5 rounded-xl border ${
                            isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/50 border-white/[0.06]'
                          }`}
                        >
                          <img src={c.authorAvatar} alt={c.author} className="w-7 h-7 rounded-full object-cover flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className={`text-xs font-semibold ${isLight ? 'text-slate-900' : 'text-slate-200'}`}>{c.author}</span>
                              <span className="text-[10px] text-slate-400">{c.timeAgo}</span>
                            </div>
                            <p className={`text-xs mt-0.5 leading-relaxed break-words ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                              {renderTextWithClickableTimestamps(c.text, handleSeekToSeconds)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Active Playback Queue Panel (When videos are queued or Play All is active) */}
          {playQueue.length > 0 && (
            <div className={`p-4 rounded-2xl border space-y-3 ${
              isLight ? 'bg-white border-zinc-200' : 'bg-white/[0.03] border-white/[0.08]'
            }`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <QueueAddIcon size={16} className="text-red-500" />
                  <h3 className={`text-xs sm:text-sm font-bold ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
                    Up Next Queue ({playQueue.length})
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  {onPlayNextInQueue && (
                    <button
                      onClick={onPlayNextInQueue}
                      className="px-3 py-1 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold flex items-center gap-1 active:scale-95"
                    >
                      <FastForwardIcon size={12} />
                      <span>Play Next</span>
                    </button>
                  )}
                  {onClearQueue && (
                    <button
                      onClick={onClearQueue}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold ${
                        isLight ? 'bg-slate-100 text-slate-600 hover:text-red-600' : 'bg-white/[0.06] text-slate-400 hover:text-red-400'
                      }`}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {playQueue.map((qv, idx) => (
                  <div
                    key={`queue-${qv.id}-${idx}`}
                    onClick={() => onSelectRelatedVideo?.(qv)}
                    className={`flex items-center justify-between gap-3 p-2 rounded-xl cursor-pointer transition-colors ${
                      isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-[10px] font-mono text-slate-500 w-4">{idx + 1}.</span>
                      <img src={qv.thumbnail} alt="" className="w-14 h-8 rounded-lg object-cover flex-shrink-0" />
                      <div className="min-w-0">
                        <p className={`text-xs font-semibold truncate ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>{qv.title}</p>
                        <p className="text-[10px] text-slate-400 truncate">{qv.channelTitle} · {qv.duration}</p>
                      </div>
                    </div>
                    {onRemoveFromQueue && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveFromQueue(qv.id);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-400"
                        title="Remove from queue"
                      >
                        <TrashIcon size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Episodic Series Navigator */}
          {seriesData?.isEpisodic && (
            <div className={`p-4 rounded-2xl border space-y-3 ${
              isLight ? 'bg-red-50/70 border-red-200' : 'bg-white/[0.03] border-white/[0.08]'
            }`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-red-600 flex items-center justify-center text-white">
                    <SeriesFilmIcon size={16} />
                  </div>
                  <div>
                    <h3 className={`text-xs sm:text-sm font-bold flex items-center gap-2 ${isLight ? 'text-slate-900' : 'text-white'}`}>
                      <span>{seriesData.seriesTitle}</span>
                      <span className="text-red-500 text-xs font-semibold">
                        · Ep {seriesData.currentEpisode}
                      </span>
                    </h3>
                    <p className={`text-[11px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                      Detected series playlist
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {seriesData.prevEpisode && (
                    <button
                      onClick={() => onSelectRelatedVideo?.(seriesData.prevEpisode!)}
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-semibold ${
                        isLight ? 'bg-white border-slate-300 text-slate-700' : 'bg-white/[0.06] border-white/[0.08] text-slate-200'
                      }`}
                    >
                      <ChevronLeftIcon size={14} />
                      <span>Ep {seriesData.prevEpisodeNumber}</span>
                    </button>
                  )}
                  {seriesData.nextEpisode && (
                    <button
                      onClick={() => onSelectRelatedVideo?.(seriesData.nextEpisode!)}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-sm"
                    >
                      <span>Next: Ep {seriesData.nextEpisodeNumber}</span>
                      <FastForwardIcon size={13} />
                    </button>
                  )}
                  {seriesData.allEpisodes.length > 0 && (
                    <button
                      onClick={() => setShowEpisodesModal(!showEpisodesModal)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold ${
                        showEpisodesModal
                          ? 'bg-red-600 text-white border-red-500'
                          : isLight ? 'bg-white border-slate-300 text-slate-700' : 'bg-white/[0.06] border-white/[0.08] text-slate-200'
                      }`}
                    >
                      <LayersIcon size={14} />
                      <span>All ({seriesData.allEpisodes.length})</span>
                    </button>
                  )}
                </div>
              </div>

              {showEpisodesModal && seriesData.allEpisodes.length > 0 && (
                <div className="pt-3 border-t border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
                  {seriesData.allEpisodes.map((ep) => {
                    const isCurrent = ep.id === video.id;
                    return (
                      <div
                        key={ep.id}
                        onClick={() => !isCurrent && onSelectRelatedVideo?.(ep)}
                        className={`flex items-center gap-2.5 p-2 rounded-xl border cursor-pointer transition-all ${
                          isCurrent
                            ? 'bg-red-600/20 border-red-500/50'
                            : isLight ? 'bg-white border-slate-200 hover:border-red-300' : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.08]'
                        }`}
                      >
                        <img src={ep.thumbnail} alt={ep.title} className="w-16 aspect-video rounded-lg object-cover flex-shrink-0" />
                        <div className="min-w-0">
                          <p className={`text-xs font-medium truncate ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>{ep.title}</p>
                          <span className="text-[10px] text-slate-400">{isCurrent ? 'Playing' : ep.publishedAt}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Key Moments / Chapters Shelf */}
          {parsedChapters.length > 0 && (
            <div className={`p-3.5 rounded-2xl border space-y-2.5 ${
              isLight ? 'bg-white border-zinc-200' : 'bg-white/[0.03] border-white/[0.08]'
            }`}>
              <div className="flex items-center justify-between">
                <h3 className={`text-xs font-bold flex items-center gap-1.5 ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
                  <ChaptersListIcon size={14} className="text-red-500" />
                  <span>Chapters ({parsedChapters.length})</span>
                </h3>
                <span className="text-[10px] text-slate-400 font-mono">Click to seek</span>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                {parsedChapters.map((ch, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSeekToSeconds(ch.timeSeconds)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-left transition-all active:scale-95 flex-shrink-0 group ${
                      isLight
                        ? 'bg-slate-50 hover:bg-red-50 border-slate-200 hover:border-red-300'
                        : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.07] hover:border-red-500/40'
                    }`}
                  >
                    <span className="px-1.5 py-0.5 rounded-md bg-red-600/20 text-red-500 text-[10px] font-mono font-bold">
                      {ch.timeDisplay}
                    </span>
                    <span className={`text-xs font-medium truncate max-w-[140px] ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                      {ch.title}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Up Next / Related Videos (Powered by YouTube watch_next_feed + topic match) */}
          {!hideRelated && resolvedRelatedVideos.length > 0 && (
            <div className={`pt-4 border-t ${isLight ? 'border-slate-200' : 'border-slate-800/80'}`}>
              <h3 className={`text-sm font-bold mb-3 flex items-center gap-2 ${isLight ? 'text-slate-900' : 'text-slate-200'}`}>
                <PlaylistsIcon size={16} className="text-red-500" />
                Up Next
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {resolvedRelatedVideos.map((rv) => (
                  <div
                    key={rv.id}
                    onClick={() => onSelectRelatedVideo?.(rv)}
                    className={`yt-press-subtle flex gap-3 p-2 rounded-xl border cursor-pointer group ${
                      isLight
                        ? 'bg-white hover:bg-slate-50 border-slate-200 hover:border-red-300'
                        : 'bg-slate-900/60 hover:bg-slate-800/80 border-slate-800/60 hover:border-red-500/30'
                    }`}
                  >
                    <div className="relative w-28 h-16 bg-black rounded-lg overflow-hidden flex-shrink-0">
                      <img src={rv.thumbnail} alt={rv.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      <span className="absolute bottom-1 right-1 bg-black/80 px-1.5 py-0.5 rounded text-[10px] font-mono text-white">
                        {rv.duration}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-center">
                      <h4 className={`text-xs font-semibold line-clamp-2 leading-snug group-hover:text-red-500 transition-colors ${
                        isLight ? 'text-slate-900' : 'text-slate-200'
                      }`}>
                        {rv.title}
                      </h4>
                      <p
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenChannel?.(rv.channelId, rv.channelTitle, rv.channelAvatar);
                        }}
                        className="text-[11px] text-slate-400 hover:text-red-400 hover:underline mt-1 truncate"
                      >
                        {rv.channelTitle}
                      </p>
                      <div className="flex items-center justify-between mt-0.5">
                        {!hideViews && rv.views > 0 && (
                          <span className="text-[10px] text-slate-500">{formatCompactMetric(rv.views)} views</span>
                        )}
                        {onAddToQueue && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onAddToQueue(rv);
                            }}
                            className="yt-press p-1 rounded-md text-slate-400 hover:text-red-400"
                            title="Add to Queue"
                          >
                            <QueueAddIcon size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
            </>
          )}
        </div>
      )}
    </div>
    </>
  );
};
