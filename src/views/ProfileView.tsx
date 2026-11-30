import React, { useState } from 'react';
import {
  Bell, Settings, ChevronRight,
  Clock, ThumbsUp, MoreVertical, Play,
  ListVideo, Trash2, Share2,
  EyeOff, LogOut, LogIn, Lock
} from 'lucide-react';
import { Video, Playlist, ThemeMode, Channel } from '../types';

interface ProfileViewProps {
  historyVideos: Video[];
  likedVideos: Video[];
  watchLaterVideos: Video[];
  playlists: Playlist[];
  unreadCount?: number;
  subscribedChannels?: Channel[];
  recentSubscriptionVideos?: Video[];
  theme?: ThemeMode;
  onSelectVideo: (video: Video) => void;
  onNavigateTab: (tab: any) => void;
  onSelectPlaylist?: (playlistId: string) => void;
  onDeletePlaylist?: (playlistId: string) => void;
  onOpenSearch: () => void;
  onOpenWatchLaterCarousel: () => void;
  onRemoveFromHistory?: (id: string) => void;
  onRemoveFromWatchLater?: (id: string) => void;
  onSaveToWatchLater?: (video: Video) => void;
  onOpenPlaylistPicker?: (video: Video) => void;
  isIncognito?: boolean;
  onToggleIncognito?: () => void;
  authUser?: { uid: string; displayName: string | null; email: string | null; photoURL: string | null } | null;
  isAuthLoading?: boolean;
  authError?: string | null;
  onSignIn?: () => void;
  onSignOut?: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  historyVideos,
  likedVideos,
  watchLaterVideos,
  playlists,
  unreadCount = 0,
  subscribedChannels = [],
  recentSubscriptionVideos = [],
  theme = 'dark',
  onSelectVideo,
  onNavigateTab,
  onSelectPlaylist,
  onDeletePlaylist,
  onOpenWatchLaterCarousel,
  onRemoveFromHistory,
  onSaveToWatchLater,
  isIncognito = false,
  onToggleIncognito,
  authUser,
  isAuthLoading = false,
  authError,
  onSignIn,
  onSignOut,
}) => {
  const [selectedLibraryFilter, setSelectedLibraryFilter] = useState<'recent' | 'playlists' | 'music'>('recent');
  const [showNotifPopover, setShowNotifPopover] = useState<boolean>(false);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [activeLibraryMenuId, setActiveLibraryMenuId] = useState<string | null>(null);

  const isLight = theme === 'light';
  const popoverSurface = isLight
    ? 'bg-white border-slate-200 text-slate-900 shadow-xl'
    : 'bg-[#121622] border-white/[0.12] text-slate-100 shadow-2xl';

  return (
    <div id="freetube-profile-view" className="max-w-4xl mx-auto space-y-6 pb-24 select-none animate-in fade-in duration-200">

      {/* Dismiss backdrop when notification popover is open */}
      {showNotifPopover && (
        <div
          className="fixed inset-0 z-20"
          onClick={() => setShowNotifPopover(false)}
        />
      )}

      {/* Compact User Profile Header + Non-Colliding Utility Actions */}
      <div className="px-2 pt-2 pb-1 flex items-start justify-between gap-3 relative z-20">
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          {isIncognito ? (
            <div className="w-14 h-14 rounded-full flex items-center justify-center text-white text-xl font-bold shadow-lg border border-white/20 flex-shrink-0 bg-gradient-to-tr from-slate-800 to-slate-950 ring-2 ring-purple-500/50">
              <EyeOff size={22} />
            </div>
          ) : authUser?.photoURL ? (
            <img
              src={authUser.photoURL}
              alt={authUser.displayName || 'Google Account'}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-cover shadow-lg border-2 border-emerald-500/40 flex-shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-full flex items-center justify-center text-white text-lg font-bold shadow-lg border border-white/20 flex-shrink-0 bg-gradient-to-tr from-red-600 via-rose-500 to-amber-500">
              {authUser ? (authUser.displayName || authUser.email || 'U').charAt(0).toUpperCase() : 'Y'}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <h1 className={`text-xl sm:text-2xl font-bold tracking-tight truncate ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
              {isIncognito
                ? 'Incognito'
                : authUser
                  ? authUser.displayName || 'Google Account'
                  : 'You'}
            </h1>
            {isIncognito ? (
              <p className={`text-xs flex items-center gap-1 mt-0.5 ${isLight ? 'text-purple-600' : 'text-purple-400'}`}>
                <Lock size={11} className="flex-shrink-0" />
                <span className="truncate">Encrypted local vault</span>
              </p>
            ) : authUser?.email ? (
              <p className={`text-xs truncate ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {authUser.email}
              </p>
            ) : null}
          </div>
        </div>

        {/* Right utility buttons (Notifications + Settings — never collides with Header) */}
        <div className="flex items-center gap-1 flex-shrink-0">
          <div className="relative">
            <button
              id="profile-notifications-btn"
              type="button"
              onClick={() => setShowNotifPopover((prev) => !prev)}
              className={`yt-press p-2 rounded-full ${
                isLight ? 'hover:bg-slate-200 text-slate-700' : 'hover:bg-white/[0.08] text-slate-200'
              }`}
              title="Notifications"
            >
              <Bell size={19} />
            </button>
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 px-1.5 py-0.5 bg-red-600 border-2 border-slate-950 text-[10px] font-bold text-white rounded-full leading-tight shadow-md pointer-events-none">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}

            {showNotifPopover && (
              <div className={`absolute right-0 top-full mt-2 w-80 max-w-[calc(100vw-24px)] rounded-2xl border p-3 z-30 space-y-2.5 ${popoverSurface}`}>
                <div className={`flex items-center justify-between pb-2 border-b ${isLight ? 'border-slate-200' : 'border-white/[0.08]'}`}>
                  <span className="text-xs font-bold">Notifications</span>
                  <button
                    type="button"
                    onClick={() => {
                      setShowNotifPopover(false);
                      onNavigateTab('subscriptions');
                    }}
                    className="text-[11px] font-semibold text-red-500 hover:underline"
                  >
                    Subscriptions
                  </button>
                </div>

                {recentSubscriptionVideos.length > 0 ? (
                  <div className="max-h-64 overflow-y-auto space-y-1.5">
                    {recentSubscriptionVideos.slice(0, 5).map((v) => (
                      <button
                        key={`notif-${v.id}`}
                        type="button"
                        onClick={() => {
                          setShowNotifPopover(false);
                          onSelectVideo(v);
                        }}
                        className={`w-full flex items-center gap-2.5 p-1.5 rounded-xl text-left transition-colors ${
                          isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.06]'
                        }`}
                      >
                        <img
                          src={v.thumbnail}
                          alt={v.title}
                          className="w-16 h-9 rounded-lg object-cover flex-shrink-0 bg-black"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold line-clamp-1">{v.title}</p>
                          <p className={`text-[10px] truncate ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                            {v.channelTitle} · {v.publishedAt}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className={`py-4 text-center text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                    {subscribedChannels.length > 0
                      ? 'You are caught up on creator uploads.'
                      : 'Subscribe to channels to see new uploads here.'}
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('settings')}
            className={`yt-press p-2 rounded-full ${
              isLight ? 'hover:bg-slate-200 text-slate-700' : 'hover:bg-white/[0.08] text-slate-200'
            }`}
            title="Settings"
          >
            <Settings size={19} />
          </button>
        </div>
      </div>

      {/* Compact Account Action Pills */}
      <div className="px-2 flex flex-wrap items-center gap-2 -mt-2">
        {!authUser && onSignIn ? (
          <button
            id="profile-google-signin-btn"
            type="button"
            onClick={onSignIn}
            disabled={isAuthLoading}
            className="yt-press px-3.5 py-1.5 rounded-full bg-white hover:bg-slate-100 text-slate-900 border border-slate-300 text-xs font-bold flex items-center gap-1.5 shadow-sm disabled:opacity-60"
          >
            <LogIn size={13} className="text-red-600" />
            <span>{isAuthLoading ? 'Signing in...' : 'Sign in with Google'}</span>
          </button>
        ) : authUser && onSignOut ? (
          <button
            id="profile-google-signout-btn"
            type="button"
            onClick={onSignOut}
            className={`yt-press px-3.5 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 ${
              isLight
                ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
                : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/[0.1] text-slate-200'
            }`}
          >
            <LogOut size={13} className="text-rose-400" />
            <span>Sign out</span>
          </button>
        ) : null}

        {onToggleIncognito && (
          <button
            id="profile-toggle-incognito-btn"
            type="button"
            onClick={onToggleIncognito}
            className={`yt-press px-3.5 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 shadow-sm ${
              isIncognito
                ? 'bg-purple-600 text-white border-purple-400 shadow-purple-600/30'
                : isLight
                  ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800'
                  : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/[0.08] text-slate-100'
            }`}
          >
            <EyeOff size={13} />
            <span>{isIncognito ? 'Incognito On' : 'Turn on Incognito'}</span>
          </button>
        )}
      </div>

      {/* Auth Error (only if an error occurs) */}
      {authError && (
        <div className="mx-2 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400">
          {authError}
        </div>
      )}

      {/* History Section (Horizontal carousel) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-2">
          <button
            type="button"
            onClick={() => onNavigateTab('history')}
            className={`yt-press-subtle flex items-center gap-1.5 text-lg font-bold hover:text-red-500 transition-colors group ${
              isLight ? 'text-slate-900' : 'text-slate-100'
            }`}
          >
            <span>History</span>
            <ChevronRight size={18} className="text-slate-400 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>

        {historyVideos.length > 0 ? (
          <div className="flex gap-3.5 overflow-x-auto pb-2 px-2 scrollbar-none snap-x">
            {historyVideos.map((video) => (
              <div
                key={`profile-hist-${video.id}`}
                onClick={() => onSelectVideo(video)}
                className="w-48 sm:w-56 flex-shrink-0 group cursor-pointer snap-start"
              >
                <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-slate-900 border border-white/[0.08] shadow-md group-hover:border-white/[0.18] transition-all">
                  <img
                    src={video.thumbnail}
                    alt={video.title}
                    className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                    loading="lazy"
                  />
                  <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-black/80 backdrop-blur-md text-[10px] font-mono font-medium text-white shadow">
                    {video.duration}
                  </div>

                  {video.watchedProgress && video.watchedProgress > 0 ? (
                    <div className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-white/20 z-10 overflow-hidden">
                      <div
                        className="bg-red-500 h-full shadow-[0_0_6px_rgba(239,68,68,0.8)]"
                        style={{ width: `${video.watchedProgress}%` }}
                      />
                    </div>
                  ) : null}
                </div>

                <div className="flex items-start justify-between gap-1.5 mt-2">
                  <div className="min-w-0 flex-1">
                    <h4 className={`text-xs font-semibold line-clamp-2 leading-snug group-hover:text-red-500 transition-colors ${
                      isLight ? 'text-slate-900' : 'text-slate-100'
                    }`}>
                      {video.title}
                    </h4>
                    <p className={`text-[11px] mt-1 truncate font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      {video.channelTitle}
                    </p>
                  </div>
                  <div className="relative">
                    <button
                      id={`profile-history-menu-btn-${video.id}`}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveMenuId(activeMenuId === video.id ? null : video.id);
                      }}
                      className={`p-1 rounded-lg transition-colors ${
                        isLight ? 'text-slate-400 hover:text-slate-800 hover:bg-slate-200' : 'text-slate-500 hover:text-slate-300 hover:bg-white/[0.06]'
                      }`}
                      title="Options"
                    >
                      <MoreVertical size={14} />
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
                          className={`absolute right-0 top-7 w-48 border rounded-2xl shadow-2xl p-1.5 z-50 text-xs backdrop-blur-2xl animate-in fade-in zoom-in-95 duration-150 ${
                            isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-900/95 border-white/[0.12] text-slate-200'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectVideo(video);
                              setActiveMenuId(null);
                            }}
                            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors text-left ${
                              isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.08]'
                            }`}
                          >
                            <Play size={14} className="text-red-500" />
                            <span>Play video</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onSaveToWatchLater?.(video);
                              setActiveMenuId(null);
                            }}
                            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors text-left ${
                              isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.08]'
                            }`}
                          >
                            <Clock size={14} className="text-slate-400" />
                            <span>Save to Watch Later</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              if (navigator.clipboard) {
                                navigator.clipboard.writeText(window.location.origin + '?v=' + video.id);
                              }
                              setActiveMenuId(null);
                            }}
                            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors text-left ${
                              isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.08]'
                            }`}
                          >
                            <Share2 size={14} className="text-slate-400" />
                            <span>Share video</span>
                          </button>

                          <div className={`my-1 border-t ${isLight ? 'border-slate-200' : 'border-white/[0.06]'}`} />

                          <button
                            type="button"
                            onClick={() => {
                              onRemoveFromHistory?.(video.id);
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
            ))}
          </div>
        ) : (
          <div className={`mx-2 p-6 rounded-2xl border text-center text-xs ${
            isLight ? 'bg-white border-slate-200 text-slate-500' : 'bg-white/[0.02] border-white/[0.06] text-slate-400'
          }`}>
            No history yet. Videos you watch will appear here.
          </div>
        )}
      </div>

      {/* Library Section (Filter Chips & Stacked Playlist Cards) */}
      <div className="space-y-4 pt-1">
        <div className="flex items-center justify-between px-2">
          <h2 className={`text-lg font-bold ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
            Playlists & Saved
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab('playlists')}
            className="text-xs font-semibold text-red-500 hover:text-red-400 transition-colors"
          >
            Manage all
          </button>
        </div>

        {/* Non-wrapping horizontal chips */}
        <div className="flex items-center gap-2 px-2 overflow-x-auto scrollbar-none pb-0.5">
          {[
            { id: 'recent' as const, label: 'All Saved' },
            { id: 'playlists' as const, label: 'Custom Playlists' },
            { id: 'music' as const, label: 'Music' },
          ].map((pill) => {
            const active = selectedLibraryFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setSelectedLibraryFilter(pill.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap flex-shrink-0 transition-all active:scale-95 ${
                  active
                    ? isLight
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'bg-white text-slate-950 shadow-md shadow-white/10'
                    : isLight
                      ? 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
                      : 'bg-white/[0.05] hover:bg-white/[0.09] text-slate-300 border border-white/[0.07]'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        {/* Stacked Cards List */}
        <div className="space-y-3 px-2">
          {selectedLibraryFilter === 'music' ? (
            (() => {
              const musicVideos = [...likedVideos, ...watchLaterVideos, ...historyVideos].filter(
                (v, idx, arr) =>
                  arr.findIndex((x) => x.id === v.id) === idx &&
                  (v.category === 'Music' || /music|song|audio|mv|official video|ost|beats|lofi/i.test(`${v.title} ${v.channelTitle}`))
              );
              return musicVideos.length === 0 ? (
                <div className={`p-5 rounded-2xl border text-center text-xs ${isLight ? 'bg-white border-slate-200 text-slate-500' : 'bg-white/[0.02] border-white/[0.05] text-slate-400'}`}>
                  No saved music tracks yet.
                </div>
              ) : (
                musicVideos.slice(0, 8).map((v) => (
                  <div
                    key={`music-${v.id}`}
                    onClick={() => onSelectVideo(v)}
                    className={`flex items-center justify-between p-2 rounded-2xl transition-colors cursor-pointer group ${
                      isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <img src={v.thumbnail} alt={v.title} className="w-24 h-14 rounded-xl object-cover flex-shrink-0 bg-slate-900" />
                      <div className="min-w-0">
                        <h3 className={`text-xs sm:text-sm font-bold truncate group-hover:text-red-500 ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>{v.title}</h3>
                        <p className={`text-xs mt-0.5 truncate ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>{v.channelTitle} · {v.duration}</p>
                      </div>
                    </div>
                    <Play size={16} className="text-red-500 flex-shrink-0 mr-2" />
                  </div>
                ))
              );
            })()
          ) : (
            <>
              {selectedLibraryFilter === 'recent' && (
                <>
                  {/* Liked videos item */}
                  <div
                    onClick={() => (onSelectPlaylist ? onSelectPlaylist('favorites') : onNavigateTab('playlists'))}
                    className={`flex items-center justify-between p-2 rounded-2xl transition-colors cursor-pointer group relative ${
                      isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="relative w-28 h-17 rounded-xl overflow-hidden bg-slate-900 border border-white/[0.08] flex-shrink-0 shadow-md flex items-center justify-center">
                        {likedVideos.length > 0 && likedVideos[0]?.thumbnail ? (
                          <img
                            src={likedVideos[0].thumbnail}
                            alt="Liked videos"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <div className="w-full h-full bg-slate-900/90 flex items-center justify-center">
                            <ThumbsUp size={22} className="text-slate-600 stroke-[1.8]" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-slate-950/20" />
                        <div className="absolute bottom-1.5 right-1.5 p-1 rounded-lg bg-black/80 backdrop-blur-md text-white shadow">
                          <ThumbsUp size={13} className={likedVideos.length > 0 ? 'fill-white' : 'text-slate-300'} />
                        </div>
                      </div>

                      <div className="min-w-0">
                        <h3 className={`text-sm font-bold group-hover:text-red-500 transition-colors ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
                          Liked videos
                        </h3>
                        <p className={`text-xs mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                          {likedVideos.length} videos
                        </p>
                      </div>
                    </div>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveLibraryMenuId(activeLibraryMenuId === 'favorites' ? null : 'favorites');
                        }}
                        className={`p-2 rounded-xl transition-colors ${isLight ? 'text-slate-500 hover:bg-slate-200' : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.06]'}`}
                      >
                        <MoreVertical size={16} />
                      </button>
                      {activeLibraryMenuId === 'favorites' && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className={`absolute right-0 top-9 w-44 rounded-2xl border shadow-2xl p-1.5 z-40 text-xs ${
                            isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-900 border-white/[0.12] text-slate-200'
                          }`}
                        >
                          {likedVideos.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectVideo(likedVideos[0]);
                                setActiveLibraryMenuId(null);
                              }}
                              className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-left ${isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.08]'}`}
                            >
                              <Play size={13} className="text-red-500" />
                              <span>Play latest</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              onSelectPlaylist ? onSelectPlaylist('favorites') : onNavigateTab('playlists');
                              setActiveLibraryMenuId(null);
                            }}
                            className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-left ${isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.08]'}`}
                          >
                            <ListVideo size={13} />
                            <span>Open playlist</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Watch Later item -> Opens 3D Carousel */}
                  <div
                    onClick={onOpenWatchLaterCarousel}
                    className={`flex items-center justify-between p-2 rounded-2xl transition-colors cursor-pointer group relative ${
                      isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="relative w-28 h-17 rounded-xl overflow-hidden bg-slate-900 border border-white/[0.08] flex-shrink-0 shadow-md flex items-center justify-center">
                        {watchLaterVideos.length > 0 && watchLaterVideos[0]?.thumbnail ? (
                          <img
                            src={watchLaterVideos[0].thumbnail}
                            alt="Watch Later"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <div className="w-full h-full bg-slate-900/90 flex items-center justify-center">
                            <Clock size={22} className="text-slate-600 stroke-[1.8]" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-slate-950/20" />
                        <div className="absolute bottom-1.5 right-1.5 p-1 rounded-lg bg-black/80 backdrop-blur-md text-white shadow">
                          <Clock size={13} className="stroke-[2.5]" />
                        </div>
                      </div>

                      <div className="min-w-0">
                        <h3 className={`text-sm font-bold group-hover:text-red-500 transition-colors ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
                          Watch Later
                        </h3>
                        <p className={`text-xs mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                          {watchLaterVideos.length} videos · 3D Carousel
                        </p>
                      </div>
                    </div>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveLibraryMenuId(activeLibraryMenuId === 'watch-later' ? null : 'watch-later');
                        }}
                        className={`p-2 rounded-xl transition-colors ${isLight ? 'text-slate-500 hover:bg-slate-200' : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.06]'}`}
                      >
                        <MoreVertical size={16} />
                      </button>
                      {activeLibraryMenuId === 'watch-later' && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className={`absolute right-0 top-9 w-44 rounded-2xl border shadow-2xl p-1.5 z-40 text-xs ${
                            isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-900 border-white/[0.12] text-slate-200'
                          }`}
                        >
                          {watchLaterVideos.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectVideo(watchLaterVideos[0]);
                                setActiveLibraryMenuId(null);
                              }}
                              className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-left ${isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.08]'}`}
                            >
                              <Play size={13} className="text-red-500" />
                              <span>Play next</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              onSelectPlaylist ? onSelectPlaylist('watch-later') : onNavigateTab('playlists');
                              setActiveLibraryMenuId(null);
                            }}
                            className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-left ${isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.08]'}`}
                          >
                            <ListVideo size={13} />
                            <span>View as list</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* Custom Playlists */}
              {playlists.filter(p => p.id !== 'favorites' && p.id !== 'watch-later').length === 0 ? (
                <div className={`p-4 rounded-2xl border text-center my-2 ${isLight ? 'bg-white border-slate-200' : 'bg-white/[0.02] border-white/[0.05]'}`}>
                  <p className={`text-xs font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>No custom playlists yet</p>
                </div>
              ) : (
                playlists.filter(p => p.id !== 'favorites' && p.id !== 'watch-later').map(pl => (
                  <div
                    key={pl.id}
                    onClick={() => (onSelectPlaylist ? onSelectPlaylist(pl.id) : onNavigateTab('playlists'))}
                    className={`flex items-center justify-between p-2 rounded-2xl transition-colors cursor-pointer group relative ${
                      isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="relative w-28 h-17 rounded-xl overflow-hidden bg-slate-900 border border-white/[0.08] flex-shrink-0 shadow-md flex items-center justify-center">
                        {pl.thumbnail ? (
                          <img
                            src={pl.thumbnail}
                            alt={pl.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <ListVideo size={22} className="text-slate-600" />
                        )}
                        <div className="absolute bottom-1.5 right-1.5 p-1 rounded-lg bg-black/80 backdrop-blur-md text-white shadow">
                          <ListVideo size={13} />
                        </div>
                      </div>

                      <div className="min-w-0">
                        <h3 className={`text-sm font-bold group-hover:text-red-500 transition-colors ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
                          {pl.title}
                        </h3>
                        <p className={`text-xs mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                          {pl.videoIds?.length ?? pl.videoCount} videos · {pl.updatedAt}
                        </p>
                      </div>
                    </div>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveLibraryMenuId(activeLibraryMenuId === pl.id ? null : pl.id);
                        }}
                        className={`p-2 rounded-xl transition-colors ${isLight ? 'text-slate-500 hover:bg-slate-200' : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.06]'}`}
                      >
                        <MoreVertical size={16} />
                      </button>
                      {activeLibraryMenuId === pl.id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className={`absolute right-0 top-9 w-44 rounded-2xl border shadow-2xl p-1.5 z-40 text-xs ${
                            isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-900 border-white/[0.12] text-slate-200'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectPlaylist ? onSelectPlaylist(pl.id) : onNavigateTab('playlists');
                              setActiveLibraryMenuId(null);
                            }}
                            className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-left ${isLight ? 'hover:bg-slate-100' : 'hover:bg-white/[0.08]'}`}
                          >
                            <ListVideo size={13} />
                            <span>Open playlist</span>
                          </button>
                          {onDeletePlaylist && (
                            <button
                              type="button"
                              onClick={() => {
                                onDeletePlaylist(pl.id);
                                setActiveLibraryMenuId(null);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-left text-red-500 hover:bg-red-500/10"
                            >
                              <Trash2 size={13} />
                              <span>Delete playlist</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
