/**
 * Firestore Security Rules — Dirty Dozen Adversarial Test Specification
 *
 * Run against the Firebase Firestore Emulator using @firebase/rules-unit-testing
 * to verify every Dirty Dozen attack payload returns PERMISSION_DENIED.
 */

export interface DirtyDozenTestCase {
  id: number;
  name: string;
  auth: { uid: string; email_verified: boolean } | null;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  requiresParentUserDoc: boolean;
  expected: 'PERMISSION_DENIED';
}

const VALID_HISTORY_BASE = {
  ownerId: 'user1',
  videoId: 'dQw4w9WgXcQ',
  title: 'Sample Video',
  channelId: 'UCuAXFkgsw1L7xaCfnd5JJOw',
  channelTitle: 'Sample Channel',
  channelAvatar: 'https://example.com/avatar.png',
  subscriberCount: '1M',
  duration: '3:33',
  durationSeconds: 213,
  views: 1000,
  likes: 50,
  publishedAt: '1 day ago',
  thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
  videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  description: 'Description',
  category: 'Music',
  watchedProgress: 25,
  watchedAt: 1732800000000,
  createdAt: '__SERVER_TIMESTAMP__',
  updatedAt: '__SERVER_TIMESTAMP__',
};

export const DIRTY_DOZEN_TESTS: DirtyDozenTestCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing (Cross-User Write)',
    auth: { uid: 'attacker_uid', email_verified: true },
    operation: 'create',
    path: 'users/victim_uid/history/dQw4w9WgXcQ',
    payload: { ...VALID_HISTORY_BASE, ownerId: 'victim_uid' },
    requiresParentUserDoc: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Owner Field Hijack on Own Path',
    auth: { uid: 'attacker_uid', email_verified: true },
    operation: 'create',
    path: 'users/attacker_uid/history/dQw4w9WgXcQ',
    payload: { ...VALID_HISTORY_BASE, ownerId: 'victim_uid' },
    requiresParentUserDoc: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Field Injection (Ghost Field)',
    auth: { uid: 'user1', email_verified: true },
    operation: 'create',
    path: 'users/user1/playlists/pl-1',
    payload: {
      ownerId: 'user1',
      playlistId: 'pl-1',
      title: 'My List',
      thumbnail: '',
      videoIds: [],
      videoCount: 0,
      isSystem: false,
      isVerified: true, // Ghost field
      createdAt: '__SERVER_TIMESTAMP__',
      updatedAt: '__SERVER_TIMESTAMP__',
    },
    requiresParentUserDoc: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unverified Email Bypass',
    auth: { uid: 'user1', email_verified: false },
    operation: 'create',
    path: 'users/user1',
    payload: {
      uid: 'user1',
      displayName: 'Unverified User',
      photoURL: '',
      createdAt: '__SERVER_TIMESTAMP__',
      updatedAt: '__SERVER_TIMESTAMP__',
    },
    requiresParentUserDoc: false,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'PII Blanket Read (Cross-User Profile Get)',
    auth: { uid: 'attacker_uid', email_verified: true },
    operation: 'get',
    path: 'users/victim_uid',
    requiresParentUserDoc: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Orphaned Subcollection Write (Missing Parent User Doc)',
    auth: { uid: 'ghost_uid', email_verified: true },
    operation: 'create',
    path: 'users/ghost_uid/watchLater/dQw4w9WgXcQ',
    payload: { ...VALID_HISTORY_BASE, ownerId: 'ghost_uid', savedAt: 1732800000000 },
    requiresParentUserDoc: false,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'ID Poisoning (Illegal Characters / Oversized Doc ID)',
    auth: { uid: 'user1', email_verified: true },
    operation: 'create',
    path: `users/user1/history/${'a'.repeat(140)}`,
    payload: VALID_HISTORY_BASE,
    requiresParentUserDoc: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Value Poisoning on Update (Invalid Progress Type/Range)',
    auth: { uid: 'user1', email_verified: true },
    operation: 'update',
    path: 'users/user1/history/dQw4w9WgXcQ',
    payload: { watchedProgress: 9999, updatedAt: '__SERVER_TIMESTAMP__' },
    requiresParentUserDoc: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Immutable Field Tampering (Mutating createdAt & ownerId)',
    auth: { uid: 'user1', email_verified: true },
    operation: 'update',
    path: 'users/user1/playlists/pl-1',
    payload: { ownerId: 'other_uid', createdAt: '__SERVER_TIMESTAMP__', updatedAt: '__SERVER_TIMESTAMP__' },
    requiresParentUserDoc: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Timestamp Forgery (Client-Fabricated Timestamp)',
    auth: { uid: 'user1', email_verified: true },
    operation: 'create',
    path: 'users/user1/watchDuration/2026-11-28',
    payload: {
      ownerId: 'user1',
      date: '2026-11-28',
      minutes: 45,
      videosCount: 3,
      topCategory: 'Tech',
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    requiresParentUserDoc: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Array Exhaustion & Element Type Poisoning',
    auth: { uid: 'user1', email_verified: true },
    operation: 'create',
    path: 'users/user1/playlists/pl-overflow',
    payload: {
      ownerId: 'user1',
      playlistId: 'pl-overflow',
      title: 'Overflow',
      thumbnail: '',
      videoIds: Array.from({ length: 201 }, (_, i) => `vid_${i}`),
      videoCount: 201,
      isSystem: false,
      createdAt: '__SERVER_TIMESTAMP__',
      updatedAt: '__SERVER_TIMESTAMP__',
    },
    requiresParentUserDoc: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'String Resource Exhaustion (Denial of Wallet)',
    auth: { uid: 'user1', email_verified: true },
    operation: 'create',
    path: 'users/user1/subscriptions/UC123',
    payload: {
      ownerId: 'user1',
      channelId: 'UC123',
      name: 'X'.repeat(5000),
      avatar: '',
      subscriberCount: '1M',
      videoCount: 10,
      verified: true,
      notificationLevel: 'all',
      group: 'Tech',
      createdAt: '__SERVER_TIMESTAMP__',
      updatedAt: '__SERVER_TIMESTAMP__',
    },
    requiresParentUserDoc: true,
    expected: 'PERMISSION_DENIED',
  },
];
