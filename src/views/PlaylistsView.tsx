import React, { useState, useEffect } from 'react';
import {
  ListVideo, Plus,
  Play, Trash2, FolderPlus, X
} from 'lucide-react';
import { Playlist, Video, ThemeMode } from '../types';

interface PlaylistsViewProps {
  playlists: Playlist[];
  videos: Video[];
  initialPlaylistId?: string | null;
  onSelectVideo: (video: Video) => void;
  onCreatePlaylist: (title: string) => void;
  onDeletePlaylist?: (id: string) => void;
  onRemoveVideoFromPlaylist?: (playlistId: string, videoId: string) => void;
  theme?: ThemeMode;
}

export const PlaylistsView: React.FC<PlaylistsViewProps> = ({
  playlists,
  videos,
  initialPlaylistId = null,
  onSelectVideo,
  onCreatePlaylist,
  onDeletePlaylist,
  onRemoveVideoFromPlaylist,
  theme = 'dark',
}) => {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(initialPlaylistId);

  useEffect(() => {
    if (initialPlaylistId !== undefined) {
      setSelectedPlaylistId(initialPlaylistId);
    }
  }, [initialPlaylistId]);

  const isLight = theme === 'light';
  const cardSurface = isLight ? 'bg-white border border-slate-200 shadow-sm' : 'neu-card-surface';

  const selectedPlaylist = playlists.find(p => p.id === selectedPlaylistId);
  const playlistVideos = selectedPlaylist
    ? (selectedPlaylist.id === 'favorites'
        ? videos.filter(v => v.isFavorite || selectedPlaylist.videoIds.includes(v.id))
        : selectedPlaylist.id === 'watch-later'
          ? videos.filter(v => v.inWatchLater || selectedPlaylist.videoIds.includes(v.id))
          : videos.filter(v => selectedPlaylist.videoIds.includes(v.id)))
    : [];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onCreatePlaylist(newTitle.trim());
    setNewTitle('');
    setShowCreateModal(false);
  };

  return (
    <div id="freetube-playlists-view" className="space-y-6 pb-20">
      {/* View Header */}
      <div className="flex items-center justify-between px-1">
        <div>
          <h1 className={`text-lg sm:text-2xl font-bold flex items-center gap-2 ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
            <ListVideo size={22} className="text-red-500" />
            Your Playlists
          </h1>
          <p className={`text-xs mt-0.5 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
            Organized collections & saved videos
          </p>
        </div>

        <button
          id="create-playlist-btn"
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold liquid-btn-primary active:scale-95 transition-all"
        >
          <Plus size={16} />
          <span>New Playlist</span>
        </button>
      </div>

      {/* Selected Playlist Videos Drilldown */}
      {selectedPlaylist ? (
        <div className="space-y-4">
          <div className={`flex items-center justify-between p-5 rounded-3xl ${cardSurface}`}>
            <div>
              <button
                onClick={() => setSelectedPlaylistId(null)}
                className="text-xs font-semibold text-red-500 hover:underline mb-1 block"
              >
                ← Back to all playlists
              </button>
              <h2 className={`text-base sm:text-lg font-bold ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>{selectedPlaylist.title}</h2>
              <p className={`text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>{playlistVideos.length} videos • {selectedPlaylist.updatedAt}</p>
            </div>

            {playlistVideos.length > 0 && (
              <button
                onClick={() => onSelectVideo(playlistVideos[0])}
                className="flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold liquid-btn-primary active:scale-95"
              >
                <Play size={14} className="fill-white" />
                <span>Play All</span>
              </button>
            )}
          </div>

          {playlistVideos.length === 0 ? (
            <div className={`py-12 text-center rounded-3xl p-6 ${cardSurface}`}>
              <p className={`text-sm font-semibold ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>This playlist is currently empty</p>
              <p className={`text-xs mt-1 ${isLight ? 'text-slate-500' : 'text-slate-500'}`}>Use "Save to Playlist" on any video card or inside the player to add videos here.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {playlistVideos.map((v) => (
                <div
                  key={v.id}
                  onClick={() => onSelectVideo(v)}
                  className={`flex gap-3 p-3 rounded-2xl cursor-pointer transition-all group relative ${cardSurface} ${
                    isLight ? 'hover:border-slate-300' : 'hover:border-white/20'
                  }`}
                >
                  <div className="relative w-32 h-20 bg-black rounded-xl overflow-hidden flex-shrink-0 shadow-md">
                    <img src={v.thumbnail} alt={v.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                    <span className="absolute bottom-1 right-1 bg-black/85 px-1.5 py-0.5 rounded text-[10px] font-mono text-white">
                      {v.duration}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-center pr-6">
                    <h3 className={`text-xs font-semibold line-clamp-2 leading-snug group-hover:text-red-500 transition-colors ${isLight ? 'text-slate-900' : 'text-slate-200'}`}>
                      {v.title}
                    </h3>
                    <p className={`text-[11px] mt-1 truncate ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>{v.channelTitle}</p>
                  </div>
                  {onRemoveVideoFromPlaylist && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveVideoFromPlaylist(selectedPlaylist.id, v.id);
                      }}
                      title="Remove from playlist"
                      className={`absolute top-2 right-2 p-1 rounded-lg transition-colors opacity-80 group-hover:opacity-100 ${
                        isLight ? 'text-slate-400 hover:text-red-600 hover:bg-red-50' : 'text-slate-500 hover:text-red-400 hover:bg-white/10'
                      }`}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Playlists Grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {playlists.map((pl) => {
            const playlistVids = pl.id === 'favorites'
              ? videos.filter(v => v.isFavorite || pl.videoIds?.includes(v.id))
              : pl.id === 'watch-later'
                ? videos.filter(v => v.inWatchLater || pl.videoIds?.includes(v.id))
                : videos.filter(v => pl.videoIds?.includes(v.id));

            const firstVid = playlistVids[0] || videos.find(v => pl.videoIds?.includes(v.id));
            const realThumbnail = firstVid?.thumbnail;
            const actualCount = playlistVids.length;

            return (
              <div
                key={pl.id}
                onClick={() => setSelectedPlaylistId(pl.id)}
                className={`group relative flex flex-col rounded-3xl overflow-hidden cursor-pointer transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-2xl active:scale-[0.99] ${cardSurface} ${
                  isLight ? 'hover:border-slate-300' : 'hover:border-white/[0.2]'
                }`}
              >
                <div className="relative aspect-video w-full bg-slate-950 overflow-hidden">
                  {realThumbnail ? (
                    <img
                      src={realThumbnail}
                      alt={pl.title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500 ease-out"
                    />
                  ) : (
                    <div className={`w-full h-full flex items-center justify-center relative overflow-hidden ${
                      isLight ? 'bg-gradient-to-br from-slate-100 via-slate-200 to-slate-100' : 'bg-gradient-to-br from-slate-900 via-slate-950 to-[#0c1220]'
                    }`}>
                      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(239,68,68,0.08),transparent_70%)]" />
                      <div className={`p-4 rounded-2xl border group-hover:text-red-500 group-hover:scale-110 transition-all duration-300 ${
                        isLight ? 'bg-white border-slate-200 text-slate-400' : 'bg-white/[0.03] border-white/[0.06] text-slate-500'
                      }`}>
                        <ListVideo size={32} className="stroke-[1.6]" />
                      </div>
                    </div>
                  )}

                  <div className="absolute inset-y-0 right-0 w-24 bg-slate-950/80 backdrop-blur-xl border-l border-white/[0.1] flex flex-col items-center justify-center text-white gap-1 shadow-lg">
                    <ListVideo size={20} className="text-red-400" />
                    <span className="text-sm font-bold font-mono">{actualCount}</span>
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">Videos</span>
                  </div>
                </div>

                <div className="p-4 flex items-center justify-between">
                  <div>
                    <h3 className={`text-sm font-bold group-hover:text-red-500 transition-colors ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
                      {pl.title}
                    </h3>
                    <p className={`text-xs mt-0.5 font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>{pl.updatedAt}</p>
                  </div>

                  {!pl.isSystem && onDeletePlaylist && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeletePlaylist(pl.id);
                      }}
                      className={`p-2 rounded-xl transition-colors ${
                        isLight ? 'text-slate-500 hover:text-red-600 hover:bg-red-50' : 'text-slate-400 hover:text-red-400 hover:bg-white/[0.06]'
                      }`}
                      title="Delete playlist"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Playlist Modal Dialog */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className={`border rounded-3xl p-6 w-full max-w-sm shadow-2xl space-y-4 ${
            isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-slate-700/90 text-slate-100'
          }`}>
            <h3 className="text-base font-bold flex items-center gap-2">
              <FolderPlus size={18} className="text-red-500" />
              Create New Playlist
            </h3>

            <form onSubmit={handleCreate} className="space-y-4">
              <input
                type="text"
                placeholder="Playlist Title (e.g., Chill Music, Tech Talks)"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                autoFocus
                className={`w-full border rounded-xl px-3.5 py-2.5 text-xs sm:text-sm outline-none focus:border-red-500 transition-colors ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400' : 'bg-slate-800 border-slate-700 text-slate-100 placeholder-slate-500'
                }`}
              />

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                    isLight ? 'text-slate-600 hover:bg-slate-100' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newTitle.trim()}
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white shadow-md shadow-red-600/20 transition-colors"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
