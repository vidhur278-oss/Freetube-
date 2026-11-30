import React, { useState, useRef } from 'react';
import {
  Play, Bookmark, Clock, MoreVertical,
  CheckCircle2, Share2, Check, ListPlus, Search, X,
  RotateCcw, Compass, EyeOff, UserX, LayoutGrid,
  ThumbsUp, Sparkles, Tv
} from 'lucide-react';
import { Video, ThemeMode, SeriesRadarItem } from '../types';
import { WatchLaterCarousel } from '../components/WatchLaterCarousel';

interface DashboardViewProps {
  videos: Video[];
  onSelectVideo: (video: Video) => void;
  onToggleFavorite: (id: string) => void;
  onToggleWatchLater?: (id: string) => void;
  onAddToQueue?: (video: Video) => void;
  onOpenPlaylistPicker?: (video: Video) => void;
  hideViews?: boolean;
  searchFilter?: string;
  onSelectCategory?: (category: string) => void;
  isLoading?: boolean;
  onClearSearch?: () => void;
  isSearchActive?: boolean;
  watchLaterVideos?: Video[];
  onOpenWatchLaterCarousel?: () => void;
  onOpenExplore?: () => void;
  onOpenChannel?: (channelId: string, channelTitle: string, channelAvatar?: string) => void;
  onRefresh?: () => Promise<void> | void;
  isRefreshing?: boolean;
  onNotInterested?: (videoOrId: Video | string, category?: string) => void;
  onUndoNotInterested?: (video: Video) => void;
  onOpenNotInterestedReason?: (video: Video) => void;
  onShowMoreLikeThis?: (video: Video) => void;
  onBlockChannel?: (channelId: string, channelTitle: string) => void;
  onUndoBlockChannel?: (channelId: string, channelTitle: string) => void;
  seriesRadarItems?: SeriesRadarItem[];
  onDismissSeriesRadar?: (seriesKey: string) => void;
  personalizedTopics?: { id: string; label: string; query: string }[];
  onSelectPersonalizedTopic?: (query: string) => void;
  theme?: ThemeMode;
  gridDensity?: '4-col' | '3-col';
  onToggleGridDensity?: () => void;
}

const CATEGORIES = ['All', 'Explore', 'Trending', 'Comedy', 'Movies', 'Music', 'Tech'];

function formatViewsCompact(views: number): string {
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1)}M views`;
  if (views >= 1000) return `${(views / 1000).toFixed(0)}K views`;
  return `${views.toLocaleString()} views`;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  videos,
  onSelectVideo,
  onToggleFavorite,
  onToggleWatchLater,
  onAddToQueue,
  onOpenPlaylistPicker,
  hideViews = false,
  searchFilter = '',
  onSelectCategory,
  isLoading = false,
  onClearSearch: _onClearSearch,
  isSearchActive = false,
  watchLaterVideos = [],
  onOpenWatchLaterCarousel,
  onOpenExplore,
  onOpenChannel,
  onRefresh,
  isRefreshing = false,
  onNotInterested,
  onUndoNotInterested,
  onOpenNotInterestedReason,
  onShowMoreLikeThis,
  onBlockChannel,
  onUndoBlockChannel,
  seriesRadarItems = [],
  onDismissSeriesRadar,
  personalizedTopics = [],
  onSelectPersonalizedTopic,
  theme = 'dark',
  gridDensity = '4-col',
  onToggleGridDensity,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastState, setToastState] = useState<{
    message: string;
    hiddenVideo?: Video;
    blockedChannel?: { id: string; title: string };
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showCarouselInline, setShowCarouselInline] = useState(false);
  const [dismissedSpotlight, setDismissedSpotlight] = useState(false);
  const [pullY, setPullY] = useState<number>(0);
  const touchStartY = useRef<number | null>(null);

  const isLight = theme === 'light';
  const gridColsClass =
    gridDensity === '4-col'
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6';

  const showToast = (
    msg: string,
    extra?: { hiddenVideo?: Video; blockedChannel?: { id: string; title: string } }
  ) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastState({ message: msg, ...extra });
    toastTimerRef.current = setTimeout(() => {
      setToastState(null);
    }, extra ? 4500 : 2400);
  };

  // In-progress videos for "Continue Watching" row
  const continueWatching = videos.filter((v) => v.watchedProgress && v.watchedProgress > 0);

  // Show videos as returned by live search or category feed, only filtering if local search text entered
  const filteredVideos = isSearchActive
    ? videos
    : videos.filter((v) => {
        if (!v) return false;
        if (searchFilter) {
          const matchesSearch =
            v.title.toLowerCase().includes(searchFilter.toLowerCase()) ||
            v.channelTitle.toLowerCase().includes(searchFilter.toLowerCase());
          if (!matchesSearch) return false;
        }
        return true;
      });

  const showSpotlight =
    !dismissedSpotlight &&
    !isSearchActive &&
    !searchFilter &&
    selectedCategory === 'All' &&
    filteredVideos.length > 0;

  const gridVideos = showSpotlight ? filteredVideos.slice(1) : filteredVideos;

  const handleCopyLink = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(`${window.location.origin}/#video-${id}`);
    setCopiedId(id);
    showToast('Link copied to clipboard');
    setTimeout(() => {
      setCopiedId(null);
      setActiveMenuId(null);
    }, 2000);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const scrollY = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
    if (scrollY <= 2 && e.touches[0].clientY <= 160) {
      touchStartY.current = e.touches[0].clientY;
    } else {
      touchStartY.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartY.current === null) return;
    const scrollY = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
    if (scrollY > 2) {
      touchStartY.current = null;
      setPullY(0);
      return;
    }
    const currentY = e.touches[0].clientY;
    const diff = currentY - touchStartY.current;
    if (diff > 0) {
      setPullY(Math.min(diff * 0.45, 80));
    } else {
      touchStartY.current = null;
      setPullY(0);
    }
  };

  const handleTouchEnd = () => {
    if (pullY >= 60 && onRefresh) {
      onRefresh();
    }
    setPullY(0);
    touchStartY.current = null;
  };

  return (
    <div
      id="freetube-dashboard"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="space-y-6 pb-20 relative select-none"
    >
      {/* Pull-to-refresh mobile banner */}
      {pullY > 15 && (
        <div className="flex items-center justify-center -mb-2 animate-in fade-in duration-150">
          <div
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold shadow-lg backdrop-blur-xl ${
              isLight
                ? 'bg-white text-zinc-800 border border-zinc-200'
                : 'bg-[#12151e] text-zinc-200 border border-white/10'
            }`}
          >
            <RotateCcw size={13} className={`text-red-500 transition-transform ${pullY > 45 ? 'rotate-180 animate-spin' : ''}`} />
            <span>{pullY > 45 ? 'Release to refresh feed' : 'Pull down to refresh'}</span>
          </div>
        </div>
      )}

      {/* Dynamic Floating Toast Notification (with Undo & Tell us why actions) */}
      {toastState && (
        <div
          className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2.5 rounded-2xl text-xs font-medium shadow-2xl backdrop-blur-2xl flex items-center gap-2.5 max-w-[92vw] animate-in fade-in slide-in-from-bottom-2 duration-200 ${
            isLight
              ? 'bg-white border border-zinc-200 text-zinc-900 shadow-zinc-300/60'
              : 'bg-[#12151e]/95 border border-white/[0.15] text-zinc-100 shadow-black'
          }`}
        >
          <CheckCircle2 size={15} className="text-emerald-500 flex-shrink-0" />
          <span className="truncate">{toastState.message}</span>
          {toastState.hiddenVideo && onOpenNotInterestedReason && (
            <button
              type="button"
              onClick={() => {
                const v = toastState.hiddenVideo!;
                setToastState(null);
                onOpenNotInterestedReason(v);
              }}
              className="yt-press px-2.5 py-1 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-amber-400 font-semibold whitespace-nowrap text-[11px]"
            >
              Tell us why
            </button>
          )}
          {toastState.hiddenVideo && onUndoNotInterested && (
            <button
              type="button"
              onClick={() => {
                const v = toastState.hiddenVideo!;
                setToastState(null);
                onUndoNotInterested(v);
              }}
              className="yt-press px-2 py-1 rounded-lg text-red-500 hover:bg-red-500/10 font-bold whitespace-nowrap text-[11px]"
            >
              Undo
            </button>
          )}
          {toastState.blockedChannel && onUndoBlockChannel && (
            <button
              type="button"
              onClick={() => {
                const ch = toastState.blockedChannel!;
                setToastState(null);
                onUndoBlockChannel(ch.id, ch.title);
              }}
              className="yt-press px-2 py-1 rounded-lg text-red-500 hover:bg-red-500/10 font-bold whitespace-nowrap text-[11px]"
            >
              Undo
            </button>
          )}
        </div>
      )}

      {/* Category & Personalized Interest Strip */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none flex-1 py-1">
          <button
            id="home-refresh-btn"
            onClick={async () => {
              setActiveTopicId(null);
              if (onRefresh) {
                await onRefresh();
                showToast('Feed refreshed');
              }
            }}
            disabled={isRefreshing}
            className={`yt-press flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold flex-shrink-0 whitespace-nowrap transition-all border ${
              isLight
                ? 'bg-white hover:bg-zinc-100 text-zinc-800 border-zinc-200'
                : 'bg-white/[0.04] hover:bg-white/[0.09] text-zinc-200 border-white/[0.08]'
            }`}
            title="Refresh feed"
          >
            <RotateCcw size={13} className={isRefreshing ? 'animate-spin text-red-500' : 'text-red-500'} />
            <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>

          {CATEGORIES.map((cat) => {
            const isActive = !activeTopicId && selectedCategory === cat;
            return (
              <button
                key={cat}
                id={`category-chip-${cat.toLowerCase()}`}
                onClick={() => {
                  if (cat === 'Explore') {
                    onOpenExplore?.();
                    return;
                  }
                  setActiveTopicId(null);
                  setSelectedCategory(cat);
                  onSelectCategory?.(cat);
                }}
                className={`yt-press flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border ${
                  isActive
                    ? 'bg-red-600 text-white border-red-600 shadow-sm'
                    : isLight
                      ? 'bg-white hover:bg-zinc-100 text-zinc-700 border-zinc-200'
                      : 'bg-white/[0.04] hover:bg-white/[0.09] text-zinc-300 border-white/[0.08]'
                }`}
              >
                {cat === 'Explore' && <Compass size={13} className={isActive ? 'text-white' : 'text-red-500'} />}
                <span>{cat}</span>
              </button>
            );
          })}

          {/* Learned Personalized Interest Chips */}
          {personalizedTopics.slice(0, 3).map((topic) => {
            const isActive = activeTopicId === topic.id;
            return (
              <button
                key={topic.id}
                onClick={() => {
                  setActiveTopicId(topic.id);
                  setSelectedCategory('All');
                  onSelectPersonalizedTopic?.(topic.query);
                }}
                className={`yt-press flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border ${
                  isActive
                    ? 'bg-red-600 text-white border-red-600 shadow-sm'
                    : isLight
                      ? 'bg-red-50/70 hover:bg-red-100/70 text-red-700 border-red-200/80'
                      : 'bg-red-500/[0.09] hover:bg-red-500/[0.16] text-red-300 border-red-500/25'
                }`}
              >
                <Sparkles size={11} className={isActive ? 'text-white' : 'text-red-400'} />
                <span>{topic.label}</span>
              </button>
            );
          })}
        </div>

        {/* Quick Watch Later Toggle */}
        {watchLaterVideos.length > 0 && (
          <button
            onClick={() => {
              if (onOpenWatchLaterCarousel) {
                onOpenWatchLaterCarousel();
              } else {
                setShowCarouselInline(!showCarouselInline);
              }
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold flex-shrink-0 active:scale-95 transition-all border ${
              isLight
                ? 'bg-white hover:bg-zinc-100 text-zinc-700 border-zinc-200'
                : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.08] text-zinc-200'
            }`}
          >
            <Clock size={13} className="text-red-500" />
            <span className="hidden sm:inline">Watch Later</span>
            <span className="px-1.5 py-0.2 bg-red-600/15 text-red-500 text-[10px] rounded-md font-mono font-bold">
              {watchLaterVideos.length}
            </span>
          </button>
        )}
      </div>

      {/* Inline Watch Later Carousel if toggled */}
      {showCarouselInline && watchLaterVideos.length > 0 && (
        <div
          className={`p-4 rounded-2xl border relative ${
            isLight ? 'bg-white border-zinc-200' : 'bg-[#12151e] border-white/[0.08]'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <h3 className={`text-xs font-bold flex items-center gap-1.5 ${isLight ? 'text-zinc-900' : 'text-zinc-200'}`}>
              <Clock size={14} className="text-red-500" />
              <span>Watch Later Queue</span>
            </h3>
            <button
              onClick={() => setShowCarouselInline(false)}
              className={`text-xs p-1 ${isLight ? 'text-zinc-500 hover:text-zinc-900' : 'text-zinc-400 hover:text-zinc-200'}`}
            >
              <X size={14} />
            </button>
          </div>
          <WatchLaterCarousel
            videos={watchLaterVideos}
            onSelectVideo={onSelectVideo}
            onRemoveFromWatchLater={(id) => onToggleWatchLater?.(id)}
          />
        </div>
      )}

      {/* Continue Watching Section */}
      {!isSearchActive && !searchFilter && selectedCategory === 'All' && continueWatching.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className={`text-sm font-bold flex items-center gap-2 ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
              <Clock size={15} className="text-red-500" />
              <span>Continue Watching</span>
            </h2>
            <span className={`text-[11px] font-medium ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
              Resume playback
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {continueWatching.map((v) => (
              <div
                key={`cw-${v.id}`}
                onClick={() => onSelectVideo(v)}
                className={`flex gap-3 p-2.5 rounded-2xl border cursor-pointer transition-all duration-200 group ${
                  isLight
                    ? 'bg-white hover:bg-zinc-50 border-zinc-200 hover:border-zinc-300 shadow-sm'
                    : 'bg-[#12151e] hover:bg-white/[0.06] border-white/[0.07] hover:border-white/[0.15]'
                }`}
              >
                <div className="relative w-28 h-[64px] bg-black rounded-xl overflow-hidden flex-shrink-0">
                  <img
                    src={v.thumbnail}
                    alt={v.title}
                    className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                  />
                  <div className="absolute bottom-1 right-1 bg-black/85 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium text-white">
                    {v.duration}
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-white/20 overflow-hidden">
                    <div className="bg-red-600 h-full" style={{ width: `${v.watchedProgress}%` }} />
                  </div>
                </div>

                <div className="flex-1 min-w-0 flex flex-col justify-center">
                  <h3
                    className={`text-xs font-semibold line-clamp-2 leading-snug group-hover:text-red-500 transition-colors ${
                      isLight ? 'text-zinc-900' : 'text-zinc-100'
                    }`}
                  >
                    {v.title}
                  </h3>
                  <p className={`text-[11px] mt-1 truncate ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
                    {v.channelTitle} · {v.watchedProgress}%
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Cross-Channel Next Episode / Part / Season Radar */}
      {!isSearchActive && !searchFilter && !activeTopicId && selectedCategory === 'All' && seriesRadarItems.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className={`text-sm font-bold flex items-center gap-2 ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
              <Tv size={15} className="text-red-500" />
              <span>Next Episode Ready</span>
            </h2>
            <span className={`text-[11px] font-medium ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
              Based on series you watched
            </span>
          </div>

          <div className="flex gap-3.5 overflow-x-auto pb-1.5 scrollbar-none">
            {seriesRadarItems.map((item) => (
              <div
                key={`radar-${item.seriesKey}`}
                onClick={() => onSelectVideo(item.video)}
                className={`yt-press relative w-64 sm:w-72 flex-shrink-0 rounded-2xl border overflow-hidden cursor-pointer transition-all group ${
                  isLight
                    ? 'bg-white hover:bg-zinc-50 border-zinc-200 shadow-sm'
                    : 'bg-[#12151e] hover:bg-[#171b26] border-white/[0.08] hover:border-red-500/35'
                }`}
              >
                <div className="relative aspect-video w-full bg-black overflow-hidden">
                  <img
                    src={item.video.thumbnail}
                    alt={item.video.title}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    loading="lazy"
                  />
                  <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-bold shadow">
                    {item.nextLabel} Ready
                  </div>
                  {onDismissSeriesRadar && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDismissSeriesRadar(item.seriesKey);
                      }}
                      title="Dismiss this series"
                      aria-label="Dismiss this series"
                      className="absolute top-2 right-2 p-1 rounded-lg bg-black/70 hover:bg-black text-white/80 hover:text-white transition-colors"
                    >
                      <X size={12} />
                    </button>
                  )}
                  <div className="absolute bottom-1.5 right-1.5 bg-black/85 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium text-white">
                    {item.video.duration}
                  </div>
                </div>

                <div className="p-3 space-y-1">
                  <h3
                    className={`text-xs font-semibold line-clamp-2 leading-snug group-hover:text-red-500 transition-colors ${
                      isLight ? 'text-zinc-900' : 'text-zinc-100'
                    }`}
                  >
                    {item.video.title}
                  </h3>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className={`truncate font-medium ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
                      {item.video.channelTitle}
                    </span>
                    {item.crossChannel && (
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-semibold flex-shrink-0 ${
                          isLight ? 'bg-amber-100 text-amber-800' : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        Different channel
                      </span>
                    )}
                  </div>
                  <p className={`text-[10px] truncate ${isLight ? 'text-zinc-500' : 'text-zinc-500'}`}>
                    After {item.watchedLabel} · {item.seriesTitle}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Video Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <h2 className={`text-base sm:text-lg font-bold flex items-center gap-2 tracking-tight ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
            {isSearchActive
              ? `Results for "${searchFilter}"`
              : searchFilter
                ? `Filtered: "${searchFilter}"`
                : activeTopicId
                  ? personalizedTopics.find((t) => t.id === activeTopicId)?.label || 'For You'
                  : selectedCategory !== 'All'
                    ? `${selectedCategory} Videos`
                    : 'Home Feed'}
          </h2>

          <div className="flex items-center gap-3">
            <span className={`text-xs font-medium ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
              {filteredVideos.length} {filteredVideos.length === 1 ? 'video' : 'videos'}
            </span>
            {onToggleGridDensity && (
              <button
                onClick={onToggleGridDensity}
                title={`Switch to ${gridDensity === '4-col' ? '3-column' : '4-column'} desktop grid`}
                className={`hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                  isLight
                    ? 'bg-white border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50'
                    : 'bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.08]'
                }`}
              >
                <LayoutGrid size={12} />
                <span>{gridDensity === '4-col' ? '4-col' : '3-col'}</span>
              </button>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className={`grid ${gridColsClass}`}>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((idx) => (
              <div
                key={`skeleton-${idx}`}
                className={`flex flex-col border rounded-2xl overflow-hidden ${
                  isLight ? 'bg-white border-zinc-200' : 'bg-[#12151e] border-white/[0.06]'
                }`}
              >
                <div className={`aspect-video w-full ft-shimmer ${isLight ? 'bg-zinc-200' : 'bg-white/[0.05]'}`} />
                <div className="p-3.5 flex gap-3">
                  <div className={`w-9 h-9 rounded-full flex-shrink-0 ft-shimmer ${isLight ? 'bg-zinc-200' : 'bg-white/[0.06]'}`} />
                  <div className="flex-1 space-y-2">
                    <div className={`h-3.5 rounded w-4/5 ft-shimmer ${isLight ? 'bg-zinc-200' : 'bg-white/[0.06]'}`} />
                    <div className={`h-2.5 rounded w-1/2 ft-shimmer ${isLight ? 'bg-zinc-100' : 'bg-white/[0.04]'}`} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : filteredVideos.length === 0 ? (
          <div
            className={`py-12 px-6 text-center rounded-2xl border max-w-lg mx-auto space-y-4 ${
              isLight ? 'bg-white border-zinc-200 shadow-sm' : 'bg-[#12151e] border-white/[0.07]'
            }`}
          >
            <div
              className={`w-12 h-12 rounded-2xl border flex items-center justify-center mx-auto ${
                isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-500' : 'bg-white/[0.04] border-white/[0.08] text-zinc-400'
              }`}
            >
              <Search size={22} className="text-red-500" />
            </div>
            <div>
              <h3 className={`text-sm font-bold ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>No videos found</h3>
              <p className={`text-xs mt-1 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                Try another search or pick a category below:
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {['All', 'Trending', 'Comedy', 'Music', 'Movies', 'Tech'].map((topic) => (
                <button
                  key={topic}
                  onClick={() => {
                    setSelectedCategory(topic);
                    onSelectCategory?.(topic);
                  }}
                  className={`px-3.5 py-1.5 rounded-xl border text-xs font-medium transition-all active:scale-95 ${
                    isLight
                      ? 'bg-zinc-50 hover:bg-zinc-100 border-zinc-200 text-zinc-700'
                      : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.08] text-zinc-300 hover:text-white'
                  }`}
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Sleek Dismissible Featured Card */}
            {showSpotlight && (
              <div
                id="home-featured-spotlight"
                onClick={() => onSelectVideo(filteredVideos[0])}
                className={`ft-card-reveal relative rounded-2xl overflow-hidden group cursor-pointer border transition-all duration-200 hover:-translate-y-0.5 ${
                  isLight
                    ? 'bg-white border-zinc-200 shadow-sm hover:border-zinc-300 hover:shadow-md'
                    : 'bg-[#12151e] border-white/[0.08] hover:border-white/[0.16]'
                }`}
              >
                <div className="relative aspect-video sm:aspect-[24/8] w-full overflow-hidden bg-black">
                  <img
                    src={filteredVideos[0].thumbnail}
                    alt={filteredVideos[0].title}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500 ease-out"
                  />
                  <div
                    className={`hidden sm:block absolute inset-0 ${
                      isLight
                        ? 'bg-gradient-to-t from-white via-white/55 to-transparent'
                        : 'bg-gradient-to-t from-[#0b0d12] via-[#0b0d12]/45 to-transparent'
                    }`}
                  />

                  {/* Top Pick label */}
                  <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-600 text-white text-[11px] font-bold shadow">
                    <span>Top Pick</span>
                  </div>

                  {/* Duration & Dismiss Controls */}
                  <div className="absolute top-3 right-3 flex items-center gap-2 z-10">
                    <div className="px-2 py-0.5 rounded-md bg-black/85 text-white font-mono text-[10px]">
                      {filteredVideos[0].duration}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDismissedSpotlight(true);
                      }}
                      title="Dismiss Top Pick banner"
                      aria-label="Dismiss Top Pick banner"
                      className="p-1.5 rounded-lg bg-black/70 hover:bg-black text-white/80 hover:text-white transition-colors"
                    >
                      <X size={13} />
                    </button>
                  </div>
                </div>

                {/* Details Body: Stacked cleanly below image on mobile, gradient overlay on desktop sm+ */}
                <div className="p-3.5 sm:p-0 sm:absolute sm:bottom-5 sm:left-5 sm:right-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 max-w-2xl">
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenChannel?.(filteredVideos[0].channelId, filteredVideos[0].channelTitle, filteredVideos[0].channelAvatar);
                      }}
                      className="flex items-center gap-2 cursor-pointer group/sp hover:opacity-85 transition-opacity"
                      title={`View ${filteredVideos[0].channelTitle}'s channel`}
                    >
                      <img
                        src={filteredVideos[0].channelAvatar}
                        alt={filteredVideos[0].channelTitle}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(filteredVideos[0].channelTitle || 'YT')}&background=1e293b&color=f8fafc`;
                        }}
                        className="w-7 h-7 rounded-full object-cover border border-white/20 group-hover/sp:border-red-500 transition-colors flex-shrink-0"
                      />
                      <span
                        className={`text-xs font-semibold truncate group-hover/sp:text-red-500 transition-colors ${
                          isLight ? 'text-zinc-800' : 'text-zinc-200'
                        }`}
                      >
                        {filteredVideos[0].channelTitle}
                      </span>
                    </div>
                    <h2 className={`text-sm sm:text-xl font-bold line-clamp-2 leading-snug ${isLight ? 'text-zinc-950' : 'text-white'}`}>
                      {filteredVideos[0].title}
                    </h2>
                    <p className={`text-[11px] ${isLight ? 'text-zinc-600' : 'text-zinc-300'}`}>
                      {!hideViews && filteredVideos[0].views > 0 ? `${formatViewsCompact(filteredVideos[0].views)} · ` : ''}
                      {filteredVideos[0].publishedAt}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectVideo(filteredVideos[0]);
                      }}
                      className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs active:scale-95 transition-all shadow-md"
                    >
                      <Play size={14} className="fill-white" />
                      <span>Watch Now</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Video Grid (4 columns on desktop by default, toggleable to 3) */}
            <div className={`grid ${gridColsClass}`}>
              {gridVideos.map((video, idx) => {
                const isInWatchLater = watchLaterVideos.some((w) => w.id === video.id);
                return (
                  <div
                    key={video.id}
                    id={`video-card-${video.id}`}
                    onClick={() => onSelectVideo(video)}
                    style={{ animationDelay: `${Math.min(idx, 7) * 24}ms` }}
                    className={`ft-card-reveal group relative flex flex-col rounded-2xl border overflow-hidden cursor-pointer transition-all duration-200 hover:-translate-y-0.5 ${
                      isLight
                        ? 'bg-white border-zinc-200/90 hover:border-zinc-300 hover:shadow-md'
                        : 'bg-[#12151e] border-white/[0.07] hover:bg-[#171b26] hover:border-white/[0.14]'
                    }`}
                  >
                    {/* Crisp 16:9 Thumbnail Container */}
                    <div className={`relative aspect-video w-full overflow-hidden ${isLight ? 'bg-zinc-200' : 'bg-black'}`}>
                      <img
                        src={video.thumbnail}
                        alt={video.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-400 ease-out"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

                      {/* Floating Quick Actions Menu on Hover */}
                      <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all duration-200 z-20 pointer-events-auto">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleWatchLater?.(video.id);
                            showToast(isInWatchLater ? 'Removed from Watch Later' : 'Added to Watch Later');
                          }}
                          title={isInWatchLater ? 'Remove from Watch Later' : 'Add to Watch Later'}
                          className="p-1.5 rounded-xl bg-black/80 hover:bg-black border border-white/[0.12] text-zinc-200 hover:text-red-400 backdrop-blur-md transition-all active:scale-90"
                        >
                          <Clock size={14} className={isInWatchLater ? 'text-red-400 fill-red-400' : ''} />
                        </button>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(video.id);
                            showToast(video.isFavorite ? 'Removed from Favorites' : 'Saved to Favorites');
                          }}
                          title={video.isFavorite ? 'Remove from Favorites' : 'Save to Favorites'}
                          className="p-1.5 rounded-xl bg-black/80 hover:bg-black border border-white/[0.12] text-zinc-200 hover:text-red-400 backdrop-blur-md transition-all active:scale-90"
                        >
                          <Bookmark size={14} className={video.isFavorite ? 'text-red-400 fill-red-400' : ''} />
                        </button>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddToQueue?.(video);
                            showToast(`Added "${video.title.slice(0, 26)}..." to Queue`);
                          }}
                          title="Add to Play Queue"
                          className="p-1.5 rounded-xl bg-black/80 hover:bg-black border border-white/[0.12] text-zinc-200 hover:text-amber-400 backdrop-blur-md transition-all active:scale-90"
                        >
                          <ListPlus size={14} />
                        </button>

                        <button
                          onClick={(e) => handleCopyLink(video.id, e)}
                          title="Share link"
                          className="p-1.5 rounded-xl bg-black/80 hover:bg-black border border-white/[0.12] text-zinc-200 hover:text-sky-400 backdrop-blur-md transition-all active:scale-90"
                        >
                          {copiedId === video.id ? <Check size={14} className="text-emerald-400" /> : <Share2 size={14} />}
                        </button>
                      </div>

                      {/* Duration badge */}
                      <div className="absolute bottom-2 right-2 bg-black/85 px-1.5 py-0.5 rounded-md text-[11px] font-mono font-medium text-white">
                        {video.duration}
                      </div>

                      {/* Solid crimson watch progress bar */}
                      {video.watchedProgress && video.watchedProgress > 0 ? (
                        <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-white/20 z-10 overflow-hidden">
                          <div className="bg-red-600 h-full" style={{ width: `${video.watchedProgress}%` }} />
                        </div>
                      ) : null}

                      {/* Subtle Center Play Affordance */}
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                        <div className="w-11 h-11 rounded-full bg-red-600/95 text-white flex items-center justify-center shadow-lg transform scale-75 group-hover:scale-100 transition-transform">
                          <Play size={18} className="ml-0.5 fill-white" />
                        </div>
                      </div>
                    </div>

                    {/* Clean Minimalist Card Content Footer */}
                    <div className="p-3.5 flex gap-3 items-start">
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenChannel?.(video.channelId, video.channelTitle, video.channelAvatar);
                        }}
                        className="relative flex-shrink-0 cursor-pointer group/ch"
                        title={`View ${video.channelTitle}'s channel`}
                      >
                        <img
                          src={video.channelAvatar}
                          alt={video.channelTitle}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(video.channelTitle || 'YT')}&background=1e293b&color=f8fafc`;
                          }}
                          className={`w-9 h-9 rounded-full object-cover group-hover/ch:ring-2 group-hover/ch:ring-red-500 transition-all ${
                            isLight ? 'border border-zinc-200' : 'border border-white/[0.08]'
                          }`}
                          loading="lazy"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <h3
                          className={`text-sm font-semibold group-hover:text-red-500 transition-colors line-clamp-2 leading-snug ${
                            isLight ? 'text-zinc-900' : 'text-zinc-100'
                          }`}
                        >
                          {video.title}
                        </h3>

                        <div className={`mt-1 flex items-center gap-1 text-xs ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenChannel?.(video.channelId, video.channelTitle, video.channelAvatar);
                            }}
                            className="truncate hover:text-red-500 transition-colors font-medium cursor-pointer"
                            title={`View ${video.channelTitle}'s channel`}
                          >
                            {video.channelTitle}
                          </span>
                        </div>

                        <div className={`mt-0.5 flex items-center gap-1.5 text-[11px] font-medium ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                          {!hideViews && video.views > 0 && (
                            <>
                              <span>{formatViewsCompact(video.views)}</span>
                              <span>·</span>
                            </>
                          )}
                          <span className="truncate">{video.publishedAt}</span>
                        </div>
                      </div>

                      {/* Three-dots Menu */}
                      <div className="relative flex-shrink-0">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveMenuId(activeMenuId === video.id ? null : video.id);
                          }}
                          className={`p-1.5 rounded-xl transition-colors ${
                            isLight ? 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100' : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]'
                          }`}
                          aria-label="Video options"
                        >
                          <MoreVertical size={16} />
                        </button>

                        {activeMenuId === video.id && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className={`absolute right-0 bottom-full mb-2 w-52 rounded-2xl shadow-2xl p-1.5 z-30 backdrop-blur-2xl animate-in fade-in duration-150 space-y-0.5 border ${
                              isLight
                                ? 'bg-white border-zinc-200 text-zinc-800 shadow-zinc-300/70'
                                : 'bg-[#12151e] border-white/[0.12] text-zinc-200'
                            }`}
                          >
                            <button
                              onClick={() => {
                                onToggleWatchLater?.(video.id);
                                setActiveMenuId(null);
                                showToast(isInWatchLater ? 'Removed from Watch Later' : 'Added to Watch Later');
                              }}
                              className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-xl transition-colors ${
                                isLight ? 'text-zinc-700 hover:bg-zinc-100' : 'text-zinc-200 hover:text-white hover:bg-white/[0.08]'
                              }`}
                            >
                              <Clock size={14} className="text-red-500" />
                              <span>{isInWatchLater ? 'Remove from Watch Later' : 'Save to Watch Later'}</span>
                            </button>

                            <button
                              onClick={() => {
                                if (onOpenPlaylistPicker) {
                                  onOpenPlaylistPicker(video);
                                } else {
                                  onToggleFavorite(video.id);
                                  showToast(video.isFavorite ? 'Removed from Favorites' : 'Saved to Favorites');
                                }
                                setActiveMenuId(null);
                              }}
                              className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-xl transition-colors ${
                                isLight ? 'text-zinc-700 hover:bg-zinc-100' : 'text-zinc-200 hover:text-white hover:bg-white/[0.08]'
                              }`}
                            >
                              <Bookmark size={14} className="text-red-500" />
                              <span>Save to Playlist</span>
                            </button>

                            <button
                              onClick={() => {
                                onAddToQueue?.(video);
                                setActiveMenuId(null);
                                showToast('Added to Play Queue');
                              }}
                              className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-xl transition-colors ${
                                isLight ? 'text-zinc-700 hover:bg-zinc-100' : 'text-zinc-200 hover:text-white hover:bg-white/[0.08]'
                              }`}
                            >
                              <ListPlus size={14} className="text-amber-500" />
                              <span>Add to Play Queue</span>
                            </button>

                            {onShowMoreLikeThis && (
                              <button
                                onClick={() => {
                                  setActiveMenuId(null);
                                  onShowMoreLikeThis(video);
                                }}
                                className={`yt-press w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-xl transition-colors ${
                                  isLight ? 'text-zinc-700 hover:bg-zinc-100' : 'text-zinc-200 hover:text-white hover:bg-white/[0.08]'
                                }`}
                              >
                                <ThumbsUp size={14} className="text-emerald-500" />
                                <span>Show more like this</span>
                              </button>
                            )}

                            <button
                              onClick={() => {
                                onNotInterested?.(video, video.category);
                                setActiveMenuId(null);
                                showToast('Video hidden', { hiddenVideo: video });
                              }}
                              className={`yt-press w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-xl transition-colors ${
                                isLight ? 'text-zinc-700 hover:bg-zinc-100' : 'text-zinc-200 hover:text-white hover:bg-white/[0.08]'
                              }`}
                            >
                              <EyeOff size={14} className="text-amber-500" />
                              <span>Not interested</span>
                            </button>

                            <button
                              onClick={() => {
                                onBlockChannel?.(video.channelId, video.channelTitle);
                                setActiveMenuId(null);
                                showToast(`Won't recommend "${video.channelTitle}"`, {
                                  blockedChannel: { id: video.channelId, title: video.channelTitle },
                                });
                              }}
                              className={`yt-press w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-xl transition-colors ${
                                isLight ? 'text-zinc-700 hover:bg-zinc-100' : 'text-zinc-200 hover:text-white hover:bg-white/[0.08]'
                              }`}
                            >
                              <UserX size={14} className="text-rose-500" />
                              <span>Don&apos;t recommend channel</span>
                            </button>

                            <button
                              onClick={(e) => handleCopyLink(video.id, e)}
                              className={`yt-press w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-xl transition-colors ${
                                isLight ? 'text-zinc-700 hover:bg-zinc-100' : 'text-zinc-200 hover:text-white hover:bg-white/[0.08]'
                              }`}
                            >
                              <Share2 size={14} className="text-sky-500" />
                              <span>Copy link</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

