# Security Specification — FreeTube Cloud Sync (Firestore)

## 1. Data Invariants

1. **Strict Ownership & PII Isolation**: Every document lives under `/users/{userId}` (or a direct subcollection of it). No user can read, list, create, update, or delete any document belonging to another `userId`. Listing `/users` or `/users/{userId}/preferences` is strictly forbidden.
2. **Verified Authentication Mandate**: Every read and write requires `request.auth != null` AND `request.auth.token.email_verified == true`. Unverified accounts or unauthenticated requests are universally denied.
3. **Master Gate Relational Integrity**: No subcollection record (`preferences`, `history`, `liked`, `watchLater`, `savedVideos`, `playlists`, `subscriptions`, `watchDuration`) can be created or updated unless the parent `/users/{userId}` document already exists (`exists(...)`), preventing orphaned records.
4. **Immutable Ownership & Temporal Integrity**: `uid` / `ownerId` and `createdAt` can never be changed after creation. `createdAt == request.time` is enforced on create, and `updatedAt == request.time` is enforced on both create and update.
5. **Strict Schema & Zero Shadow Fields**: Every create checks `hasAll` + `hasOnly`, and every update checks `isValid[Entity](incoming())` plus action-based `affectedKeys().hasOnly(...)`. Every string and array is strictly size-bounded.
6. **Path Variable Hardening**: Every single-document path ID (`userId`, `prefId`, `videoId`, `playlistId`, `channelDocId`, `dateKey`) must pass `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars). `prefId` must equal `'settings'`; `dateKey` must match `^[0-9]{4}-[0-9]{2}-[0-9]{2}$` and equal `incoming().date`.
7. **Secure List Queries**: Every `allow list` rule validates `request.auth.uid == userId && resource.data.ownerId == request.auth.uid` without calling `get()` or `exists()` inside `allow list`.

---

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Path | Adversarial Payload / Action | Expected Result |
|---|---|---|---|---|
| 1 | **Identity Spoofing (Cross-User Write)** | `/users/victim_uid/history/dQw4w9WgXcQ` | Authenticated as `attacker_uid` creating `{ "ownerId": "victim_uid", ... }` | `PERMISSION_DENIED` |
| 2 | **Owner Field Hijack on Own Path** | `/users/attacker_uid/history/dQw4w9WgXcQ` | Authenticated as `attacker_uid` creating `{ "ownerId": "victim_uid", ... }` | `PERMISSION_DENIED` |
| 3 | **Shadow Field Injection (Ghost Field)** | `/users/user1/playlists/pl-1` | Valid playlist fields plus `"isAdmin": true` or `"isVerified": true` | `PERMISSION_DENIED` |
| 4 | **Unverified Email Bypass** | `/users/user1` | `request.auth.uid == "user1"` with `email_verified: false` attempting create/read | `PERMISSION_DENIED` |
| 5 | **PII Blanket Read / Cross-User Get** | `/users/victim_uid` | Authenticated `attacker_uid` calling `getDoc` on `/users/victim_uid` | `PERMISSION_DENIED` |
| 6 | **Orphaned Subcollection Write** | `/users/ghost_uid/watchLater/dQw4w9WgXcQ` | Creating a Watch Later doc when `/users/ghost_uid` does not exist | `PERMISSION_DENIED` |
| 7 | **ID Poisoning (1.5KB / Illegal Chars)** | `/users/user1/history/../../etc$passwd` | Document ID containing illegal characters or exceeding 128 chars | `PERMISSION_DENIED` |
| 8 | **Value Poisoning on Update** | `/users/user1/history/dQw4w9WgXcQ` | Updating `watchedProgress` to `"100%"` (string) or `9999` (out of 0..100 range) | `PERMISSION_DENIED` |
| 9 | **Immutable Field Tampering** | `/users/user1/playlists/pl-1` | Updating `createdAt` or `ownerId` or `playlistId` after creation | `PERMISSION_DENIED` |
| 10 | **Timestamp Forgery** | `/users/user1/watchDuration/2026-11-28` | Creating/updating with client-fabricated `createdAt`/`updatedAt` != `request.time` | `PERMISSION_DENIED` |
| 11 | **Array Exhaustion / Type Poisoning** | `/users/user1/playlists/pl-1` | Setting `videoIds` to 201 items or `[12345]` (non-string first element) | `PERMISSION_DENIED` |
| 12 | **String Resource Exhaustion (Denial of Wallet)** | `/users/user1/subscriptions/UC123` | Setting `name` to a 5000-character string exceeding `maxLength: 200` | `PERMISSION_DENIED` |
