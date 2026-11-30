import {
  AlgorithmProfileSnapshot,
  ExplicitBoostItem,
  NotInterestedReason,
  TrackedSeries,
  Video,
  VideoSignalChip,
} from '../types';

interface Affinities {
  categories: Record<string, number>;
  creators: Record<string, number>;
  keywords: Record<string, number>;
  lastUpdatedAt: number;
}

interface DurationPrefs {
  short: number; // < 4 min
  medium: number; // 4 - 20 min
  long: number; // > 20 min
}

export interface ParsedSeriesMatch {
  seriesKey: string;
  seriesTitle: string;
  episode: number;
  season: number;
  pattern: TrackedSeries['pattern'];
}

const STORAGE_KEY_SNAPSHOT = 'freetube_algo_profile_v3';
const STORAGE_KEY_AFFINITIES_LEGACY = 'freetube_affinities_v2';
const STORAGE_KEY_HIDDEN_LEGACY = 'freetube_hidden_videos_v1';
const STORAGE_KEY_BLOCKED_LEGACY = 'freetube_blocked_channels_v1';
const STORAGE_KEY_SEARCHES_LEGACY = 'freetube_searches_v1';

const HALF_LIFE_MS = 7 * 24 * 60 * 60 * 1000; // 7-day natural taste decay
const MAX_HIDDEN_VIDEOS = 150;
const MAX_BLOCKED_CHANNELS = 80;
const MAX_RECENT_SEARCHES = 15;
const MAX_TRACKED_SERIES = 20;
const MAX_EXPLICIT_BOOSTS = 24;
const MAX_AFFINITY_KEYS = 80;

const STOP_WORDS = new Set([
  'with', 'from', 'this', 'that', 'have', 'what', 'your', 'video', 'full',
  'official', 'episode', 'part', 'the', 'and', 'for', 'are', 'you', 'how',
  'why', 'new', 'best', 'top', 'live', 'watch', 'hd', '4k', '1080p', '2024',
  '2025', '2026', 'into', 'over', 'about', 'after', 'before', 'just', 'more',
  'when', 'they', 'them', 'their', 'will', 'been', 'were', 'here', 'there',
  'really', 'actually', 'every', 'most', 'only', 'made', 'make', 'makes',
  'things', 'thing', 'ever', 'never', 'must', 'like', 'know', 'want', 'need',
  'season', 'chapter', 'day', 'vol', 'volume', 'clip', 'shorts', 'trailer',
]);

const ROMAN_MAP: Record<string, number> = {
  i: 1,
  ii: 2,
  iii: 3,
  iv: 4,
  v: 5,
  vi: 6,
  vii: 7,
  viii: 8,
  ix: 9,
  x: 10,
};

function cleanSeriesName(raw: string): string {
  if (!raw) return 'Series';
  return (
    raw
      .replace(
        /\b(Full Episode|Full Ep|Full Movie|Official Video|Official|Video|HD|4K|1080p|720p|Hindi|English|Dubbed|Subbed|Sony SAB|SET India|Colors TV|Zee TV|Star Plus|Disney|Netflix)\b/gi,
        ''
      )
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/[-–—|:•·]+$/g, '')
      .replace(/^[-–—|:•·]+/g, '')
      .replace(/\s+/g, ' ')
      .trim() || raw.trim()
  );
}

function normalizeSeriesKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

export function parseSeriesInfo(title: string): ParsedSeriesMatch | null {
  if (!title) return null;
  const clean = title
    .replace(/\[[^\]]*(?:4k|hd|1080p|full|hindi|eng|sub|dub)[^\]]*\]/gi, '')
    .replace(/\([^)]*(?:4k|hd|1080p|official)[^)]*\)/gi, '')
    .trim();

  // 1. Season & Episode: S01E05, Season 2 Episode 4, Season 2 Ep 4
  const sEpMatch = clean.match(/s(?:eason)?\s*([0-9]{1,2})\s*[-_|\s.,]*e(?:p(?:isode)?)?\.?\s*([0-9]{1,4})\b/i);
  if (sEpMatch) {
    const season = parseInt(sEpMatch[1], 10);
    const episode = parseInt(sEpMatch[2], 10);
    let rawSeries = clean.split(sEpMatch[0])[0].replace(/[-–—|:]+$/, '').trim();
    if (!rawSeries || rawSeries.length < 2) rawSeries = clean.replace(sEpMatch[0], '').trim();
    const seriesTitle = cleanSeriesName(rawSeries);
    const seriesKey = normalizeSeriesKey(seriesTitle);
    if (seriesKey.length >= 2) {
      return { seriesKey, seriesTitle, episode, season, pattern: 'season_episode' };
    }
  }

  // 2. Part N / Pt. N / Part II (numeric or Roman)
  const partMatch = clean.match(/\b(?:part|pt\.?)\s*[:\-_#]?\s*([0-9]{1,3}|x|ix|viii|vii|vi|v|iv|iii|ii|i)\b/i);
  if (partMatch) {
    const rawVal = partMatch[1].toLowerCase();
    const episode = /^\d+$/.test(rawVal) ? parseInt(rawVal, 10) : ROMAN_MAP[rawVal] || 0;
    if (episode > 0 && episode < 500) {
      let rawSeries = clean.split(partMatch[0])[0].replace(/[-–—|:]+$/, '').trim();
      if (!rawSeries || rawSeries.length < 3) rawSeries = clean.replace(partMatch[0], '').trim();
      const seriesTitle = cleanSeriesName(rawSeries);
      const seriesKey = normalizeSeriesKey(seriesTitle);
      if (seriesKey.length >= 3) {
        return { seriesKey, seriesTitle, episode, season: 1, pattern: 'part' };
      }
    }
  }

  // 3. Episode / Ep / Ep. / Ep# / भाग
  const epMatch = clean.match(/(?:\b(?:episode|ep\.?|ep#)|भाग)\s*[:\-_#]?\s*([0-9]{1,5})\b/i);
  if (epMatch) {
    const episode = parseInt(epMatch[1], 10);
    if (episode > 0) {
      let rawSeries = clean.split(epMatch[0])[0].replace(/[-–—|:]+$/, '').trim();
      if (!rawSeries || rawSeries.length < 3) rawSeries = clean.replace(epMatch[0], '').trim();
      const seriesTitle = cleanSeriesName(rawSeries);
      const seriesKey = normalizeSeriesKey(seriesTitle);
      if (seriesKey.length >= 3) {
        return { seriesKey, seriesTitle, episode, season: 1, pattern: 'episode' };
      }
    }
  }

  // 4. Chapter / Vol / Volume
  const chapMatch = clean.match(/\b(?:chapter|ch\.?|vol\.?|volume)\s*[:\-_#]?\s*([0-9]{1,3})\b/i);
  if (chapMatch) {
    const episode = parseInt(chapMatch[1], 10);
    if (episode > 0 && episode < 500) {
      let rawSeries = clean.split(chapMatch[0])[0].replace(/[-–—|:]+$/, '').trim();
      if (!rawSeries || rawSeries.length < 3) rawSeries = clean.replace(chapMatch[0], '').trim();
      const seriesTitle = cleanSeriesName(rawSeries);
      const seriesKey = normalizeSeriesKey(seriesTitle);
      if (seriesKey.length >= 3) {
        return { seriesKey, seriesTitle, episode, season: 1, pattern: 'chapter' };
      }
    }
  }

  // 5. Day N (e.g., "100 Days Survival Day 3", "Learning Piano Day 12")
  const dayMatch = clean.match(/\bday\s*[:\-_#]?\s*([0-9]{1,3})\b/i);
  if (dayMatch) {
    const episode = parseInt(dayMatch[1], 10);
    if (episode > 0 && episode <= 365) {
      let rawSeries = clean.split(dayMatch[0])[0].replace(/[-–—|:]+$/, '').trim();
      if (!rawSeries || rawSeries.length < 3) rawSeries = clean.replace(dayMatch[0], '').trim();
      const seriesTitle = cleanSeriesName(rawSeries);
      const seriesKey = normalizeSeriesKey(seriesTitle);
      if (seriesKey.length >= 3) {
        return { seriesKey, seriesTitle, episode, season: 1, pattern: 'day' };
      }
    }
  }

  // 6. Standalone Season N (e.g., "Squid Game Season 2 Recap", "Arcane Season 1")
  const seasonMatch = clean.match(/\bseason\s*[:\-_#]?\s*([0-9]{1,2})\b/i);
  if (seasonMatch) {
    const season = parseInt(seasonMatch[1], 10);
    if (season > 0 && season <= 30) {
      let rawSeries = clean.split(seasonMatch[0])[0].replace(/[-–—|:]+$/, '').trim();
      if (!rawSeries || rawSeries.length < 3) rawSeries = clean.replace(seasonMatch[0], '').trim();
      const seriesTitle = cleanSeriesName(rawSeries);
      const seriesKey = normalizeSeriesKey(seriesTitle);
      if (seriesKey.length >= 3) {
        return { seriesKey, seriesTitle, episode: 1, season, pattern: 'season' };
      }
    }
  }

  // 7. Hash number e.g., "Minecraft Let's Play #14"
  const hashMatch = clean.match(/(?:#|no\.\s*)([0-9]{1,4})\b/i);
  if (hashMatch) {
    const episode = parseInt(hashMatch[1], 10);
    if (episode > 0 && episode < 5000 && ![1080, 720, 480, 2024, 2025, 2026].includes(episode)) {
      let rawSeries = clean.split(hashMatch[0])[0].replace(/[-–—|:]+$/, '').trim();
      const seriesTitle = cleanSeriesName(rawSeries);
      const seriesKey = normalizeSeriesKey(seriesTitle);
      if (seriesKey.length >= 4) {
        return { seriesKey, seriesTitle, episode, season: 1, pattern: 'hash_number' };
      }
    }
  }

  return null;
}

function pruneMap(map: Record<string, number>, maxKeys: number): Record<string, number> {
  const entries = Object.entries(map).filter(([, v]) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) >= 0.25);
  entries.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const result: Record<string, number> = {};
  for (const [k, v] of entries.slice(0, maxKeys)) {
    result[k] = Math.round(v * 100) / 100;
  }
  return result;
}

type ProfileChangeListener = (snapshot: AlgorithmProfileSnapshot) => void;

class RecommendationEngine {
  private affinities: Affinities = {
    categories: {},
    creators: {},
    keywords: {},
    lastUpdatedAt: Date.now(),
  };
  private durationPrefs: DurationPrefs = { short: 0, medium: 0, long: 0 };
  private explicitBoosts: ExplicitBoostItem[] = [];
  private seriesTracker: TrackedSeries[] = [];
  private hiddenVideoIds: string[] = [];
  private blockedChannels: string[] = [];
  private recentSearches: string[] = [];
  private refreshSeed: number = 0;

  private incognitoMode = false;
  private normalBackup: AlgorithmProfileSnapshot | null = null;
  private changeListeners: Set<ProfileChangeListener> = new Set();
  private incognitoListeners: Set<ProfileChangeListener> = new Set();
  private emitTimer: ReturnType<typeof setTimeout> | null = null;
  private isApplyingRemote = false;

  // Session tracking for bounce detection
  private activeSession: { video: Video; startedAt: number; maxProgress: number } | null = null;

  constructor() {
    this.loadFromStorage();
  }

  public isIncognitoMode(): boolean {
    return this.incognitoMode;
  }

  public enterIncognito(initialProfile?: AlgorithmProfileSnapshot | null) {
    if (this.emitTimer) {
      clearTimeout(this.emitTimer);
      this.emitTimer = null;
    }
    if (!this.incognitoMode) {
      this.normalBackup = this.exportSnapshot();
    }
    this.incognitoMode = true;
    this.activeSession = null;
    this.clearInMemoryState();
    if (initialProfile) {
      this.importSnapshot(initialProfile, false, true);
    }
  }

  public exitIncognito() {
    if (this.emitTimer) {
      clearTimeout(this.emitTimer);
      this.emitTimer = null;
    }
    this.incognitoMode = false;
    this.activeSession = null;
    this.clearInMemoryState();
    if (this.normalBackup) {
      const backup = this.normalBackup;
      this.normalBackup = null;
      this.importSnapshot(backup, false, true);
    } else {
      this.loadFromStorage();
    }
  }

  private clearInMemoryState() {
    this.affinities = { categories: {}, creators: {}, keywords: {}, lastUpdatedAt: Date.now() };
    this.durationPrefs = { short: 0, medium: 0, long: 0 };
    this.explicitBoosts = [];
    this.seriesTracker = [];
    this.hiddenVideoIds = [];
    this.blockedChannels = [];
    this.recentSearches = [];
    this.refreshSeed = 0;
  }

  public onProfileChange(listener: ProfileChangeListener): () => void {
    this.changeListeners.add(listener);
    return () => {
      this.changeListeners.delete(listener);
    };
  }

  public onIncognitoProfileChange(listener: ProfileChangeListener): () => void {
    this.incognitoListeners.add(listener);
    return () => {
      this.incognitoListeners.delete(listener);
    };
  }

  private scheduleNotifyListeners() {
    if (this.isApplyingRemote) return;
    if (this.emitTimer) clearTimeout(this.emitTimer);
    const isInc = this.incognitoMode;
    this.emitTimer = setTimeout(() => {
      this.emitTimer = null;
      const snap = this.exportSnapshot();
      const targets = isInc ? this.incognitoListeners : this.changeListeners;
      targets.forEach((fn) => {
        try {
          fn(snap);
        } catch (err) {
          console.warn('Algorithm listener error:', err);
        }
      });
    }, isInc ? 350 : 1200);
  }

  private applyTimeDecay() {
    const now = Date.now();
    const last = this.affinities.lastUpdatedAt || now;
    const elapsed = Math.max(0, now - last);
    if (elapsed < 6 * 60 * 60 * 1000) return;

    const factor = Math.pow(0.5, elapsed / HALF_LIFE_MS);
    const decayMap = (map: Record<string, number>) => {
      for (const key of Object.keys(map)) {
        if (map[key] <= -100) continue; // Keep explicit blocks intact
        const next = Math.round(map[key] * factor * 100) / 100;
        if (Math.abs(next) < 0.25) {
          delete map[key];
        } else {
          map[key] = next;
        }
      }
    };

    decayMap(this.affinities.categories);
    decayMap(this.affinities.creators);
    decayMap(this.affinities.keywords);
    this.durationPrefs.short = Math.round(this.durationPrefs.short * factor * 100) / 100;
    this.durationPrefs.medium = Math.round(this.durationPrefs.medium * factor * 100) / 100;
    this.durationPrefs.long = Math.round(this.durationPrefs.long * factor * 100) / 100;

    // Gentle decay on explicit boosts (21-day half life so intentional choices linger longer)
    const boostFactor = Math.pow(0.5, elapsed / (HALF_LIFE_MS * 3));
    this.explicitBoosts = this.explicitBoosts
      .map((b) => ({ ...b, weight: Math.round(b.weight * boostFactor * 100) / 100 }))
      .filter((b) => b.weight >= 1.5);

    this.affinities.lastUpdatedAt = now;
  }

  private loadFromStorage() {
    try {
      const snapRaw = localStorage.getItem(STORAGE_KEY_SNAPSHOT);
      if (snapRaw) {
        const parsed = JSON.parse(snapRaw) as Partial<AlgorithmProfileSnapshot>;
        if (parsed && typeof parsed === 'object') {
          this.importSnapshot(parsed, false, true);
          return;
        }
      }

      // Migrate seamlessly from v2 legacy keys if present
      const aff = localStorage.getItem(STORAGE_KEY_AFFINITIES_LEGACY);
      if (aff) {
        const parsed = JSON.parse(aff);
        if (parsed && typeof parsed === 'object') {
          this.affinities = {
            categories: parsed.categories || {},
            creators: parsed.creators || {},
            keywords: parsed.keywords || {},
            lastUpdatedAt: parsed.lastUpdatedAt || Date.now(),
          };
        }
      }
      const hid = localStorage.getItem(STORAGE_KEY_HIDDEN_LEGACY);
      if (hid) this.hiddenVideoIds = Array.from(new Set(JSON.parse(hid))).slice(0, MAX_HIDDEN_VIDEOS) as string[];

      const blk = localStorage.getItem(STORAGE_KEY_BLOCKED_LEGACY);
      if (blk) this.blockedChannels = Array.from(new Set(JSON.parse(blk))).slice(0, MAX_BLOCKED_CHANNELS) as string[];

      const s = localStorage.getItem(STORAGE_KEY_SEARCHES_LEGACY);
      if (s) this.recentSearches = (JSON.parse(s) as string[]).slice(0, MAX_RECENT_SEARCHES);

      this.applyTimeDecay();
    } catch (e) {
      console.warn('Could not load recommendation profile from local storage:', e);
    }
  }

  private saveLocalSnapshot() {
    if (this.incognitoMode) return; // Never write plaintext localStorage in Incognito mode
    try {
      const snap = this.exportSnapshot();
      localStorage.setItem(STORAGE_KEY_SNAPSHOT, JSON.stringify(snap));
    } catch (e) {
      console.warn('Could not save recommendation snapshot locally:', e);
    }
  }

  private persist() {
    this.affinities.lastUpdatedAt = Date.now();
    if (!this.incognitoMode) {
      this.saveLocalSnapshot();
    }
    this.scheduleNotifyListeners();
  }

  public exportSnapshot(): AlgorithmProfileSnapshot {
    return {
      version: 3,
      affinities: {
        categories: pruneMap(this.affinities.categories, 30),
        creators: pruneMap(this.affinities.creators, MAX_AFFINITY_KEYS),
        keywords: pruneMap(this.affinities.keywords, MAX_AFFINITY_KEYS),
        lastUpdatedAt: this.affinities.lastUpdatedAt || Date.now(),
      },
      durationPrefs: {
        short: Math.round(this.durationPrefs.short * 100) / 100,
        medium: Math.round(this.durationPrefs.medium * 100) / 100,
        long: Math.round(this.durationPrefs.long * 100) / 100,
      },
      explicitBoosts: this.explicitBoosts.slice(0, MAX_EXPLICIT_BOOSTS),
      seriesTracker: this.seriesTracker.slice(0, MAX_TRACKED_SERIES),
      hiddenVideoIds: this.hiddenVideoIds.slice(0, MAX_HIDDEN_VIDEOS),
      blockedChannels: this.blockedChannels.slice(0, MAX_BLOCKED_CHANNELS),
      recentSearches: this.recentSearches.slice(0, MAX_RECENT_SEARCHES),
    };
  }

  public importSnapshot(
    raw: Partial<AlgorithmProfileSnapshot> | null | undefined,
    merge = false,
    silent = false
  ) {
    if (!raw || typeof raw !== 'object') return;
    this.isApplyingRemote = silent;
    try {
      if (!merge) {
        this.affinities = {
          categories: { ...(raw.affinities?.categories || {}) },
          creators: { ...(raw.affinities?.creators || {}) },
          keywords: { ...(raw.affinities?.keywords || {}) },
          lastUpdatedAt: raw.affinities?.lastUpdatedAt || Date.now(),
        };
        this.durationPrefs = {
          short: Number(raw.durationPrefs?.short || 0),
          medium: Number(raw.durationPrefs?.medium || 0),
          long: Number(raw.durationPrefs?.long || 0),
        };
        this.explicitBoosts = Array.isArray(raw.explicitBoosts)
          ? raw.explicitBoosts.slice(0, MAX_EXPLICIT_BOOSTS)
          : [];
        this.seriesTracker = Array.isArray(raw.seriesTracker)
          ? raw.seriesTracker.slice(0, MAX_TRACKED_SERIES)
          : [];
        this.hiddenVideoIds = Array.isArray(raw.hiddenVideoIds)
          ? Array.from(new Set(raw.hiddenVideoIds)).slice(0, MAX_HIDDEN_VIDEOS)
          : [];
        this.blockedChannels = Array.isArray(raw.blockedChannels)
          ? Array.from(new Set(raw.blockedChannels)).slice(0, MAX_BLOCKED_CHANNELS)
          : [];
        this.recentSearches = Array.isArray(raw.recentSearches)
          ? raw.recentSearches.slice(0, MAX_RECENT_SEARCHES)
          : [];
      } else {
        const mergeMap = (target: Record<string, number>, incoming?: Record<string, number>) => {
          if (!incoming) return;
          for (const [k, v] of Object.entries(incoming)) {
            if (typeof v !== 'number' || !Number.isFinite(v)) continue;
            if (v <= -100) {
              target[k] = v;
            } else {
              target[k] = Math.round(((target[k] || 0) + v) * 50) / 100;
            }
          }
        };
        mergeMap(this.affinities.categories, raw.affinities?.categories);
        mergeMap(this.affinities.creators, raw.affinities?.creators);
        mergeMap(this.affinities.keywords, raw.affinities?.keywords);

        if (Array.isArray(raw.hiddenVideoIds)) {
          this.hiddenVideoIds = Array.from(new Set([...raw.hiddenVideoIds, ...this.hiddenVideoIds])).slice(
            0,
            MAX_HIDDEN_VIDEOS
          );
        }
        if (Array.isArray(raw.blockedChannels)) {
          this.blockedChannels = Array.from(new Set([...raw.blockedChannels, ...this.blockedChannels])).slice(
            0,
            MAX_BLOCKED_CHANNELS
          );
        }
        if (Array.isArray(raw.recentSearches)) {
          this.recentSearches = Array.from(new Set([...raw.recentSearches, ...this.recentSearches])).slice(
            0,
            MAX_RECENT_SEARCHES
          );
        }
        if (Array.isArray(raw.explicitBoosts)) {
          const boostMap = new Map<string, ExplicitBoostItem>();
          [...this.explicitBoosts, ...raw.explicitBoosts].forEach((b) => {
            const existing = boostMap.get(b.id);
            if (!existing || b.addedAt > existing.addedAt) boostMap.set(b.id, b);
          });
          this.explicitBoosts = Array.from(boostMap.values())
            .sort((a, b) => b.addedAt - a.addedAt)
            .slice(0, MAX_EXPLICIT_BOOSTS);
        }
        if (Array.isArray(raw.seriesTracker)) {
          const sMap = new Map<string, TrackedSeries>();
          [...this.seriesTracker, ...raw.seriesTracker].forEach((s) => {
            const existing = sMap.get(s.seriesKey);
            if (!existing || s.lastWatchedAt > existing.lastWatchedAt) {
              sMap.set(s.seriesKey, s);
            }
          });
          this.seriesTracker = Array.from(sMap.values())
            .sort((a, b) => b.lastWatchedAt - a.lastWatchedAt)
            .slice(0, MAX_TRACKED_SERIES);
        }
      }

      this.applyTimeDecay();
      if (!silent) {
        this.saveLocalSnapshot();
      }
    } finally {
      this.isApplyingRemote = false;
    }
  }

  public reset() {
    this.clearInMemoryState();
    this.activeSession = null;
    if (!this.incognitoMode) {
      try {
        localStorage.removeItem(STORAGE_KEY_SNAPSHOT);
        localStorage.removeItem(STORAGE_KEY_AFFINITIES_LEGACY);
        localStorage.removeItem(STORAGE_KEY_HIDDEN_LEGACY);
        localStorage.removeItem(STORAGE_KEY_BLOCKED_LEGACY);
        localStorage.removeItem(STORAGE_KEY_SEARCHES_LEGACY);
      } catch {}
    }
    this.scheduleNotifyListeners();
  }

  public extractKeywords(text: string): string[] {
    return (text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));
  }

  public extractTopicPhrases(text: string): string[] {
    const words = this.extractKeywords(text);
    const phrases: string[] = [];
    // Prefer meaningful 2-word concepts first when available
    for (let i = 0; i < words.length - 1 && phrases.length < 2; i++) {
      const a = words[i];
      const b = words[i + 1];
      if (a.length >= 3 && b.length >= 3 && a !== b) {
        phrases.push(`${a} ${b}`);
      }
    }
    for (const w of words) {
      if (w.length >= 4 && !phrases.some((p) => p.includes(w))) {
        phrases.push(w);
      }
      if (phrases.length >= 5) break;
    }
    return phrases.slice(0, 4);
  }

  private getDurationBucket(seconds: number): keyof DurationPrefs {
    if (!seconds || seconds <= 240) return 'short';
    if (seconds <= 1200) return 'medium';
    return 'long';
  }

  /**
   * Track episodic/seasonal video progress automatically so cross-channel Next Part Radar can find follow-ups!
   */
  public trackSeriesFromVideo(video: Video, completionPct: number = 10) {
    if (!video || !video.title) return;
    const parsed = parseSeriesInfo(video.title);
    if (!parsed) return;

    const now = Date.now();
    const existingIdx = this.seriesTracker.findIndex((s) => s.seriesKey === parsed.seriesKey);
    const existing = existingIdx >= 0 ? this.seriesTracker[existingIdx] : null;

    // Advance only if newer season/episode or same episode updated progress
    const shouldUpdateOrder =
      !existing ||
      parsed.season > existing.lastSeason ||
      (parsed.season === existing.lastSeason && parsed.episode >= existing.lastEpisode);

    const updated: TrackedSeries = {
      seriesKey: parsed.seriesKey,
      seriesTitle: parsed.seriesTitle,
      lastEpisode: shouldUpdateOrder ? parsed.episode : existing.lastEpisode,
      lastSeason: shouldUpdateOrder ? parsed.season : existing.lastSeason,
      pattern: shouldUpdateOrder ? parsed.pattern : existing.pattern,
      lastVideoId: shouldUpdateOrder ? video.id : existing.lastVideoId,
      lastChannelId: shouldUpdateOrder ? video.channelId : existing.lastChannelId,
      lastChannelTitle: shouldUpdateOrder ? video.channelTitle : existing.lastChannelTitle,
      lastThumbnail: shouldUpdateOrder ? video.thumbnail : existing.lastThumbnail,
      lastWatchedAt: now,
      completedLast: (existing?.completedLast && !shouldUpdateOrder) || completionPct >= 65,
      dismissed: false,
    };

    this.seriesTracker = [
      updated,
      ...this.seriesTracker.filter((s) => s.seriesKey !== parsed.seriesKey),
    ].slice(0, MAX_TRACKED_SERIES);
  }

  public getActiveTrackedSeries(limit = 4): TrackedSeries[] {
    const cutoff = Date.now() - 45 * 24 * 60 * 60 * 1000; // active within last 45 days
    return this.seriesTracker
      .filter((s) => !s.dismissed && s.lastWatchedAt >= cutoff)
      .sort((a, b) => b.lastWatchedAt - a.lastWatchedAt)
      .slice(0, limit);
  }

  public dismissTrackedSeries(seriesKey: string) {
    this.seriesTracker = this.seriesTracker.map((s) =>
      s.seriesKey === seriesKey ? { ...s, dismissed: true } : s
    );
    this.persist();
  }

  /**
   * Call when switching away from or closing a video to detect quick clickbait bounces.
   */
  public flushActiveWatchSession() {
    if (!this.activeSession) return;
    const { video, startedAt, maxProgress } = this.activeSession;
    this.activeSession = null;

    const elapsedSec = (Date.now() - startedAt) / 1000;
    // Quick bounce: stayed between 3s and 28s and left below 12% on a video longer than 90s
    if (elapsedSec >= 3 && elapsedSec <= 28 && maxProgress < 12 && (video.durationSeconds || 0) >= 90) {
      this.applyTimeDecay();
      const words = this.extractKeywords(video.title).slice(0, 4);
      for (const w of words) {
        this.affinities.keywords[w] = (this.affinities.keywords[w] || 0) - 1.2;
      }
      if (video.category && video.category !== 'All' && this.affinities.categories[video.category]) {
        this.affinities.categories[video.category] = Math.max(0, this.affinities.categories[video.category] - 0.8);
      }
      this.persist();
    }
  }

  /**
   * Record watch signal weighted by completion percentage (0-100).
   */
  public recordWatch(video: Video, completionPct: number = 10) {
    if (!video) return;
    this.applyTimeDecay();

    // If starting a different video, evaluate prior session for quick bounce
    if (this.activeSession && this.activeSession.video.id !== video.id) {
      this.flushActiveWatchSession();
    }
    if (!this.activeSession || this.activeSession.video.id !== video.id) {
      this.activeSession = { video, startedAt: Date.now(), maxProgress: completionPct };
    } else {
      this.activeSession.maxProgress = Math.max(this.activeSession.maxProgress, completionPct);
    }

    // Track episodic/multi-part videos automatically
    this.trackSeriesFromVideo(video, completionPct);

    const multiplier =
      completionPct >= 80 ? 2.6 :
      completionPct >= 55 ? 1.8 :
      completionPct >= 25 ? 1.15 : 0.55;

    const cat = video.category || 'Trending';
    if (cat !== 'All') {
      this.affinities.categories[cat] = (this.affinities.categories[cat] || 0) + Math.round(2.6 * multiplier * 10) / 10;
    }

    if (video.channelTitle && !this.isChannelBlocked(video.channelId, video.channelTitle)) {
      this.affinities.creators[video.channelTitle] =
        (this.affinities.creators[video.channelTitle] || 0) + Math.round(3.6 * multiplier * 10) / 10;
    }

    const words = this.extractKeywords(video.title);
    for (const word of words.slice(0, 6)) {
      this.affinities.keywords[word] =
        (this.affinities.keywords[word] || 0) + Math.round(1.5 * multiplier * 10) / 10;
    }

    // Learn preferred video length when user actually watches meaningfully
    if (completionPct >= 35 && video.durationSeconds > 0) {
      const bucket = this.getDurationBucket(video.durationSeconds);
      this.durationPrefs[bucket] = Math.min(40, (this.durationPrefs[bucket] || 0) + (completionPct >= 75 ? 2 : 1));
    }

    this.persist();
  }

  public recordLike(video: Video) {
    if (!video) return;
    this.applyTimeDecay();
    this.trackSeriesFromVideo(video, 50);

    const cat = video.category || 'Trending';
    if (cat !== 'All') {
      this.affinities.categories[cat] = (this.affinities.categories[cat] || 0) + 6.5;
    }

    if (video.channelTitle && !this.isChannelBlocked(video.channelId, video.channelTitle)) {
      this.affinities.creators[video.channelTitle] = (this.affinities.creators[video.channelTitle] || 0) + 8.5;
    }

    const words = this.extractKeywords(video.title);
    for (const word of words.slice(0, 6)) {
      this.affinities.keywords[word] = (this.affinities.keywords[word] || 0) + 3.5;
    }

    this.persist();
  }

  public recordWatchLater(video: Video) {
    if (!video) return;
    this.applyTimeDecay();
    this.trackSeriesFromVideo(video, 15);
    if (video.channelTitle && !this.isChannelBlocked(video.channelId, video.channelTitle)) {
      this.affinities.creators[video.channelTitle] = (this.affinities.creators[video.channelTitle] || 0) + 3.5;
    }
    for (const w of this.extractKeywords(video.title).slice(0, 4)) {
      this.affinities.keywords[w] = (this.affinities.keywords[w] || 0) + 2;
    }
    this.persist();
  }

  public recordSearch(query: string) {
    if (!query || !query.trim()) return;
    this.applyTimeDecay();

    const clean = query.trim();
    this.recentSearches = [
      clean,
      ...this.recentSearches.filter((s) => s.toLowerCase() !== clean.toLowerCase()),
    ].slice(0, MAX_RECENT_SEARCHES);

    const words = this.extractKeywords(clean);
    for (const word of words.slice(0, 5)) {
      this.affinities.keywords[word] = (this.affinities.keywords[word] || 0) + 4;
    }
    this.persist();
  }

  /**
   * Build selectable "Show more like this" chips tailored to a specific video.
   */
  public extractVideoSignals(video: Video): VideoSignalChip[] {
    const chips: VideoSignalChip[] = [];
    const seen = new Set<string>();

    const parsedSeries = parseSeriesInfo(video.title);
    if (parsedSeries) {
      const id = `series:${parsedSeries.seriesKey}`;
      seen.add(id);
      chips.push({
        id,
        label: `Series: ${parsedSeries.seriesTitle}`,
        value: parsedSeries.seriesTitle,
        query: `${parsedSeries.seriesTitle} episodes`,
        type: 'series',
        defaultSelected: true,
      });
    }

    if (video.channelTitle) {
      const id = `creator:${video.channelTitle.toLowerCase()}`;
      seen.add(id);
      chips.push({
        id,
        label: video.channelTitle,
        value: video.channelTitle,
        query: `${video.channelTitle} latest videos`,
        type: 'creator',
        defaultSelected: !parsedSeries,
      });
    }

    const phrases = this.extractTopicPhrases(video.title);
    phrases.forEach((phrase, idx) => {
      const id = `topic:${phrase.toLowerCase()}`;
      if (seen.has(id)) return;
      seen.add(id);
      const display = phrase
        .split(' ')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      chips.push({
        id,
        label: display,
        value: phrase,
        query: phrase,
        type: 'topic',
        defaultSelected: idx === 0,
      });
    });

    if (video.category && video.category !== 'All' && video.category !== 'Trending') {
      const id = `category:${video.category.toLowerCase()}`;
      if (!seen.has(id)) {
        chips.push({
          id,
          label: `${video.category}`,
          value: video.category,
          query: `${video.category} popular videos`,
          type: 'category',
          defaultSelected: false,
        });
      }
    }

    return chips.slice(0, 6);
  }

  /**
   * Apply user's explicit "Show more like this" selections from a video.
   */
  public recordShowMoreLikeThis(video: Video, selectedChips: VideoSignalChip[]): string {
    this.applyTimeDecay();
    const now = Date.now();
    const chosen = selectedChips.length > 0 ? selectedChips : this.extractVideoSignals(video).slice(0, 2);

    for (const chip of chosen) {
      if (chip.type === 'creator') {
        this.blockedChannels = this.blockedChannels.filter(
          (c) => c !== chip.value.toLowerCase() && c !== (video.channelId || '').toLowerCase()
        );
        this.affinities.creators[chip.value] = Math.max(0, this.affinities.creators[chip.value] || 0) + 14;
      } else if (chip.type === 'series') {
        this.trackSeriesFromVideo(video, 50);
        for (const w of this.extractKeywords(chip.value).slice(0, 4)) {
          this.affinities.keywords[w] = Math.max(0, this.affinities.keywords[w] || 0) + 10;
        }
      } else if (chip.type === 'topic') {
        for (const w of this.extractKeywords(chip.value)) {
          this.affinities.keywords[w] = Math.max(0, this.affinities.keywords[w] || 0) + 9;
        }
      } else if (chip.type === 'category') {
        this.affinities.categories[chip.value] = Math.max(0, this.affinities.categories[chip.value] || 0) + 10;
      }

      const boost: ExplicitBoostItem = {
        id: chip.id,
        label: chip.label.replace(/^Series:\s*/i, ''),
        query: chip.query,
        type: chip.type,
        weight: 16,
        addedAt: now,
      };
      this.explicitBoosts = [
        boost,
        ...this.explicitBoosts.filter((b) => b.id !== boost.id),
      ].slice(0, MAX_EXPLICIT_BOOSTS);
    }

    // Ensure video itself isn't hidden
    this.hiddenVideoIds = this.hiddenVideoIds.filter((id) => id !== video.id);
    this.persist();

    const labels = chosen.slice(0, 2).map((c) => c.label.replace(/^Series:\s*/i, ''));
    return labels.length > 0 ? `More like ${labels.join(' & ')}` : 'Feed tuned to show more like this';
  }

  public markNotInterested(
    videoOrId: Video | string,
    categoryOrReason?: string | NotInterestedReason,
    explicitReason?: NotInterestedReason
  ) {
    const videoId = typeof videoOrId === 'string' ? videoOrId : videoOrId.id;
    const videoObj = typeof videoOrId === 'string' ? null : videoOrId;
    const reason: NotInterestedReason =
      explicitReason ||
      (['general', 'already_watched', 'topic', 'creator', 'clickbait'].includes(String(categoryOrReason))
        ? (categoryOrReason as NotInterestedReason)
        : 'general');
    const category =
      videoObj?.category ||
      (!['general', 'already_watched', 'topic', 'creator', 'clickbait'].includes(String(categoryOrReason))
        ? (categoryOrReason as string | undefined)
        : undefined);

    if (!videoId) return;
    this.hiddenVideoIds = [videoId, ...this.hiddenVideoIds.filter((id) => id !== videoId)].slice(0, MAX_HIDDEN_VIDEOS);

    // "already_watched" hides ONLY this video and does NOT penalize taste!
    if (reason !== 'already_watched') {
      if (reason === 'topic' || reason === 'clickbait' || reason === 'general') {
        const kwPenalty = reason === 'topic' ? 7 : reason === 'clickbait' ? 5 : 2.5;
        if (videoObj?.title) {
          for (const w of this.extractKeywords(videoObj.title).slice(0, 5)) {
            this.affinities.keywords[w] = (this.affinities.keywords[w] || 0) - kwPenalty;
          }
          // Dampen matching explicit boosts if user rejects the topic
          const lowerTitle = videoObj.title.toLowerCase();
          this.explicitBoosts = this.explicitBoosts.filter(
            (b) => !(b.type === 'topic' && lowerTitle.includes(b.query.toLowerCase()))
          );
        }
        if (category && this.affinities.categories[category]) {
          this.affinities.categories[category] = Math.max(
            0,
            this.affinities.categories[category] - (reason === 'topic' ? 5 : 2)
          );
        }
      }

      if (reason === 'creator' && videoObj?.channelTitle) {
        this.affinities.creators[videoObj.channelTitle] =
          (this.affinities.creators[videoObj.channelTitle] || 0) - 9;
        this.explicitBoosts = this.explicitBoosts.filter(
          (b) => !(b.type === 'creator' && b.label.toLowerCase() === videoObj.channelTitle.toLowerCase())
        );
      }
    }

    this.persist();
  }

  public undoNotInterested(videoId: string) {
    this.hiddenVideoIds = this.hiddenVideoIds.filter((id) => id !== videoId);
    this.persist();
  }

  public blockChannel(channelId: string, channelTitle: string) {
    const additions: string[] = [];
    if (channelTitle) additions.push(channelTitle.toLowerCase());
    if (channelId) additions.push(channelId.toLowerCase());
    this.blockedChannels = Array.from(new Set([...additions, ...this.blockedChannels])).slice(0, MAX_BLOCKED_CHANNELS);

    if (channelTitle) {
      this.affinities.creators[channelTitle] = -999;
      this.explicitBoosts = this.explicitBoosts.filter(
        (b) => !(b.type === 'creator' && b.label.toLowerCase() === channelTitle.toLowerCase())
      );
    }
    this.persist();
  }

  public undoBlockChannel(channelId: string, channelTitle: string) {
    const targets = new Set([channelId?.toLowerCase(), channelTitle?.toLowerCase()].filter(Boolean));
    this.blockedChannels = this.blockedChannels.filter((c) => !targets.has(c));
    if (channelTitle && this.affinities.creators[channelTitle] <= -100) {
      delete this.affinities.creators[channelTitle];
    }
    this.persist();
  }

  public isVideoHidden(videoId: string): boolean {
    return this.hiddenVideoIds.includes(videoId);
  }

  public isChannelBlocked(channelId: string, channelTitle: string): boolean {
    if (channelTitle && this.blockedChannels.includes(channelTitle.toLowerCase())) return true;
    if (channelId && this.blockedChannels.includes(channelId.toLowerCase())) return true;
    return false;
  }

  /**
   * Returns personalized topic chips learned from watch history & "Show more like this" for the Home chip bar.
   */
  public getPersonalizedTopicChips(): { id: string; label: string; query: string }[] {
    this.applyTimeDecay();
    const chips: { id: string; label: string; query: string }[] = [];
    const seen = new Set<string>();

    // 1. Explicit boosts come first
    for (const boost of this.explicitBoosts) {
      if (boost.type === 'category') continue;
      const key = boost.label.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      chips.push({ id: boost.id, label: boost.label.slice(0, 22), query: boost.query });
      if (chips.length >= 2) break;
    }

    // 2. Top strong keywords
    const topKeywords = Object.entries(this.affinities.keywords)
      .filter(([, score]) => score >= 5)
      .sort((a, b) => b[1] - a[1]);

    for (const [word] of topKeywords) {
      if (seen.has(word)) continue;
      seen.add(word);
      const label = word.charAt(0).toUpperCase() + word.slice(1);
      chips.push({ id: `kw:${word}`, label, query: word });
      if (chips.length >= 4) break;
    }

    return chips;
  }

  /**
   * Generates smart background queries for the Home Feed blending:
   *  - Explicit "Show more like this" boosts
   *  - Recent searches & watched creators
   *  - Top learned topic keywords
   *  - Rotating serendipity discovery slot
   */
  public getPersonalizedQueries(subscribedChannelNames: string[] = []): string[] {
    this.applyTimeDecay();
    this.refreshSeed += 1;
    const queries: string[] = [];

    // Slot 1: Explicit "Show more like this" boost (highest intent!)
    if (this.explicitBoosts.length > 0) {
      const bIdx = (this.refreshSeed - 1) % Math.min(this.explicitBoosts.length, 4);
      queries.push(this.explicitBoosts[bIdx].query);
    }

    // Slot 2: Recent search rotation
    if (this.recentSearches.length > 0) {
      const searchIdx = (this.refreshSeed - 1) % Math.min(this.recentSearches.length, 4);
      queries.push(this.recentSearches[searchIdx]);
    }

    // Slot 3: Top watched/liked creator or subscribed creator
    const topCreators = Object.entries(this.affinities.creators)
      .filter(([name, score]) => score > 2 && !this.blockedChannels.includes(name.toLowerCase()))
      .sort((a, b) => b[1] - a[1]);

    if (topCreators.length > 0) {
      const idx = this.refreshSeed % Math.min(topCreators.length, 5);
      queries.push(`${topCreators[idx][0]} videos`);
    } else if (subscribedChannelNames.length > 0) {
      const sIdx = this.refreshSeed % subscribedChannelNames.length;
      queries.push(`${subscribedChannelNames[sIdx]} latest`);
    }

    // Slot 4: Top learned keyword pair or top category
    const topKeywords = Object.entries(this.affinities.keywords)
      .filter(([, score]) => score >= 3)
      .sort((a, b) => b[1] - a[1]);

    if (topKeywords.length >= 2) {
      const k1 = topKeywords[this.refreshSeed % Math.min(topKeywords.length, 5)][0];
      const k2 = topKeywords[(this.refreshSeed + 1) % Math.min(topKeywords.length, 6)][0];
      queries.push(k1 !== k2 ? `${k1} ${k2}` : `${k1} documentary`);
    } else if (topKeywords.length === 1) {
      queries.push(topKeywords[0][0]);
    } else {
      const topCats = Object.entries(this.affinities.categories)
        .filter(([cat, score]) => cat !== 'All' && score > 0)
        .sort((a, b) => b[1] - a[1]);
      if (topCats.length > 0) {
        queries.push(`${topCats[0][0]} popular new`);
      }
    }

    // Slot 5: Adjacent serendipity slot (keeps feed fresh & avoids echo chamber)
    const discoveryPools = [
      'science documentary explained',
      'technology engineering breakdown',
      'indie music live session',
      'cinema filmmaking behind the scenes',
      'world travel 4k documentary',
      'standup comedy highlights',
    ];
    queries.push(discoveryPools[this.refreshSeed % discoveryPools.length]);

    return Array.from(new Set(queries.map((q) => q.trim()).filter(Boolean))).slice(0, 5);
  }

  /**
   * Ranks candidate videos using multi-signal intelligence + creator diversity cap.
   */
  public rankVideos(
    videos: Video[],
    subscribedChannelIds: string[] = [],
    radarNextVideoIds: string[] = []
  ): Video[] {
    this.applyTimeDecay();
    const subscribedSet = new Set(subscribedChannelIds.map((id) => id.toLowerCase()));
    const radarSet = new Set(radarNextVideoIds);

    const allowed = videos.filter((v) => {
      if (!v || !v.id) return false;
      if (this.isVideoHidden(v.id)) return false;
      if (this.isChannelBlocked(v.channelId, v.channelTitle)) return false;
      return true;
    });

    // Determine preferred duration bucket if user has established one
    const totalDurWeight = this.durationPrefs.short + this.durationPrefs.medium + this.durationPrefs.long;

    const scored = allowed.map((v) => {
      let score = 0;
      const lowerTitle = (v.title || '').toLowerCase();

      // 1. Cross-channel Next Episode Radar priority
      if (radarSet.has(v.id)) {
        score += 45;
      }

      // 2. Explicit "Show more like this" boost match
      for (const boost of this.explicitBoosts) {
        const needle = boost.label.toLowerCase();
        if (
          (boost.type === 'creator' && v.channelTitle.toLowerCase() === needle) ||
          (boost.type === 'category' && v.category.toLowerCase() === needle) ||
          ((boost.type === 'topic' || boost.type === 'series') && lowerTitle.includes(needle))
        ) {
          score += Math.min(34, boost.weight * 1.9);
        }
      }

      // 3. Category affinity
      const catScore = this.affinities.categories[v.category] || 0;
      score += Math.max(-15, Math.min(35, catScore * 2.0));

      // 4. Creator affinity
      const creatorScore = this.affinities.creators[v.channelTitle] || 0;
      score += Math.max(-40, Math.min(55, creatorScore * 2.8));

      // 5. Subscribed channel boost
      if (
        (v.channelId && subscribedSet.has(v.channelId.toLowerCase())) ||
        (v.channelTitle && subscribedSet.has(v.channelTitle.toLowerCase()))
      ) {
        score += 18;
      }

      // 6. Keyword affinity (supports both positive and negative weights from Not Interested/Bounces!)
      const words = this.extractKeywords(v.title);
      let kwSum = 0;
      for (const w of words) {
        if (this.affinities.keywords[w]) {
          kwSum += this.affinities.keywords[w] * 1.3;
        }
      }
      score += Math.max(-28, Math.min(32, kwSum));

      // 7. Duration preference match
      if (totalDurWeight >= 4 && v.durationSeconds > 0) {
        const bucket = this.getDurationBucket(v.durationSeconds);
        const share = this.durationPrefs[bucket] / totalDurWeight;
        score += share * 8;
      }

      // 8. Penalize already completed videos so fresh content rises
      if (v.watchedProgress && v.watchedProgress >= 85) {
        score -= 18;
      } else if (v.watchedProgress && v.watchedProgress > 5 && v.watchedProgress < 75) {
        score += 4;
      }

      // 9. Popularity normalization
      if (v.views > 0) {
        score += Math.log10(v.views) * 1.3;
      }

      // 10. Deterministic-per-refresh serendipity so Refresh gently re-orders ties
      const idHash = v.id.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
      const serendipity = (Math.sin(idHash + this.refreshSeed * 1.7) + 1) * 2.4;
      score += serendipity;

      return { video: v, score };
    });

    scored.sort((a, b) => b.score - a.score);

    // Diversity pass: prevent any single creator from hogging >2 slots in the top 12
    const topDiverse: Video[] = [];
    const deferred: Video[] = [];
    const creatorCounts = new Map<string, number>();

    for (const item of scored) {
      const cKey = (item.video.channelTitle || item.video.channelId || '').toLowerCase();
      const count = creatorCounts.get(cKey) || 0;
      if (topDiverse.length < 12 && cKey && count >= 2 && !radarSet.has(item.video.id)) {
        deferred.push(item.video);
      } else {
        topDiverse.push(item.video);
        if (cKey) creatorCounts.set(cKey, count + 1);
      }
    }

    return [...topDiverse, ...deferred];
  }

  public getTopAffinities(): { category: string; count: number }[] {
    return Object.entries(this.affinities.categories)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([category, count]) => ({ category, count: Math.round(count) }));
  }

  public getStatsSummary(): { trackedSeriesCount: number; boostedTopicsCount: number; hiddenCount: number } {
    return {
      trackedSeriesCount: this.getActiveTrackedSeries(20).length,
      boostedTopicsCount: this.explicitBoosts.length,
      hiddenCount: this.hiddenVideoIds.length + this.blockedChannels.length,
    };
  }
}

export const recommendationEngine = new RecommendationEngine();
