import React, { useState } from 'react';
import { X, ListVideo, Plus, Check, Clock, Bookmark } from 'lucide-react';
import { Playlist, Video, ThemeMode } from '../types';

interface PlaylistPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  video: Video | null;
  playlists: Playlist[];
  inWatchLater: boolean;
  isLiked: boolean;
  onToggleWatchLater: (video: Video) => void;
  onToggleLike: (video: Video) => void;
  onToggleVideoInPlaylist: (playlistId: string, video: Video) => void;
  onCreatePlaylist: (title: string, initialVideo?: Video) => void;
  theme?: ThemeMode;
}

export const PlaylistPickerModal: React.FC<PlaylistPickerModalProps> = ({
  isOpen,
  onClose,
  video,
  playlists,
  inWatchLater,
  isLiked,
  onToggleWatchLater,
  onToggleLike,
  onToggleVideoInPlaylist,
  onCreatePlaylist,
  theme = 'dark',
}) => {
  const [newTitle, setNewTitle] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  if (!isOpen || !video) return null;

  const isLight = theme === 'light';
  const customPlaylists = playlists.filter((p) => p.id !== 'favorites' && p.id !== 'watch-later');

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    onCreatePlaylist(trimmed, video);
    setNewTitle('');
    setShowCreate(false);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-sm rounded-3xl border shadow-2xl p-5 space-y-4 ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-slate-950/95 border-white/[0.12] text-slate-100'
        }`}
      >
        <div className={`flex items-center justify-between pb-3 border-b ${isLight ? 'border-slate-200' : 'border-white/[0.08]'}`}>
          <div className="min-w-0 pr-2">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <ListVideo size={17} className="text-red-500 flex-shrink-0" />
              <span>Save video to...</span>
            </h3>
            <p className={`text-[11px] truncate mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              {video.title}
            </p>
          </div>
          <button
            onClick={onClose}
            className={`p-1.5 rounded-xl transition-colors ${isLight ? 'text-slate-500 hover:bg-slate-100' : 'text-slate-400 hover:text-white hover:bg-white/[0.08]'}`}
          >
            <X size={16} />
          </button>
        </div>

        <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
          {/* Watch Later */}
          <button
            type="button"
            onClick={() => onToggleWatchLater(video)}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
              inWatchLater
                ? 'bg-red-600/15 border-red-500/40 text-red-400'
                : isLight
                  ? 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                  : 'bg-white/[0.03] border-white/[0.06] text-slate-200 hover:bg-white/[0.07]'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Clock size={15} className="text-red-500" />
              <span>Watch Later</span>
            </span>
            <span className={`w-5 h-5 rounded-md border flex items-center justify-center ${inWatchLater ? 'bg-red-600 border-red-500 text-white' : isLight ? 'border-slate-300' : 'border-slate-600'}`}>
              {inWatchLater && <Check size={12} />}
            </span>
          </button>

          {/* Liked / Favorites */}
          <button
            type="button"
            onClick={() => onToggleLike(video)}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
              isLiked
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                : isLight
                  ? 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                  : 'bg-white/[0.03] border-white/[0.06] text-slate-200 hover:bg-white/[0.07]'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Bookmark size={15} className="text-amber-500" />
              <span>Liked / Favorites</span>
            </span>
            <span className={`w-5 h-5 rounded-md border flex items-center justify-center ${isLiked ? 'bg-amber-500 border-amber-400 text-slate-950' : isLight ? 'border-slate-300' : 'border-slate-600'}`}>
              {isLiked && <Check size={12} />}
            </span>
          </button>

          {/* Custom Playlists */}
          {customPlaylists.map((pl) => {
            const isIn = pl.videoIds.includes(video.id);
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => onToggleVideoInPlaylist(pl.id, video)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
                  isIn
                    ? 'bg-red-600/15 border-red-500/40 text-red-400'
                    : isLight
                      ? 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                      : 'bg-white/[0.03] border-white/[0.06] text-slate-200 hover:bg-white/[0.07]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <ListVideo size={15} className="text-slate-400 flex-shrink-0" />
                  <span className="truncate">{pl.title}</span>
                  <span className={`text-[10px] font-mono ${isLight ? 'text-slate-500' : 'text-slate-500'}`}>
                    ({pl.videoIds.length})
                  </span>
                </span>
                <span className={`w-5 h-5 rounded-md border flex items-center justify-center flex-shrink-0 ${isIn ? 'bg-red-600 border-red-500 text-white' : isLight ? 'border-slate-300' : 'border-slate-600'}`}>
                  {isIn && <Check size={12} />}
                </span>
              </button>
            );
          })}
        </div>

        {/* Inline New Playlist Creator */}
        {showCreate ? (
          <form onSubmit={handleCreateSubmit} className="space-y-2.5 pt-2 border-t border-white/[0.08]">
            <input
              type="text"
              autoFocus
              placeholder="New playlist name..."
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className={`w-full rounded-xl px-3 py-2 text-xs outline-none border ${
                isLight
                  ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-red-500'
                  : 'bg-slate-900 border-slate-700 text-slate-100 focus:border-red-500'
              }`}
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${isLight ? 'text-slate-600 hover:bg-slate-100' : 'text-slate-400 hover:bg-white/[0.06]'}`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newTitle.trim()}
                className="px-4 py-1.5 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white"
              >
                Create & Add
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className={`w-full py-2.5 rounded-xl border border-dashed text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              isLight
                ? 'border-slate-300 text-slate-700 hover:bg-slate-50 hover:border-red-400'
                : 'border-white/[0.15] text-slate-300 hover:bg-white/[0.05] hover:border-red-500/50'
            }`}
          >
            <Plus size={14} className="text-red-500" />
            <span>Create new playlist</span>
          </button>
        )}
      </div>
    </div>
  );
};
