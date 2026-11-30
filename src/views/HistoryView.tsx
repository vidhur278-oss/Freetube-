import React, { useState } from 'react';
import {
  History, Search, Trash2, ArrowUpDown,
  Play, Bookmark, MoreVertical, Clock, Share2, ListPlus
} from 'lucide-react';
import { Video, ThemeMode } from '../types';

interface HistoryViewProps {
  historyVideos: Video[];
  onSelectVideo: (video: Video) => void;
  onRemoveFromHistory: (id: string) => void;
  onClearHistory: () => void;
  onToggleFavorite: (id: string) => void;
  onSaveToWatchLater?: (video: Video) => void;
  onOpenPlaylistPicker?: (video: Video) => void;
  hideViews?: boolean;
  theme?: ThemeMode;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  historyVideos,
  onSelectVideo,
  onRemoveFromHistory,
  onClearHistory,
  onToggleFavorite,
  onSaveToWatchLater,
  onOpenPlaylistPicker,
  hideViews = false,
  theme = 'dark',
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'views' | 'title'>('newest');
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  const isLight = theme === 'light';

  // Preserve original insertion order index as fallback when watchedAt is absent
  const indexed = historyVideos.map((video, idx) => ({ video, idx }));

  const filteredIndexed = indexed.filter(({ video: v }) => {
    if (!searchTerm) return true;
    if (caseSensitive) {
      return v.title.includes(searchTerm) || v.channelTitle.includes(searchTerm);
    }
    return (
      v.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.channelTitle.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  const sorted = [...filteredIndexed].sort((a, b) => {
    if (sortBy === 'views') return (b.video.views || 0) - (a.video.views || 0);
    if (sortBy === 'title') return a.video.title.localeCompare(b.video.title);
    const timeA = a.video.watchedAt ?? (historyVideos.length - a.idx);
    const timeB = b.video.watchedAt ?? (historyVideos.length - b.idx);
    if (sortBy === 'oldest') return timeA - timeB;
    return timeB - timeA; // newest first
  });

  const formatWatchedAt = (ts?: number) => {
    if (!ts) return null;
    try {
      const diffMs = Date.now() - ts;
      const mins = Math.floor(diffMs / 60000);
      if (mins < 1) return 'Just now';
      if (mins < 60) return `${mins}m ago`;
      const hrs = Math.floor(mins / 60);
      if (hrs < 24) return `${hrs}h ago`;
      const days = Math.floor(hrs / 24);
      if (days < 7) return `${days}d ago`;
      return new Date(ts).toLocaleDateString();
    } catch {
      return null;
    }
  };

  return (
    <div id="freetube-history-view" className="space-y-6 pb-20">
      {/* View Header & Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
        <div>
          <h1 className={`text-lg sm:text-2xl font-bold flex items-center gap-2 ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
            <History size={22} className="text-red-500" />
            Watch History
          </h1>
          <p className={`text-xs mt-0.5 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
            Chronological playback history with real resume progress
          </p>
        </div>

        {historyVideos.length > 0 && (
          <button
            id="clear-history-btn"
            onClick={() => setShowClearConfirm(true)}
            className={`flex items-center gap-1.5 px-3.5 py-2 border rounded-full text-xs font-semibold self-start sm:self-auto transition-all ${
              isLight
                ? 'bg-white hover:bg-red-50 text-slate-700 hover:text-red-600 border-slate-300 hover:border-red-300'
                : 'bg-slate-800/90 hover:bg-red-500/20 text-slate-300 hover:text-red-400 border-slate-700/80 hover:border-red-500/40'
            }`}
          >
            <Trash2 size={15} />
            <span>Clear History</span>
          </button>
        )}
      </div>

      {/* Search & Sort Filter Card */}
      <div className={`p-4 border rounded-3xl space-y-3 ${isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-900/90 border-slate-800/80'}`}>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3.5 top-3 text-slate-400" />
            <input
              id="history-search-input"
              type="text"
              placeholder="Search in history..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`w-full border rounded-xl pl-9 pr-3.5 py-2 text-xs outline-none focus:border-red-500 transition-colors ${
                isLight
                  ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                  : 'bg-slate-800/90 border-slate-700/80 text-slate-100 placeholder-slate-500'
              }`}
            />
          </div>

          <div className="flex items-center gap-2">
            <div className={`flex items-center gap-1.5 border rounded-xl px-3 py-1.5 text-xs ${
              isLight ? 'bg-slate-50 border-slate-300 text-slate-800' : 'bg-slate-800/90 border-slate-700/80 text-slate-300'
            }`}>
              <ArrowUpDown size={14} className="text-red-500" />
              <select
                id="history-sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'views' | 'title')}
                className={`bg-transparent outline-none font-medium cursor-pointer ${isLight ? 'text-slate-900' : 'text-slate-100'}`}
              >
                <option value="newest" className={isLight ? 'bg-white' : 'bg-slate-900'}>Date Watched (Newest)</option>
                <option value="oldest" className={isLight ? 'bg-white' : 'bg-slate-900'}>Date Watched (Oldest)</option>
                <option value="views" className={isLight ? 'bg-white' : 'bg-slate-900'}>Most Viewed</option>
                <option value="title" className={isLight ? 'bg-white' : 'bg-slate-900'}>Title (A-Z)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            id="case-sensitive-toggle"
            onClick={() => setCaseSensitive(!caseSensitive)}
            className={`w-9 h-5 rounded-full p-0.5 transition-colors duration-200 ease-in-out ${
              caseSensitive ? 'bg-red-600' : isLight ? 'bg-slate-300' : 'bg-slate-700'
            }`}
          >
            <div className={`w-4 h-4 rounded-full bg-white transition-transform ${caseSensitive ? 'translate-x-4' : 'translate-x-0'}`} />
          </button>
          <span className={`text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>Case Sensitive Search</span>
        </div>
      </div>

      {/* Videos List */}
      {sorted.length === 0 ? (
        <div className={`py-16 text-center rounded-3xl border p-6 ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900/40 border-slate-800/80'}`}>
          <p className={`text-sm font-semibold ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>No watch history found</p>
          <p className={`text-xs mt-1 ${isLight ? 'text-slate-500' : 'text-slate-500'}`}>Videos you watch will appear here with resume tracking.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {sorted.map(({ video }) => {
            const watchedLabel = formatWatchedAt(video.watchedAt);
            return (
              <div
                key={video.id}
                id={`history-item-${video.id}`}
                onClick={() => onSelectVideo(video)}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl border cursor-pointer transition-all duration-200 group ${
                  isLight
                    ? 'bg-white hover:bg-slate-50 border-slate-200 hover:border-slate-300 shadow-sm'
                    : 'bg-slate-900/60 hover:bg-slate-900/95 border-slate-800/70 hover:border-slate-700'
                }`}
              >
                <div className="flex gap-3 min-w-0">
                  <div className="relative w-36 sm:w-44 aspect-video bg-black rounded-xl overflow-hidden flex-shrink-0">
                    <img
                      src={video.thumbnail}
                      alt={video.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <span className="absolute bottom-1 right-1 bg-black/85 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium text-white">
                      {video.duration}
                    </span>
                    {video.watchedProgress && video.watchedProgress > 0 ? (
                      <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-800">
                        <div className="bg-red-500 h-full" style={{ width: `${video.watchedProgress}%` }} />
                      </div>
                    ) : null}
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-center">
                    <h3 className={`text-xs sm:text-sm font-semibold line-clamp-2 leading-snug group-hover:text-red-500 transition-colors ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
                      {video.title}
                    </h3>
                    <p className={`text-xs mt-1 truncate ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                      {video.channelTitle}
                    </p>
                    <p className={`text-[11px] mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-500'}`}>
                      {!hideViews && video.views > 0 ? `${video.views.toLocaleString()} views • ` : ''}
                      {video.watchedProgress ? `${video.watchedProgress}% watched` : 'Watched'}
                      {watchedLabel ? ` • ${watchedLabel}` : ''}
                    </p>
                  </div>
                </div>

                {/* Actions on Item */}
                <div className="flex items-center gap-1 self-end sm:self-auto pt-1 sm:pt-0 relative">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(video.id);
                    }}
                    className={`p-2 rounded-xl transition-colors ${
                      isLight ? 'text-slate-500 hover:text-amber-500 hover:bg-slate-100' : 'text-slate-400 hover:text-amber-400 hover:bg-slate-800'
                    }`}
                    title={video.isFavorite ? 'Saved to Favorites' : 'Bookmark'}
                  >
                    <Bookmark size={16} className={video.isFavorite ? 'fill-amber-400 text-amber-400' : ''} />
                  </button>

                  <div className="relative">
                    <button
                      id={`history-item-menu-${video.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveMenuId(activeMenuId === video.id ? null : video.id);
                      }}
                      className={`p-2 rounded-xl transition-colors ${
                        isLight ? 'text-slate-500 hover:text-slate-900 hover:bg-slate-100' : 'text-slate-400 hover:text-white hover:bg-slate-800'
                      }`}
                      title="Options"
                    >
                      <MoreVertical size={16} />
                    </button>

                    {activeMenuId === video.id && (
                      <>
                        <div
                          className="fixed inset-0 z-40"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveMenuId(null);
                          }}
                        />
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className={`absolute right-0 top-8 w-52 border rounded-2xl shadow-2xl p-1.5 z-50 text-xs backdrop-blur-2xl animate-in fade-in zoom-in-95 duration-150 ${
                            isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-900/95 border-white/[0.12] text-slate-200'
                          }`}
                        >
                          <button
                            onClick={() => {
                              onSelectVideo(video);
                              setActiveMenuId(null);
                            }}
                            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors text-left ${isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.08]'}`}
                          >
                            <Play size={14} className="text-red-500" />
                            <span>Play video</span>
                          </button>

                          <button
                            onClick={() => {
                              onSaveToWatchLater?.(video);
                              setActiveMenuId(null);
                            }}
                            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors text-left ${isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.08]'}`}
                          >
                            <Clock size={14} className="text-slate-400" />
                            <span>Save to Watch Later</span>
                          </button>

                          {onOpenPlaylistPicker && (
                            <button
                              onClick={() => {
                                onOpenPlaylistPicker(video);
                                setActiveMenuId(null);
                              }}
                              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors text-left ${isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.08]'}`}
                            >
                              <ListPlus size={14} className="text-slate-400" />
                              <span>Save to Playlist</span>
                            </button>
                          )}

                          <button
                            onClick={() => {
                              if (navigator.clipboard) {
                                navigator.clipboard.writeText(`https://www.youtube.com/watch?v=${video.id}`);
                              }
                              setActiveMenuId(null);
                            }}
                            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors text-left ${isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.08]'}`}
                          >
                            <Share2 size={14} className="text-slate-400" />
                            <span>Copy YouTube link</span>
                          </button>

                          <div className={`my-1 border-t ${isLight ? 'border-slate-200' : 'border-white/[0.06]'}`} />

                          <button
                            onClick={() => {
                              onRemoveFromHistory(video.id);
                              setActiveMenuId(null);
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 text-red-500 hover:bg-red-500/10 rounded-xl transition-colors text-left"
                          >
                            <Trash2 size={14} className="text-red-500" />
                            <span>Remove from History</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Clear Confirmation Modal */}
      {showClearConfirm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className={`border rounded-3xl p-6 w-full max-w-sm shadow-2xl space-y-4 text-center ${
            isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-slate-700/90 text-slate-100'
          }`}>
            <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/20 text-red-500 mx-auto flex items-center justify-center">
              <Trash2 size={24} />
            </div>
            <h3 className="text-base font-bold">Clear all watch history?</h3>
            <p className={`text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              This will remove all videos from your watch history list. This action cannot be undone.
            </p>

            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={() => setShowClearConfirm(false)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  isLight ? 'text-slate-600 hover:bg-slate-100' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                }`}
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onClearHistory();
                  setShowClearConfirm(false);
                }}
                className="px-5 py-2 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-500 text-white shadow-md shadow-red-600/20 transition-colors"
              >
                Clear All
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
