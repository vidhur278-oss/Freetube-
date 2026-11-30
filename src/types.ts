export type ViewTab = 
  | 'dashboard' 
  | 'search'
  | 'subscriptions' 
  | 'playlists' 
  | 'history' 
  | 'trending' 
  | 'channels' 
  | 'channel'
  | 'settings' 
  | 'about' 
  | 'watch'
  | 'profile'
  | 'watchLater';

export interface SeriesEpisodeData {
  isEpisodic: boolean;
  seriesTitle: string;
  currentEpisode: number;
  nextEpisodeNumber: number;
  prevEpisodeNumber: number | null;
  seasonNumber?: number;
  nextEpisode: Video | null;
  prevEpisode: Video | null;
  allEpisodes: Video[];
  sourceQuery?: string;
}

export type SubscriptionsTab = 'videos' | 'shorts' | 'live' | 'posts';

export type ThemeMode = 'dark' | 'light' | 'oled';

export interface Comment {
  id: string;
  author: string;
  authorAvatar: string;
  text: string;
  likes: number;
  timeAgo: string;
  isLiked?: boolean;
}

export interface Video {
  id: string;
  title: string;
  channelId: string;
  channelTitle: string;
  channelAvatar: string;
  subscriberCount: string;
  duration: string; // "21:15"
  durationSeconds: number;
  views: number;
  likes: number;
  publishedAt: string;
  thumbnail: string;
  videoUrl: string;
  description: string;
  watchedProgress?: number; // 0-100 percentage
  watchedAt?: number; // epoch ms when last watched
  isFavorite?: boolean;
  inWatchLater?: boolean;
  isLive?: boolean;
  isShort?: boolean;
  category: 'All' | 'Trending' | 'Comedy' | 'Movies' | 'Lifestyle' | 'Music' | 'News' | 'Tech' | 'Gaming';
  comments?: Comment[];
}

export interface Channel {
  id: string;
  name: string;
  avatar: string;
  subscriberCount: string;
  videoCount: number;
  isSubscribed: boolean;
  verified?: boolean;
  hasUnread?: boolean;
  notificationLevel?: 'all' | 'personalized' | 'none';
  group?: string;
  isLive?: boolean;
  feedTypes?: {
    videos?: boolean;
    shorts?: boolean;
    live?: boolean;
  };
}

export interface Playlist {
  id: string;
  title: string;
  videoCount: number;
  thumbnail: string;
  updatedAt: string;
  isSystem?: boolean;
  videoIds: string[];
}

export interface PlaybackSettings {
  quality: '1080p' | '720p' | '480p' | '360p' | 'Auto';
  speed: number;
  captions: boolean;
  loop: boolean;
  autoplay: boolean;
  audioOnly: boolean;
}

export interface SponsorBlockSegment {
  category: 'sponsor' | 'intro' | 'outro' | 'selfpromo' | 'interaction' | 'music_offtopic';
  actionType: 'skip' | 'mute';
  segment: [number, number];
  UUID?: string;
}

export interface RYDData {
  id: string;
  likes: number | null;
  dislikes: number | null;
  rating: number | null;
  viewCount: number | null;
  unavailable?: boolean;
}

export interface FreeTubePreferences {
  defaultQuality: '1080p' | '720p' | '480p' | 'Auto';
  bufferSize: string;
  autoPlayNext?: boolean;
  sponsorBlockEnabled: boolean;
  sponsorCategories: {
    sponsor: boolean;
    intro: boolean;
    outro: boolean;
    selfpromo: boolean;
    interaction: boolean;
  };
  streamEngine: 'youtube' | 'invidious' | 'piped';
  invidiousInstance: string;
  pipedInstance: string;
  hideComments: boolean;
  hideRelated: boolean;
  hideDislikes: boolean;
  hideViews: boolean;
  saveHistory: boolean;
  syncYouTubeHistory?: boolean;
  subscriptionGroups: string[];
  gridDensity?: '4-col' | '3-col';
}

export type NotInterestedReason = 'general' | 'already_watched' | 'topic' | 'creator' | 'clickbait';

export interface IncognitoVaultData {
  version: number;
  historyVideos: Video[];
  searchHistory: string[];
  likedVideos: Video[];
  watchLaterVideos: Video[];
  savedPlaylistVideos: Video[];
  customPlaylists: Playlist[];
  subscribedChannels: Channel[];
  algorithmProfile: AlgorithmProfileSnapshot | null;
  updatedAt: number;
}

export interface VideoSignalChip {
  id: string;
  label: string;
  value: string;
  query: string;
  type: 'creator' | 'series' | 'topic' | 'category';
  defaultSelected?: boolean;
}

export interface TrackedSeries {
  seriesKey: string;
  seriesTitle: string;
  lastEpisode: number;
  lastSeason: number;
  pattern: 'season_episode' | 'episode' | 'part' | 'chapter' | 'day' | 'season' | 'hash_number';
  lastVideoId: string;
  lastChannelId: string;
  lastChannelTitle: string;
  lastThumbnail: string;
  lastWatchedAt: number;
  completedLast: boolean;
  dismissed?: boolean;
}

export interface SeriesRadarItem {
  seriesKey: string;
  seriesTitle: string;
  watchedLabel: string;
  nextLabel: string;
  crossChannel: boolean;
  originalChannelTitle: string;
  video: Video;
}

export interface ExplicitBoostItem {
  id: string;
  label: string;
  query: string;
  type: 'creator' | 'series' | 'topic' | 'category';
  weight: number;
  addedAt: number;
}

export interface AlgorithmProfileSnapshot {
  version: number;
  affinities: {
    categories: Record<string, number>;
    creators: Record<string, number>;
    keywords: Record<string, number>;
    lastUpdatedAt: number;
  };
  durationPrefs: {
    short: number;
    medium: number;
    long: number;
  };
  explicitBoosts: ExplicitBoostItem[];
  seriesTracker: TrackedSeries[];
  hiddenVideoIds: string[];
  blockedChannels: string[];
  recentSearches: string[];
}

export interface WatchDurationDayLog {
  date: string; // YYYY-MM-DD
  minutes: number;
  videosCount: number;
  topCategory?: string;
}


