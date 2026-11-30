import React, { useState, useMemo } from 'react';
import {
  Radio, Bell, BellOff, BellRing,
  CheckCircle2, Compass,
  FolderUp, Filter, Grid, List, Calendar, Clock,
  ChevronDown, Search, X, ExternalLink,
  RefreshCw, SlidersHorizontal, Trash2, Plus, ListPlus, Check, Users
} from 'lucide-react';
import { Video, Channel, ThemeMode } from '../types';
import { SubscriptionsIcon, ShortsIcon, CollectionIcon } from '../components/AppIcons';

export type SubscriptionsFilterChip =
  | 'all'
  | 'today'
  | 'videos'
  | 'shorts'
  | 'live'
  | 'unwatched'
  | 'continue';

interface SubscriptionsViewProps {
  videos: Video[];
  channels: Channel[];
  isLoading?: boolean;
  onSelectVideo: (video: Video) => void;
  onSelectChannel?: (channel: Channel) => void;
  onToggleSubscribe?: (channelId: string) => void;
  onUpdateChannelNotification?: (channelId: string, level: 'all' | 'personalized' | 'none') => void;
  onUpdateChannelGroup?: (channelId: string, group: string) => void;
  onUpdateChannelFeedTypes?: (channelId: string, feedTypes: { videos?: boolean; shorts?: boolean; live?: boolean }) => void;
  availableGroups?: string[];
  onCreateGroup?: (name: string) => void;
  onRefreshSubscriptions?: () => void;
  onExploreVideos?: () => void;
  onOpenImportExport?: () => void;
  onAddToQueue?: (video: Video) => void;
  onToggleWatchLater?: (id: string) => void;
  watchLaterIds?: string[];
  theme?: ThemeMode;
}

function parseTimeAgoSeconds(str: string): number {
  if (!str) return 86400 * 30;
  const s = str.toLowerCase().trim();

  if (
    s.includes('second') ||
    s.includes('just now') ||
    s.includes('live') ||
    s.includes('streaming') ||
    s.includes('moment') ||
    s.includes('recently')
  ) {
    return 10;
  }

  if (s === 'today') return 3600 * 4;
  if (s === 'yesterday') return 86400 * 1.5;

  const yearMatch = s.match(/(\d+)\s*(?:year|yr|yrs|y\b|साल)/);
  if (yearMatch) return parseInt(yearMatch[1], 10) * 31536000;

  const monthMatch = s.match(/(\d+)\s*(?:month|months|mo\b|महीने|माह)/);
  if (monthMatch) return parseInt(monthMatch[1], 10) * 2592000;

  const weekMatch = s.match(/(\d+)\s*(?:week|weeks|w\b|सप्ताह|हफ्ते)/);
  if (weekMatch) return parseInt(weekMatch[1], 10) * 604800;

  const dayMatch = s.match(/(\d+)\s*(?:day|days|d\b|दिन)/);
  if (dayMatch) return parseInt(dayMatch[1], 10) * 86400;

  const hourMatch = s.match(/(\d+)\s*(?:hour|hours|hr|hrs|h\b|घंटे)/);
  if (hourMatch) return parseInt(hourMatch[1], 10) * 3600;

  const minMatch = s.match(/(\d+)\s*(?:minute|minutes|min|mins|m\b|मिनट)/);
  if (minMatch) return parseInt(minMatch[1], 10) * 60;

  const secMatch = s.match(/(\d+)\s*(?:second|seconds|sec|secs|s\b|सेकंड)/);
  if (secMatch) return parseInt(secMatch[1], 10);

  return 86400 * 7;
}

function getYouTubeTimeCategory(publishedAt: string): 'Today' | 'Yesterday' | 'This week' | 'Earlier' {
  const secs = parseTimeAgoSeconds(publishedAt);
  if (secs <= 86400) return 'Today';
  if (secs <= 86400 * 2) return 'Yesterday';
  if (secs <= 86400 * 7) return 'This week';
  return 'Earlier';
}

function isShortVideo(v: Video): boolean {
  return Boolean(v.isShort || (v.durationSeconds > 0 && v.durationSeconds <= 60) || v.title.toLowerCase().includes('#shorts'));
}

function isLiveVideo(v: Video): boolean {
  return Boolean(v.isLive || v.duration === 'LIVE' || v.duration.toLowerCase().includes('live'));
}

export const SubscriptionsView: React.FC<SubscriptionsViewProps> = ({
  videos,
  channels,
  isLoading = false,
  onSelectVideo,
  onSelectChannel,
  onToggleSubscribe,
  onUpdateChannelNotification,
  onUpdateChannelGroup,
  onUpdateChannelFeedTypes,
  availableGroups: propGroups,
  onCreateGroup,
  onRefreshSubscriptions,
  onExploreVideos,
  onOpenImportExport,
  onAddToQueue,
  onToggleWatchLater,
  watchLaterIds = [],
  theme = 'dark',
}) => {
  const [topTab, setTopTab] = useState<'feed' | 'collections'>('feed');
  const [activeFilter, setActiveFilter] = useState<SubscriptionsFilterChip>('all');
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [feedLayout, setFeedLayout] = useState<'timeline' | 'by-channel'>('timeline');
  const [groupBySections, setGroupBySections] = useState<boolean>(true);
  const [isManageModalOpen, setIsManageModalOpen] = useState<boolean>(false);
  const [manageSearch, setManageSearch] = useState<string>('');
  const [manageSort, setManageSort] = useState<'name' | 'subscribers'>('name');
  const [bellDropdownChannelId, setBellDropdownChannelId] = useState<string | null>(null);
  const [newCollectionName, setNewCollectionName] = useState<string>('');
  const [editingCollection, setEditingCollection] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const isLight = theme === 'light';

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2200);
  };

  const subscribedChannels = useMemo(() => channels.filter((c) => c.isSubscribed), [channels]);

  const selectedChannel = useMemo(
    () => channels.find((c) => c.id === selectedChannelId),
    [channels, selectedChannelId]
  );

  // Merge configured groups + any channel groups
  const availableGroups = useMemo(() => {
    const base = propGroups && propGroups.length > 0 ? propGroups : ['All', 'Favorites', 'Tech', 'Gaming', 'Music', 'News'];
    const set = new Set<string>(['All', ...base]);
    subscribedChannels.forEach((c) => {
      if (c.group) set.add(c.group);
    });
    return Array.from(set);
  }, [propGroups, subscribedChannels]);

  const collectionNames = useMemo(
    () => availableGroups.filter((g) => g !== 'All'),
    [availableGroups]
  );

  // Chronological & per-channel feed type filtering engine
  const filteredVideos = useMemo(() => {
    let result = [...videos];

    // Map channel lookup for feedTypes enforcement
    const channelMap = new Map<string, Channel>();
    subscribedChannels.forEach((c) => {
      channelMap.set(c.id, c);
      channelMap.set(c.name.toLowerCase(), c);
    });

    if (selectedChannelId) {
      result = result.filter((v) => {
        if (v.channelId === selectedChannelId) return true;
        if (selectedChannel && v.channelTitle.toLowerCase() === selectedChannel.name.toLowerCase()) return true;
        return false;
      });
    } else {
      const subIds = new Set(subscribedChannels.map((c) => c.id));
      const subNames = new Set(subscribedChannels.map((c) => c.name.toLowerCase()));
      result = result.filter((v) => subIds.has(v.channelId) || subNames.has(v.channelTitle.toLowerCase()));
    }

    // Filter by selected Collection
    if (selectedGroup !== 'All') {
      const groupChannelIds = new Set(
        subscribedChannels.filter((c) => c.group === selectedGroup).map((c) => c.id)
      );
      const groupChannelNames = new Set(
        subscribedChannels.filter((c) => c.group === selectedGroup).map((c) => c.name.toLowerCase())
      );
      result = result.filter(
        (v) => groupChannelIds.has(v.channelId) || groupChannelNames.has(v.channelTitle.toLowerCase())
      );
    }

    // Enforce per-channel feed visibility (Videos / Shorts / Live)
    result = result.filter((v) => {
      const ch = channelMap.get(v.channelId) || channelMap.get(v.channelTitle.toLowerCase());
      if (!ch?.feedTypes) return true;
      const isShort = isShortVideo(v);
      const isLive = isLiveVideo(v);
      if (isShort && ch.feedTypes.shorts === false) return false;
      if (isLive && ch.feedTypes.live === false) return false;
      if (!isShort && !isLive && ch.feedTypes.videos === false) return false;
      return true;
    });

    switch (activeFilter) {
      case 'today':
        result = result.filter((v) => {
          const cat = getYouTubeTimeCategory(v.publishedAt);
          return cat === 'Today' || cat === 'Yesterday';
        });
        break;
      case 'videos':
        result = result.filter((v) => !isShortVideo(v) && !isLiveVideo(v));
        break;
      case 'shorts':
        result = result.filter((v) => isShortVideo(v));
        break;
      case 'live':
        result = result.filter((v) => isLiveVideo(v));
        break;
      case 'unwatched':
        result = result.filter((v) => !v.watchedProgress || v.watchedProgress === 0);
        break;
      case 'continue':
        result = result.filter((v) => v.watchedProgress && v.watchedProgress > 0 && v.watchedProgress < 95);
        break;
      case 'all':
      default:
        break;
    }

    result.sort((a, b) => parseTimeAgoSeconds(a.publishedAt) - parseTimeAgoSeconds(b.publishedAt));
    return result;
  }, [videos, subscribedChannels, selectedChannelId, selectedChannel, selectedGroup, activeFilter]);

  const timelineSections = useMemo(() => {
    const sections: { title: string; videos: Video[] }[] = [
      { title: 'Today', videos: [] },
      { title: 'Yesterday', videos: [] },
      { title: 'This week', videos: [] },
      { title: 'Earlier', videos: [] },
    ];

    filteredVideos.forEach((v) => {
      const cat = getYouTubeTimeCategory(v.publishedAt);
      const section = sections.find((s) => s.title === cat);
      if (section) section.videos.push(v);
      else sections[3].videos.push(v);
    });

    return sections.filter((s) => s.videos.length > 0);
  }, [filteredVideos]);

  // Group uploads by creator for "By Channel" view
  const channelShelves = useMemo(() => {
    const grouped = new Map<string, { channel?: Channel; title: string; avatar: string; videos: Video[] }>();
    filteredVideos.forEach((v) => {
      const key = v.channelId || v.channelTitle;
      const existing = grouped.get(key);
      if (existing) {
        existing.videos.push(v);
      } else {
        const matched = subscribedChannels.find(
          (c) => c.id === v.channelId || c.name.toLowerCase() === v.channelTitle.toLowerCase()
        );
        grouped.set(key, {
          channel: matched,
          title: matched?.name || v.channelTitle,
          avatar: matched?.avatar || v.channelAvatar,
          videos: [v],
        });
      }
    });
    return Array.from(grouped.values());
  }, [filteredVideos, subscribedChannels]);

  const managedChannelsList = useMemo(() => {
    const list = subscribedChannels.filter((c) =>
      c.name.toLowerCase().includes(manageSearch.toLowerCase())
    );
    if (manageSort === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else if (manageSort === 'subscribers') {
      list.sort((a, b) => {
        const getSubNum = (s: string) => {
          const match = s.match(/([\d.]+)\s*([MBKmbk])?/);
          if (!match) return 0;
          const val = parseFloat(match[1]);
          const unit = (match[2] || '').toUpperCase();
          if (unit === 'M') return val * 1000000;
          if (unit === 'K') return val * 1000;
          if (unit === 'B') return val * 1000000000;
          return val;
        };
        return getSubNum(b.subscriberCount) - getSubNum(a.subscriberCount);
      });
    }
    return list;
  }, [subscribedChannels, manageSearch, manageSort]);

  const handleCreateCollectionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCollectionName.trim();
    if (!trimmed) return;
    onCreateGroup?.(trimmed);
    setNewCollectionName('');
    triggerToast(`Collection "${trimmed}" created`);
  };

  // Empty state when user hasn't subscribed to anyone
  if (subscribedChannels.length === 0) {
    return (
      <div id="freetube-subscriptions-view" className="max-w-xl mx-auto py-12 px-4 text-center space-y-6 animate-in fade-in duration-200">
        <div className="relative mx-auto w-24 h-24 rounded-full bg-red-600/10 border border-red-500/30 flex items-center justify-center">
          <SubscriptionsIcon size={38} className="text-red-500" />
        </div>

        <div className="space-y-2">
          <h2 className={`text-xl sm:text-2xl font-bold tracking-tight ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
            Don&apos;t miss a video
          </h2>
          <p className={`text-xs sm:text-sm max-w-md mx-auto leading-relaxed ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
            Subscribe to your favorite channels to organize them into Collections and watch in strict reverse chronological order.
          </p>
        </div>

        {onOpenImportExport && (
          <button
            onClick={onOpenImportExport}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold active:scale-95 transition-all shadow-md"
          >
            <FolderUp size={16} />
            <span>Import Subscriptions (YouTube Takeout / OPML)</span>
          </button>
        )}

        <div className={`text-left rounded-2xl border p-5 space-y-3 ${isLight ? 'bg-white border-zinc-200 shadow-sm' : 'bg-[#12151e] border-white/[0.07]'}`}>
          <p className={`text-xs font-semibold uppercase tracking-wider px-1 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
            Suggested creators to follow
          </p>
          <div className="space-y-2.5">
            {channels.slice(0, 4).map((ch) => (
              <div
                key={ch.id}
                className={`flex items-center justify-between gap-3 p-2.5 rounded-xl border transition-all ${
                  isLight ? 'bg-zinc-50 border-zinc-200 hover:bg-zinc-100' : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.06]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <img
                    src={ch.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(ch.name)}&background=1e293b&color=f8fafc`}
                    alt={ch.name}
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(ch.name || 'YT')}&background=1e293b&color=f8fafc`;
                    }}
                    className={`w-11 h-11 rounded-full object-cover border flex-shrink-0 ${isLight ? 'border-zinc-200' : 'border-white/[0.15]'}`}
                  />
                  <div className="min-w-0 flex-1">
                    <h4 className={`text-xs sm:text-sm font-semibold flex items-center gap-1 ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
                      <span className="truncate">{ch.name}</span>
                      {ch.verified && <CheckCircle2 size={13} className="text-red-500 flex-shrink-0" />}
                    </h4>
                    <p className={`text-[11px] truncate ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>{ch.subscriberCount}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleSubscribe?.(ch.id)}
                  className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-500 text-white active:scale-95 transition-all flex-shrink-0"
                >
                  Subscribe
                </button>
              </div>
            ))}
          </div>
        </div>

        {onExploreVideos && (
          <button
            onClick={onExploreVideos}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border text-xs font-semibold active:scale-95 transition-all ${
              isLight
                ? 'bg-white hover:bg-zinc-100 text-zinc-800 border-zinc-200'
                : 'bg-white/[0.05] hover:bg-white/[0.1] text-zinc-100 border-white/[0.08]'
            }`}
          >
            <Compass size={15} className="text-red-500" />
            <span>Browse Home Feed</span>
          </button>
        )}
      </div>
    );
  }

  const cardSurface = isLight
    ? 'bg-white border-zinc-200/90 hover:border-zinc-300 hover:shadow-md'
    : 'bg-[#12151e] border-white/[0.07] hover:bg-[#171b26] hover:border-white/[0.14]';

  return (
    <div id="freetube-subscriptions-view" className="space-y-6 pb-20 animate-in fade-in duration-200 relative">
      {/* Toast Notification */}
      {toastMsg && (
        <div
          className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-2xl text-xs font-medium shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200 border ${
            isLight ? 'bg-white border-zinc-200 text-zinc-900' : 'bg-[#12151e] border-white/[0.15] text-zinc-100'
          }`}
        >
          <CheckCircle2 size={15} className="text-emerald-500" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header + Action Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
        <div>
          <h1 className={`text-lg sm:text-2xl font-bold flex items-center gap-2.5 ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
            <SubscriptionsIcon size={22} className="text-red-500" />
            <span>Subscriptions</span>
          </h1>
          <p className={`text-xs mt-0.5 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
            {selectedChannel
              ? `Showing uploads from ${selectedChannel.name}`
              : selectedGroup !== 'All'
                ? `Collection: ${selectedGroup} · Chronological uploads`
                : `Latest uploads from ${subscribedChannels.length} creators in reverse chronological order`}
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2 self-start sm:self-auto">
          {onRefreshSubscriptions && (
            <button
              onClick={onRefreshSubscriptions}
              disabled={isLoading}
              className={`p-2 rounded-xl border transition-all active:scale-95 ${
                isLight
                  ? 'bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-700'
                  : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-zinc-300 hover:text-white'
              } ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
              title="Refresh timeline"
            >
              <RefreshCw size={15} className={isLoading ? 'animate-spin text-red-500' : ''} />
            </button>
          )}

          {topTab === 'feed' && (
            <>
              {/* Feed vs By Channel toggle */}
              <div
                className={`flex items-center border rounded-xl p-0.5 ${
                  isLight ? 'bg-white border-zinc-200' : 'bg-white/[0.04] border-white/[0.08]'
                }`}
              >
                <button
                  onClick={() => setFeedLayout('timeline')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                    feedLayout === 'timeline'
                      ? 'bg-red-600 text-white shadow-sm'
                      : isLight ? 'text-zinc-600 hover:text-zinc-900' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Feed
                </button>
                <button
                  onClick={() => setFeedLayout('by-channel')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                    feedLayout === 'by-channel'
                      ? 'bg-red-600 text-white shadow-sm'
                      : isLight ? 'text-zinc-600 hover:text-zinc-900' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  By Channel
                </button>
              </div>

              {/* Grid vs List toggle */}
              {feedLayout === 'timeline' && (
                <div
                  className={`flex items-center border rounded-xl p-0.5 ${
                    isLight ? 'bg-white border-zinc-200' : 'bg-white/[0.04] border-white/[0.08]'
                  }`}
                >
                  <button
                    onClick={() => setViewMode('grid')}
                    className={`p-1.5 rounded-lg text-xs transition-all ${
                      viewMode === 'grid'
                        ? 'bg-red-600 text-white shadow-sm'
                        : isLight ? 'text-zinc-500 hover:text-zinc-900' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                    title="Grid View"
                  >
                    <Grid size={15} />
                  </button>
                  <button
                    onClick={() => setViewMode('list')}
                    className={`p-1.5 rounded-lg text-xs transition-all ${
                      viewMode === 'list'
                        ? 'bg-red-600 text-white shadow-sm'
                        : isLight ? 'text-zinc-500 hover:text-zinc-900' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                    title="List View"
                  >
                    <List size={15} />
                  </button>
                </div>
              )}

              {feedLayout === 'timeline' && (
                <button
                  onClick={() => setGroupBySections(!groupBySections)}
                  className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium transition-all active:scale-95 flex items-center gap-1.5 ${
                    groupBySections
                      ? isLight
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-white/[0.1] border-white/[0.18] text-zinc-100'
                      : isLight
                        ? 'bg-white border-zinc-200 text-zinc-600 hover:text-zinc-900'
                        : 'bg-white/[0.03] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                  }`}
                  title="Toggle timeline date headers"
                >
                  <Calendar size={13} className={groupBySections ? 'text-red-400' : 'text-red-500'} />
                  <span className="hidden sm:inline">Sections</span>
                </button>
              )}
            </>
          )}

          {/* Manage Subscriptions Button */}
          <button
            onClick={() => setIsManageModalOpen(true)}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-all active:scale-95 ${
              isLight
                ? 'bg-red-50 hover:bg-red-100 border-red-200 text-red-600'
                : 'bg-red-600/15 hover:bg-red-600/25 border-red-500/30 text-red-400 hover:text-red-300'
            }`}
          >
            <SlidersHorizontal size={14} />
            <span>Manage</span>
          </button>
        </div>
      </div>

      {/* Top Underlined Navigation Tabs: Subscriptions Feed | Collections */}
      <div className={`flex items-center gap-6 border-b px-1 ${isLight ? 'border-zinc-200' : 'border-white/[0.08]'}`}>
        <button
          onClick={() => setTopTab('feed')}
          className={`pb-2.5 text-sm font-bold border-b-2 transition-colors flex items-center gap-2 ${
            topTab === 'feed'
              ? isLight
                ? 'border-red-600 text-zinc-950'
                : 'border-red-500 text-white'
              : isLight
                ? 'border-transparent text-zinc-500 hover:text-zinc-900'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <SubscriptionsIcon size={16} filled={topTab === 'feed'} className={topTab === 'feed' ? 'text-red-500' : ''} />
          <span>Feed ({subscribedChannels.length})</span>
        </button>

        <button
          onClick={() => setTopTab('collections')}
          className={`pb-2.5 text-sm font-bold border-b-2 transition-colors flex items-center gap-2 ${
            topTab === 'collections'
              ? isLight
                ? 'border-red-600 text-zinc-950'
                : 'border-red-500 text-white'
              : isLight
                ? 'border-transparent text-zinc-500 hover:text-zinc-900'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <CollectionIcon size={16} filled={topTab === 'collections'} className={topTab === 'collections' ? 'text-red-500' : ''} />
          <span>Collections ({collectionNames.length})</span>
        </button>
      </div>

      {/* ==================== COLLECTIONS VIEW ==================== */}
      {topTab === 'collections' ? (
        <div className="space-y-6 animate-in fade-in duration-150">
          {/* Create New Collection Bar */}
          <form
            onSubmit={handleCreateCollectionSubmit}
            className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              isLight ? 'bg-white border-zinc-200 shadow-sm' : 'bg-[#12151e] border-white/[0.08]'
            }`}
          >
            <div>
              <h2 className={`text-sm font-bold ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
                Organize Creators into Collections
              </h2>
              <p className={`text-xs mt-0.5 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                Group channels into focused topic feeds (e.g., Design, News, Music) synced across devices.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newCollectionName}
                onChange={(e) => setNewCollectionName(e.target.value)}
                placeholder="New collection name..."
                className={`px-3 py-2 rounded-xl border text-xs outline-none transition-colors w-48 sm:w-56 ${
                  isLight
                    ? 'bg-zinc-50 border-zinc-200 text-zinc-900 placeholder:text-zinc-400 focus:border-red-500'
                    : 'bg-black/40 border-white/[0.1] text-zinc-100 placeholder:text-zinc-500 focus:border-red-500'
                }`}
              />
              <button
                type="submit"
                disabled={!newCollectionName.trim()}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-semibold active:scale-95 transition-all"
              >
                <Plus size={14} />
                <span>Create</span>
              </button>
            </div>
          </form>

          {/* Collections Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {collectionNames.map((colName) => {
              const members = subscribedChannels.filter((c) => c.group === colName);
              const recentUploadsCount = videos.filter((v) =>
                members.some((m) => m.id === v.channelId || m.name.toLowerCase() === v.channelTitle.toLowerCase())
              ).length;
              const isEditing = editingCollection === colName;

              return (
                <div
                  key={colName}
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 transition-all ${
                    isLight ? 'bg-white border-zinc-200 shadow-sm' : 'bg-[#12151e] border-white/[0.08]'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-red-600/10 text-red-500 flex items-center justify-center flex-shrink-0">
                          <CollectionIcon size={18} />
                        </div>
                        <div>
                          <h3 className={`text-sm font-bold ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
                            {colName}
                          </h3>
                          <p className={`text-[11px] ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                            {members.length} {members.length === 1 ? 'channel' : 'channels'} · {recentUploadsCount} recent videos
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Member Avatars */}
                    {members.length > 0 ? (
                      <div className="flex items-center -space-x-2 pt-1">
                        {members.slice(0, 6).map((m) => (
                          <img
                            key={m.id}
                            src={m.avatar}
                            alt={m.name}
                            title={m.name}
                            className={`w-8 h-8 rounded-full object-cover ring-2 ${
                              isLight ? 'ring-white' : 'ring-[#12151e]'
                            }`}
                          />
                        ))}
                        {members.length > 6 && (
                          <span
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold ring-2 ${
                              isLight
                                ? 'bg-zinc-100 text-zinc-700 ring-white'
                                : 'bg-white/10 text-zinc-200 ring-[#12151e]'
                            }`}
                          >
                            +{members.length - 6}
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className={`text-xs italic ${isLight ? 'text-zinc-400' : 'text-zinc-500'}`}>
                        No channels assigned yet. Click &quot;Assign Channels&quot; below.
                      </p>
                    )}

                    {/* Inline Channel Membership Editor */}
                    {isEditing && onUpdateChannelGroup && (
                      <div
                        className={`mt-2 pt-2 border-t max-h-40 overflow-y-auto space-y-1.5 ${
                          isLight ? 'border-zinc-200' : 'border-white/[0.08]'
                        }`}
                      >
                        {subscribedChannels.map((ch) => {
                          const inThisGroup = ch.group === colName;
                          return (
                            <button
                              key={`assign-${colName}-${ch.id}`}
                              type="button"
                              onClick={() => onUpdateChannelGroup(ch.id, inThisGroup ? '' : colName)}
                              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs transition-colors ${
                                inThisGroup
                                  ? 'bg-red-600/15 text-red-500 font-semibold'
                                  : isLight
                                    ? 'text-zinc-700 hover:bg-zinc-100'
                                    : 'text-zinc-300 hover:bg-white/[0.05]'
                              }`}
                            >
                              <span className="flex items-center gap-2 truncate">
                                <img src={ch.avatar} alt={ch.name} className="w-5 h-5 rounded-full object-cover" />
                                <span className="truncate">{ch.name}</span>
                              </span>
                              {inThisGroup && <Check size={13} />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => {
                        setSelectedGroup(colName);
                        setSelectedChannelId(null);
                        setTopTab('feed');
                      }}
                      className="flex-1 px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition-all active:scale-95"
                    >
                      Open in Feed
                    </button>
                    {onUpdateChannelGroup && (
                      <button
                        onClick={() => setEditingCollection(isEditing ? null : colName)}
                        className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${
                          isLight
                            ? 'bg-zinc-50 hover:bg-zinc-100 border-zinc-200 text-zinc-700'
                            : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.08] text-zinc-300'
                        }`}
                      >
                        {isEditing ? 'Done' : 'Assign'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* ==================== FEED VIEW ==================== */
        <>
          {/* Creator Avatars Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <p className={`text-xs font-semibold tracking-wide uppercase ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                Channels ({subscribedChannels.length})
              </p>
              {selectedChannelId && (
                <button
                  onClick={() => setSelectedChannelId(null)}
                  className="text-xs text-red-500 hover:text-red-400 font-medium flex items-center gap-1 transition-colors"
                >
                  <span>View all creators</span>
                  <X size={13} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-3 overflow-x-auto pb-2 pt-1 scrollbar-none">
              {/* ALL Circle */}
              <button
                onClick={() => setSelectedChannelId(null)}
                className={`flex flex-col items-center gap-1.5 p-1.5 rounded-2xl flex-shrink-0 transition-all active:scale-95 group ${
                  selectedChannelId === null
                    ? isLight ? 'text-zinc-950' : 'text-white'
                    : isLight ? 'text-zinc-500 hover:text-zinc-900' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <div
                  className={`w-14 h-14 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    selectedChannelId === null
                      ? `bg-red-600 text-white ring-2 ring-red-500 ring-offset-2 ${isLight ? 'ring-offset-[#f8fafc]' : 'ring-offset-[#0b0d12]'}`
                      : isLight
                        ? 'bg-white border border-zinc-200 text-zinc-700 group-hover:border-zinc-300'
                        : 'bg-white/[0.05] border border-white/[0.1] text-zinc-300 group-hover:border-white/[0.2]'
                  }`}
                >
                  ALL
                </div>
                <span className="text-[11px] font-medium max-w-[64px] truncate text-center">All</span>
              </button>

              {subscribedChannels.map((ch) => {
                const isSelected = selectedChannelId === ch.id;
                return (
                  <button
                    key={ch.id}
                    onClick={() => setSelectedChannelId(isSelected ? null : ch.id)}
                    className={`flex flex-col items-center gap-1.5 p-1.5 rounded-2xl flex-shrink-0 transition-all active:scale-95 group ${
                      isSelected
                        ? 'text-red-500'
                        : isLight ? 'text-zinc-600 hover:text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                    title={ch.name}
                  >
                    <div className="relative">
                      <img
                        src={ch.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(ch.name)}&background=1e293b&color=f8fafc`}
                        alt={ch.name}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(ch.name || 'YT')}&background=1e293b&color=f8fafc`;
                        }}
                        className={`w-14 h-14 rounded-full object-cover transition-all ${
                          isSelected
                            ? `ring-2 ring-red-500 ring-offset-2 scale-105 ${isLight ? 'ring-offset-[#f8fafc]' : 'ring-offset-[#0b0d12]'}`
                            : isLight
                              ? 'border border-zinc-200 group-hover:border-zinc-400'
                              : 'border border-white/[0.12] group-hover:border-white/[0.3]'
                        }`}
                      />
                      {ch.hasUnread === true && (
                        <span
                          className={`absolute top-0 right-0 w-3 h-3 rounded-full bg-red-500 ring-2 ${
                            isLight ? 'ring-[#f8fafc]' : 'ring-[#0b0d12]'
                          }`}
                          title="New unread videos"
                        />
                      )}
                      {ch.isLive && (
                        <span
                          className={`absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0.2 bg-red-600 text-white text-[9px] font-bold rounded ring-2 uppercase ${
                            isLight ? 'ring-[#f8fafc]' : 'ring-[#0b0d12]'
                          }`}
                        >
                          LIVE
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-medium max-w-[72px] truncate text-center">{ch.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Creator Context Banner */}
          {selectedChannel && (
            <div
              className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in duration-150 ${
                isLight ? 'bg-white border-zinc-200 shadow-sm' : 'bg-[#12151e] border-white/[0.08]'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <img
                  src={selectedChannel.avatar}
                  alt={selectedChannel.name}
                  className="w-12 h-12 rounded-full object-cover ring-2 ring-red-500/40"
                />
                <div>
                  <h3 className={`text-sm font-bold flex items-center gap-1.5 ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
                    {selectedChannel.name}
                    {selectedChannel.verified && <CheckCircle2 size={14} className="text-red-500" />}
                  </h3>
                  <p className={`text-xs ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                    {selectedChannel.subscriberCount}
                    {selectedChannel.group ? ` · Collection: ${selectedChannel.group}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {onSelectChannel && (
                  <button
                    onClick={() => onSelectChannel(selectedChannel)}
                    className={`px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-all flex items-center gap-1.5 ${
                      isLight
                        ? 'bg-zinc-50 hover:bg-zinc-100 border-zinc-200 text-zinc-800'
                        : 'bg-white/[0.06] hover:bg-white/[0.1] border-white/[0.08] text-zinc-200 hover:text-white'
                    }`}
                  >
                    <span>Channel Page</span>
                    <ExternalLink size={13} />
                  </button>
                )}
                <button
                  onClick={() => setSelectedChannelId(null)}
                  className="px-3.5 py-1.5 rounded-xl bg-red-600/15 hover:bg-red-600/25 border border-red-500/30 text-xs font-semibold text-red-500 transition-all"
                >
                  Clear Filter
                </button>
              </div>
            </div>
          )}

          {/* Filter Chips Bar */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-0.5 scrollbar-none">
            {[
              { id: 'all' as SubscriptionsFilterChip, label: 'All' },
              { id: 'today' as SubscriptionsFilterChip, label: 'Today' },
              { id: 'videos' as SubscriptionsFilterChip, label: 'Videos' },
              { id: 'shorts' as SubscriptionsFilterChip, label: 'Shorts' },
              { id: 'live' as SubscriptionsFilterChip, label: 'Live' },
              { id: 'unwatched' as SubscriptionsFilterChip, label: 'Unwatched' },
              { id: 'continue' as SubscriptionsFilterChip, label: 'Continue watching' },
            ].map((chip) => {
              const isActive = activeFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  onClick={() => setActiveFilter(chip.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all active:scale-95 flex-shrink-0 flex items-center gap-1.5 border ${
                    isActive
                      ? 'bg-red-600 text-white border-red-600 shadow-sm'
                      : isLight
                        ? 'bg-white text-zinc-700 hover:bg-zinc-100 border-zinc-200'
                        : 'bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08] border-white/[0.08]'
                  }`}
                >
                  {chip.id === 'shorts' && <ShortsIcon size={12} className={isActive ? 'text-white' : 'text-red-500'} />}
                  {chip.id === 'live' && <Radio size={12} className={isActive ? 'text-white' : 'text-red-500'} />}
                  {chip.id === 'continue' && <Clock size={12} className={isActive ? 'text-white' : 'text-red-500'} />}
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>

          {/* Collection Filter Strip */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none text-xs">
            <span className={`font-medium flex items-center gap-1 pl-1 flex-shrink-0 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
              <Filter size={12} />
              <span>Collection:</span>
            </span>
            {availableGroups.map((grp) => (
              <button
                key={grp}
                onClick={() => setSelectedGroup(grp)}
                className={`px-3 py-1 rounded-xl text-[11px] font-semibold transition-all active:scale-95 flex-shrink-0 border ${
                  selectedGroup === grp
                    ? isLight
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-white text-zinc-950 border-white'
                    : isLight
                      ? 'bg-white text-zinc-600 hover:text-zinc-900 border-zinc-200'
                      : 'bg-white/[0.04] text-zinc-400 hover:text-zinc-200 border-white/[0.07]'
                }`}
              >
                {grp}
              </button>
            ))}
            <button
              onClick={() => setTopTab('collections')}
              className="px-2.5 py-1 rounded-xl text-[11px] font-semibold text-red-500 hover:underline flex items-center gap-1 flex-shrink-0"
            >
              <Plus size={12} />
              <span>Manage</span>
            </button>
          </div>

          {/* Main Content: Empty / Shorts / By Channel / Timeline Sections / Flat */}
          {filteredVideos.length === 0 ? (
            <div
              className={`py-16 px-6 text-center rounded-2xl border max-w-lg mx-auto space-y-3 ${
                isLight ? 'bg-white border-zinc-200 shadow-sm' : 'bg-[#12151e] border-white/[0.07]'
              }`}
            >
              <p className={`text-sm font-semibold ${isLight ? 'text-zinc-900' : 'text-zinc-200'}`}>
                No uploads found for this filter
              </p>
              <p className={`text-xs ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                {selectedGroup !== 'All'
                  ? `No recent uploads in the "${selectedGroup}" collection yet, or assign channels inside Collections.`
                  : activeFilter !== 'all'
                    ? `There are no recent ${activeFilter} uploads from your subscribed creators.`
                    : "Your subscribed channels haven't published new videos recently."}
              </p>
              <button
                onClick={() => {
                  setActiveFilter('all');
                  setSelectedChannelId(null);
                  setSelectedGroup('All');
                }}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold rounded-xl shadow-sm transition-all active:scale-95"
              >
                Reset Filters
              </button>
            </div>
          ) : activeFilter === 'shorts' ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 px-1">
                <ShortsIcon size={18} className="text-red-500" />
                <h2 className={`text-sm font-bold ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>Shorts</h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
                {filteredVideos.map((v) => (
                  <div
                    key={`short-${v.id}`}
                    onClick={() => onSelectVideo(v)}
                    className={`group relative aspect-[9/16] rounded-2xl overflow-hidden border cursor-pointer transition-all duration-200 hover:-translate-y-1 ${
                      isLight ? 'bg-zinc-900 border-zinc-200' : 'bg-black border-white/[0.08] hover:border-red-500/40'
                    }`}
                  >
                    <img
                      src={v.thumbnail}
                      alt={v.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent flex flex-col justify-end p-3">
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <img
                          src={v.channelAvatar}
                          alt={v.channelTitle}
                          className="w-5 h-5 rounded-full object-cover border border-white/20"
                        />
                        <span className="text-[10px] text-zinc-300 font-medium truncate">{v.channelTitle}</span>
                      </div>
                      <p className="text-xs font-semibold text-white line-clamp-2 leading-snug group-hover:text-red-400 transition-colors">
                        {v.title}
                      </p>
                      <p className="text-[10px] text-zinc-400 mt-1 font-mono">{v.views.toLocaleString()} views</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : feedLayout === 'by-channel' ? (
            /* By Channel Shelves View */
            <div className="space-y-8">
              {channelShelves.map((shelf) => (
                <div key={shelf.title} className="space-y-3">
                  <div
                    className={`flex items-center justify-between border-b pb-2.5 px-1 ${
                      isLight ? 'border-zinc-200' : 'border-white/[0.08]'
                    }`}
                  >
                    <button
                      onClick={() => shelf.channel && onSelectChannel?.(shelf.channel)}
                      className="flex items-center gap-2.5 group text-left"
                    >
                      <img
                        src={shelf.avatar}
                        alt={shelf.title}
                        className="w-8 h-8 rounded-full object-cover"
                      />
                      <div>
                        <h2
                          className={`text-sm font-bold group-hover:text-red-500 transition-colors ${
                            isLight ? 'text-zinc-900' : 'text-zinc-100'
                          }`}
                        >
                          {shelf.title}
                        </h2>
                        {shelf.channel?.group && (
                          <span className={`text-[11px] ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                            {shelf.channel.group}
                          </span>
                        )}
                      </div>
                    </button>
                    <span className={`text-xs font-medium ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                      {shelf.videos.length} {shelf.videos.length === 1 ? 'upload' : 'uploads'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                    {shelf.videos.slice(0, 4).map((video) =>
                      renderVideoCard(video, {
                        isLight,
                        cardSurface,
                        inWatchLater: watchLaterIds.includes(video.id),
                        onSelectVideo,
                        onToggleWatchLater,
                        onAddToQueue,
                        triggerToast,
                      })
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : groupBySections ? (
            /* Date-Grouped Chronological Timeline */
            <div className="space-y-8">
              {timelineSections.map((sec) => (
                <div key={sec.title} className="space-y-4">
                  <div
                    className={`flex items-center justify-between border-b pb-2 px-1 ${
                      isLight ? 'border-zinc-200' : 'border-white/[0.06]'
                    }`}
                  >
                    <h2 className={`text-base font-bold flex items-center gap-2 tracking-tight ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
                      <Calendar size={16} className="text-red-500" />
                      <span>{sec.title}</span>
                    </h2>
                    <span className={`text-xs font-medium ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                      {sec.videos.length} {sec.videos.length === 1 ? 'upload' : 'uploads'}
                    </span>
                  </div>

                  {viewMode === 'grid' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                      {sec.videos.map((video) =>
                        renderVideoCard(video, {
                          isLight,
                          cardSurface,
                          inWatchLater: watchLaterIds.includes(video.id),
                          onSelectVideo,
                          onToggleWatchLater,
                          onAddToQueue,
                          triggerToast,
                        })
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {sec.videos.map((video) => renderVideoListRow(video, isLight, onSelectVideo))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {filteredVideos.map((video) =>
                renderVideoCard(video, {
                  isLight,
                  cardSurface,
                  inWatchLater: watchLaterIds.includes(video.id),
                  onSelectVideo,
                  onToggleWatchLater,
                  onAddToQueue,
                  triggerToast,
                })
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredVideos.map((video) => renderVideoListRow(video, isLight, onSelectVideo))}
            </div>
          )}
        </>
      )}

      {/* Manage Subscriptions Modal (Notifications, Collections, & Feed Type Filters) */}
      {isManageModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div
            className={`relative w-full max-w-2xl border rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] ${
              isLight ? 'bg-white border-zinc-200 text-zinc-900' : 'bg-[#12151e] border-white/[0.1] text-zinc-100'
            }`}
          >
            <div
              className={`p-5 border-b flex items-center justify-between ${
                isLight ? 'border-zinc-200' : 'border-white/[0.08]'
              }`}
            >
              <div>
                <h3 className="text-lg font-bold flex items-center gap-2">
                  <SlidersHorizontal size={18} className="text-red-500" />
                  <span>Manage Subscriptions</span>
                </h3>
                <p className={`text-xs mt-0.5 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                  Configure collections, per-channel feed visibility, and notification bells ({subscribedChannels.length} total)
                </p>
              </div>
              <button
                onClick={() => setIsManageModalOpen(false)}
                className={`p-2 rounded-xl transition-all ${
                  isLight ? 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100' : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.08]'
                }`}
              >
                <X size={18} />
              </button>
            </div>

            <div
              className={`p-4 border-b flex flex-col sm:flex-row gap-3 ${
                isLight ? 'border-zinc-200' : 'border-white/[0.06]'
              }`}
            >
              <div className="relative flex-1">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Search channels..."
                  value={manageSearch}
                  onChange={(e) => setManageSearch(e.target.value)}
                  className={`w-full pl-9 pr-3.5 py-2 rounded-xl border text-xs outline-none focus:border-red-500 transition-colors ${
                    isLight
                      ? 'bg-zinc-50 border-zinc-200 text-zinc-900 placeholder:text-zinc-400'
                      : 'bg-white/[0.04] border-white/[0.08] text-zinc-200 placeholder:text-zinc-500'
                  }`}
                />
              </div>

              <div className="flex items-center gap-2">
                <span className={`text-[11px] font-medium ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>Sort:</span>
                <select
                  value={manageSort}
                  onChange={(e) => setManageSort(e.target.value as 'name' | 'subscribers')}
                  className={`px-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-red-500 ${
                    isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-900' : 'bg-white/[0.04] border-white/[0.08] text-zinc-200'
                  }`}
                >
                  <option value="name">A - Z (Name)</option>
                  <option value="subscribers">Subscribers</option>
                </select>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {managedChannelsList.length === 0 ? (
                <div className="py-12 text-center text-zinc-400 text-xs">
                  No channels match your search.
                </div>
              ) : (
                managedChannelsList.map((ch) => {
                  const notificationLevel = ch.notificationLevel || 'all';
                  const ft = ch.feedTypes || { videos: true, shorts: true, live: true };
                  return (
                    <div
                      key={`manage-${ch.id}`}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl border transition-all ${
                        isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-white/[0.03] border-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <img
                          src={ch.avatar}
                          alt={ch.name}
                          className={`w-10 h-10 rounded-full object-cover border flex-shrink-0 ${
                            isLight ? 'border-zinc-200' : 'border-white/[0.1]'
                          }`}
                        />
                        <div className="min-w-0">
                          <h4 className="text-xs sm:text-sm font-semibold flex items-center gap-1 truncate">
                            {ch.name}
                            {ch.verified && <CheckCircle2 size={13} className="text-red-500 flex-shrink-0" />}
                          </h4>
                          <p className={`text-[11px] truncate ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                            {ch.subscriberCount}
                          </p>
                          {/* Per-Channel Feed Type Visibility Pills */}
                          {onUpdateChannelFeedTypes && (
                            <div className="flex items-center gap-1 mt-1.5">
                              {(['videos', 'shorts', 'live'] as const).map((kind) => {
                                const enabled = ft[kind] !== false;
                                return (
                                  <button
                                    key={kind}
                                    type="button"
                                    onClick={() => onUpdateChannelFeedTypes(ch.id, { ...ft, [kind]: !enabled })}
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold capitalize border transition-colors ${
                                      enabled
                                        ? 'bg-red-600/15 text-red-500 border-red-500/30'
                                        : isLight
                                          ? 'bg-white text-zinc-400 border-zinc-200 line-through'
                                          : 'bg-white/[0.03] text-zinc-500 border-white/[0.07] line-through'
                                    }`}
                                    title={`Toggle ${kind} from ${ch.name} in Subscriptions feed`}
                                  >
                                    {kind}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        {onUpdateChannelGroup && (
                          <select
                            value={ch.group || 'All'}
                            onChange={(e) => onUpdateChannelGroup(ch.id, e.target.value === 'All' ? '' : e.target.value)}
                            title="Assign collection"
                            className={`px-2.5 py-1.5 rounded-xl border text-[11px] outline-none focus:border-red-500 cursor-pointer ${
                              isLight
                                ? 'bg-white border-zinc-200 text-zinc-800'
                                : 'bg-white/[0.04] border-white/[0.08] text-zinc-200'
                            }`}
                          >
                            <option value="All">No collection</option>
                            {collectionNames.map((g) => (
                              <option key={g} value={g}>
                                {g}
                              </option>
                            ))}
                          </select>
                        )}

                        <div className="relative">
                          <button
                            onClick={() => setBellDropdownChannelId(bellDropdownChannelId === ch.id ? null : ch.id)}
                            className={`p-2 rounded-xl border transition-all flex items-center gap-1 text-xs ${
                              isLight
                                ? 'bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-700'
                                : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-zinc-300'
                            }`}
                            title={`Notifications: ${notificationLevel}`}
                          >
                            {notificationLevel === 'all' && <BellRing size={14} className="text-red-500" />}
                            {notificationLevel === 'personalized' && <Bell size={14} className="text-amber-500" />}
                            {notificationLevel === 'none' && <BellOff size={14} className="text-zinc-500" />}
                            <ChevronDown size={12} className="text-zinc-500" />
                          </button>

                          {bellDropdownChannelId === ch.id && (
                            <div
                              className={`absolute right-0 top-full mt-1 w-44 border rounded-2xl shadow-2xl p-1.5 z-20 space-y-1 ${
                                isLight ? 'bg-white border-zinc-200' : 'bg-[#0b0d12] border-white/[0.12]'
                              }`}
                            >
                              {[
                                { level: 'all' as const, label: 'All notifications', icon: BellRing, color: 'text-red-500' },
                                { level: 'personalized' as const, label: 'Personalized', icon: Bell, color: 'text-amber-500' },
                                { level: 'none' as const, label: 'None (Silent)', icon: BellOff, color: 'text-zinc-500' },
                              ].map((item) => {
                                const Icon = item.icon;
                                return (
                                  <button
                                    key={item.level}
                                    onClick={() => {
                                      onUpdateChannelNotification?.(ch.id, item.level);
                                      setBellDropdownChannelId(null);
                                    }}
                                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs text-left transition-colors ${
                                      notificationLevel === item.level
                                        ? 'bg-red-600/15 text-red-500 font-semibold'
                                        : isLight
                                          ? 'text-zinc-700 hover:bg-zinc-100'
                                          : 'text-zinc-300 hover:bg-white/[0.06]'
                                    }`}
                                  >
                                    <Icon size={14} className={item.color} />
                                    <span>{item.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <button
                          onClick={() => onToggleSubscribe?.(ch.id)}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-all flex items-center gap-1 ${
                            isLight
                              ? 'bg-white hover:bg-rose-50 hover:text-rose-600 border-zinc-200 hover:border-rose-200 text-zinc-700'
                              : 'bg-white/[0.04] hover:bg-rose-500/20 hover:text-rose-300 border-white/[0.08] hover:border-rose-500/30 text-zinc-300'
                          }`}
                          title="Unsubscribe"
                        >
                          <Trash2 size={13} />
                          <span className="hidden sm:inline">Unsubscribe</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div
              className={`p-4 border-t flex items-center justify-between ${
                isLight ? 'border-zinc-200 bg-zinc-50' : 'border-white/[0.08] bg-black/20'
              }`}
            >
              <span className={`text-xs font-medium ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                Collections &amp; notifications sync automatically with your account
              </span>
              <button
                onClick={() => setIsManageModalOpen(false)}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold rounded-xl shadow-sm transition-all active:scale-95"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface CardRenderOpts {
  isLight: boolean;
  cardSurface: string;
  inWatchLater: boolean;
  onSelectVideo: (video: Video) => void;
  onToggleWatchLater?: (id: string) => void;
  onAddToQueue?: (video: Video) => void;
  triggerToast: (msg: string) => void;
}

function renderVideoCard(video: Video, opts: CardRenderOpts) {
  const { isLight, cardSurface, inWatchLater, onSelectVideo, onToggleWatchLater, onAddToQueue, triggerToast } = opts;
  return (
    <div
      key={video.id}
      onClick={() => onSelectVideo(video)}
      className={`group relative flex flex-col border rounded-2xl overflow-hidden cursor-pointer transition-all duration-200 ${cardSurface}`}
    >
      <div className={`relative aspect-video w-full overflow-hidden ${isLight ? 'bg-zinc-200' : 'bg-black'}`}>
        <img
          src={video.thumbnail}
          alt={video.title}
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-400 ease-out"
          loading="lazy"
        />

        {/* Quick Hover Actions */}
        <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-20">
          {onToggleWatchLater && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleWatchLater(video.id);
                triggerToast(inWatchLater ? 'Removed from Watch Later' : 'Added to Watch Later');
              }}
              title={inWatchLater ? 'Remove from Watch Later' : 'Save to Watch Later'}
              className="p-1.5 rounded-xl bg-black/80 hover:bg-black border border-white/[0.12] text-zinc-200 hover:text-red-400 backdrop-blur-md transition-all active:scale-90"
            >
              <Clock size={14} className={inWatchLater ? 'text-red-400 fill-red-400' : ''} />
            </button>
          )}
          {onAddToQueue && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onAddToQueue(video);
                triggerToast('Added to Play Queue');
              }}
              title="Add to Play Queue"
              className="p-1.5 rounded-xl bg-black/80 hover:bg-black border border-white/[0.12] text-zinc-200 hover:text-amber-400 backdrop-blur-md transition-all active:scale-90"
            >
              <ListPlus size={14} />
            </button>
          )}
        </div>

        <div className="absolute bottom-2 right-2 bg-black/85 px-1.5 py-0.5 rounded-md text-[11px] font-mono font-medium text-white">
          {video.duration}
        </div>

        {video.watchedProgress && video.watchedProgress > 0 ? (
          <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-white/20 z-10 overflow-hidden">
            <div className="bg-red-600 h-full" style={{ width: `${video.watchedProgress}%` }} />
          </div>
        ) : null}
      </div>

      <div className="p-3.5 flex gap-3">
        <img
          src={video.channelAvatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(video.channelTitle || 'YT')}&background=1e293b&color=f8fafc`}
          alt={video.channelTitle}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(video.channelTitle || 'YT')}&background=1e293b&color=f8fafc`;
          }}
          className={`w-9 h-9 rounded-full object-cover border flex-shrink-0 mt-0.5 ${
            isLight ? 'border-zinc-200' : 'border-white/[0.08]'
          }`}
        />
        <div className="flex-1 min-w-0">
          <h3
            className={`text-sm font-semibold line-clamp-2 leading-snug group-hover:text-red-500 transition-colors ${
              isLight ? 'text-zinc-900' : 'text-zinc-100'
            }`}
          >
            {video.title}
          </h3>
          <p className={`text-xs mt-1 truncate font-medium ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
            {video.channelTitle}
          </p>
          <p className={`text-[11px] mt-0.5 font-medium ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
            {video.views.toLocaleString()} views · {video.publishedAt}
          </p>
        </div>
      </div>
    </div>
  );
}

function renderVideoListRow(video: Video, isLight: boolean, onSelectVideo: (video: Video) => void) {
  return (
    <div
      key={`list-${video.id}`}
      onClick={() => onSelectVideo(video)}
      className={`group flex flex-col sm:flex-row gap-3 sm:gap-4 p-3 rounded-2xl border cursor-pointer transition-all duration-200 ${
        isLight
          ? 'bg-white hover:bg-zinc-50 border-zinc-200 hover:border-zinc-300'
          : 'bg-[#12151e] hover:bg-[#171b26] border-white/[0.07] hover:border-white/[0.14]'
      }`}
    >
      <div className={`relative w-full sm:w-56 aspect-video rounded-xl overflow-hidden flex-shrink-0 ${isLight ? 'bg-zinc-200' : 'bg-black'}`}>
        <img
          src={video.thumbnail}
          alt={video.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <div className="absolute bottom-1.5 right-1.5 bg-black/85 px-1.5 py-0.5 rounded-md text-[10px] font-mono text-white">
          {video.duration}
        </div>
        {video.watchedProgress && video.watchedProgress > 0 ? (
          <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-white/20">
            <div className="bg-red-600 h-full" style={{ width: `${video.watchedProgress}%` }} />
          </div>
        ) : null}
      </div>

      <div className="flex-1 min-w-0 flex flex-col justify-center">
        <h3
          className={`text-sm font-semibold line-clamp-2 leading-snug group-hover:text-red-500 transition-colors ${
            isLight ? 'text-zinc-900' : 'text-zinc-100'
          }`}
        >
          {video.title}
        </h3>
        <div className="flex items-center gap-2 mt-1.5">
          <img
            src={video.channelAvatar}
            alt={video.channelTitle}
            className={`w-5 h-5 rounded-full object-cover border ${isLight ? 'border-zinc-200' : 'border-white/[0.1]'}`}
          />
          <span className={`text-xs font-medium truncate ${isLight ? 'text-zinc-700' : 'text-zinc-300'}`}>
            {video.channelTitle}
          </span>
          <span className={isLight ? 'text-zinc-400' : 'text-zinc-500'}>·</span>
          <span className={`text-[11px] ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
            {video.views.toLocaleString()} views
          </span>
          <span className={isLight ? 'text-zinc-400' : 'text-zinc-500'}>·</span>
          <span className={`text-[11px] ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>{video.publishedAt}</span>
        </div>
        {video.description && (
          <p className={`text-xs mt-2 line-clamp-2 leading-relaxed hidden sm:block ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
            {video.description}
          </p>
        )}
      </div>
    </div>
  );
}

