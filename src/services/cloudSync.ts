import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AlgorithmProfileSnapshot,
  Channel,
  FreeTubePreferences,
  Playlist,
  ThemeMode,
  Video,
  WatchDurationDayLog,
} from '../types';

const ALLOWED_CATEGORIES: Video['category'][] = [
  'All',
  'Trending',
  'Comedy',
  'Movies',
  'Lifestyle',
  'Music',
  'News',
  'Tech',
  'Gaming',
];

export function toSafeDocId(rawId: string): string {
  const cleaned = String(rawId || 'item')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return cleaned.length > 0 ? cleaned : 'item';
}

function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val : fallback;
  return str.slice(0, maxLen);
}

function clampNum(val: unknown, min: number, max?: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : min;
  const floored = Math.max(min, n);
  return typeof max === 'number' ? Math.min(max, floored) : floored;
}

function clampCategory(cat: unknown): Video['category'] {
  if (typeof cat === 'string' && ALLOWED_CATEGORIES.includes(cat as Video['category'])) {
    return cat as Video['category'];
  }
  return 'All';
}

function sanitizeVideoBase(uid: string, video: Video, safeId: string) {
  return {
    ownerId: uid,
    videoId: safeId,
    title: clampStr(video.title, 300, 'Untitled Video'),
    channelId: clampStr(video.channelId, 128, 'unknown'),
    channelTitle: clampStr(video.channelTitle, 200, 'YouTube Creator'),
    channelAvatar: clampStr(video.channelAvatar, 512, ''),
    subscriberCount: clampStr(video.subscriberCount, 64, ''),
    duration: clampStr(video.duration, 32, '0:00'),
    durationSeconds: clampNum(video.durationSeconds, 0, 864000),
    views: clampNum(video.views, 0),
    likes: clampNum(video.likes, 0),
    publishedAt: clampStr(video.publishedAt, 64, ''),
    thumbnail: clampStr(video.thumbnail, 512, ''),
    videoUrl: clampStr(video.videoUrl, 512, `https://www.youtube.com/watch?v=${safeId}`),
    description: clampStr(video.description, 2000, ''),
    category: clampCategory(video.category),
  };
}

function docToVideo(data: Record<string, any>): Video {
  return {
    id: String(data.videoId || ''),
    title: String(data.title || 'Untitled Video'),
    channelId: String(data.channelId || ''),
    channelTitle: String(data.channelTitle || 'YouTube Creator'),
    channelAvatar: String(data.channelAvatar || ''),
    subscriberCount: String(data.subscriberCount || ''),
    duration: String(data.duration || '0:00'),
    durationSeconds: Number(data.durationSeconds || 0),
    views: Number(data.views || 0),
    likes: Number(data.likes || 0),
    publishedAt: String(data.publishedAt || ''),
    thumbnail: String(data.thumbnail || ''),
    videoUrl: String(data.videoUrl || ''),
    description: String(data.description || ''),
    category: clampCategory(data.category),
    watchedProgress: typeof data.watchedProgress === 'number' ? data.watchedProgress : undefined,
    watchedAt: typeof data.watchedAt === 'number' ? data.watchedAt : undefined,
  };
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const displayName = clampStr(user.displayName, 120, 'FreeTube User');
  const photoURL = clampStr(user.photoURL, 512, '');

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        displayName,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface CloudPreferencesPayload {
  theme: ThemeMode;
  preferences: FreeTubePreferences;
  breakReminderMinutes: number | null;
  bedtimeReminderEnabled: boolean;
}

export async function saveCloudPreferences(uid: string, payload: CloudPreferencesPayload): Promise<void> {
  const path = `users/${uid}/preferences/settings`;
  const ref = doc(db, 'users', uid, 'preferences', 'settings');

  const safeGroups = Array.isArray(payload.preferences.subscriptionGroups)
    ? payload.preferences.subscriptionGroups
        .filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
        .map((g) => g.slice(0, 64))
        .slice(0, 30)
    : ['All', 'Favorites', 'Tech', 'Comedy', 'Music', 'News'];

  const mutableFields = {
    theme: (['dark', 'light', 'oled'].includes(payload.theme) ? payload.theme : 'dark') as ThemeMode,
    defaultQuality: (['1080p', '720p', '480p', 'Auto'].includes(payload.preferences.defaultQuality)
      ? payload.preferences.defaultQuality
      : '1080p') as FreeTubePreferences['defaultQuality'],
    autoPlayNext: Boolean(payload.preferences.autoPlayNext ?? true),
    sponsorBlockEnabled: Boolean(payload.preferences.sponsorBlockEnabled ?? true),
    sponsorCategories: {
      sponsor: Boolean(payload.preferences.sponsorCategories?.sponsor ?? true),
      intro: Boolean(payload.preferences.sponsorCategories?.intro ?? true),
      outro: Boolean(payload.preferences.sponsorCategories?.outro ?? true),
      selfpromo: Boolean(payload.preferences.sponsorCategories?.selfpromo ?? true),
      interaction: Boolean(payload.preferences.sponsorCategories?.interaction ?? false),
    },
    streamEngine: (['youtube', 'invidious', 'piped'].includes(payload.preferences.streamEngine)
      ? payload.preferences.streamEngine
      : 'youtube') as FreeTubePreferences['streamEngine'],
    invidiousInstance: clampStr(payload.preferences.invidiousInstance, 200, 'https://inv.nadeko.net'),
    pipedInstance: clampStr(payload.preferences.pipedInstance, 200, 'https://piped.video'),
    hideComments: Boolean(payload.preferences.hideComments),
    hideRelated: Boolean(payload.preferences.hideRelated),
    hideDislikes: Boolean(payload.preferences.hideDislikes),
    hideViews: Boolean(payload.preferences.hideViews),
    saveHistory: Boolean(payload.preferences.saveHistory ?? true),
    syncYouTubeHistory: Boolean(payload.preferences.syncYouTubeHistory ?? true),
    subscriptionGroups: safeGroups,
    breakReminderMinutes: clampNum(payload.breakReminderMinutes ?? 0, 0, 240),
    bedtimeReminderEnabled: Boolean(payload.bedtimeReminderEnabled),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existingData = snap.data();
      const updatePayload: Record<string, unknown> = {
        ...mutableFields,
        updatedAt: serverTimestamp(),
      };
      if (existingData && 'algorithmStorageMode' in existingData) {
        updatePayload.algorithmStorageMode = deleteField();
      }
      await updateDoc(ref, updatePayload);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...mutableFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertHistoryEntry(
  uid: string,
  video: Video,
  watchedProgress: number,
  watchedAt: number
): Promise<void> {
  const safeId = toSafeDocId(video.id);
  const path = `users/${uid}/history/${safeId}`;
  const ref = doc(db, 'users', uid, 'history', safeId);
  const base = sanitizeVideoBase(uid, video, safeId);
  const safeProgress = clampNum(watchedProgress, 0, 100);
  const safeWatchedAt = clampNum(watchedAt, 0);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const { ownerId: _o, videoId: _v, ...mutableMeta } = base;
      await updateDoc(ref, {
        ...mutableMeta,
        watchedProgress: safeProgress,
        watchedAt: safeWatchedAt,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...base,
        watchedProgress: safeProgress,
        watchedAt: safeWatchedAt,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateHistoryProgressOnly(
  uid: string,
  videoId: string,
  watchedProgress: number,
  watchedAt: number
): Promise<void> {
  const safeId = toSafeDocId(videoId);
  const path = `users/${uid}/history/${safeId}`;
  const ref = doc(db, 'users', uid, 'history', safeId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    await updateDoc(ref, {
      watchedProgress: clampNum(watchedProgress, 0, 100),
      watchedAt: clampNum(watchedAt, 0),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeHistoryEntry(uid: string, videoId: string): Promise<void> {
  const safeId = toSafeDocId(videoId);
  const path = `users/${uid}/history/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'history', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertSavedVideo(
  uid: string,
  colName: 'liked' | 'watchLater' | 'savedVideos',
  video: Video
): Promise<void> {
  const safeId = toSafeDocId(video.id);
  const path = `users/${uid}/${colName}/${safeId}`;
  const ref = doc(db, 'users', uid, colName, safeId);
  const base = sanitizeVideoBase(uid, video, safeId);
  const savedAt = Date.now();

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const { ownerId: _o, videoId: _v, ...mutableMeta } = base;
      await updateDoc(ref, {
        ...mutableMeta,
        savedAt,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...base,
        savedAt,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeSavedVideo(
  uid: string,
  colName: 'liked' | 'watchLater' | 'savedVideos',
  videoId: string
): Promise<void> {
  const safeId = toSafeDocId(videoId);
  const path = `users/${uid}/${colName}/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, colName, safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertPlaylist(uid: string, playlist: Playlist): Promise<void> {
  const safeId = toSafeDocId(playlist.id);
  const path = `users/${uid}/playlists/${safeId}`;
  const ref = doc(db, 'users', uid, 'playlists', safeId);
  const safeVideoIds = Array.isArray(playlist.videoIds)
    ? Array.from(new Set(playlist.videoIds.filter((id): id is string => typeof id === 'string' && id.length > 0)))
        .map((id) => toSafeDocId(id))
        .slice(0, 200)
    : [];
  const isSystem = safeId === 'favorites' || safeId === 'watch-later';

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        videoIds: safeVideoIds,
        videoCount: safeVideoIds.length,
        thumbnail: clampStr(playlist.thumbnail, 512, ''),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        playlistId: safeId,
        title: clampStr(playlist.title, 150, 'Playlist') || 'Playlist',
        thumbnail: clampStr(playlist.thumbnail, 512, ''),
        videoIds: safeVideoIds,
        videoCount: safeVideoIds.length,
        isSystem,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudPlaylist(uid: string, playlistId: string): Promise<void> {
  const safeId = toSafeDocId(playlistId);
  if (safeId === 'favorites' || safeId === 'watch-later') return;
  const path = `users/${uid}/playlists/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'playlists', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertSubscription(uid: string, channel: Channel): Promise<void> {
  const safeDocId = toSafeDocId(channel.id);
  const path = `users/${uid}/subscriptions/${safeDocId}`;
  const ref = doc(db, 'users', uid, 'subscriptions', safeDocId);
  const notificationLevel: 'all' | 'personalized' | 'none' =
    channel.notificationLevel === 'personalized' || channel.notificationLevel === 'none'
      ? channel.notificationLevel
      : 'all';

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        name: clampStr(channel.name, 200, 'Channel') || 'Channel',
        avatar: clampStr(channel.avatar, 512, ''),
        subscriberCount: clampStr(channel.subscriberCount, 64, ''),
        videoCount: clampNum(channel.videoCount, 0),
        verified: Boolean(channel.verified),
        notificationLevel,
        group: clampStr(channel.group, 64, ''),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        channelId: clampStr(channel.id, 128, safeDocId) || safeDocId,
        name: clampStr(channel.name, 200, 'Channel') || 'Channel',
        avatar: clampStr(channel.avatar, 512, ''),
        subscriberCount: clampStr(channel.subscriberCount, 64, ''),
        videoCount: clampNum(channel.videoCount, 0),
        verified: Boolean(channel.verified),
        notificationLevel,
        group: clampStr(channel.group, 64, ''),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeSubscription(uid: string, channelId: string): Promise<void> {
  const safeDocId = toSafeDocId(channelId);
  const path = `users/${uid}/subscriptions/${safeDocId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'subscriptions', safeDocId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertWatchDurationDay(uid: string, dayLog: WatchDurationDayLog): Promise<void> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dayLog.date)) return;
  const path = `users/${uid}/watchDuration/${dayLog.date}`;
  const ref = doc(db, 'users', uid, 'watchDuration', dayLog.date);
  const minutes = clampNum(Math.round(dayLog.minutes * 10) / 10, 0, 1440);
  const videosCount = clampNum(Math.round(dayLog.videosCount), 0, 1000);
  const topCategory = clampStr(dayLog.topCategory, 64, 'All');

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        minutes,
        videosCount,
        topCategory,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        date: dayLog.date,
        minutes,
        videosCount,
        topCategory,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function deleteAllInUserSubcollection(uid: string, subCol: string, skipSystemPlaylists = false) {
  const colPath = `users/${uid}/${subCol}`;
  try {
    const q = query(collection(db, 'users', uid, subCol), where('ownerId', '==', uid));
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      if (skipSystemPlaylists && d.data().isSystem === true) {
        await updateDoc(d.ref, {
          videoIds: [],
          videoCount: 0,
          thumbnail: '',
          updatedAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(d.ref);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, colPath);
  }
}

export async function clearCloudHistoryAndAnalytics(uid: string): Promise<void> {
  await Promise.all([
    deleteAllInUserSubcollection(uid, 'history'),
    deleteAllInUserSubcollection(uid, 'watchDuration'),
  ]);
}

export async function saveCloudAlgorithmProfile(
  uid: string,
  snapshot: AlgorithmProfileSnapshot
): Promise<void> {
  const path = `users/${uid}/algorithm/profile`;
  const ref = doc(db, 'users', uid, 'algorithm', 'profile');

  const safeSeries = Array.isArray(snapshot.seriesTracker) ? snapshot.seriesTracker.slice(0, 20) : [];
  const safeSnapshot: AlgorithmProfileSnapshot = {
    version: clampNum(snapshot.version || 3, 1, 10),
    affinities: {
      categories: snapshot.affinities?.categories || {},
      creators: snapshot.affinities?.creators || {},
      keywords: snapshot.affinities?.keywords || {},
      lastUpdatedAt: clampNum(snapshot.affinities?.lastUpdatedAt || Date.now(), 0),
    },
    durationPrefs: {
      short: clampNum(snapshot.durationPrefs?.short || 0, 0, 100),
      medium: clampNum(snapshot.durationPrefs?.medium || 0, 0, 100),
      long: clampNum(snapshot.durationPrefs?.long || 0, 0, 100),
    },
    explicitBoosts: Array.isArray(snapshot.explicitBoosts) ? snapshot.explicitBoosts.slice(0, 24) : [],
    seriesTracker: safeSeries,
    hiddenVideoIds: Array.isArray(snapshot.hiddenVideoIds) ? snapshot.hiddenVideoIds.slice(0, 150) : [],
    blockedChannels: Array.isArray(snapshot.blockedChannels) ? snapshot.blockedChannels.slice(0, 80) : [],
    recentSearches: Array.isArray(snapshot.recentSearches) ? snapshot.recentSearches.slice(0, 15) : [],
  };

  let profileJson = JSON.stringify(safeSnapshot);
  if (profileJson.length > 98000) {
    // Hard defensive truncation so payload always stays strictly inside Firestore rules bound (100000)
    const compact: AlgorithmProfileSnapshot = {
      ...safeSnapshot,
      hiddenVideoIds: safeSnapshot.hiddenVideoIds.slice(0, 80),
      blockedChannels: safeSnapshot.blockedChannels.slice(0, 40),
      seriesTracker: safeSnapshot.seriesTracker.slice(0, 10),
      explicitBoosts: safeSnapshot.explicitBoosts.slice(0, 12),
    };
    profileJson = JSON.stringify(compact).slice(0, 98000);
  }
  if (profileJson.length < 2) profileJson = '{}';

  const storageVersion = clampNum(safeSnapshot.version, 1, 10);
  const seriesCount = clampNum(safeSeries.length, 0, 20);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        storageVersion,
        profileJson,
        seriesCount,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        storageVersion,
        profileJson,
        seriesCount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudAlgorithmProfile(uid: string): Promise<void> {
  const path = `users/${uid}/algorithm/profile`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'algorithm', 'profile'));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToAlgorithmProfile(
  uid: string,
  onProfile: (snapshot: AlgorithmProfileSnapshot | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/algorithm/profile`;
  return onSnapshot(
    doc(db, 'users', uid, 'algorithm', 'profile'),
    (snap) => {
      if (!snap.exists()) {
        onProfile(null);
        return;
      }
      const data = snap.data();
      if (typeof data.profileJson === 'string') {
        try {
          const parsed = JSON.parse(data.profileJson) as AlgorithmProfileSnapshot;
          onProfile(parsed);
        } catch {
          onProfile(null);
        }
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function clearAllCloudUserData(uid: string): Promise<void> {
  await Promise.all([
    deleteAllInUserSubcollection(uid, 'history'),
    deleteAllInUserSubcollection(uid, 'liked'),
    deleteAllInUserSubcollection(uid, 'watchLater'),
    deleteAllInUserSubcollection(uid, 'savedVideos'),
    deleteAllInUserSubcollection(uid, 'playlists', true),
    deleteAllInUserSubcollection(uid, 'subscriptions'),
    deleteAllInUserSubcollection(uid, 'watchDuration'),
    deleteCloudAlgorithmProfile(uid).catch(() => {}),
  ]);
}

export interface CloudSyncCallbacks {
  onHistory: (videos: Video[]) => void;
  onLiked: (videos: Video[]) => void;
  onWatchLater: (videos: Video[]) => void;
  onSavedVideos: (videos: Video[]) => void;
  onPlaylists: (playlists: Playlist[]) => void;
  onSubscriptions: (channels: Channel[]) => void;
  onWatchDuration: (log: Record<string, WatchDurationDayLog>) => void;
  onPreferences: (data: {
    theme?: ThemeMode;
    preferences?: Partial<FreeTubePreferences>;
    breakReminderMinutes?: number | null;
    bedtimeReminderEnabled?: boolean;
  }) => void;
  onError?: (err: Error) => void;
}

export function subscribeToUserCloudData(uid: string, callbacks: CloudSyncCallbacks): Unsubscribe {
  const unsubs: Unsubscribe[] = [];

  const handleErr = (op: OperationType, path: string) => (error: unknown) => {
    try {
      handleFirestoreError(error, op, path);
    } catch (wrapped) {
      callbacks.onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
    }
  };

  // 1. History
  const historyPath = `users/${uid}/history`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'history'), where('ownerId', '==', uid)),
      (snap) => {
        const items = snap.docs
          .map((d) => docToVideo(d.data()))
          .sort((a, b) => (b.watchedAt || 0) - (a.watchedAt || 0));
        callbacks.onHistory(items);
      },
      handleErr(OperationType.LIST, historyPath)
    )
  );

  // 2. Liked videos
  const likedPath = `users/${uid}/liked`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'liked'), where('ownerId', '==', uid)),
      (snap) => {
        const items = snap.docs
          .map((d) => ({
            video: { ...docToVideo(d.data()), isFavorite: true },
            savedAt: Number(d.data().savedAt || 0),
          }))
          .sort((a, b) => b.savedAt - a.savedAt)
          .map((x) => x.video);
        callbacks.onLiked(items);
      },
      handleErr(OperationType.LIST, likedPath)
    )
  );

  // 3. Watch Later
  const wlPath = `users/${uid}/watchLater`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'watchLater'), where('ownerId', '==', uid)),
      (snap) => {
        const items = snap.docs
          .map((d) => ({
            video: { ...docToVideo(d.data()), inWatchLater: true },
            savedAt: Number(d.data().savedAt || 0),
          }))
          .sort((a, b) => b.savedAt - a.savedAt)
          .map((x) => x.video);
        callbacks.onWatchLater(items);
      },
      handleErr(OperationType.LIST, wlPath)
    )
  );

  // 4. Saved videos catalog (for resolving custom playlists across devices)
  const savedVideosPath = `users/${uid}/savedVideos`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'savedVideos'), where('ownerId', '==', uid)),
      (snap) => {
        callbacks.onSavedVideos(snap.docs.map((d) => docToVideo(d.data())));
      },
      handleErr(OperationType.LIST, savedVideosPath)
    )
  );

  // 5. Playlists
  const playlistsPath = `users/${uid}/playlists`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'playlists'), where('ownerId', '==', uid)),
      (snap) => {
        const items: Playlist[] = snap.docs.map((d) => {
          const data = d.data();
          const videoIds = Array.isArray(data.videoIds) ? data.videoIds.map(String) : [];
          return {
            id: String(data.playlistId || d.id),
            title: String(data.title || 'Playlist'),
            videoCount: videoIds.length,
            thumbnail: String(data.thumbnail || ''),
            updatedAt: 'Synced with cloud',
            isSystem: Boolean(data.isSystem),
            videoIds,
          };
        });
        callbacks.onPlaylists(items);
      },
      handleErr(OperationType.LIST, playlistsPath)
    )
  );

  // 6. Subscriptions
  const subsPath = `users/${uid}/subscriptions`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'subscriptions'), where('ownerId', '==', uid)),
      (snap) => {
        const items: Channel[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.channelId || d.id),
            name: String(data.name || 'Channel'),
            avatar: String(data.avatar || ''),
            subscriberCount: String(data.subscriberCount || ''),
            videoCount: Number(data.videoCount || 0),
            isSubscribed: true,
            verified: Boolean(data.verified),
            hasUnread: false,
            notificationLevel: (data.notificationLevel || 'all') as 'all' | 'personalized' | 'none',
            group: data.group ? String(data.group) : undefined,
          };
        });
        callbacks.onSubscriptions(items);
      },
      handleErr(OperationType.LIST, subsPath)
    )
  );

  // 7. Watch Duration Analytics
  const durationPath = `users/${uid}/watchDuration`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'watchDuration'), where('ownerId', '==', uid)),
      (snap) => {
        const log: Record<string, WatchDurationDayLog> = {};
        snap.docs.forEach((d) => {
          const data = d.data();
          const date = String(data.date || d.id);
          log[date] = {
            date,
            minutes: Number(data.minutes || 0),
            videosCount: Number(data.videosCount || 0),
            topCategory: data.topCategory ? String(data.topCategory) : undefined,
          };
        });
        callbacks.onWatchDuration(log);
      },
      handleErr(OperationType.LIST, durationPath)
    )
  );

  // 8. Preferences singleton
  const prefsPath = `users/${uid}/preferences/settings`;
  unsubs.push(
    onSnapshot(
      doc(db, 'users', uid, 'preferences', 'settings'),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        callbacks.onPreferences({
          theme: data.theme as ThemeMode,
          breakReminderMinutes: typeof data.breakReminderMinutes === 'number' && data.breakReminderMinutes > 0
            ? data.breakReminderMinutes
            : null,
          bedtimeReminderEnabled: Boolean(data.bedtimeReminderEnabled),
          preferences: {
            defaultQuality: data.defaultQuality,
            autoPlayNext: Boolean(data.autoPlayNext),
            sponsorBlockEnabled: Boolean(data.sponsorBlockEnabled),
            sponsorCategories: data.sponsorCategories,
            streamEngine: data.streamEngine,
            invidiousInstance: data.invidiousInstance,
            pipedInstance: data.pipedInstance,
            hideComments: Boolean(data.hideComments),
            hideRelated: Boolean(data.hideRelated),
            hideDislikes: Boolean(data.hideDislikes),
            hideViews: Boolean(data.hideViews),
            saveHistory: Boolean(data.saveHistory),
            syncYouTubeHistory: Boolean(data.syncYouTubeHistory),
            subscriptionGroups: Array.isArray(data.subscriptionGroups) ? data.subscriptionGroups : undefined,
          },
        });
      },
      handleErr(OperationType.GET, prefsPath)
    )
  );

  return () => {
    unsubs.forEach((u) => u());
  };
}
