import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Channel,
  FreeTubePreferences,
  IncognitoVaultData,
  NotInterestedReason,
  Playlist,
  SeriesRadarItem,
  ThemeMode,
  Video,
  VideoSignalChip,
  ViewTab,
  WatchDurationDayLog,
} from './types';
import { SAMPLE_VIDEOS, SAMPLE_CHANNELS } from './mockData';
import { Header } from './components/Header';
import { NavigationDrawer } from './components/NavigationDrawer';
import { BottomNav } from './components/BottomNav';
import { VideoPlayer } from './components/VideoPlayer';
import { DashboardView } from './views/DashboardView';
import { SearchView } from './views/SearchView';
import { SubscriptionsView } from './views/SubscriptionsView';
import { PlaylistsView } from './views/PlaylistsView';
import { HistoryView } from './views/HistoryView';
import { ChannelsView } from './views/ChannelsView';
import { TrendingView } from './views/TrendingView';
import { ChannelDetailView } from './views/ChannelDetailView';
import { SettingsView } from './views/SettingsView';
import { AboutView } from './views/AboutView';
import { ProfileView } from './views/ProfileView';
import { WatchLaterCarousel } from './components/WatchLaterCarousel';
import { QuickSettingsPanel } from './components/QuickSettingsPanel';
import { QuickActionModal } from './components/QuickActionModal';
import { DownloadApkModal } from './components/DownloadApkModal';
import { MediaDownloadModal } from './components/MediaDownloadModal';
import { SubscriptionImportExportModal } from './components/SubscriptionImportExportModal';
import { SearchFilterModal, SearchFilterOptions } from './components/SearchFilterModal';
import { PlaylistPickerModal } from './components/PlaylistPickerModal';
import { FeedFeedbackMode, FeedFeedbackSheet } from './components/FeedFeedbackSheet';
import { AppIntroSplash } from './components/AppIntroSplash';
import { ArrowLeft, Clock, Coffee, Moon, X } from 'lucide-react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, signInWithGoogle, signOutUser } from './firebase';
import {
  clearAllCloudUserData,
  clearCloudHistoryAndAnalytics,
  deleteCloudAlgorithmProfile,
  deleteCloudPlaylist,
  ensureUserProfile,
  removeHistoryEntry,
  removeSavedVideo,
  removeSubscription,
  saveCloudAlgorithmProfile,
  saveCloudPreferences,
  subscribeToAlgorithmProfile,
  subscribeToUserCloudData,
  updateHistoryProgressOnly,
  upsertHistoryEntry,
  upsertPlaylist,
  upsertSavedVideo,
  upsertSubscription,
  upsertWatchDurationDay,
} from './services/cloudSync';
import { recommendationEngine } from './services/recommendationEngine';
import {
  createEmptyIncognitoVault,
  destroyIncognitoVault,
  hasEncryptedIncognitoVault,
  loadIncognitoVault,
  saveIncognitoVault,
} from './services/incognitoVault';
import { apiFetch } from './services/api';

const LEGACY_LOCAL_LIBRARY_KEYS = [
  'freetube_videos',
  'freetube_history_v2',
  'freetube_liked_v2',
  'freetube_watch_later_v2',
  'freetube_playlists_v3',
  'freetube_channels_v3',
  'freetube_watch_duration_log_v1',
  'freetube_preferences_v1',
  'freetube_break_reminder',
  'freetube_bedtime_reminder',
  'freetube_algo_storage_mode',
];

const DEFAULT_FREETUBE_PREFS: FreeTubePreferences = {
  defaultQuality: '1080p',
  bufferSize: '30s',
  autoPlayNext: true,
  sponsorBlockEnabled: true,
  sponsorCategories: {
    sponsor: true,
    intro: true,
    outro: true,
    selfpromo: true,
    interaction: false,
  },
  streamEngine: 'youtube',
  invidiousInstance: 'https://inv.nadeko.net',
  pipedInstance: 'https://piped.video',
  hideComments: false,
  hideRelated: false,
  hideDislikes: false,
  hideViews: false,
  saveHistory: true,
  syncYouTubeHistory: true,
  subscriptionGroups: ['All', 'Favorites', 'Tech', 'Comedy', 'Music', 'News'],
  gridDensity: '4-col',
};

function extractYouTubeId(url: string): string | null {
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return match && match[2].length === 11 ? match[2] : null;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ViewTab>('dashboard');
  const [prevTab, setPrevTab] = useState<ViewTab>('dashboard');
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [introEnabled, setIntroEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('freetube_intro_enabled') !== 'false';
    } catch {
      return true;
    }
  });
  const [showIntroSplash, setShowIntroSplash] = useState<boolean>(() => {
    try {
      return localStorage.getItem('freetube_intro_enabled') !== 'false';
    } catch {
      return true;
    }
  });
  const [introReplayKey, setIntroReplayKey] = useState<number>(0);

  const handleToggleIntroEnabled = useCallback(() => {
    setIntroEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('freetube_intro_enabled', next ? 'true' : 'false');
      } catch {}
      return next;
    });
  }, []);

  const handlePreviewIntro = useCallback(() => {
    setIntroReplayKey((k) => k + 1);
    setShowIntroSplash(true);
  }, []);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('freetube_theme');
      if (saved === 'dark' || saved === 'oled' || saved === 'light') return saved;
    } catch {}
    return 'dark';
  });
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSearchActive, setIsSearchActive] = useState<boolean>(false);

  // Selected playlist deep-link for PlaylistsView
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);

  // Advanced Search Filters state
  const [isSearchFilterModalOpen, setIsSearchFilterModalOpen] = useState<boolean>(false);
  const [searchFilters, setSearchFilters] = useState<SearchFilterOptions>({
    uploadDate: 'all',
    type: 'all',
    duration: 'all',
    sort: 'relevance',
  });
  const hasActiveFilters =
    searchFilters.uploadDate !== 'all' ||
    searchFilters.type !== 'all' ||
    searchFilters.duration !== 'all' ||
    searchFilters.sort !== 'relevance';

  // Incognito Mode state (100% isolated AES-256-GCM encrypted local vault)
  const [isIncognito, setIsIncognito] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('freetube_incognito') === 'true';
    } catch {
      return false;
    }
  });
  const [incognitoVault, setIncognitoVault] = useState<IncognitoVaultData>(createEmptyIncognitoVault);
  const incognitoVaultRef = useRef<IncognitoVaultData>(incognitoVault);
  const [incognitoVaultReady, setIncognitoVaultReady] = useState<boolean>(false);
  const [hasIncognitoVaultData, setHasIncognitoVaultData] = useState<boolean>(() => hasEncryptedIncognitoVault());

  const updateIncognitoVault = useCallback((updater: (prev: IncognitoVaultData) => IncognitoVaultData) => {
    const next: IncognitoVaultData = {
      ...updater(incognitoVaultRef.current),
      updatedAt: Date.now(),
    };
    incognitoVaultRef.current = next;
    setIncognitoVault(next);
    setHasIncognitoVaultData(true);
    saveIncognitoVault(next).catch((err) => console.error('Failed to save encrypted Incognito vault:', err));
  }, []);

  // Normal-mode search history (never read or written while Incognito is active)
  const [normalSearchHistory, setNormalSearchHistory] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('freetube_search_history');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.filter((s): s is string => typeof s === 'string').slice(0, 12);
      }
    } catch {}
    return [];
  });

  const handleAddSearchHistory = useCallback(
    (query: string) => {
      const trimmed = query.trim();
      if (!trimmed) return;
      if (isIncognito) {
        updateIncognitoVault((prev) => ({
          ...prev,
          searchHistory: [trimmed, ...prev.searchHistory.filter((q) => q !== trimmed)].slice(0, 15),
        }));
      } else {
        setNormalSearchHistory((prev) => {
          const next = [trimmed, ...prev.filter((q) => q !== trimmed)].slice(0, 12);
          try {
            localStorage.setItem('freetube_search_history', JSON.stringify(next));
          } catch {}
          return next;
        });
      }
    },
    [isIncognito, updateIncognitoVault]
  );

  const handleRemoveRecentSearch = useCallback(
    (query: string) => {
      if (isIncognito) {
        updateIncognitoVault((prev) => ({
          ...prev,
          searchHistory: prev.searchHistory.filter((q) => q !== query),
        }));
      } else {
        setNormalSearchHistory((prev) => {
          const next = prev.filter((q) => q !== query);
          try {
            localStorage.setItem('freetube_search_history', JSON.stringify(next));
          } catch {}
          return next;
        });
      }
    },
    [isIncognito, updateIncognitoVault]
  );

  const handleClearRecentSearches = useCallback(() => {
    if (isIncognito) {
      updateIncognitoVault((prev) => ({ ...prev, searchHistory: [] }));
    } else {
      setNormalSearchHistory([]);
      try {
        localStorage.removeItem('freetube_search_history');
      } catch {}
    }
  }, [isIncognito, updateIncognitoVault]);

  // Quick Settings & Modals state
  const [isQuickSettingsOpen, setIsQuickSettingsOpen] = useState<boolean>(false);
  const [isQuickActionOpen, setIsQuickActionOpen] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(0.85);
  const [brightness, setBrightness] = useState<number>(1.0);
  const [eyeComfort, setEyeComfort] = useState<boolean>(false);
  const [ambientGlow, setAmbientGlow] = useState<boolean>(true);
  const [sleepTimer, setSleepTimer] = useState<number | null>(null);
  const [sleepTimerSecondsLeft, setSleepTimerSecondsLeft] = useState<number | null>(null);
  const [loopVideo, setLoopVideo] = useState<boolean>(false);
  const [audioOnly, setAudioOnly] = useState<boolean>(false);
  const [isVideoPlaying, setIsVideoPlaying] = useState<boolean>(false);
  const [playerCommand, setPlayerCommand] = useState<{ type: 'toggle' | 'pause' | 'play'; seq: number } | null>(null);

  // Real Play Queue state
  const [playQueue, setPlayQueue] = useState<Video[]>([]);

  // Playlist Picker Modal state
  const [playlistPickerVideo, setPlaylistPickerVideo] = useState<Video | null>(null);

  // Firebase Auth state (Google Sign-In)
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudProfileReady, setCloudProfileReady] = useState<boolean>(false);

  // Digital Wellbeing Reminders (Break & Bedtime) — synced to Firestore when signed in
  const [breakReminderMinutes, setBreakReminderMinutes] = useState<number | null>(null);
  const [bedtimeReminderEnabled, setBedtimeReminderEnabled] = useState<boolean>(false);
  const [wellbeingBanner, setWellbeingBanner] = useState<{ type: 'sleep' | 'break' | 'bedtime'; message: string } | null>(null);
  const activePlaybackSecondsRef = useRef<number>(0);
  const bedtimeDismissedRef = useRef<boolean>(false);

  // FreeTube Modal States
  const [isDownloadApkOpen, setIsDownloadApkOpen] = useState<boolean>(false);
  const [isMediaDownloadOpen, setIsMediaDownloadOpen] = useState<boolean>(false);
  const [mediaDownloadVideo, setMediaDownloadVideo] = useState<Video | null>(null);
  const [isImportExportOpen, setIsImportExportOpen] = useState<boolean>(false);

  // FreeTube Core Preferences — synced to Cloud Firestore when signed in
  const [freeTubePrefs, setFreeTubePrefs] = useState<FreeTubePreferences>(DEFAULT_FREETUBE_PREFS);

  // Algorithm Intelligence UI states (Series Radar, Learned Topic Chips, Feedback Sheet)
  const [seriesRadarItems, setSeriesRadarItems] = useState<SeriesRadarItem[]>([]);
  const [personalizedTopics, setPersonalizedTopics] = useState<{ id: string; label: string; query: string }[]>(() =>
    recommendationEngine.getPersonalizedTopicChips()
  );
  const [feedbackSheet, setFeedbackSheet] = useState<{
    isOpen: boolean;
    mode: FeedFeedbackMode;
    video: Video | null;
  }>({ isOpen: false, mode: 'more', video: null });
  const [algoToast, setAlgoToast] = useState<string | null>(null);
  const showAlgoToast = useCallback((msg: string) => {
    setAlgoToast(msg);
    setTimeout(() => setAlgoToast((prev) => (prev === msg ? null : prev)), 2600);
  }, []);

  // Theme cached lightly only to prevent light/dark flash; also synced to Firestore when signed in
  useEffect(() => {
    try {
      localStorage.setItem('freetube_theme', theme);
    } catch {}
  }, [theme]);

  // Feed & Cloud-Synced User Library states (in-memory only for Guests; Firestore-persisted when signed in)
  const [videos, setVideos] = useState<Video[]>([]);
  const [historyVideos, setHistoryVideos] = useState<Video[]>([]);
  const [likedVideos, setLikedVideos] = useState<Video[]>([]);
  const [watchLaterVideos, setWatchLaterVideos] = useState<Video[]>([]);
  const [savedPlaylistVideos, setSavedPlaylistVideos] = useState<Video[]>([]);
  const [watchDurationLog, setWatchDurationLog] = useState<Record<string, WatchDurationDayLog>>({});
  const [channels, setChannels] = useState<Channel[]>(SAMPLE_CHANNELS);
  const [customPlaylists, setCustomPlaylists] = useState<Playlist[]>([]);

  // Refs for throttling rapid progress/duration writes & tracking latest values
  const lastCloudProgressRef = useRef<Record<string, { progress: number; ts: number }>>({});
  const lastIncognitoProgressRef = useRef<Record<string, { progress: number; ts: number }>>({});
  const watchDurationLogRef = useRef<Record<string, WatchDurationDayLog>>({});
  useEffect(() => {
    watchDurationLogRef.current = watchDurationLog;
  }, [watchDurationLog]);

  // Active selectors: seamlessly route ALL views to the encrypted local vault when Incognito is active
  const activeHistoryVideos = isIncognito ? incognitoVault.historyVideos : historyVideos;
  const activeLikedVideos = isIncognito ? incognitoVault.likedVideos : likedVideos;
  const activeWatchLaterVideos = isIncognito ? incognitoVault.watchLaterVideos : watchLaterVideos;
  const activeSavedPlaylistVideos = isIncognito ? incognitoVault.savedPlaylistVideos : savedPlaylistVideos;
  const activeCustomPlaylists = isIncognito ? incognitoVault.customPlaylists : customPlaylists;
  const activeSearchHistory = isIncognito ? incognitoVault.searchHistory : normalSearchHistory;

  const activeChannels = React.useMemo<Channel[]>(() => {
    if (!isIncognito) return channels;
    const map = new Map<string, Channel>();
    channels.forEach((c) => map.set(c.id, { ...c, isSubscribed: false }));
    incognitoVault.subscribedChannels.forEach((c) => map.set(c.id, { ...c, isSubscribed: true }));
    return Array.from(map.values());
  }, [isIncognito, channels, incognitoVault.subscribedChannels]);

  // Derive combined playlists: system playlists (Watch Later & Liked Videos) stay 100% synced with their collections
  const playlists = React.useMemo<Playlist[]>(() => {
    const syncLabel = isIncognito ? 'Encrypted vault' : authUser ? 'Synced with cloud' : 'Guest session';
    const watchLaterPl: Playlist = {
      id: 'watch-later',
      title: 'Watch Later',
      videoCount: activeWatchLaterVideos.length,
      thumbnail: activeWatchLaterVideos[0]?.thumbnail || '',
      updatedAt: syncLabel,
      isSystem: true,
      videoIds: activeWatchLaterVideos.map((v) => v.id),
    };
    const favoritesPl: Playlist = {
      id: 'favorites',
      title: 'Liked Videos',
      videoCount: activeLikedVideos.length,
      thumbnail: activeLikedVideos[0]?.thumbnail || '',
      updatedAt: syncLabel,
      isSystem: true,
      videoIds: activeLikedVideos.map((v) => v.id),
    };
    const filteredCustom = activeCustomPlaylists.filter((p) => p.id !== 'watch-later' && p.id !== 'favorites');
    return [watchLaterPl, favoritesPl, ...filteredCustom];
  }, [activeWatchLaterVideos, activeLikedVideos, activeCustomPlaylists, authUser, isIncognito]);

  // Combined video catalog to safely resolve playlists & related items across devices
  const allCatalogVideos = React.useMemo(() => {
    const map = new Map<string, Video>();
    SAMPLE_VIDEOS.forEach((v) => map.set(v.id, v));
    videos.forEach((v) => map.set(v.id, v));
    activeSavedPlaylistVideos.forEach((v) => map.set(v.id, v));
    activeHistoryVideos.forEach((v) => map.set(v.id, v));
    activeLikedVideos.forEach((v) => map.set(v.id, v));
    activeWatchLaterVideos.forEach((v) => map.set(v.id, v));
    playQueue.forEach((v) => map.set(v.id, v));
    return Array.from(map.values());
  }, [videos, activeSavedPlaylistVideos, activeHistoryVideos, activeLikedVideos, activeWatchLaterVideos, playQueue]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      setAuthError(null);
      if (!user) {
        setCloudProfileReady(false);
        // Clear user library state when signed out so no prior user's data remains in memory
        setHistoryVideos([]);
        setLikedVideos([]);
        setWatchLaterVideos([]);
        setSavedPlaylistVideos([]);
        setWatchDurationLog({});
        setCustomPlaylists([]);
        setChannels((prev) => prev.map((c) => ({ ...c, isSubscribed: false })));
        setFreeTubePrefs(DEFAULT_FREETUBE_PREFS);
        setBreakReminderMinutes(null);
        setBedtimeReminderEnabled(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Ensure user profile exists & attach real-time Cloud Firestore listeners when authenticated
  useEffect(() => {
    if (!authReady || !authUser) return;
    if (!authUser.emailVerified) {
      setAuthError('Your Google account email must be verified to sync with Cloud Firestore.');
      return;
    }

    let cancelled = false;
    let unsubscribeCloud: (() => void) | null = null;

    // Remove any legacy localStorage library keys so data lives strictly in Cloud Firestore
    try {
      LEGACY_LOCAL_LIBRARY_KEYS.forEach((k) => localStorage.removeItem(k));
    } catch {}

    async function bootstrapCloudSync(user: User) {
      try {
        await ensureUserProfile(user);
        if (cancelled) return;
        setCloudProfileReady(true);

        unsubscribeCloud = subscribeToUserCloudData(user.uid, {
          onHistory: (items) => setHistoryVideos(items),
          onLiked: (items) => setLikedVideos(items),
          onWatchLater: (items) => setWatchLaterVideos(items),
          onSavedVideos: (items) => setSavedPlaylistVideos(items),
          onPlaylists: (pls) => setCustomPlaylists(pls.filter((p) => !p.isSystem)),
          onSubscriptions: (subChannels) => {
            setChannels((prev) => {
              const map = new Map<string, Channel>();
              prev.forEach((c) => map.set(c.id, { ...c, isSubscribed: false }));
              subChannels.forEach((sub) => map.set(sub.id, { ...sub, isSubscribed: true }));
              return Array.from(map.values());
            });
          },
          onWatchDuration: (log) => setWatchDurationLog(log),
          onPreferences: (data) => {
            if (data.theme && (data.theme === 'dark' || data.theme === 'light' || data.theme === 'oled')) {
              setTheme(data.theme);
            }
            if (data.preferences) {
              setFreeTubePrefs((prev) => ({ ...prev, ...data.preferences }));
            }
            if (data.breakReminderMinutes !== undefined) {
              setBreakReminderMinutes(data.breakReminderMinutes);
            }
            if (data.bedtimeReminderEnabled !== undefined) {
              setBedtimeReminderEnabled(data.bedtimeReminderEnabled);
            }
          },
          onError: (err) => {
            console.error('Cloud sync listener error:', err);
            setAuthError('Cloud sync encountered a permissions or connection error.');
          },
        });
      } catch (err) {
        if (!cancelled) {
          console.error('Failed to bootstrap cloud sync:', err);
          setAuthError('Could not initialize cloud account sync. Please try signing in again.');
        }
      }
    }

    bootstrapCloudSync(authUser);

    return () => {
      cancelled = true;
      if (unsubscribeCloud) unsubscribeCloud();
    };
  }, [authReady, authUser]);

  // Incognito Mode Encrypted Local Vault Lifecycle
  useEffect(() => {
    if (!isIncognito) {
      recommendationEngine.exitIncognito();
      const empty = createEmptyIncognitoVault();
      incognitoVaultRef.current = empty;
      setIncognitoVault(empty);
      setIncognitoVaultReady(false);
      setSeriesRadarItems([]);
      setPersonalizedTopics(recommendationEngine.getPersonalizedTopicChips());
      return;
    }

    let cancelled = false;
    let unsubIncAlgo: (() => void) | null = null;

    loadIncognitoVault()
      .then((loaded) => {
        if (cancelled) return;
        incognitoVaultRef.current = loaded;
        setIncognitoVault(loaded);
        setHasIncognitoVaultData(hasEncryptedIncognitoVault());
        recommendationEngine.enterIncognito(loaded.algorithmProfile);
        setPersonalizedTopics(recommendationEngine.getPersonalizedTopicChips());
        setIncognitoVaultReady(true);

        unsubIncAlgo = recommendationEngine.onIncognitoProfileChange((snapshot) => {
          updateIncognitoVault((prev) => ({ ...prev, algorithmProfile: snapshot }));
        });
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Failed to unlock encrypted Incognito vault:', err);
        const empty = createEmptyIncognitoVault();
        incognitoVaultRef.current = empty;
        setIncognitoVault(empty);
        recommendationEngine.enterIncognito(null);
        setIncognitoVaultReady(true);
      });

    return () => {
      cancelled = true;
      if (unsubIncAlgo) unsubIncAlgo();
    };
  }, [isIncognito, updateIncognitoVault]);

  // Normal-mode automatic Cloud Algorithm Sync (never runs while Incognito is active)
  useEffect(() => {
    if (isIncognito || !authUser || !cloudProfileReady) {
      return;
    }

    let isFirstSnapshot = true;
    const unsubRemote = subscribeToAlgorithmProfile(
      authUser.uid,
      (remoteSnapshot) => {
        if (remoteSnapshot) {
          recommendationEngine.importSnapshot(remoteSnapshot, isFirstSnapshot, true);
          setPersonalizedTopics(recommendationEngine.getPersonalizedTopicChips());
        } else if (isFirstSnapshot) {
          saveCloudAlgorithmProfile(authUser.uid, recommendationEngine.exportSnapshot()).catch((err) =>
            console.error('Failed to seed cloud algorithm profile:', err)
          );
        }
        isFirstSnapshot = false;
      },
      (err) => {
        console.error('Algorithm cloud sync error:', err);
      }
    );

    const unsubLocalChanges = recommendationEngine.onProfileChange((snapshot) => {
      saveCloudAlgorithmProfile(authUser.uid, snapshot).catch((err) =>
        console.error('Failed to sync algorithm profile to cloud:', err)
      );
    });

    return () => {
      unsubRemote();
      unsubLocalChanges();
    };
  }, [isIncognito, authUser, cloudProfileReady]);

  const handleSignInWithGoogle = async () => {
    setIsAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user' && err?.code !== 'auth/cancelled-popup-request') {
        setAuthError(err?.message || 'Google Sign-In failed. Please allow popups and try again.');
      }
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
    } catch (err: any) {
      setAuthError(err?.message || 'Sign-out failed.');
    }
  };

  const persistCloudPrefs = useCallback(
    (nextTheme: ThemeMode, nextPrefs: FreeTubePreferences, nextBreak: number | null, nextBedtime: boolean) => {
      if (authUser && cloudProfileReady && !isIncognito) {
        saveCloudPreferences(authUser.uid, {
          theme: nextTheme,
          preferences: nextPrefs,
          breakReminderMinutes: nextBreak,
          bedtimeReminderEnabled: nextBedtime,
        }).catch((err) => console.error('Failed to save cloud preferences:', err));
      }
    },
    [authUser, cloudProfileReady, isIncognito]
  );

  const handleUpdatePreferences = useCallback(
    (patch: Partial<FreeTubePreferences>) => {
      setFreeTubePrefs((prev) => {
        const next = { ...prev, ...patch };
        persistCloudPrefs(theme, next, breakReminderMinutes, bedtimeReminderEnabled);
        return next;
      });
    },
    [persistCloudPrefs, theme, breakReminderMinutes, bedtimeReminderEnabled]
  );

  const handleSelectTheme = useCallback(
    (nextTheme: ThemeMode) => {
      setTheme(nextTheme);
      persistCloudPrefs(nextTheme, freeTubePrefs, breakReminderMinutes, bedtimeReminderEnabled);
    },
    [persistCloudPrefs, freeTubePrefs, breakReminderMinutes, bedtimeReminderEnabled]
  );

  const getLocalDateKey = (date: Date = new Date()): string => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const recordDailyWatchDuration = (addedMinutes: number, incrementVideo: boolean, category?: string) => {
    if (isIncognito) return;
    if (addedMinutes <= 0 && !incrementVideo) return;
    const todayKey = getLocalDateKey();
    const existing = watchDurationLogRef.current[todayKey] || {
      date: todayKey,
      minutes: 0,
      videosCount: 0,
      topCategory: category || 'All',
    };
    const nextEntry: WatchDurationDayLog = {
      date: todayKey,
      minutes: Math.min(1440, Math.round((existing.minutes + addedMinutes) * 10) / 10),
      videosCount: Math.min(1000, existing.videosCount + (incrementVideo ? 1 : 0)),
      topCategory: category || existing.topCategory || 'All',
    };
    watchDurationLogRef.current = { ...watchDurationLogRef.current, [todayKey]: nextEntry };
    setWatchDurationLog((prev) => ({ ...prev, [todayKey]: nextEntry }));

    if (authUser && cloudProfileReady) {
      upsertWatchDurationDay(authUser.uid, nextEntry).catch((err) =>
        console.error('Failed to sync watch duration:', err)
      );
    }
  };

  useEffect(() => {
    try {
      (window as any).Android?.hideSplashScreen?.();
    } catch {}
  }, []);

  // Active playing video & mini player mode
  const [activeVideo, setActiveVideo] = useState<Video | null>(null);
  const [isPlayerMini, setIsPlayerMini] = useState<boolean>(false);
  const [isLoadingVideos, setIsLoadingVideos] = useState<boolean>(true);

  const handleToggleIncognito = useCallback(() => {
    setSearchQuery('');
    setIsSearchActive(false);
    setSearchChannels([]);
    setPlayQueue([]);
    setActiveVideo(null);
    setIsPlayerMini(false);
    setIsVideoPlaying(false);
    setActiveTab((prevTabVal) => (prevTabVal === 'watch' || prevTabVal === 'search' ? 'dashboard' : prevTabVal));
    setIsIncognito((prev) => {
      const next = !prev;
      if (next) {
        setIncognitoVaultReady(false);
      }
      try {
        if (next) {
          sessionStorage.setItem('freetube_incognito', 'true');
        } else {
          sessionStorage.removeItem('freetube_incognito');
        }
      } catch {}
      return next;
    });
  }, []);

  const handleEraseIncognitoVault = useCallback(async () => {
    await destroyIncognitoVault();
    const empty = createEmptyIncognitoVault();
    incognitoVaultRef.current = empty;
    setIncognitoVault(empty);
    setHasIncognitoVaultData(false);
    if (isIncognito) {
      recommendationEngine.reset();
      setSeriesRadarItems([]);
      setPersonalizedTopics([]);
      setPlayQueue([]);
      setActiveVideo(null);
      setIsPlayerMini(false);
      setIsVideoPlaying(false);
    }
    showAlgoToast('Incognito vault permanently erased');
  }, [isIncognito, showAlgoToast]);

  // Send real playback commands to VideoPlayer
  const sendPlayerCommand = useCallback((type: 'toggle' | 'pause' | 'play') => {
    setPlayerCommand((prev) => ({ type, seq: (prev?.seq || 0) + 1 }));
  }, []);

  // Real Sleep Timer countdown engine
  const handleSetSleepTimer = useCallback((mins: number | null) => {
    setSleepTimer(mins);
    setSleepTimerSecondsLeft(mins ? mins * 60 : null);
  }, []);

  useEffect(() => {
    if (sleepTimerSecondsLeft === null) return;
    if (sleepTimerSecondsLeft <= 0) {
      sendPlayerCommand('pause');
      setSleepTimer(null);
      setSleepTimerSecondsLeft(null);
      setWellbeingBanner({
        type: 'sleep',
        message: 'Sleep timer ended — playback has been paused.',
      });
      return;
    }
    const timer = setInterval(() => {
      setSleepTimerSecondsLeft((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
    }, 1000);
    return () => clearInterval(timer);
  }, [sleepTimerSecondsLeft, sendPlayerCommand]);

  // Real Break Reminder & Bedtime Reminder timers
  const handleSetBreakReminder = (mins: number | null) => {
    setBreakReminderMinutes(mins);
    activePlaybackSecondsRef.current = 0;
    persistCloudPrefs(theme, freeTubePrefs, mins, bedtimeReminderEnabled);
  };

  const handleToggleBedtimeReminder = () => {
    setBedtimeReminderEnabled((prev) => {
      const next = !prev;
      bedtimeDismissedRef.current = false;
      persistCloudPrefs(theme, freeTubePrefs, breakReminderMinutes, next);
      return next;
    });
  };

  useEffect(() => {
    if (!isVideoPlaying || !activeVideo) return;
    const interval = setInterval(() => {
      // Break reminder tracking
      if (breakReminderMinutes && breakReminderMinutes > 0) {
        activePlaybackSecondsRef.current += 1;
        if (activePlaybackSecondsRef.current >= breakReminderMinutes * 60) {
          activePlaybackSecondsRef.current = 0;
          sendPlayerCommand('pause');
          setWellbeingBanner({
            type: 'break',
            message: `You've been watching for ${breakReminderMinutes} minutes. Time for a quick break!`,
          });
        }
      }
      // Bedtime reminder check (11:00 PM – 7:00 AM)
      if (bedtimeReminderEnabled && !bedtimeDismissedRef.current) {
        const hour = new Date().getHours();
        if (hour >= 23 || hour < 7) {
          bedtimeDismissedRef.current = true;
          sendPlayerCommand('pause');
          setWellbeingBanner({
            type: 'bedtime',
            message: "It's bedtime (11:00 PM – 7:00 AM). Playback paused to help you wind down.",
          });
        }
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [isVideoPlaying, activeVideo, breakReminderMinutes, bedtimeReminderEnabled, sendPlayerCommand]);

  const channelsRef = useRef<Channel[]>(activeChannels);
  useEffect(() => {
    channelsRef.current = activeChannels;
  }, [activeChannels]);

  const seriesRadarRef = useRef<SeriesRadarItem[]>(seriesRadarItems);
  useEffect(() => {
    seriesRadarRef.current = seriesRadarItems;
  }, [seriesRadarItems]);

  // Cross-Channel Next Part / Episode / Season Radar scanner (runs on active profile — isolated encrypted profile in Incognito)
  const fetchSeriesRadar = useCallback(async () => {
    const tracked = recommendationEngine.getActiveTrackedSeries(4);
    if (tracked.length === 0) {
      setSeriesRadarItems([]);
      return [];
    }
    try {
      const snapshot = recommendationEngine.exportSnapshot();
      const res = await apiFetch('/api/series-radar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trackedSeries: tracked,
          excludeVideoIds: snapshot.hiddenVideoIds,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const items: SeriesRadarItem[] = Array.isArray(data.items)
          ? data.items.filter(
              (item: SeriesRadarItem) =>
                item?.video &&
                !recommendationEngine.isVideoHidden(item.video.id) &&
                !recommendationEngine.isChannelBlocked(item.video.channelId, item.video.channelTitle)
            )
          : [];
        setSeriesRadarItems(items);
        return items;
      }
    } catch (err) {
      console.warn('Series radar lookup failed:', err);
    }
    return [];
  }, []);

  // Helper to fetch either personalized feed or trending feed
  const fetchHomeFeed = useCallback(async () => {
    const subscribed = channelsRef.current.filter((c) => c.isSubscribed);
    const subscribedIds = subscribed.flatMap((c) => [c.id, c.name]).filter(Boolean);
    const subscribedNames = subscribed.map((c) => c.name).filter(Boolean);

    const [radarItems] = await Promise.all([fetchSeriesRadar()]);
    const radarVideos = radarItems.map((r) => r.video);
    const radarIds = radarVideos.map((v) => v.id);

    const queries = recommendationEngine.getPersonalizedQueries(subscribedNames);
    const excludeIds = recommendationEngine.exportSnapshot().hiddenVideoIds.slice(0, 60);

    setPersonalizedTopics(recommendationEngine.getPersonalizedTopicChips());

    if (queries.length > 0) {
      const res = await apiFetch('/api/personalized-feed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ queries, excludeIds }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.videos) && data.videos.length > 0) {
          const merged = [...data.videos];
          const seen = new Set(merged.map((v: Video) => v.id));
          for (const rv of radarVideos) {
            if (!seen.has(rv.id)) {
              seen.add(rv.id);
              merged.push(rv);
            }
          }
          return recommendationEngine.rankVideos(merged, subscribedIds, radarIds);
        }
      }
    }
    const res = await apiFetch('/api/trending?category=all');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.videos) && data.videos.length > 0) {
        return recommendationEngine.rankVideos(data.videos, subscribedIds, radarIds);
      }
    }
    return null;
  }, [fetchSeriesRadar]);

  // Fetch real YouTube videos on initial load and whenever active profile mode switches cleanly
  useEffect(() => {
    if (isIncognito && !incognitoVaultReady) return;
    async function loadInitialVideos() {
      try {
        setIsLoadingVideos(true);
        const fetched = await fetchHomeFeed();
        if (fetched && fetched.length > 0) {
          setVideos((prev) => {
            const localMap = new Map<string, Video>(prev.map((p) => [p.id, p]));
            return fetched.map((nv: Video) => {
              const local = localMap.get(nv.id);
              return local
                ? { ...nv, watchedProgress: local.watchedProgress, isFavorite: local.isFavorite, inWatchLater: local.inWatchLater }
                : nv;
            });
          });
        } else {
          setVideos((prev) => (prev.length > 0 ? prev : SAMPLE_VIDEOS));
        }
      } catch (err) {
        console.error('Failed to load initial videos:', err);
        setVideos((prev) => (prev.length > 0 ? prev : SAMPLE_VIDEOS));
      } finally {
        setIsLoadingVideos(false);
      }
    }
    loadInitialVideos();
  }, [fetchHomeFeed, isIncognito, incognitoVaultReady]);

  const [searchChannels, setSearchChannels] = useState<Channel[]>([]);

  // Execute real YouTube search or direct video URL stream
  const handleExecuteSearch = async (query: string, customFilters?: SearchFilterOptions) => {
    if (!query.trim()) return;

    handleAddSearchHistory(query);
    recommendationEngine.recordSearch(query);

    // Check if query is a YouTube URL — fetch real metadata instead of dummy placeholder!
    const ytId = extractYouTubeId(query.trim());
    if (ytId) {
      let urlVideo: Video = {
        id: ytId,
        title: `YouTube Video (${ytId})`,
        channelId: 'youtube-direct',
        channelTitle: 'YouTube Creator',
        channelAvatar: `https://ui-avatars.com/api/?name=YT&background=1e293b&color=ef4444`,
        subscriberCount: '',
        duration: '0:00',
        durationSeconds: 0,
        views: 0,
        likes: 0,
        publishedAt: 'YouTube',
        thumbnail: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
        videoUrl: `https://www.youtube.com/watch?v=${ytId}`,
        description: '',
        category: 'All',
      };

      try {
        const res = await apiFetch(`/api/stream-info/${ytId}`);
        if (res.ok) {
          const info = await res.json();
          const durSec = Number(info.durationSeconds || 0);
          const mins = Math.floor(durSec / 60);
          const secs = durSec % 60;
          urlVideo = {
            ...urlVideo,
            title: info.title || urlVideo.title,
            channelId: info.channelId || urlVideo.channelId,
            channelTitle: info.author || urlVideo.channelTitle,
            channelAvatar: info.authorAvatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(info.author || 'YT')}&background=1e293b&color=ef4444`,
            durationSeconds: durSec,
            duration: durSec > 0 ? `${mins}:${secs < 10 ? '0' : ''}${secs}` : urlVideo.duration,
            views: Number(info.views || 0),
            likes: Number(info.likes || 0),
            thumbnail: info.thumbnail || urlVideo.thumbnail,
            description: info.description || '',
          };
        }
      } catch {}

      setVideos((prev) => [urlVideo, ...prev.filter((v) => v.id !== ytId)]);
      handleSelectVideo(urlVideo);
      return;
    }

    try {
      setIsLoadingVideos(true);
      setIsSearchActive(true);
      setSearchQuery(query);
      if (activeTab !== 'search' && activeTab !== 'watch') {
        setPrevTab(activeTab);
      }
      setActiveTab('search');

      const activeF = customFilters || searchFilters;
      const params = new URLSearchParams({
        q: query.trim(),
        type: activeF.type,
        sort: activeF.sort,
        duration: activeF.duration,
        upload_date: activeF.uploadDate,
      });

      const res = await apiFetch(`/api/search?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.videos)) {
          setVideos(data.videos);
        }
        if (Array.isArray(data.channels)) {
          setSearchChannels(data.channels);
        }
      }
    } catch (err) {
      console.error('Error executing search:', err);
    } finally {
      setIsLoadingVideos(false);
    }
  };

  const handleExecuteSearchRef = useRef(handleExecuteSearch);
  handleExecuteSearchRef.current = handleExecuteSearch;

  useEffect(() => {
    const handleFreetubeSearchEvent = (e: any) => {
      if (e.detail) {
        handleExecuteSearchRef.current(e.detail);
      }
    };
    window.addEventListener('freetube-search', handleFreetubeSearchEvent);
    return () => window.removeEventListener('freetube-search', handleFreetubeSearchEvent);
  }, []);

  const handleClearSearch = async () => {
    setSearchQuery('');
    setIsSearchActive(false);
    try {
      setIsLoadingVideos(true);
      const fetched = await fetchHomeFeed();
      if (fetched && fetched.length > 0) {
        setVideos(fetched);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoadingVideos(false);
    }
  };

  const handleSelectCategory = async (category: string) => {
    try {
      setIsLoadingVideos(true);
      const subscribedIds = channelsRef.current.filter((c) => c.isSubscribed).flatMap((c) => [c.id, c.name]);
      if (category === 'All') {
        const fetched = await fetchHomeFeed();
        if (fetched && fetched.length > 0) setVideos(fetched);
      } else {
        const catKey = category === 'Trending' ? 'all' : category.toLowerCase();
        const res = await apiFetch(`/api/trending?category=${catKey}`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.videos) && data.videos.length > 0) {
            setVideos(recommendationEngine.rankVideos(data.videos, subscribedIds));
          }
        }
      }
    } catch (err) {
      console.error('Failed to load category videos:', err);
    } finally {
      setIsLoadingVideos(false);
    }
  };

  const handleSelectPersonalizedTopic = async (topicQuery: string) => {
    try {
      setIsLoadingVideos(true);
      const subscribedIds = channelsRef.current.filter((c) => c.isSubscribed).flatMap((c) => [c.id, c.name]);
      const excludeIds = recommendationEngine.exportSnapshot().hiddenVideoIds.slice(0, 60);
      const res = await apiFetch('/api/personalized-feed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ queries: [topicQuery, `${topicQuery} new`], excludeIds }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.videos) && data.videos.length > 0) {
          setVideos(recommendationEngine.rankVideos(data.videos, subscribedIds));
        }
      }
    } catch (err) {
      console.error('Failed to load personalized topic feed:', err);
    } finally {
      setIsLoadingVideos(false);
    }
  };

  useEffect(() => {
    if (!videos || videos.length === 0) return;
    setChannels((prev) => {
      const existingMap = new Map(prev.map((c) => [c.id, c]));
      videos.forEach((v) => {
        if (v.channelId && !existingMap.has(v.channelId)) {
          existingMap.set(v.channelId, {
            id: v.channelId,
            name: v.channelTitle,
            avatar: v.channelAvatar,
            subscriberCount: v.subscriberCount || '',
            videoCount: 0,
            isSubscribed: false,
            verified: true,
            hasUnread: false,
          });
        }
      });
      return Array.from(existingMap.values());
    });
  }, [videos]);

  const [selectedChannel, setSelectedChannel] = useState<{ id: string; title: string; avatar?: string } | null>(null);
  const [isRefreshingFeed, setIsRefreshingFeed] = useState<boolean>(false);

  const handleOpenChannel = (channelId: string, channelTitle: string, channelAvatar?: string) => {
    setSelectedChannel({ id: channelId, title: channelTitle, avatar: channelAvatar });
    if (activeTab === 'watch' && activeVideo) {
      setIsPlayerMini(true);
    }
    setPrevTab(activeTab);
    setActiveTab('channel');
  };

  const handleRefreshFeed = async () => {
    try {
      setIsRefreshingFeed(true);
      const fetched = await fetchHomeFeed();
      if (fetched && fetched.length > 0) {
        setVideos(fetched);
      }
    } catch (err) {
      console.error('Failed to refresh feed:', err);
    } finally {
      setIsRefreshingFeed(false);
    }
  };

  // Subscriptions chronological feed from subscribed channels
  const [subscriptionVideos, setSubscriptionVideos] = useState<Video[]>([]);
  const [isLoadingSubscriptions, setIsLoadingSubscriptions] = useState<boolean>(false);

  const loadSubsFeed = useCallback(async () => {
    const subscribed = activeChannels.filter((c) => c.isSubscribed);
    if (subscribed.length === 0) {
      setSubscriptionVideos([]);
      return;
    }
    try {
      setIsLoadingSubscriptions(true);
      const res = await apiFetch('/api/subscriptions-feed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channels: subscribed.map((c) => ({ id: c.id, name: c.name })),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.videos)) {
          setSubscriptionVideos(data.videos);
        }
      }
    } catch (err) {
      console.error('Subscriptions feed error:', err);
    } finally {
      setIsLoadingSubscriptions(false);
    }
  }, [activeChannels]);

  useEffect(() => {
    loadSubsFeed();
  }, [loadSubsFeed]);

  const handleUpdateChannelNotification = (channelId: string, level: 'all' | 'personalized' | 'none') => {
    if (isIncognito) {
      updateIncognitoVault((prev) => ({
        ...prev,
        subscribedChannels: prev.subscribedChannels.map((c) =>
          c.id === channelId ? { ...c, notificationLevel: level } : c
        ),
      }));
      return;
    }
    setChannels((prev) =>
      prev.map((c) => {
        if (c.id !== channelId) return c;
        const updated = { ...c, notificationLevel: level };
        if (updated.isSubscribed && authUser && cloudProfileReady) {
          upsertSubscription(authUser.uid, updated).catch((err) => console.error('Failed to sync notification level:', err));
        }
        return updated;
      })
    );
  };

  const handleUpdateChannelGroup = (channelId: string, group: string) => {
    if (isIncognito) {
      updateIncognitoVault((prev) => ({
        ...prev,
        subscribedChannels: prev.subscribedChannels.map((c) =>
          c.id === channelId ? { ...c, group: group || undefined } : c
        ),
      }));
      return;
    }
    setChannels((prev) =>
      prev.map((c) => {
        if (c.id !== channelId) return c;
        const updated = { ...c, group: group || undefined };
        if (updated.isSubscribed && authUser && cloudProfileReady) {
          upsertSubscription(authUser.uid, updated).catch((err) => console.error('Failed to sync channel group:', err));
        }
        return updated;
      })
    );
  };

  const handleUpdateChannelFeedTypes = (
    channelId: string,
    feedTypes: { videos?: boolean; shorts?: boolean; live?: boolean }
  ) => {
    if (isIncognito) {
      updateIncognitoVault((prev) => ({
        ...prev,
        subscribedChannels: prev.subscribedChannels.map((c) =>
          c.id === channelId ? { ...c, feedTypes } : c
        ),
      }));
      return;
    }
    setChannels((prev) =>
      prev.map((c) => (c.id === channelId ? { ...c, feedTypes } : c))
    );
  };

  const handleCreateCollection = (name: string) => {
    const trimmed = name.trim().slice(0, 48);
    if (!trimmed) return;
    const current = freeTubePrefs.subscriptionGroups || ['All', 'Favorites', 'Tech', 'Comedy', 'Music', 'News'];
    if (current.some((g) => g.toLowerCase() === trimmed.toLowerCase())) return;
    handleUpdatePreferences({ subscriptionGroups: [...current, trimmed] });
  };

  const handleNotInterested = (videoOrId: Video | string, category?: string) => {
    const videoId = typeof videoOrId === 'string' ? videoOrId : videoOrId.id;
    recommendationEngine.markNotInterested(videoOrId, category, 'general');
    setVideos((prev) => prev.filter((v) => v.id !== videoId));
    setSeriesRadarItems((prev) => prev.filter((item) => item.video.id !== videoId));
    setPersonalizedTopics(recommendationEngine.getPersonalizedTopicChips());
  };

  const handleApplyNotInterestedReason = (video: Video, reason: NotInterestedReason) => {
    recommendationEngine.markNotInterested(video, video.category, reason);
    setVideos((prev) => prev.filter((v) => v.id !== video.id));
    setSeriesRadarItems((prev) => prev.filter((item) => item.video.id !== video.id));
    setPersonalizedTopics(recommendationEngine.getPersonalizedTopicChips());
    const msg =
      reason === 'already_watched'
        ? 'Hidden — your topic preferences were kept intact'
        : reason === 'topic'
          ? 'Got it — showing fewer videos on this topic'
          : reason === 'creator'
            ? `Showing less from ${video.channelTitle}`
            : 'Feedback saved to tune your feed';
    showAlgoToast(msg);
  };

  const handleUndoNotInterested = (video: Video) => {
    recommendationEngine.undoNotInterested(video.id);
    setVideos((prev) => (prev.some((v) => v.id === video.id) ? prev : [video, ...prev]));
    showAlgoToast('Restored to feed');
  };

  const handleBlockChannel = (channelId: string, channelTitle: string) => {
    recommendationEngine.blockChannel(channelId, channelTitle);
    setVideos((prev) => prev.filter((v) => v.channelId !== channelId && v.channelTitle !== channelTitle));
    setSeriesRadarItems((prev) =>
      prev.filter((item) => item.video.channelId !== channelId && item.video.channelTitle !== channelTitle)
    );
    setPersonalizedTopics(recommendationEngine.getPersonalizedTopicChips());
  };

  const handleUndoBlockChannel = (channelId: string, channelTitle: string) => {
    recommendationEngine.undoBlockChannel(channelId, channelTitle);
    showAlgoToast(`Unblocked ${channelTitle}`);
    handleRefreshFeed();
  };

  const handleOpenShowMore = (video: Video) => {
    setFeedbackSheet({ isOpen: true, mode: 'more', video });
  };

  const handleOpenNotInterestedReason = (video: Video) => {
    setFeedbackSheet({ isOpen: true, mode: 'not_interested', video });
  };

  const handleApplyShowMore = (video: Video, selectedChips: VideoSignalChip[], refreshNow: boolean) => {
    const summary = recommendationEngine.recordShowMoreLikeThis(video, selectedChips);
    setPersonalizedTopics(recommendationEngine.getPersonalizedTopicChips());
    showAlgoToast(summary);
    if (refreshNow) {
      handleRefreshFeed();
    }
  };

  const handleDismissSeriesRadar = (seriesKey: string) => {
    recommendationEngine.dismissTrackedSeries(seriesKey);
    setSeriesRadarItems((prev) => prev.filter((item) => item.seriesKey !== seriesKey));
    showAlgoToast('Series removed from Next Episode Radar');
  };

  const handleResetRecommendations = () => {
    recommendationEngine.reset();
    setSeriesRadarItems([]);
    setPersonalizedTopics([]);
    if (isIncognito) {
      updateIncognitoVault((prev) => ({ ...prev, algorithmProfile: null }));
    } else if (authUser && cloudProfileReady) {
      deleteCloudAlgorithmProfile(authUser.uid).catch((err) =>
        console.error('Failed to delete cloud algorithm profile:', err)
      );
    }
    handleRefreshFeed();
  };

  const handleToggleTheme = () => {
    const nextTheme: ThemeMode = theme === 'dark' ? 'oled' : theme === 'oled' ? 'light' : 'dark';
    handleSelectTheme(nextTheme);
  };

  const canSaveHistory = freeTubePrefs.saveHistory !== false;

  const handleSelectVideo = (video: Video) => {
    const now = Date.now();
    if (canSaveHistory) {
      recommendationEngine.recordWatch(video);

      const updatedVideo: Video = {
        ...video,
        watchedProgress: video.watchedProgress ? Math.min(100, Math.max(5, video.watchedProgress)) : 5,
        watchedAt: now,
      };

      if (isIncognito) {
        updateIncognitoVault((prev) => ({
          ...prev,
          historyVideos: [updatedVideo, ...prev.historyVideos.filter((v) => v.id !== video.id)].slice(0, 200),
        }));
      } else {
        const initialSessionMinutes = Math.max(0.5, Math.round(((video.durationSeconds || 300) * 0.05) / 60 * 10) / 10);
        recordDailyWatchDuration(initialSessionMinutes, true, video.category);

        setHistoryVideos((prev) => {
          const filtered = prev.filter((v) => v.id !== video.id);
          return [updatedVideo, ...filtered];
        });

        if (authUser && cloudProfileReady) {
          upsertHistoryEntry(authUser.uid, updatedVideo, updatedVideo.watchedProgress || 5, now).catch((err) =>
            console.error('Failed to sync watch history entry:', err)
          );
        }
      }

      setVideos((prev) =>
        prev.map((v) => (v.id === video.id ? { ...v, watchedProgress: updatedVideo.watchedProgress, watchedAt: now } : v))
      );

      setActiveVideo(updatedVideo);
    } else {
      setActiveVideo(video);
    }

    setIsPlayerMini(false);
    if (activeTab !== 'watch') {
      setPrevTab(activeTab);
    }
    setActiveTab('watch');
  };

  const handleUpdateProgress = (videoId: string, progress: number) => {
    const now = Date.now();
    if (canSaveHistory) {
      const existingVideo =
        (isIncognito ? incognitoVaultRef.current.historyVideos : historyVideos).find((v) => v.id === videoId) || activeVideo;
      if (existingVideo && existingVideo.id === videoId) {
        const prevProg = existingVideo.watchedProgress || 0;
        if (progress > prevProg) {
          if (!isIncognito) {
            const deltaPct = progress - prevProg;
            const deltaMins = ((existingVideo.durationSeconds || 600) * (deltaPct / 100)) / 60;
            if (deltaMins >= 0.25) {
              recordDailyWatchDuration(deltaMins, false, existingVideo.category);
            }
          }
          // Learn from meaningful watch milestones (25%, 60%, 85% completion)
          if (
            (progress >= 25 && prevProg < 25) ||
            (progress >= 60 && prevProg < 60) ||
            (progress >= 85 && prevProg < 85)
          ) {
            recommendationEngine.recordWatch(existingVideo, progress);
            setPersonalizedTopics(recommendationEngine.getPersonalizedTopicChips());
          }
        }
      }

      if (isIncognito) {
        const last = lastIncognitoProgressRef.current[videoId];
        if (!last || now - last.ts >= 10000 || Math.abs(progress - last.progress) >= 5 || progress >= 95) {
          lastIncognitoProgressRef.current[videoId] = { progress, ts: now };
          updateIncognitoVault((prev) => ({
            ...prev,
            historyVideos: prev.historyVideos.map((v) =>
              v.id === videoId ? { ...v, watchedProgress: progress, watchedAt: now } : v
            ),
          }));
        }
      } else {
        setHistoryVideos((prev) => prev.map((v) => (v.id === videoId ? { ...v, watchedProgress: progress, watchedAt: now } : v)));
        // Throttled Cloud Firestore progress sync (every 10s or >=5% jump or completion)
        if (authUser && cloudProfileReady) {
          const last = lastCloudProgressRef.current[videoId];
          if (!last || now - last.ts >= 10000 || Math.abs(progress - last.progress) >= 5 || progress >= 95) {
            lastCloudProgressRef.current[videoId] = { progress, ts: now };
            updateHistoryProgressOnly(authUser.uid, videoId, progress, now).catch((err) =>
              console.error('Failed to sync progress:', err)
            );
          }
        }
      }
      setVideos((prev) => prev.map((v) => (v.id === videoId ? { ...v, watchedProgress: progress, watchedAt: now } : v)));
    }
    if (activeVideo && activeVideo.id === videoId) {
      setActiveVideo((prev) => (prev ? { ...prev, watchedProgress: progress } : null));
    }
  };

  // Play Queue handlers
  const handleAddToQueue = (video: Video) => {
    setPlayQueue((prev) => {
      if (prev.some((v) => v.id === video.id)) return prev;
      return [...prev, video];
    });
  };

  const handleRemoveFromQueue = (videoId: string) => {
    setPlayQueue((prev) => prev.filter((v) => v.id !== videoId));
  };

  const handleClearQueue = () => {
    setPlayQueue([]);
  };

  const handlePlayNextInQueue = () => {
    if (playQueue.length > 0) {
      const [nextVideo, ...rest] = playQueue;
      setPlayQueue(rest);
      handleSelectVideo(nextVideo);
      return;
    }
    if (freeTubePrefs.autoPlayNext !== false && activeVideo) {
      const nextFallback = allCatalogVideos.find((v) => v.id !== activeVideo.id);
      if (nextFallback) handleSelectVideo(nextFallback);
    }
  };

  const handleToggleLike = (target: Video | string) => {
    const videoId = typeof target === 'string' ? target : target.id;
    const isCurrentlyLiked = activeLikedVideos.some((v) => v.id === videoId);

    let resolvedVideo: Video | undefined = typeof target !== 'string' ? target : undefined;
    if (!resolvedVideo) {
      resolvedVideo = allCatalogVideos.find((v) => v.id === videoId) || videos.find((v) => v.id === videoId);
    }

    if (isCurrentlyLiked) {
      if (isIncognito) {
        updateIncognitoVault((prev) => ({
          ...prev,
          likedVideos: prev.likedVideos.filter((v) => v.id !== videoId),
        }));
      } else {
        setLikedVideos((prev) => prev.filter((v) => v.id !== videoId));
        if (authUser && cloudProfileReady) {
          removeSavedVideo(authUser.uid, 'liked', videoId).catch((err) => console.error('Failed to remove liked video:', err));
        }
      }
      setVideos((prev) => prev.map((v) => (v.id === videoId ? { ...v, isFavorite: false } : v)));
      if (activeVideo && activeVideo.id === videoId) {
        setActiveVideo((prev) => (prev ? { ...prev, isFavorite: false } : null));
      }
    } else if (resolvedVideo) {
      const newLiked: Video = { ...resolvedVideo, isFavorite: true };
      recommendationEngine.recordLike(newLiked);
      if (isIncognito) {
        updateIncognitoVault((prev) => ({
          ...prev,
          likedVideos: [newLiked, ...prev.likedVideos.filter((v) => v.id !== videoId)],
        }));
      } else {
        setLikedVideos((prev) => [newLiked, ...prev.filter((v) => v.id !== videoId)]);
        if (authUser && cloudProfileReady) {
          upsertSavedVideo(authUser.uid, 'liked', newLiked).catch((err) => console.error('Failed to save liked video:', err));
        }
      }
      setVideos((prev) => prev.map((v) => (v.id === videoId ? { ...v, isFavorite: true } : v)));
      if (activeVideo && activeVideo.id === videoId) {
        setActiveVideo((prev) => (prev ? { ...prev, isFavorite: true } : null));
      }
    }
  };

  const handleToggleFavorite = (videoId: string) => {
    handleToggleLike(videoId);
  };

  const handleToggleWatchLater = (target: Video | string) => {
    const videoId = typeof target === 'string' ? target : target.id;
    const isCurrentlyInWatchLater = activeWatchLaterVideos.some((v) => v.id === videoId);

    let resolvedVideo: Video | undefined = typeof target !== 'string' ? target : undefined;
    if (!resolvedVideo) {
      resolvedVideo = allCatalogVideos.find((v) => v.id === videoId) || videos.find((v) => v.id === videoId);
    }

    if (isCurrentlyInWatchLater) {
      if (isIncognito) {
        updateIncognitoVault((prev) => ({
          ...prev,
          watchLaterVideos: prev.watchLaterVideos.filter((v) => v.id !== videoId),
        }));
      } else {
        setWatchLaterVideos((prev) => prev.filter((v) => v.id !== videoId));
        if (authUser && cloudProfileReady) {
          removeSavedVideo(authUser.uid, 'watchLater', videoId).catch((err) => console.error('Failed to remove Watch Later:', err));
        }
      }
      setVideos((prev) => prev.map((v) => (v.id === videoId ? { ...v, inWatchLater: false } : v)));
      if (activeVideo && activeVideo.id === videoId) {
        setActiveVideo((prev) => (prev ? { ...prev, inWatchLater: false } : null));
      }
    } else if (resolvedVideo) {
      const newWatchLater: Video = { ...resolvedVideo, inWatchLater: true };
      recommendationEngine.recordWatchLater(newWatchLater);
      if (isIncognito) {
        updateIncognitoVault((prev) => ({
          ...prev,
          watchLaterVideos: [newWatchLater, ...prev.watchLaterVideos.filter((v) => v.id !== videoId)],
        }));
      } else {
        setWatchLaterVideos((prev) => [newWatchLater, ...prev.filter((v) => v.id !== videoId)]);
        if (authUser && cloudProfileReady) {
          upsertSavedVideo(authUser.uid, 'watchLater', newWatchLater).catch((err) => console.error('Failed to save Watch Later:', err));
        }
      }
      setVideos((prev) => prev.map((v) => (v.id === videoId ? { ...v, inWatchLater: true } : v)));
      if (activeVideo && activeVideo.id === videoId) {
        setActiveVideo((prev) => (prev ? { ...prev, inWatchLater: true } : null));
      }
    }
  };

  const handleToggleSubscribe = (channelId: string) => {
    if (isIncognito) {
      updateIncognitoVault((prev) => {
        const exists = prev.subscribedChannels.some((c) => c.id === channelId);
        if (exists) {
          return {
            ...prev,
            subscribedChannels: prev.subscribedChannels.filter((c) => c.id !== channelId),
          };
        }
        const fromCatalog = activeChannels.find((c) => c.id === channelId);
        const fromSelected = selectedChannel && selectedChannel.id === channelId ? selectedChannel : null;
        const fromVideo = activeVideo && activeVideo.channelId === channelId ? activeVideo : null;
        const created: Channel = fromCatalog
          ? { ...fromCatalog, isSubscribed: true }
          : {
              id: channelId,
              name: fromSelected?.title || fromVideo?.channelTitle || 'YouTube Channel',
              avatar: fromSelected?.avatar || fromVideo?.channelAvatar || '',
              subscriberCount: fromVideo?.subscriberCount || '',
              videoCount: 0,
              isSubscribed: true,
              verified: true,
              hasUnread: false,
              notificationLevel: 'all',
            };
        return {
          ...prev,
          subscribedChannels: [created, ...prev.subscribedChannels],
        };
      });
      return;
    }

    setChannels((prev) => {
      const exists = prev.some((c) => c.id === channelId);
      if (!exists) {
        const fromSelected = selectedChannel && selectedChannel.id === channelId ? selectedChannel : null;
        const fromVideo = activeVideo && activeVideo.channelId === channelId ? activeVideo : null;
        const created: Channel = {
          id: channelId,
          name: fromSelected?.title || fromVideo?.channelTitle || 'YouTube Channel',
          avatar: fromSelected?.avatar || fromVideo?.channelAvatar || '',
          subscriberCount: fromVideo?.subscriberCount || '',
          videoCount: 0,
          isSubscribed: true,
          verified: true,
          hasUnread: false,
          notificationLevel: 'all',
        };
        if (authUser && cloudProfileReady) {
          upsertSubscription(authUser.uid, created).catch((err) => console.error('Failed to save subscription:', err));
        }
        return [created, ...prev];
      }
      return prev.map((c) => {
        if (c.id !== channelId) return c;
        const nextSubscribed = !c.isSubscribed;
        const updated = { ...c, isSubscribed: nextSubscribed };
        if (authUser && cloudProfileReady) {
          if (nextSubscribed) {
            upsertSubscription(authUser.uid, updated).catch((err) => console.error('Failed to save subscription:', err));
          } else {
            removeSubscription(authUser.uid, channelId).catch((err) => console.error('Failed to remove subscription:', err));
          }
        }
        return updated;
      });
    });
  };

  const handleRemoveFromHistory = (videoId: string) => {
    if (isIncognito) {
      updateIncognitoVault((prev) => ({
        ...prev,
        historyVideos: prev.historyVideos.filter((v) => v.id !== videoId),
      }));
      setVideos((prev) => prev.map((v) => (v.id === videoId ? { ...v, watchedProgress: 0 } : v)));
      return;
    }
    setHistoryVideos((prev) => prev.filter((v) => v.id !== videoId));
    setVideos((prev) => prev.map((v) => (v.id === videoId ? { ...v, watchedProgress: 0 } : v)));
    if (authUser && cloudProfileReady) {
      removeHistoryEntry(authUser.uid, videoId).catch((err) => console.error('Failed to delete history entry:', err));
    }
  };

  const handleClearHistory = () => {
    if (isIncognito) {
      updateIncognitoVault((prev) => ({ ...prev, historyVideos: [] }));
      setVideos((prev) => prev.map((v) => ({ ...v, watchedProgress: 0 })));
      return;
    }
    setHistoryVideos([]);
    setWatchDurationLog({});
    watchDurationLogRef.current = {};
    setVideos((prev) => prev.map((v) => ({ ...v, watchedProgress: 0 })));
    if (authUser && cloudProfileReady) {
      clearCloudHistoryAndAnalytics(authUser.uid).catch((err) => console.error('Failed to clear cloud history:', err));
    }
  };

  const handleCreatePlaylist = (title: string, initialVideo?: Video) => {
    const newPl: Playlist = {
      id: `pl-${Date.now()}`,
      title,
      videoCount: initialVideo ? 1 : 0,
      thumbnail: initialVideo?.thumbnail || '',
      updatedAt: isIncognito ? 'Encrypted vault' : authUser ? 'Synced with cloud' : 'Guest session',
      isSystem: false,
      videoIds: initialVideo ? [initialVideo.id] : [],
    };
    if (isIncognito) {
      updateIncognitoVault((prev) => ({
        ...prev,
        customPlaylists: [newPl, ...prev.customPlaylists],
        savedPlaylistVideos:
          initialVideo && !prev.savedPlaylistVideos.some((v) => v.id === initialVideo.id)
            ? [initialVideo, ...prev.savedPlaylistVideos]
            : prev.savedPlaylistVideos,
      }));
      return;
    }
    setCustomPlaylists((prev) => [newPl, ...prev]);
    if (initialVideo) {
      setSavedPlaylistVideos((prev) => (prev.some((v) => v.id === initialVideo.id) ? prev : [initialVideo, ...prev]));
    }
    if (authUser && cloudProfileReady) {
      upsertPlaylist(authUser.uid, newPl).catch((err) => console.error('Failed to create cloud playlist:', err));
      if (initialVideo) {
        upsertSavedVideo(authUser.uid, 'savedVideos', initialVideo).catch((err) =>
          console.error('Failed to save playlist video snapshot:', err)
        );
      }
    }
  };

  const handleToggleVideoInPlaylist = (playlistId: string, video: Video) => {
    if (playlistId === 'favorites') {
      handleToggleLike(video);
      return;
    }
    if (playlistId === 'watch-later') {
      handleToggleWatchLater(video);
      return;
    }
    if (isIncognito) {
      updateIncognitoVault((prev) => ({
        ...prev,
        customPlaylists: prev.customPlaylists.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const exists = pl.videoIds.includes(video.id);
          const videoIds = exists ? pl.videoIds.filter((id) => id !== video.id) : [video.id, ...pl.videoIds];
          return {
            ...pl,
            videoIds,
            videoCount: videoIds.length,
            thumbnail: videoIds.length > 0 ? pl.thumbnail || video.thumbnail : '',
            updatedAt: 'Encrypted vault',
          };
        }),
        savedPlaylistVideos: prev.savedPlaylistVideos.some((v) => v.id === video.id)
          ? prev.savedPlaylistVideos
          : [video, ...prev.savedPlaylistVideos],
      }));
      return;
    }
    setCustomPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const exists = pl.videoIds.includes(video.id);
        const videoIds = exists ? pl.videoIds.filter((id) => id !== video.id) : [video.id, ...pl.videoIds];
        const updated: Playlist = {
          ...pl,
          videoIds,
          videoCount: videoIds.length,
          thumbnail: videoIds.length > 0 ? pl.thumbnail || video.thumbnail : '',
          updatedAt: authUser ? 'Synced with cloud' : 'Guest session',
        };
        if (authUser && cloudProfileReady) {
          upsertPlaylist(authUser.uid, updated).catch((err) => console.error('Failed to update playlist:', err));
          if (!exists) {
            upsertSavedVideo(authUser.uid, 'savedVideos', video).catch((err) =>
              console.error('Failed to save playlist video snapshot:', err)
            );
          }
        }
        return updated;
      })
    );
    setSavedPlaylistVideos((prev) => (prev.some((v) => v.id === video.id) ? prev : [video, ...prev]));
  };

  const handleRemoveVideoFromPlaylist = (playlistId: string, videoId: string) => {
    if (playlistId === 'favorites') {
      handleToggleLike(videoId);
      return;
    }
    if (playlistId === 'watch-later') {
      handleToggleWatchLater(videoId);
      return;
    }
    if (isIncognito) {
      updateIncognitoVault((prev) => ({
        ...prev,
        customPlaylists: prev.customPlaylists.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const videoIds = pl.videoIds.filter((id) => id !== videoId);
          return {
            ...pl,
            videoIds,
            videoCount: videoIds.length,
            updatedAt: 'Encrypted vault',
          };
        }),
      }));
      return;
    }
    setCustomPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const videoIds = pl.videoIds.filter((id) => id !== videoId);
        const updated: Playlist = {
          ...pl,
          videoIds,
          videoCount: videoIds.length,
          updatedAt: authUser ? 'Synced with cloud' : 'Guest session',
        };
        if (authUser && cloudProfileReady) {
          upsertPlaylist(authUser.uid, updated).catch((err) => console.error('Failed to update playlist:', err));
        }
        return updated;
      })
    );
  };

  const handleDeletePlaylist = (id: string) => {
    if (isIncognito) {
      updateIncognitoVault((prev) => ({
        ...prev,
        customPlaylists: prev.customPlaylists.filter((p) => p.id !== id),
      }));
      return;
    }
    setCustomPlaylists((prev) => prev.filter((p) => p.id !== id));
    if (authUser && cloudProfileReady) {
      deleteCloudPlaylist(authUser.uid, id).catch((err) => console.error('Failed to delete playlist:', err));
    }
  };

  const handleImportChannels = (newChannels: Channel[]) => {
    if (isIncognito) {
      updateIncognitoVault((prev) => {
        const existingIds = new Set(prev.subscribedChannels.map((c) => c.id));
        const toAdd = newChannels.filter((c) => c.isSubscribed && !existingIds.has(c.id));
        return {
          ...prev,
          subscribedChannels: [...prev.subscribedChannels, ...toAdd],
        };
      });
      return;
    }
    setChannels((prev) => {
      const existingIds = new Set(prev.map((c) => c.id));
      const filtered = newChannels.filter((c) => !existingIds.has(c.id));
      if (authUser && cloudProfileReady) {
        filtered.forEach((ch) => {
          if (ch.isSubscribed) {
            upsertSubscription(authUser.uid, ch).catch((err) => console.error('Failed to import channel to cloud:', err));
          }
        });
      }
      return [...prev, ...filtered];
    });
  };

  const handleClearAllData = () => {
    try {
      LEGACY_LOCAL_LIBRARY_KEYS.forEach((k) => localStorage.removeItem(k));
      localStorage.removeItem('freetube_search_history');
    } catch {}
    destroyIncognitoVault().catch(() => {});
    const emptyVault = createEmptyIncognitoVault();
    incognitoVaultRef.current = emptyVault;
    setIncognitoVault(emptyVault);
    setHasIncognitoVaultData(false);
    setNormalSearchHistory([]);
    recommendationEngine.reset();
    if (authUser && cloudProfileReady && !isIncognito) {
      clearAllCloudUserData(authUser.uid).catch((err) => console.error('Failed to clear cloud user data:', err));
    }
    setVideos(SAMPLE_VIDEOS);
    setHistoryVideos([]);
    setWatchDurationLog({});
    watchDurationLogRef.current = {};
    setLikedVideos([]);
    setWatchLaterVideos([]);
    setSavedPlaylistVideos([]);
    setPlayQueue([]);
    setChannels(SAMPLE_CHANNELS.map((c) => ({ ...c, isSubscribed: false })));
    setCustomPlaylists([]);
    setActiveVideo(null);
    setIsPlayerMini(false);
    setActiveTab('dashboard');
  };

  const unreadCount = activeChannels.filter((c) => c.isSubscribed && c.hasUnread === true).length;

  const themeClasses =
    theme === 'oled' ? 'bg-black text-zinc-100' : theme === 'light' ? 'bg-[#f8fafc] text-zinc-900' : 'bg-[#0b0d12] text-zinc-100';

  const isMiniActive = !!activeVideo && (isPlayerMini || activeTab !== 'watch');

  return (
    <div
      id="freetube-app-root"
      className={`min-h-screen ${themeClasses} flex flex-col font-sans transition-colors duration-300 relative`}
    >
      {/* Fast Cinematic App Opening (Netflix spectral ribbons + YouTube kinetic play-mark + Web Audio sonic logo + Skip) */}
      {showIntroSplash && (
        <AppIntroSplash key={introReplayKey} onComplete={() => setShowIntroSplash(false)} />
      )}

      {/* Safe Brightness Dimming Overlay (never uses CSS filter on root so fixed PiP stays viewport-anchored) */}
      {brightness < 1.0 && (
        <div
          className="fixed inset-0 pointer-events-none z-[99] bg-black transition-opacity duration-200"
          style={{ opacity: Math.min(0.75, Math.max(0, 1 - brightness)) }}
        />
      )}

      {/* Eye Comfort Ambient Warm Screen Filter */}
      {eyeComfort && <div className="fixed inset-0 pointer-events-none z-[100] bg-amber-500/[0.08] mix-blend-color-burn" />}

      {/* Digital Wellbeing / Sleep Timer Alert Banner */}
      {wellbeingBanner && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[90] max-w-md w-[92%] px-4 py-3 rounded-2xl bg-slate-950/95 border border-amber-500/40 text-slate-100 shadow-2xl backdrop-blur-xl flex items-center justify-between gap-3 ft-sheet-up">
          <div className="flex items-center gap-2.5 text-xs font-semibold">
            {wellbeingBanner.type === 'break' ? (
              <Coffee size={16} className="text-amber-400 flex-shrink-0" />
            ) : wellbeingBanner.type === 'bedtime' ? (
              <Moon size={16} className="text-indigo-400 flex-shrink-0" />
            ) : (
              <Clock size={16} className="text-red-400 flex-shrink-0" />
            )}
            <span>{wellbeingBanner.message}</span>
          </div>
          <button
            onClick={() => setWellbeingBanner(null)}
            className="p-1 text-slate-400 hover:text-white rounded-lg"
            title="Dismiss"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Top Header */}
      <Header
        onToggleDrawer={() => setDrawerOpen(!drawerOpen)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={(q) => {
          setSearchQuery(q);
          handleExecuteSearch(q);
        }}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        activeTab={activeTab}
        onSelectTab={(tab) => {
          if (tab !== 'watch' && activeVideo && activeTab === 'watch') {
            setIsPlayerMini(true);
          }
          setActiveTab(tab);
        }}
        activeVideoId={activeTab === 'watch' && !isPlayerMini ? activeVideo?.id : null}
        onBack={() => {
          setIsPlayerMini(true);
          setActiveTab(prevTab || 'dashboard');
        }}
        onOpenQuickSettings={() => setIsQuickSettingsOpen(true)}
        onOpenSearchFilters={() => setIsSearchFilterModalOpen(true)}
        hasActiveFilters={hasActiveFilters}
        isIncognito={isIncognito}
        recentSearches={activeSearchHistory}
        onRemoveRecentSearch={handleRemoveRecentSearch}
        onClearRecentSearches={handleClearRecentSearches}
        onOpenDownloadApk={() => setIsDownloadApkOpen(true)}
        authUser={authUser}
        onSignIn={handleSignInWithGoogle}
        isAuthLoading={isAuthLoading}
      />

      {/* Main Layout Container */}
      <div className="flex-1 flex max-w-[1600px] w-full mx-auto">
        <NavigationDrawer
          isOpen={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          activeTab={activeTab}
          onSelectTab={(tab) => {
            if (tab !== 'watch' && activeVideo && activeTab === 'watch') {
              setIsPlayerMini(true);
            }
            if (tab === 'playlists') setSelectedPlaylistId(null);
            setActiveTab(tab);
          }}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          unreadChannelsCount={unreadCount}
          onOpenDownloadApk={() => setIsDownloadApkOpen(true)}
          onOpenImportExport={() => setIsImportExportOpen(true)}
          authUser={authUser}
          isIncognito={isIncognito}
        />

        {/* Content Area */}
        <main className="flex-1 min-w-0 p-3 sm:p-6 lg:ml-72 transition-all">
          {/* SINGLE PERSISTENT VideoPlayer MOUNT — seamlessly switches between Full & Floating PiP Mini-Player without destroying iframe */}
          {activeVideo && (
            <VideoPlayer
              video={activeVideo}
              isMini={isMiniActive}
              onClose={() => {
                recommendationEngine.flushActiveWatchSession();
                fetchSeriesRadar();
                setActiveVideo(null);
                setIsPlayerMini(false);
                setIsVideoPlaying(false);
                if (activeTab === 'watch') {
                  setActiveTab(prevTab || 'dashboard');
                }
              }}
              onMinimize={() => {
                setIsPlayerMini(true);
                setActiveTab(prevTab && prevTab !== 'watch' ? prevTab : 'dashboard');
              }}
              onRestoreFromMini={() => {
                setIsPlayerMini(false);
                setActiveTab('watch');
              }}
              onToggleFavorite={handleToggleFavorite}
              onToggleLike={handleToggleLike}
              isLiked={activeLikedVideos.some((v) => v.id === activeVideo.id)}
              onToggleWatchLater={handleToggleWatchLater}
              inWatchLater={activeWatchLaterVideos.some((v) => v.id === activeVideo.id)}
              onUpdateProgress={handleUpdateProgress}
              onToggleSubscribe={handleToggleSubscribe}
              isSubscribed={activeChannels.find((c) => c.id === activeVideo.channelId)?.isSubscribed}
              onSelectRelatedVideo={handleSelectVideo}
              relatedVideos={allCatalogVideos}
              onOpenChannel={handleOpenChannel}
              onOpenDownload={(v) => {
                setMediaDownloadVideo(v);
                setIsMediaDownloadOpen(true);
              }}
              onOpenPlaylistPicker={(v) => setPlaylistPickerVideo(v)}
              playQueue={playQueue}
              onPlayNextInQueue={handlePlayNextInQueue}
              onRemoveFromQueue={handleRemoveFromQueue}
              onClearQueue={handleClearQueue}
              onAddToQueue={handleAddToQueue}
              hideComments={freeTubePrefs.hideComments}
              hideRelated={freeTubePrefs.hideRelated}
              hideDislikes={freeTubePrefs.hideDislikes}
              hideViews={freeTubePrefs.hideViews}
              theme={theme}
              preferences={freeTubePrefs}
              isIncognito={isIncognito}
              externalVolume={volume}
              ambientGlow={ambientGlow}
              loopVideo={loopVideo}
              audioOnly={audioOnly}
              onToggleAudioOnly={() => setAudioOnly((prev) => !prev)}
              onPlayingStateChange={setIsVideoPlaying}
              playerCommand={playerCommand}
            />
          )}

          {/* Smooth compositor-only tab transition container (kept outside VideoPlayer so PiP never remounts) */}
          <div key={activeTab} className="ft-view-enter">
          {/* Home / Feeds Dashboard */}
          {activeTab === 'dashboard' && (
            <DashboardView
              videos={videos.filter(
                (v) => v && !recommendationEngine.isVideoHidden(v.id) && !recommendationEngine.isChannelBlocked(v.channelId, v.channelTitle)
              )}
              onSelectVideo={handleSelectVideo}
              onToggleFavorite={handleToggleFavorite}
              onToggleWatchLater={handleToggleWatchLater}
              onAddToQueue={handleAddToQueue}
              onOpenPlaylistPicker={(v) => setPlaylistPickerVideo(v)}
              hideViews={freeTubePrefs.hideViews}
              searchFilter={searchQuery}
              onSelectCategory={handleSelectCategory}
              isLoading={isLoadingVideos}
              onClearSearch={handleClearSearch}
              isSearchActive={isSearchActive}
              watchLaterVideos={activeWatchLaterVideos}
              onOpenWatchLaterCarousel={() => setActiveTab('watchLater')}
              onOpenExplore={() => setActiveTab('trending')}
              onOpenChannel={handleOpenChannel}
              onRefresh={handleRefreshFeed}
              isRefreshing={isRefreshingFeed}
              onNotInterested={handleNotInterested}
              onUndoNotInterested={handleUndoNotInterested}
              onOpenNotInterestedReason={handleOpenNotInterestedReason}
              onShowMoreLikeThis={handleOpenShowMore}
              onBlockChannel={handleBlockChannel}
              onUndoBlockChannel={handleUndoBlockChannel}
              seriesRadarItems={seriesRadarItems}
              onDismissSeriesRadar={handleDismissSeriesRadar}
              personalizedTopics={personalizedTopics}
              onSelectPersonalizedTopic={handleSelectPersonalizedTopic}
              theme={theme}
              gridDensity={freeTubePrefs.gridDensity || '4-col'}
              onToggleGridDensity={() =>
                handleUpdatePreferences({
                  gridDensity: (freeTubePrefs.gridDensity || '4-col') === '4-col' ? '3-col' : '4-col',
                })
              }
            />
          )}

          {/* Dedicated Full Search View */}
          {activeTab === 'search' && (
            <SearchView
              query={searchQuery}
              videos={videos}
              channels={searchChannels}
              isLoading={isLoadingVideos}
              onSelectVideo={handleSelectVideo}
              onOpenChannel={handleOpenChannel}
              onSearchChange={setSearchQuery}
              onSearchSubmit={(q) => handleExecuteSearch(q)}
              onOpenFilters={() => setIsSearchFilterModalOpen(true)}
              hasActiveFilters={hasActiveFilters}
              onBack={() => {
                setActiveTab(prevTab && prevTab !== 'search' ? prevTab : 'dashboard');
              }}
              theme={theme}
            />
          )}

          {/* Profile View */}
          {activeTab === 'profile' && (
            <ProfileView
              historyVideos={activeHistoryVideos}
              likedVideos={activeLikedVideos}
              watchLaterVideos={activeWatchLaterVideos}
              playlists={playlists}
              unreadCount={unreadCount}
              subscribedChannels={activeChannels.filter((c) => c.isSubscribed)}
              recentSubscriptionVideos={subscriptionVideos.slice(0, 8)}
              theme={theme}
              onSelectVideo={handleSelectVideo}
              onNavigateTab={(tab) => {
                if (tab === 'playlists') setSelectedPlaylistId(null);
                setActiveTab(tab);
              }}
              onSelectPlaylist={(plId) => {
                setSelectedPlaylistId(plId);
                setActiveTab('playlists');
              }}
              onDeletePlaylist={handleDeletePlaylist}
              onOpenSearch={() => {
                setActiveTab('dashboard');
                const input = document.getElementById('freetube-search-input') as HTMLInputElement;
                input?.focus();
              }}
              onOpenWatchLaterCarousel={() => setActiveTab('watchLater')}
              onRemoveFromHistory={handleRemoveFromHistory}
              onRemoveFromWatchLater={handleToggleWatchLater}
              onSaveToWatchLater={(v) => handleToggleWatchLater(v.id)}
              onOpenPlaylistPicker={(v) => setPlaylistPickerVideo(v)}
              isIncognito={isIncognito}
              onToggleIncognito={handleToggleIncognito}
              authUser={authUser}
              isAuthLoading={isAuthLoading}
              authError={authError}
              onSignIn={handleSignInWithGoogle}
              onSignOut={handleSignOut}
            />
          )}

          {/* Watch Later Carousel View */}
          {activeTab === 'watchLater' && (
            <div className="space-y-4 max-w-5xl mx-auto">
              <div className="flex items-center justify-between px-2">
                <button
                  onClick={() => setActiveTab('profile')}
                  className={`flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full border active:scale-95 transition-all ${
                    theme === 'light'
                      ? 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      : 'text-slate-300 hover:text-white bg-white/[0.06] hover:bg-white/[0.1] border-white/[0.08]'
                  }`}
                >
                  <ArrowLeft size={14} />
                  <span>Back to Profile</span>
                </button>
                <div className="flex items-center gap-1.5 text-xs text-red-500 font-semibold">
                  <Clock size={14} />
                  <span>{activeWatchLaterVideos.length} saved</span>
                </div>
              </div>

              <WatchLaterCarousel
                videos={activeWatchLaterVideos}
                onSelectVideo={handleSelectVideo}
                onRemoveFromWatchLater={handleToggleWatchLater}
              />
            </div>
          )}

          {/* Subscriptions View */}
          {activeTab === 'subscriptions' && (
            <SubscriptionsView
              videos={subscriptionVideos}
              channels={activeChannels}
              isLoading={isLoadingSubscriptions}
              onSelectVideo={handleSelectVideo}
              onSelectChannel={(ch) => handleOpenChannel(ch.id, ch.name, ch.avatar)}
              onToggleSubscribe={handleToggleSubscribe}
              onUpdateChannelNotification={handleUpdateChannelNotification}
              onUpdateChannelGroup={handleUpdateChannelGroup}
              onUpdateChannelFeedTypes={handleUpdateChannelFeedTypes}
              availableGroups={freeTubePrefs.subscriptionGroups}
              onCreateGroup={handleCreateCollection}
              onRefreshSubscriptions={loadSubsFeed}
              onExploreVideos={() => setActiveTab('dashboard')}
              onOpenImportExport={() => setIsImportExportOpen(true)}
              onAddToQueue={handleAddToQueue}
              onToggleWatchLater={handleToggleWatchLater}
              watchLaterIds={activeWatchLaterVideos.map((v) => v.id)}
              theme={theme}
            />
          )}

          {/* Playlists View */}
          {activeTab === 'playlists' && (
            <PlaylistsView
              playlists={playlists}
              videos={allCatalogVideos}
              initialPlaylistId={selectedPlaylistId}
              onSelectVideo={handleSelectVideo}
              onCreatePlaylist={handleCreatePlaylist}
              onDeletePlaylist={handleDeletePlaylist}
              onRemoveVideoFromPlaylist={handleRemoveVideoFromPlaylist}
              theme={theme}
            />
          )}

          {/* History View */}
          {activeTab === 'history' && (
            <HistoryView
              historyVideos={activeHistoryVideos}
              onSelectVideo={handleSelectVideo}
              onRemoveFromHistory={handleRemoveFromHistory}
              onClearHistory={handleClearHistory}
              onToggleFavorite={handleToggleFavorite}
              onSaveToWatchLater={(v) => handleToggleWatchLater(v.id)}
              onOpenPlaylistPicker={(v) => setPlaylistPickerVideo(v)}
              hideViews={freeTubePrefs.hideViews}
              theme={theme}
            />
          )}

          {/* Channels View */}
          {activeTab === 'channels' && (
            <ChannelsView
              channels={activeChannels}
              onToggleSubscribe={handleToggleSubscribe}
              onSelectChannel={(ch) => handleOpenChannel(ch.id, ch.name, ch.avatar)}
            />
          )}

          {/* Channel Detail View */}
          {activeTab === 'channel' && selectedChannel && (() => {
            const matchedChannel = activeChannels.find(
              (c) => c.id === selectedChannel.id || c.name === selectedChannel.title
            );
            return (
              <ChannelDetailView
                channelId={selectedChannel.id}
                channelTitle={selectedChannel.title}
                channelAvatar={selectedChannel.avatar}
                onBack={() => {
                  setActiveTab(prevTab && prevTab !== 'channel' ? prevTab : 'dashboard');
                }}
                onSelectVideo={handleSelectVideo}
                isSubscribed={matchedChannel?.isSubscribed || false}
                onToggleSubscribe={handleToggleSubscribe}
                notificationLevel={matchedChannel?.notificationLevel || 'all'}
                onUpdateChannelNotification={handleUpdateChannelNotification}
                channelGroup={matchedChannel?.group || ''}
                availableGroups={freeTubePrefs.subscriptionGroups}
                onUpdateChannelGroup={handleUpdateChannelGroup}
                onCreateGroup={handleCreateCollection}
                feedTypes={matchedChannel?.feedTypes}
                onUpdateChannelFeedTypes={handleUpdateChannelFeedTypes}
                hideViews={freeTubePrefs.hideViews}
                theme={theme}
              />
            );
          })()}

          {/* Explore / Trending Hub */}
          {activeTab === 'trending' && (
            <TrendingView
              videos={videos}
              onSelectVideo={handleSelectVideo}
              onToggleWatchLater={handleToggleWatchLater}
              onToggleFavorite={handleToggleFavorite}
              onOpenChannel={handleOpenChannel}
              onNotInterested={handleNotInterested}
              onShowMoreLikeThis={handleOpenShowMore}
              onOpenNotInterestedReason={handleOpenNotInterestedReason}
              onBlockChannel={handleBlockChannel}
              theme={theme}
            />
          )}

          {/* Settings View */}
          {activeTab === 'settings' && (
            <SettingsView
              theme={theme}
              onSelectTheme={handleSelectTheme}
              onClearAllData={handleClearAllData}
              onResetRecommendations={handleResetRecommendations}
              onOpenDownloadApk={() => setIsDownloadApkOpen(true)}
              onOpenImportExport={() => setIsImportExportOpen(true)}
              preferences={freeTubePrefs}
              onUpdatePreferences={handleUpdatePreferences}
              authUser={authUser}
              isAuthLoading={isAuthLoading}
              onSignIn={handleSignInWithGoogle}
              onSignOut={handleSignOut}
              historyVideos={historyVideos}
              watchDurationLog={watchDurationLog}
              breakReminderMinutes={breakReminderMinutes}
              onSetBreakReminder={handleSetBreakReminder}
              bedtimeReminderEnabled={bedtimeReminderEnabled}
              onToggleBedtimeReminder={handleToggleBedtimeReminder}
              isIncognito={isIncognito}
              onToggleIncognito={handleToggleIncognito}
              hasIncognitoVaultData={hasIncognitoVaultData}
              onEraseIncognitoVault={handleEraseIncognitoVault}
              introEnabled={introEnabled}
              onToggleIntroEnabled={handleToggleIntroEnabled}
              onPreviewIntro={handlePreviewIntro}
            />
          )}

          {/* About View */}
          {activeTab === 'about' && (
            <AboutView
              onOpenDownloadApk={() => setIsDownloadApkOpen(true)}
              onOpenImportExport={() => setIsImportExportOpen(true)}
              theme={theme}
            />
          )}
          </div>
        </main>
      </div>

      {/* Bottom Navigation for Mobile Devices */}
      {activeTab !== 'watch' && (
        <BottomNav
          activeTab={activeTab}
          onSelectTab={(tab) => {
            if (activeVideo) {
              setIsPlayerMini(true);
            }
            setActiveTab(tab);
          }}
          unreadSubsCount={unreadCount}
          onOpenQuickAction={() => setIsQuickActionOpen(true)}
          theme={theme}
          authUser={authUser}
          isIncognito={isIncognito}
        />
      )}

      {/* Quick Settings Panel */}
      <QuickSettingsPanel
        isOpen={isQuickSettingsOpen}
        onClose={() => setIsQuickSettingsOpen(false)}
        activeVideo={activeVideo}
        isPlaying={isVideoPlaying}
        onTogglePlay={() => sendPlayerCommand('toggle')}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        volume={volume}
        onVolumeChange={setVolume}
        brightness={brightness}
        onBrightnessChange={setBrightness}
        eyeComfort={eyeComfort}
        onToggleEyeComfort={() => setEyeComfort(!eyeComfort)}
        ambientGlow={ambientGlow}
        onToggleAmbientGlow={() => setAmbientGlow(!ambientGlow)}
        sleepTimer={sleepTimer}
        sleepTimerSecondsLeft={sleepTimerSecondsLeft}
        onSetSleepTimer={handleSetSleepTimer}
        loopVideo={loopVideo}
        onToggleLoop={() => setLoopVideo(!loopVideo)}
        audioOnly={audioOnly}
        onToggleAudioOnly={() => setAudioOnly(!audioOnly)}
        sponsorBlockEnabled={freeTubePrefs.sponsorBlockEnabled}
        onToggleSponsorBlock={() =>
          handleUpdatePreferences({ sponsorBlockEnabled: !freeTubePrefs.sponsorBlockEnabled })
        }
        isIncognito={isIncognito}
        onToggleIncognito={handleToggleIncognito}
      />

      {/* Playlist Picker Modal */}
      <PlaylistPickerModal
        isOpen={!!playlistPickerVideo}
        onClose={() => setPlaylistPickerVideo(null)}
        video={playlistPickerVideo}
        playlists={playlists}
        inWatchLater={!!playlistPickerVideo && activeWatchLaterVideos.some((v) => v.id === playlistPickerVideo.id)}
        isLiked={!!playlistPickerVideo && activeLikedVideos.some((v) => v.id === playlistPickerVideo.id)}
        onToggleWatchLater={(v) => handleToggleWatchLater(v)}
        onToggleLike={(v) => handleToggleLike(v)}
        onToggleVideoInPlaylist={handleToggleVideoInPlaylist}
        onCreatePlaylist={handleCreatePlaylist}
        theme={theme}
      />

      {/* Quick Action Modal for (+) Button */}
      <QuickActionModal
        isOpen={isQuickActionOpen}
        onClose={() => setIsQuickActionOpen(false)}
        onPlayUrl={(url) => handleExecuteSearch(url)}
        onCreatePlaylist={handleCreatePlaylist}
        onOpenSubscriptions={() => setActiveTab('subscriptions')}
        onOpenImportExport={() => setIsImportExportOpen(true)}
        theme={theme}
      />

      {/* FreeTube Android APK Download Modal */}
      <DownloadApkModal
        isOpen={isDownloadApkOpen}
        onClose={() => setIsDownloadApkOpen(false)}
      />

      {/* FreeTube Video & Audio Downloader Modal */}
      <MediaDownloadModal
        isOpen={isMediaDownloadOpen}
        onClose={() => setIsMediaDownloadOpen(false)}
        video={mediaDownloadVideo || activeVideo}
        theme={theme}
      />

      {/* FreeTube Subscription Backup, Import & Export Modal */}
      <SubscriptionImportExportModal
        isOpen={isImportExportOpen}
        onClose={() => setIsImportExportOpen(false)}
        channels={activeChannels}
        onImportChannels={handleImportChannels}
      />

      {/* Real YouTube Search Filter Modal */}
      <SearchFilterModal
        isOpen={isSearchFilterModalOpen}
        onClose={() => setIsSearchFilterModalOpen(false)}
        filters={searchFilters}
        onApplyFilters={(newFilters) => {
          setSearchFilters(newFilters);
          handleExecuteSearch(searchQuery || 'Trending', newFilters);
        }}
        theme={theme}
      />
      {/* Algorithm Intelligence Feedback Sheet (Show more like this / Tell us why) */}
      <FeedFeedbackSheet
        isOpen={feedbackSheet.isOpen}
        mode={feedbackSheet.mode}
        video={feedbackSheet.video}
        theme={theme}
        onClose={() => setFeedbackSheet((prev) => ({ ...prev, isOpen: false }))}
        onApplyShowMore={handleApplyShowMore}
        onApplyNotInterestedReason={handleApplyNotInterestedReason}
        onBlockChannel={handleBlockChannel}
      />

      {/* Global Algorithm Feedback Toast */}
      {algoToast && (
        <div
          className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-[105] px-4 py-2.5 rounded-2xl text-xs font-semibold shadow-2xl backdrop-blur-2xl border ft-sheet-up ${
            theme === 'light'
              ? 'bg-white border-zinc-200 text-zinc-900 shadow-zinc-300/60'
              : 'bg-[#12151e]/95 border-white/[0.15] text-zinc-100 shadow-black'
          }`}
        >
          {algoToast}
        </div>
      )}
    </div>
  );
}
