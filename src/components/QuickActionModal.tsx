import React, { useState } from 'react';
import { X, Play, Link, Plus, FolderPlus, FolderUp, Users } from 'lucide-react';
import { ThemeMode } from '../types';

interface QuickActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPlayUrl: (url: string) => void;
  onCreatePlaylist: (title: string) => void;
  onOpenSubscriptions?: () => void;
  onOpenImportExport?: () => void;
  theme?: ThemeMode;
}

export const QuickActionModal: React.FC<QuickActionModalProps> = ({
  isOpen,
  onClose,
  onPlayUrl,
  onCreatePlaylist,
  onOpenSubscriptions,
  onOpenImportExport,
  theme = 'dark',
}) => {
  const [activeTab, setActiveTab] = useState<'url' | 'playlist'>('url');
  const [urlInput, setUrlInput] = useState('');
  const [playlistTitle, setPlaylistTitle] = useState('');

  if (!isOpen) return null;

  const isLight = theme === 'light';
  const isOled = theme === 'oled';

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    onPlayUrl(urlInput.trim());
    setUrlInput('');
    onClose();
  };

  const handlePlaylistSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!playlistTitle.trim()) return;
    onCreatePlaylist(playlistTitle.trim());
    setPlaylistTitle('');
    onClose();
  };

  const sheetSurface = isLight
    ? 'bg-white border-zinc-200 text-zinc-900'
    : isOled
      ? 'bg-black border-white/[0.14] text-zinc-100'
      : 'bg-[#10141e]/95 border-white/[0.12] text-white';

  const inputSurface = isLight
    ? 'bg-zinc-50 border-zinc-200 text-zinc-900 placeholder-zinc-400'
    : 'bg-white/[0.05] border-white/[0.1] text-slate-100 placeholder-slate-500';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-md ft-backdrop-fade select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-[28px] border p-5 sm:p-6 shadow-2xl backdrop-blur-2xl space-y-4 ft-sheet-up ${sheetSurface}`}
      >
        {/* Mobile grab pill */}
        <div className="sm:hidden flex justify-center -mt-1.5 pb-1">
          <div className={`w-10 h-1 rounded-full ${isLight ? 'bg-zinc-300' : 'bg-white/20'}`} />
        </div>

        <div className={`flex items-center justify-between border-b pb-3 ${isLight ? 'border-zinc-200' : 'border-white/[0.08]'}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-red-600/15 border border-red-500/30 flex items-center justify-center text-red-500 flex-shrink-0">
              <Plus size={18} />
            </div>
            <div className="min-w-0">
              <h3 className={`text-sm font-bold ${isLight ? 'text-zinc-900' : 'text-slate-100'}`}>Create or Open</h3>
              <p className={`text-[11px] truncate ${isLight ? 'text-zinc-500' : 'text-slate-400'}`}>
                Open a YouTube link or create a playlist
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`p-1.5 rounded-full transition-all flex-shrink-0 ${
              isLight ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-600' : 'bg-white/[0.06] hover:bg-white/[0.12] text-slate-400 hover:text-white'
            }`}
          >
            <X size={16} />
          </button>
        </div>

        {/* Tab switcher */}
        <div className={`flex items-center gap-1.5 p-1 rounded-2xl border ${isLight ? 'bg-zinc-100 border-zinc-200' : 'bg-white/[0.04] border-white/[0.08]'}`}>
          <button
            type="button"
            onClick={() => setActiveTab('url')}
            className={`flex-1 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'url'
                ? isLight
                  ? 'bg-white text-zinc-950 shadow-sm'
                  : 'bg-white text-slate-950 shadow-md'
                : isLight
                  ? 'text-zinc-600 hover:text-zinc-900'
                  : 'text-slate-400 hover:text-white'
            }`}
          >
            <Link size={13} />
            <span>Open URL</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('playlist')}
            className={`flex-1 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'playlist'
                ? isLight
                  ? 'bg-white text-zinc-950 shadow-sm'
                  : 'bg-white text-slate-950 shadow-md'
                : isLight
                  ? 'text-zinc-600 hover:text-zinc-900'
                  : 'text-slate-400 hover:text-white'
            }`}
          >
            <FolderPlus size={13} />
            <span>New Playlist</span>
          </button>
        </div>

        {activeTab === 'url' ? (
          <form onSubmit={handleUrlSubmit} className="space-y-3">
            <div>
              <label className={`block text-xs font-medium mb-1.5 ${isLight ? 'text-zinc-700' : 'text-slate-300'}`}>
                YouTube Video or Shorts URL
              </label>
              <input
                type="text"
                placeholder="https://youtube.com/watch?v=... or youtu.be/..."
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                className={`w-full h-11 px-3.5 border rounded-2xl text-xs sm:text-sm outline-none focus:border-red-500 transition-colors ${inputSurface}`}
                autoFocus
              />
            </div>
            <button
              type="submit"
              disabled={!urlInput.trim()}
              className="w-full h-11 rounded-2xl bg-red-600 hover:bg-red-500 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-red-600/25 active:scale-95 transition-all"
            >
              <Play size={14} className="fill-white" />
              <span>Play Video</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handlePlaylistSubmit} className="space-y-3">
            <div>
              <label className={`block text-xs font-medium mb-1.5 ${isLight ? 'text-zinc-700' : 'text-slate-300'}`}>
                Playlist Name
              </label>
              <input
                type="text"
                placeholder="e.g. Late Night Vibes, Study Mix..."
                value={playlistTitle}
                onChange={(e) => setPlaylistTitle(e.target.value)}
                className={`w-full h-11 px-3.5 border rounded-2xl text-xs sm:text-sm outline-none focus:border-red-500 transition-colors ${inputSurface}`}
                autoFocus
              />
            </div>
            <button
              type="submit"
              disabled={!playlistTitle.trim()}
              className="w-full h-11 rounded-2xl bg-red-600 hover:bg-red-500 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-red-600/25 active:scale-95 transition-all"
            >
              <Plus size={15} />
              <span>Create Playlist</span>
            </button>
          </form>
        )}

        {/* Quick library actions */}
        {(onOpenSubscriptions || onOpenImportExport) && (
          <div className={`grid grid-cols-2 gap-2 pt-2 border-t ${isLight ? 'border-zinc-200' : 'border-white/[0.08]'}`}>
            {onOpenSubscriptions && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSubscriptions();
                }}
                className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  isLight ? 'bg-zinc-50 hover:bg-zinc-100 border-zinc-200 text-zinc-700' : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-slate-300'
                }`}
              >
                <Users size={13} className="text-red-500" />
                <span>Collections</span>
              </button>
            )}
            {onOpenImportExport && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenImportExport();
                }}
                className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  isLight ? 'bg-zinc-50 hover:bg-zinc-100 border-zinc-200 text-zinc-700' : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-slate-300'
                }`}
              >
                <FolderUp size={13} className="text-red-500" />
                <span>Import Subs</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
