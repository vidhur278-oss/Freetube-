import React, { useState, useEffect, useRef } from 'react';
import { 
  ArrowLeft, Bell, BellRing, BellOff, Share2, Play, 
  Video as VideoIcon, Flame, Info, Check,
  Search, X, Loader2, RotateCcw, Clock, Radio, ListVideo,
  ChevronDown
} from 'lucide-react';
import { Video, ThemeMode, Channel, Playlist } from '../types';
import { apiFetch } from '../services/api';
import { ShortsIcon } from '../components/AppIcons';

export type ChannelContentTab = 'videos' | 'shorts' | 'live' | 'playlists' | 'about';
export type VideoSortOrder = 'latest' | 'popular' | 'oldest';

interface ChannelDetailViewProps {
  channelId: string;
  channelTitle: string;
  channelAvatar?: string;
  onBack: () => void;
  onSelectVideo: (video: Video) => void;
  isSubscribed: boolean;
  onToggleSubscribe: (channelId: string) => void;
  notificationLevel?: 'all' | 'personalized' | 'none';
  onUpdateChannelNotification?: (channelId: string, level: 'all' | 'personalized' | 'none') => void;
  channelGroup?: string;
  availableGroups?: string[];
  onUpdateChannelGroup?: (channelId: string, group: string) => void;
  onCreateGroup?: (name: string) => void;
  feedTypes?: { videos?: boolean; shorts?: boolean; live?: boolean };
  onUpdateChannelFeedTypes?: (channelId: string, feedTypes: { videos?: boolean; shorts?: boolean; live?: boolean }) => void;
  hideViews?: boolean;
  theme?: ThemeMode;
}

export const ChannelDetailView: React.FC<ChannelDetailViewProps> = ({
  channelId,
  channelTitle,
  channelAvatar,
  onBack,
  onSelectVideo,
  isSubscribed,
  onToggleSubscribe,
  notificationLevel: propNotificationLevel = 'all',
  onUpdateChannelNotification,
  channelGroup = '',
  availableGroups = ['All', 'Favorites', 'Tech', 'Comedy', 'Music', 'News'],
  onUpdateChannelGroup,
  onCreateGroup,
  feedTypes = { videos: true, shorts: true, live: true },
  onUpdateChannelFeedTypes,
  hideViews = false,
  theme = 'dark',
}) => {
  const [activeTab, setActiveTab] = useState<ChannelContentTab>('videos');
  const [videoSort, setVideoSort] = useState<VideoSortOrder>('latest');
  const [channelVideos, setChannelVideos] = useState<Video[]>([]);
  const [shortsVideos, setShortsVideos] = useState<Video[]>([]);
  const [liveVideos, setLiveVideos] = useState<Video[]>([]);
  const [allVideosCache, setAllVideosCache] = useState<Video[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  const [channelSearchQuery, setChannelSearchQuery] = useState<string>('');
  const [activeSearchTerm, setActiveSearchTerm] = useState<string>('');
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [subscriberCount, setSubscriberCount] = useState<string>('Subscribers');
  const [videoCount, setVideoCount] = useState<string>('Videos');
  const [bannerUrl, setBannerUrl] = useState<string>('');
  const [bannerError, setBannerError] = useState<boolean>(false);
  const [channelDesc, setChannelDesc] = useState<string>('');
  const [channelHandle, setChannelHandle] = useState<string>(`@${channelTitle.toLowerCase().replace(/[^a-z0-9]/g, '')}`);
  const [realAvatar, setRealAvatar] = useState<string>(channelAvatar || '');
  const [avatarError, setAvatarError] = useState<boolean>(false);
  const [bellDropdownOpen, setBellDropdownOpen] = useState<boolean>(false);
  const [newCollectionText, setNewCollectionText] = useState<string>('');
  const [localNotificationLevel, setLocalNotificationLevel] = useState<'all' | 'personalized' | 'none'>(propNotificationLevel);

  const notificationLevel = onUpdateChannelNotification ? propNotificationLevel : localNotificationLevel;
  const handleSelectNotificationLevel = (lvl: 'all' | 'personalized' | 'none') => {
    setLocalNotificationLevel(lvl);
    onUpdateChannelNotification?.(channelId, lvl);
    setBellDropdownOpen(false);
  };
  
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const isLight = theme === 'light';

  // Load channel content from server with tab & sort support
  const fetchChannelData = async (currentTab: ChannelContentTab, currentSort: VideoSortOrder, searchVal?: string) => {
    setIsLoading(true);
    try {
      let url = `/api/channel?id=${encodeURIComponent(channelId)}&name=${encodeURIComponent(channelTitle)}&tab=${currentTab}&sort=${currentSort}`;
      if (searchVal) {
        url += `&search=${encodeURIComponent(searchVal)}`;
      }

      const res = await apiFetch(url);
      const data = await res.json();
      
      if (data.channel) {
        if (data.channel.subscriberCount) setSubscriberCount(data.channel.subscriberCount);
        if (data.channel.videoCount) setVideoCount(data.channel.videoCount);
        if (data.channel.banner) setBannerUrl(data.channel.banner);
        if (data.channel.avatar) setRealAvatar(data.channel.avatar);
        if (data.channel.description) setChannelDesc(data.channel.description);
        if (data.channel.handle) setChannelHandle(data.channel.handle);
      }

      const vList: Video[] = Array.isArray(data.videos) ? data.videos : [];
      
      if (currentTab === 'shorts') {
        setShortsVideos(vList);
      } else if (currentTab === 'live') {
        setLiveVideos(vList);
      } else {
        setChannelVideos(vList);
        if (!searchVal && currentSort === 'latest') {
          setAllVideosCache(vList);
        }
      }
    } catch (err) {
      console.error('Failed to load channel videos:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchChannelData(activeTab, videoSort, activeSearchTerm);
  }, [channelId, channelTitle, activeTab, videoSort]);

  const handleSortChange = (newSort: VideoSortOrder) => {
    setVideoSort(newSort);
    setActiveTab('videos');
    fetchChannelData('videos', newSort, activeSearchTerm);
  };

  const handleChannelSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = channelSearchQuery.trim();
    if (!query) {
      handleClearSearch();
      return;
    }

    setIsSearching(true);
    try {
      setActiveSearchTerm(query);
      setActiveTab('videos');
      await fetchChannelData('videos', videoSort, query);
    } finally {
      setIsSearching(false);
    }
  };

  const handleClearSearch = () => {
    setChannelSearchQuery('');
    setActiveSearchTerm('');
    if (allVideosCache.length > 0) {
      setChannelVideos(allVideosCache);
    } else {
      fetchChannelData('videos', videoSort);
    }
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const effectiveAvatar = realAvatar || channelAvatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(channelTitle)}&background=1e293b&color=ef4444`;

  return (
    <div id="channel-detail-view" className="space-y-6 pb-24 select-none animate-in fade-in duration-200">
      {/* Sticky Top Navigation Bar */}
      <div className={`sticky top-0 z-20 -mx-3 sm:-mx-6 px-3 sm:px-6 py-2.5 backdrop-blur-xl border-b flex items-center justify-between transition-colors ${
        isLight ? 'bg-white/90 border-slate-200 text-slate-900' : 'bg-slate-950/80 border-white/[0.08] text-slate-100'
      }`}>
        <button
          id="channel-back-btn"
          onClick={onBack}
          className={`flex items-center gap-2 p-2 rounded-2xl transition-all active:scale-95 ${
            isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-white/[0.08] text-slate-200'
          }`}
          title="Back"
        >
          <ArrowLeft size={20} />
          <span className="font-semibold text-sm truncate max-w-[160px] sm:max-w-md">{channelTitle}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            id="channel-top-search-toggle"
            onClick={() => {
              searchInputRef.current?.focus();
            }}
            className={`p-2 rounded-2xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
              isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-white/[0.08] text-slate-200'
            }`}
            title="Search inside this channel"
          >
            <Search size={18} />
            <span className="hidden sm:inline">Search</span>
          </button>

          <button
            onClick={handleShare}
            className={`p-2 rounded-2xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
              isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-white/[0.08] text-slate-200'
            }`}
            title="Share channel"
          >
            {copied ? <Check size={16} className="text-emerald-500" /> : <Share2 size={16} />}
            <span className="hidden sm:inline">{copied ? 'Link Copied' : 'Share'}</span>
          </button>
        </div>
      </div>

      {/* Channel Panoramic Banner */}
      <div className="relative w-full aspect-[21/6] sm:aspect-[24/6] rounded-3xl overflow-hidden bg-gradient-to-br from-slate-900 via-red-950/40 to-slate-950 shadow-md">
        {bannerUrl && !bannerError ? (
          <img
            src={bannerUrl}
            alt={`${channelTitle} Banner`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
            onError={() => setBannerError(true)}
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-r from-slate-900 via-rose-950/50 to-slate-900 flex items-center justify-center">
            <span className="text-2xl sm:text-4xl font-black tracking-tight text-white/10 uppercase select-none truncate px-6">
              {channelTitle}
            </span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20" />
      </div>

      {/* Channel Header Information */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-2">
        <div className="flex items-start sm:items-center gap-4">
          <div className="relative -mt-10 sm:-mt-12 flex-shrink-0">
            {!avatarError ? (
              <img
                src={effectiveAvatar}
                alt={channelTitle}
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover shadow-2xl ${
                  isLight ? 'ring-4 ring-white border-2 border-slate-200' : 'ring-4 ring-slate-950 border-2 border-white/20'
                }`}
              />
            ) : (
              <div className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center font-bold text-xl uppercase shadow-2xl bg-gradient-to-br from-red-600 to-rose-700 text-white ${
                isLight ? 'ring-4 ring-white' : 'ring-4 ring-slate-950'
              }`}>
                {channelTitle.slice(0, 2)}
              </div>
            )}
          </div>

          <div className="min-w-0 space-y-1">
            <h1 className={`text-xl sm:text-2xl font-bold flex items-center gap-2 ${isLight ? 'text-slate-950' : 'text-white'}`}>
              <span className="truncate">{channelTitle}</span>
            </h1>
            <p className={`text-xs sm:text-sm font-medium ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
              {channelHandle} · {subscriberCount} · {videoCount}
            </p>
            <p className={`text-xs line-clamp-1 max-w-xl ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
              {channelDesc || `Uploads, shorts, and streams from ${channelTitle}.`}
            </p>
          </div>
        </div>

        {/* Subscribe & Per-Channel Control Menu */}
        <div className="flex items-center gap-2 flex-shrink-0 self-start sm:self-center relative">
          <button
            id="channel-page-subscribe-btn"
            onClick={() => onToggleSubscribe(channelId)}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all active:scale-95 ${
              isSubscribed
                ? isLight
                  ? 'bg-zinc-200 hover:bg-zinc-300 text-zinc-900'
                  : 'bg-white/[0.1] hover:bg-white/[0.16] text-zinc-100 border border-white/[0.1]'
                : 'bg-red-600 hover:bg-red-500 text-white shadow-md'
            }`}
          >
            <span>{isSubscribed ? 'Subscribed' : 'Subscribe'}</span>
          </button>

          {isSubscribed && (
            <div className="relative">
              <button
                onClick={() => setBellDropdownOpen(!bellDropdownOpen)}
                className={`p-2.5 rounded-full border transition-all active:scale-95 flex items-center gap-1 ${
                  isLight
                    ? 'bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-800'
                    : 'bg-white/[0.08] hover:bg-white/[0.14] border-white/[0.1] text-zinc-200'
                }`}
                title="Channel notifications, collection & feed controls"
              >
                {notificationLevel === 'all' && <BellRing size={16} className="text-red-500" />}
                {notificationLevel === 'personalized' && <Bell size={16} className="text-amber-500" />}
                {notificationLevel === 'none' && <BellOff size={16} className="text-zinc-500" />}
                <ChevronDown size={13} className="text-zinc-400" />
              </button>

              {bellDropdownOpen && (
                <div
                  className={`absolute right-0 top-full mt-2 w-64 rounded-2xl border shadow-2xl p-3 z-30 space-y-3 text-xs ${
                    isLight ? 'bg-white border-zinc-200 text-zinc-900' : 'bg-[#12151e] border-white/[0.12] text-zinc-100'
                  }`}
                >
                  {/* 1. Notification Levels */}
                  <div className="space-y-1">
                    <p className={`text-[10px] font-bold uppercase tracking-wider px-1 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                      Notifications
                    </p>
                    {[
                      { level: 'all' as const, label: 'All notifications', icon: BellRing },
                      { level: 'personalized' as const, label: 'Personalized', icon: Bell },
                      { level: 'none' as const, label: 'None', icon: BellOff },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      const active = notificationLevel === opt.level;
                      return (
                        <button
                          key={opt.level}
                          onClick={() => handleSelectNotificationLevel(opt.level)}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl transition-colors ${
                            active
                              ? 'bg-red-600 text-white font-semibold'
                              : isLight
                                ? 'text-zinc-700 hover:bg-zinc-100'
                                : 'text-zinc-300 hover:bg-white/[0.08]'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <Icon size={13} /> {opt.label}
                          </span>
                          {active && <Check size={13} />}
                        </button>
                      );
                    })}
                  </div>

                  {/* 2. Per-Channel Feed Types */}
                  {onUpdateChannelFeedTypes && (
                    <div className={`pt-2 border-t space-y-1.5 ${isLight ? 'border-zinc-200' : 'border-white/[0.08]'}`}>
                      <p className={`text-[10px] font-bold uppercase tracking-wider px-1 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                        Show in Subscriptions Feed
                      </p>
                      <div className="flex items-center gap-1.5">
                        {(['videos', 'shorts', 'live'] as const).map((kind) => {
                          const enabled = feedTypes?.[kind] !== false;
                          return (
                            <button
                              key={kind}
                              type="button"
                              onClick={() =>
                                onUpdateChannelFeedTypes(channelId, {
                                  ...feedTypes,
                                  [kind]: !enabled,
                                })
                              }
                              className={`flex-1 py-1.5 rounded-xl text-[11px] font-semibold capitalize border transition-colors ${
                                enabled
                                  ? 'bg-red-600/15 text-red-500 border-red-500/30'
                                  : isLight
                                    ? 'bg-zinc-50 text-zinc-400 border-zinc-200 line-through'
                                    : 'bg-white/[0.03] text-zinc-500 border-white/[0.08] line-through'
                              }`}
                            >
                              {kind}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* 3. Collection Assignment */}
                  {onUpdateChannelGroup && (
                    <div className={`pt-2 border-t space-y-1.5 ${isLight ? 'border-zinc-200' : 'border-white/[0.08]'}`}>
                      <p className={`text-[10px] font-bold uppercase tracking-wider px-1 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                        Collection
                      </p>
                      <select
                        value={channelGroup || 'All'}
                        onChange={(e) =>
                          onUpdateChannelGroup(channelId, e.target.value === 'All' ? '' : e.target.value)
                        }
                        className={`w-full px-2.5 py-1.5 rounded-xl border text-xs outline-none focus:border-red-500 ${
                          isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-800' : 'bg-white/[0.04] border-white/[0.1] text-zinc-200'
                        }`}
                      >
                        <option value="All">No collection</option>
                        {availableGroups
                          .filter((g) => g !== 'All')
                          .map((g) => (
                            <option key={g} value={g}>
                              {g}
                            </option>
                          ))}
                      </select>

                      {onCreateGroup && (
                        <div className="flex items-center gap-1 pt-1">
                          <input
                            type="text"
                            value={newCollectionText}
                            onChange={(e) => setNewCollectionText(e.target.value)}
                            placeholder="New collection..."
                            className={`flex-1 px-2 py-1 rounded-lg border text-[11px] outline-none ${
                              isLight
                                ? 'bg-white border-zinc-200 text-zinc-900 placeholder:text-zinc-400'
                                : 'bg-black/40 border-white/[0.1] text-zinc-100 placeholder:text-zinc-500'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const t = newCollectionText.trim();
                              if (!t) return;
                              onCreateGroup(t);
                              onUpdateChannelGroup(channelId, t);
                              setNewCollectionText('');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-semibold"
                          >
                            Add
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* In-Channel Search Bar */}
      <div className={`p-4 rounded-3xl border transition-all ${
        isLight ? 'bg-slate-50/80 border-slate-200' : 'neu-card-surface border-white/[0.08]'
      }`}>
        <form onSubmit={handleChannelSearch} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search size={17} className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${isLight ? 'text-slate-400' : 'text-slate-400'}`} />
            <input
              ref={searchInputRef}
              type="text"
              id="channel-video-search-input"
              value={channelSearchQuery}
              onChange={(e) => setChannelSearchQuery(e.target.value)}
              placeholder={`Search videos inside ${channelTitle}...`}
              className={`w-full pl-10 pr-10 py-2.5 rounded-2xl text-xs sm:text-sm transition-colors outline-none font-medium ${
                isLight 
                  ? 'bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-red-500' 
                  : 'bg-black/50 border border-white/10 text-white placeholder:text-slate-500 focus:border-red-500'
              }`}
            />
            {channelSearchQuery && (
              <button
                type="button"
                onClick={() => setChannelSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1 rounded-full"
                title="Clear input"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              id="channel-video-search-submit"
              disabled={isSearching}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-2xl liquid-btn-primary text-xs font-semibold shadow-md active:scale-95 disabled:opacity-50"
            >
              {isSearching ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
              <span>Search Channel</span>
            </button>

            {activeSearchTerm && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl liquid-btn-secondary text-xs font-medium active:scale-95 text-slate-300 hover:text-white"
                title="Reset to all channel videos"
              >
                <RotateCcw size={14} />
                <span>Clear</span>
              </button>
            )}
          </div>
        </form>

        {activeSearchTerm && (
          <div className="mt-3 pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs">
            <p className="text-slate-300">
              Showing <span className="font-bold text-red-400">{channelVideos.length}</span> videos matching <span className="font-semibold text-white">"{activeSearchTerm}"</span> in {channelTitle}
            </p>
            <button 
              onClick={handleClearSearch}
              className="text-red-400 hover:text-red-300 font-semibold text-xs underline"
            >
              Show all videos
            </button>
          </div>
        )}
      </div>

      {/* Original YouTube Channel Main Tabs */}
      <div className={`flex items-center gap-2 border-b overflow-x-auto scrollbar-none px-2 ${isLight ? 'border-slate-200' : 'border-white/[0.08]'}`}>
        <button
          onClick={() => setActiveTab('videos')}
          className={`flex items-center gap-2 pb-3 px-3 text-xs sm:text-sm font-bold transition-all relative flex-shrink-0 ${
            activeTab === 'videos'
              ? isLight ? 'text-red-600 border-b-2 border-red-600' : 'text-white border-b-2 border-red-500'
              : isLight ? 'text-slate-500 hover:text-slate-900' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <VideoIcon size={16} />
          <span>Videos</span>
        </button>

        <button
          onClick={() => setActiveTab('shorts')}
          className={`flex items-center gap-2 pb-3 px-3 text-xs sm:text-sm font-bold transition-all relative flex-shrink-0 ${
            activeTab === 'shorts'
              ? isLight ? 'text-red-600 border-b-2 border-red-600' : 'text-white border-b-2 border-red-500'
              : isLight ? 'text-slate-500 hover:text-slate-900' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <ShortsIcon size={16} />
          <span>Shorts</span>
        </button>

        <button
          onClick={() => setActiveTab('live')}
          className={`flex items-center gap-2 pb-3 px-3 text-xs sm:text-sm font-bold transition-all relative flex-shrink-0 ${
            activeTab === 'live'
              ? isLight ? 'text-red-600 border-b-2 border-red-600' : 'text-white border-b-2 border-red-500'
              : isLight ? 'text-slate-500 hover:text-slate-900' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Radio size={16} />
          <span>Live</span>
        </button>

        <button
          onClick={() => setActiveTab('about')}
          className={`flex items-center gap-2 pb-3 px-3 text-xs sm:text-sm font-bold transition-all relative flex-shrink-0 ${
            activeTab === 'about'
              ? isLight ? 'text-red-600 border-b-2 border-red-600' : 'text-white border-b-2 border-red-500'
              : isLight ? 'text-slate-500 hover:text-slate-900' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Info size={16} />
          <span>About</span>
        </button>
      </div>

      {/* ORIGINAL YOUTUBE SORT FILTER CHIPS (LATEST, POPULAR, OLDEST) */}
      {activeTab === 'videos' && (
        <div className="flex items-center gap-2 px-1 pt-1 pb-2 overflow-x-auto scrollbar-none animate-in fade-in duration-150">
          <span className="text-xs font-semibold text-slate-400 mr-1 flex items-center gap-1">
            Sort by:
          </span>

          <button
            id="sort-chip-latest"
            onClick={() => handleSortChange('latest')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all active:scale-95 shadow-sm ${
              videoSort === 'latest'
                ? 'bg-red-600 text-white shadow-red-600/20'
                : isLight
                  ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                  : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white'
            }`}
          >
            <Clock size={13} className={videoSort === 'latest' ? 'text-white' : 'text-red-400'} />
            <span>Latest</span>
          </button>

          <button
            id="sort-chip-popular"
            onClick={() => handleSortChange('popular')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all active:scale-95 shadow-sm ${
              videoSort === 'popular'
                ? 'bg-red-600 text-white shadow-red-600/20'
                : isLight
                  ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                  : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white'
            }`}
          >
            <Flame size={13} className={videoSort === 'popular' ? 'text-white' : 'text-amber-400'} />
            <span>Popular</span>
          </button>

          <button
            id="sort-chip-oldest"
            onClick={() => handleSortChange('oldest')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all active:scale-95 shadow-sm ${
              videoSort === 'oldest'
                ? 'bg-red-600 text-white shadow-red-600/20'
                : isLight
                  ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                  : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white'
            }`}
          >
            <Clock size={13} className={videoSort === 'oldest' ? 'text-white' : 'text-cyan-400'} />
            <span>Oldest</span>
          </button>
        </div>
      )}

      {/* Tab Contents */}
      {activeTab === 'about' ? (
        <div className={`p-6 rounded-3xl border space-y-4 ${
          isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-900/60 border-white/[0.08] text-slate-200'
        }`}>
          <h3 className="font-bold text-base">Channel Information</h3>
          <p className={`text-sm leading-relaxed whitespace-pre-line ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
            {channelDesc || `Official channel page for ${channelTitle}.`}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 text-xs">
            <div className={`p-3.5 rounded-2xl ${isLight ? 'bg-slate-100' : 'bg-white/[0.04]'}`}>
              <p className={isLight ? 'text-slate-500' : 'text-slate-400'}>Subscribers</p>
              <p className={`font-bold text-sm mt-0.5 ${isLight ? 'text-slate-900' : 'text-white'}`}>{subscriberCount}</p>
            </div>
            <div className={`p-3.5 rounded-2xl ${isLight ? 'bg-slate-100' : 'bg-white/[0.04]'}`}>
              <p className={isLight ? 'text-slate-500' : 'text-slate-400'}>Uploads</p>
              <p className={`font-bold text-sm mt-0.5 ${isLight ? 'text-slate-900' : 'text-white'}`}>{videoCount}</p>
            </div>
            <div className={`p-3.5 rounded-2xl ${isLight ? 'bg-slate-100' : 'bg-white/[0.04]'}`}>
              <p className={isLight ? 'text-slate-500' : 'text-slate-400'}>Channel ID</p>
              <p className="font-mono mt-0.5 break-all text-red-500 font-semibold">{channelId}</p>
            </div>
          </div>
        </div>
      ) : activeTab === 'shorts' ? (
        <div>
          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {[...Array(6)].map((_, i) => (
                <div key={i} className={`rounded-2xl overflow-hidden aspect-[9/16] animate-pulse ${isLight ? 'bg-slate-200' : 'bg-white/[0.05]'}`} />
              ))}
            </div>
          ) : shortsVideos.length === 0 ? (
            <div className="text-center py-16 px-4 rounded-3xl border border-white/[0.08] neu-card-surface">
              <ShortsIcon size={36} className="mx-auto text-slate-500 mb-2 opacity-50" />
              <p className="text-sm font-semibold text-slate-200">No shorts uploaded by {channelTitle}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {shortsVideos.map((s) => (
                <div
                  key={s.id}
                  onClick={() => onSelectVideo(s)}
                  className="group relative aspect-[9/16] rounded-2xl overflow-hidden cursor-pointer bg-slate-900 border border-white/10 active:scale-95 transition-all shadow-md"
                >
                  <img
                    src={s.thumbnail}
                    alt={s.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex flex-col justify-end p-2.5">
                    <span className="text-[10px] font-bold text-red-400 uppercase tracking-wider mb-0.5 flex items-center gap-1">
                      <ShortsIcon size={11} /> Short
                    </span>
                    <h4 className="text-xs font-semibold text-white line-clamp-2 leading-tight">
                      {s.title}
                    </h4>
                    <span className="text-[11px] text-slate-400 mt-1">
                      {s.views ? `${(s.views / 1000).toFixed(0)}K views` : 'Short'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : activeTab === 'live' ? (
        <div>
          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {[...Array(4)].map((_, i) => (
                <div key={i} className={`rounded-2xl overflow-hidden h-60 animate-pulse ${isLight ? 'bg-zinc-200' : 'bg-white/[0.05]'}`} />
              ))}
            </div>
          ) : liveVideos.length === 0 ? (
            <div className={`text-center py-16 px-4 rounded-2xl border ${isLight ? 'bg-white border-zinc-200 text-zinc-800' : 'bg-[#12151e] border-white/[0.08] text-zinc-200'}`}>
              <Radio size={36} className="mx-auto text-zinc-500 mb-2 opacity-50" />
              <p className="text-sm font-semibold">No active live streams from {channelTitle}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {liveVideos.map((video) => (
                <div
                  key={video.id}
                  onClick={() => onSelectVideo(video)}
                  className={`flex flex-col rounded-2xl border overflow-hidden cursor-pointer group transition-all duration-200 ${
                    isLight ? 'bg-white border-zinc-200 hover:border-zinc-300 hover:shadow-md' : 'bg-[#12151e] border-white/[0.07] hover:bg-[#171b26] hover:border-white/[0.14]'
                  }`}
                >
                  <div className="relative aspect-video w-full bg-black overflow-hidden">
                    <img
                      src={video.thumbnail}
                      alt={video.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-red-600 font-bold text-[10px] text-white tracking-wider uppercase shadow">
                      LIVE
                    </div>
                  </div>
                  <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2">
                    <h3 className={`text-sm font-semibold line-clamp-2 leading-snug group-hover:text-red-500 transition-colors ${isLight ? 'text-zinc-900' : 'text-white'}`}>
                      {video.title}
                    </h3>
                    <div className={`flex items-center gap-1.5 text-xs pt-1 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                      <span className="text-red-500 font-bold">Streaming now</span>
                      <span>·</span>
                      <span>{video.publishedAt}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Videos Tab (with Latest / Popular / Oldest content) */
        <div>
          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {[...Array(8)].map((_, i) => (
                <div key={i} className={`rounded-2xl overflow-hidden animate-pulse h-60 ${isLight ? 'bg-zinc-200' : 'bg-white/[0.05]'}`} />
              ))}
            </div>
          ) : channelVideos.length === 0 ? (
            <div className={`text-center py-16 px-4 rounded-2xl border ${isLight ? 'bg-white border-zinc-200' : 'bg-[#12151e] border-white/[0.08]'}`}>
              <VideoIcon size={40} className="mx-auto text-zinc-500 mb-2 opacity-50" />
              <p className="text-sm font-semibold">No videos found matching &quot;{activeSearchTerm || 'channel'}&quot;</p>
              <p className="text-xs text-zinc-400 mt-1">Try another search term or clear the filter to see all uploads.</p>
              {activeSearchTerm && (
                <button
                  onClick={handleClearSearch}
                  className="mt-4 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
                >
                  Show All Videos
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {channelVideos.map((video) => (
                <div
                  key={video.id}
                  onClick={() => onSelectVideo(video)}
                  className={`flex flex-col rounded-2xl border overflow-hidden cursor-pointer group transition-all duration-200 ${
                    isLight
                      ? 'bg-white border-zinc-200/90 hover:border-zinc-300 hover:shadow-md'
                      : 'bg-[#12151e] border-white/[0.07] hover:bg-[#171b26] hover:border-white/[0.14]'
                  }`}
                >
                  <div className={`relative aspect-video w-full overflow-hidden ${isLight ? 'bg-zinc-200' : 'bg-black'}`}>
                    <img
                      src={video.thumbnail}
                      alt={video.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-black/85 font-mono text-[11px] text-white font-medium">
                      {video.duration}
                    </div>
                  </div>

                  <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2">
                    <h3 className={`text-sm font-semibold line-clamp-2 leading-snug group-hover:text-red-500 transition-colors ${
                      isLight ? 'text-zinc-900' : 'text-zinc-100'
                    }`}>
                      {video.title}
                    </h3>
                    <div className={`flex items-center gap-1.5 text-xs ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                      {!hideViews ? (
                        <span>{video.views ? `${(video.views / 1000).toFixed(0)}K views` : 'YouTube'}</span>
                      ) : (
                        <span>{channelTitle}</span>
                      )}
                      <span>·</span>
                      <span className="truncate">{video.publishedAt || 'Uploaded recently'}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
