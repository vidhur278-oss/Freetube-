import React, { useMemo } from 'react';
import { 
  Search, SlidersHorizontal, ArrowLeft, X, Play, Clock, 
  CheckCircle2, Filter, Calendar, Zap, RefreshCw,
  Film, ChevronRight, ChevronLeft, Layers
} from 'lucide-react';
import { Video, Channel, ThemeMode } from '../types';

interface SearchViewProps {
  query: string;
  videos: Video[];
  channels?: Channel[];
  isLoading: boolean;
  onSelectVideo: (video: Video) => void;
  onOpenChannel?: (channelId: string, channelTitle: string, channelAvatar?: string) => void;
  onSearchChange: (query: string) => void;
  onSearchSubmit: (query: string) => void;
  onOpenFilters?: () => void;
  hasActiveFilters?: boolean;
  onBack?: () => void;
  theme?: ThemeMode;
}

// Extract episode number from search query to offer instant jump chips
function extractEpisodeFromQuery(query: string) {
  if (!query) return null;
  const match = query.match(/(?:ep|episode|ep\.|ep#|part|pt|#)?\s*([0-9]{1,5})/i);
  if (match) {
    const num = parseInt(match[1], 10);
    if (num > 0 && num !== 2024 && num !== 2025 && num !== 2026 && num !== 1080 && num !== 720) {
      const prefix = query.replace(match[0], '').replace(/\s+/g, ' ').trim();
      return { num, prefix: prefix || 'Series' };
    }
  }
  return null;
}

export const SearchView: React.FC<SearchViewProps> = ({
  query,
  videos,
  channels = [],
  isLoading,
  onSelectVideo,
  onOpenChannel,
  onSearchChange,
  onSearchSubmit,
  onOpenFilters,
  hasActiveFilters = false,
  onBack,
  theme = 'dark',
}) => {
  const isLight = theme === 'light';

  const epInfo = useMemo(() => {
    return extractEpisodeFromQuery(query);
  }, [query]);

  const handleJumpEpisode = (targetEp: number) => {
    if (!epInfo) return;
    const newQuery = `${epInfo.prefix} episode ${targetEp}`.trim();
    onSearchChange(newQuery);
    onSearchSubmit(newQuery);
  };

  return (
    <div className="space-y-6 pb-20 max-w-7xl mx-auto px-2 sm:px-4 animate-in fade-in duration-200">
      {/* Top Search Context Bar */}
      <div
        className={`p-4 rounded-2xl border transition-all ${
          isLight
            ? 'bg-white border-zinc-200 shadow-sm'
            : 'bg-[#12151e] border-white/[0.08]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {onBack && (
              <button
                onClick={onBack}
                className={`p-2 rounded-xl border active:scale-95 transition-all ${
                  isLight
                    ? 'bg-zinc-50 hover:bg-zinc-100 border-zinc-200 text-zinc-700 hover:text-zinc-950'
                    : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.08] text-zinc-300 hover:text-white'
                }`}
                title="Back to Previous Page"
              >
                <ArrowLeft size={16} />
              </button>
            )}
            <div>
              <div className="flex items-center gap-2">
                <Search size={16} className="text-red-500" />
                <h1
                  className={`text-base sm:text-lg font-bold tracking-tight line-clamp-1 ${
                    isLight ? 'text-zinc-900' : 'text-zinc-100'
                  }`}
                >
                  Results for <span className="text-red-500">&quot;{query}&quot;</span>
                </h1>
              </div>
              <p className={`text-xs mt-0.5 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                {isLoading ? 'Searching YouTube streams...' : `${videos.length} videos found`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenFilters && (
              <button
                onClick={onOpenFilters}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all active:scale-95 ${
                  hasActiveFilters
                    ? 'bg-red-600 text-white border-red-600 shadow-sm'
                    : isLight
                      ? 'bg-zinc-50 hover:bg-zinc-100 text-zinc-700 border-zinc-200'
                      : 'bg-white/[0.05] hover:bg-white/[0.1] text-zinc-200 border-white/[0.08]'
                }`}
              >
                <SlidersHorizontal size={14} />
                <span>Filters {hasActiveFilters && '· Active'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Series & Next Episode Fast Jump Chips */}
        {epInfo && (
          <div
            className={`mt-4 pt-3 border-t flex flex-wrap items-center gap-2 ${
              isLight ? 'border-zinc-200' : 'border-white/[0.08]'
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs text-amber-500 font-semibold mr-1">
              <Film size={14} />
              <span>Episodic Series Navigator:</span>
            </div>

            {epInfo.num > 1 && (
              <button
                onClick={() => handleJumpEpisode(epInfo.num - 1)}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-medium active:scale-95 transition-all ${
                  isLight
                    ? 'bg-zinc-50 hover:bg-zinc-100 text-zinc-700 border-zinc-200'
                    : 'bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 hover:text-white border-white/[0.08]'
                }`}
                title={`Search Episode ${epInfo.num - 1}`}
              >
                <ChevronLeft size={13} />
                <span>Ep {epInfo.num - 1}</span>
              </button>
            )}

            <div className="px-3 py-1.5 rounded-xl bg-red-600/15 border border-red-500/35 text-red-500 text-xs font-bold">
              Current: Ep {epInfo.num}
            </div>

            <button
              onClick={() => handleJumpEpisode(epInfo.num + 1)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-sm active:scale-95 transition-all"
              title={`Search Next Episode ${epInfo.num + 1}`}
            >
              <span>Next: Ep {epInfo.num + 1}</span>
              <ChevronRight size={13} />
            </button>

            <button
              onClick={() => handleJumpEpisode(epInfo.num + 2)}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-medium active:scale-95 transition-all ${
                isLight
                  ? 'bg-zinc-50 hover:bg-zinc-100 text-zinc-700 border-zinc-200'
                  : 'bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 hover:text-white border-white/[0.08]'
              }`}
              title={`Search Episode ${epInfo.num + 2}`}
            >
              <span>Ep {epInfo.num + 2}</span>
              <ChevronRight size={13} />
            </button>
          </div>
        )}
      </div>

      {/* Loading Skeletons */}
      {isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {[...Array(8)].map((_, i) => (
            <div
              key={i}
              className={`rounded-2xl border p-3 space-y-3 animate-pulse ${
                isLight ? 'bg-white border-zinc-200' : 'bg-[#12151e] border-white/[0.06]'
              }`}
            >
              <div className={`aspect-video rounded-xl w-full ${isLight ? 'bg-zinc-200' : 'bg-white/[0.08]'}`} />
              <div className="flex gap-3">
                <div className={`w-9 h-9 rounded-full flex-shrink-0 ${isLight ? 'bg-zinc-200' : 'bg-white/[0.08]'}`} />
                <div className="flex-1 space-y-2">
                  <div className={`h-4 rounded w-4/5 ${isLight ? 'bg-zinc-200' : 'bg-white/[0.08]'}`} />
                  <div className={`h-3 rounded w-2/3 ${isLight ? 'bg-zinc-100' : 'bg-white/[0.05]'}`} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Matched Channel Cards */}
      {!isLoading && channels && channels.length > 0 && (
        <div className="space-y-3">
          <h2 className={`text-xs uppercase font-bold tracking-wider ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
            Matching Channels
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {channels.map((ch) => (
              <div
                key={ch.id}
                onClick={() => onOpenChannel?.(ch.id, ch.name, ch.avatar)}
                className={`flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition-all group ${
                  isLight
                    ? 'bg-white hover:bg-zinc-50 border-zinc-200'
                    : 'bg-[#12151e] hover:bg-white/[0.06] border-white/[0.07]'
                }`}
              >
                <img
                  src={ch.avatar}
                  alt={ch.name}
                  className={`w-12 h-12 rounded-full object-cover border group-hover:scale-105 transition-transform ${
                    isLight ? 'border-zinc-200' : 'border-white/10'
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-sm font-bold truncate group-hover:text-red-500 transition-colors ${
                        isLight ? 'text-zinc-900' : 'text-zinc-100'
                      }`}
                    >
                      {ch.name}
                    </span>
                    {ch.verified && <CheckCircle2 size={13} className="text-red-500 flex-shrink-0" />}
                  </div>
                  <p className={`text-xs truncate ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                    {ch.subscriberCount}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Video Results Grid */}
      {!isLoading && videos.length > 0 && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {videos.map((v) => (
              <div
                key={v.id}
                onClick={() => onSelectVideo(v)}
                className={`group rounded-2xl overflow-hidden border transition-all duration-200 cursor-pointer flex flex-col justify-between ${
                  isLight
                    ? 'bg-white border-zinc-200/90 hover:border-zinc-300 hover:shadow-md'
                    : 'bg-[#12151e] hover:bg-[#171b26] border-white/[0.07] hover:border-white/[0.14]'
                }`}
              >
                {/* Thumbnail Container */}
                <div className={`relative aspect-video w-full overflow-hidden ${isLight ? 'bg-zinc-200' : 'bg-black'}`}>
                  <img
                    src={v.thumbnail}
                    alt={v.title}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-400 ease-out"
                    loading="lazy"
                  />

                  {/* Duration Badge */}
                  <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md text-[11px] font-mono font-medium bg-black/85 text-white">
                    {v.duration}
                  </div>

                  {/* Live Badge */}
                  {v.isLive && (
                    <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-red-600 text-white shadow-sm">
                      LIVE
                    </div>
                  )}

                  {/* Watched Progress Bar */}
                  {v.watchedProgress && v.watchedProgress > 0 && (
                    <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-white/20">
                      <div className="h-full bg-red-600" style={{ width: `${v.watchedProgress}%` }} />
                    </div>
                  )}

                  {/* Play Overlay */}
                  <div className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <div className="w-11 h-11 rounded-full bg-red-600 text-white flex items-center justify-center shadow-lg scale-75 group-hover:scale-100 transition-transform">
                      <Play size={18} className="fill-current ml-0.5" />
                    </div>
                  </div>
                </div>

                {/* Video Info */}
                <div className="p-3.5 flex gap-3 flex-1">
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenChannel?.(v.channelId, v.channelTitle, v.channelAvatar);
                    }}
                    className="flex-shrink-0 cursor-pointer"
                  >
                    <img
                      src={v.channelAvatar}
                      alt={v.channelTitle}
                      className={`w-9 h-9 rounded-full object-cover hover:ring-2 hover:ring-red-500 transition-all ${
                        isLight ? 'border border-zinc-200' : 'border border-white/10'
                      }`}
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <h3
                      className={`text-sm font-semibold group-hover:text-red-500 line-clamp-2 transition-colors leading-snug ${
                        isLight ? 'text-zinc-900' : 'text-zinc-100'
                      }`}
                    >
                      {v.title}
                    </h3>

                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenChannel?.(v.channelId, v.channelTitle, v.channelAvatar);
                      }}
                      className={`text-xs transition-colors mt-1 truncate cursor-pointer font-medium ${
                        isLight ? 'text-zinc-600 hover:text-red-500' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {v.channelTitle}
                    </div>

                    <div className={`flex items-center gap-1.5 text-[11px] mt-0.5 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                      <span>
                        {v.views > 0
                          ? `${
                              v.views >= 1000000
                                ? (v.views / 1000000).toFixed(1) + 'M'
                                : v.views >= 1000
                                  ? (v.views / 1000).toFixed(1) + 'K'
                                  : v.views
                            } views`
                          : 'Popular'}
                      </span>
                      <span>·</span>
                      <span className="truncate">{v.publishedAt}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && videos.length === 0 && (
        <div
          className={`text-center py-16 px-4 rounded-2xl border space-y-4 max-w-lg mx-auto ${
            isLight ? 'bg-white border-zinc-200 shadow-sm' : 'bg-[#12151e] border-white/[0.06]'
          }`}
        >
          <div className="w-16 h-16 rounded-full bg-red-600/10 text-red-500 flex items-center justify-center mx-auto">
            <Search size={28} />
          </div>
          <h3 className={`text-base font-bold ${isLight ? 'text-zinc-900' : 'text-zinc-200'}`}>
            No videos found for &quot;{query}&quot;
          </h3>
          <p className={`text-xs max-w-sm mx-auto ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
            Try checking for spelling errors, using more general keywords, or changing the search filters.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {['Trending Music', 'Tech Reviews', 'Live Streams', 'Documentaries'].map((topic) => (
              <button
                key={topic}
                onClick={() => {
                  onSearchChange(topic);
                  onSearchSubmit(topic);
                }}
                className={`px-3 py-1.5 rounded-xl border text-xs font-medium active:scale-95 transition-all ${
                  isLight
                    ? 'bg-zinc-50 hover:bg-zinc-100 text-zinc-700 border-zinc-200'
                    : 'bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 hover:text-white border-white/[0.08]'
                }`}
              >
                {topic}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
