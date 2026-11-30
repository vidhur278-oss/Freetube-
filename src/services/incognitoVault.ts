import { IncognitoVaultData } from '../types';

const VAULT_STORAGE_KEY = 'ft_inc_vault_v1';
const KEYSTORE_DB_NAME = 'freetube_incognito_keystore';
const KEYSTORE_STORE_NAME = 'keys';
const KEYSTORE_KEY_ID = 'vault_aes256_gcm_v1';

interface EncryptedVaultEnvelope {
  v: number;
  iv: string;
  ct: string;
}

export function createEmptyIncognitoVault(): IncognitoVaultData {
  return {
    version: 1,
    historyVideos: [],
    searchHistory: [],
    likedVideos: [],
    watchLaterVideos: [],
    savedPlaylistVideos: [],
    customPlaylists: [],
    subscribedChannels: [],
    algorithmProfile: null,
    updatedAt: Date.now(),
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, Array.from(chunk));
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function openKeystoreDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(KEYSTORE_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(KEYSTORE_STORE_NAME)) {
        db.createObjectStore(KEYSTORE_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open keystore'));
  });
}

async function readKeyFromIdb(): Promise<CryptoKey | null> {
  const db = await openKeystoreDb();
  try {
    return await new Promise<CryptoKey | null>((resolve, reject) => {
      const tx = db.transaction(KEYSTORE_STORE_NAME, 'readonly');
      const store = tx.objectStore(KEYSTORE_STORE_NAME);
      const req = store.get(KEYSTORE_KEY_ID);
      req.onsuccess = () => resolve((req.result as CryptoKey) || null);
      req.onerror = () => reject(req.error || new Error('Failed to read key'));
    });
  } finally {
    db.close();
  }
}

async function writeKeyToIdb(key: CryptoKey): Promise<void> {
  const db = await openKeystoreDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(KEYSTORE_STORE_NAME, 'readwrite');
      const store = tx.objectStore(KEYSTORE_STORE_NAME);
      store.put(key, KEYSTORE_KEY_ID);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to store key'));
    });
  } finally {
    db.close();
  }
}

async function deleteKeyFromIdb(): Promise<void> {
  const db = await openKeystoreDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(KEYSTORE_STORE_NAME, 'readwrite');
      const store = tx.objectStore(KEYSTORE_STORE_NAME);
      store.delete(KEYSTORE_KEY_ID);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to delete key'));
    });
  } finally {
    db.close();
  }
}

let cachedKey: CryptoKey | null = null;
let writeChain: Promise<void> = Promise.resolve();

async function getOrCreateVaultKey(): Promise<CryptoKey> {
  if (cachedKey) return cachedKey;

  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Web Crypto API is unavailable in this environment');
  }

  try {
    const existing = await readKeyFromIdb();
    if (existing) {
      cachedKey = existing;
      return existing;
    }
  } catch {
    // IndexedDB unavailable or blocked — fall back to ephemeral in-memory key for this session
  }

  const generated = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false, // Non-extractable key: raw bytes cannot be exported via JavaScript
    ['encrypt', 'decrypt']
  );

  cachedKey = generated;
  try {
    await writeKeyToIdb(generated);
  } catch {
    // Still works securely in-memory for the active session
  }

  return generated;
}

function sanitizeLoadedVault(raw: unknown): IncognitoVaultData {
  const empty = createEmptyIncognitoVault();
  if (!raw || typeof raw !== 'object') return empty;
  const obj = raw as Partial<IncognitoVaultData>;
  return {
    version: 1,
    historyVideos: Array.isArray(obj.historyVideos) ? obj.historyVideos.slice(0, 200) : [],
    searchHistory: Array.isArray(obj.searchHistory)
      ? obj.searchHistory.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 30)
      : [],
    likedVideos: Array.isArray(obj.likedVideos) ? obj.likedVideos.slice(0, 300) : [],
    watchLaterVideos: Array.isArray(obj.watchLaterVideos) ? obj.watchLaterVideos.slice(0, 300) : [],
    savedPlaylistVideos: Array.isArray(obj.savedPlaylistVideos) ? obj.savedPlaylistVideos.slice(0, 400) : [],
    customPlaylists: Array.isArray(obj.customPlaylists) ? obj.customPlaylists.slice(0, 50) : [],
    subscribedChannels: Array.isArray(obj.subscribedChannels) ? obj.subscribedChannels.slice(0, 200) : [],
    algorithmProfile:
      obj.algorithmProfile && typeof obj.algorithmProfile === 'object' ? obj.algorithmProfile : null,
    updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : Date.now(),
  };
}

export function hasEncryptedIncognitoVault(): boolean {
  try {
    return Boolean(localStorage.getItem(VAULT_STORAGE_KEY));
  } catch {
    return false;
  }
}

export async function loadIncognitoVault(): Promise<IncognitoVaultData> {
  let rawEnvelope: string | null = null;
  try {
    rawEnvelope = localStorage.getItem(VAULT_STORAGE_KEY);
  } catch {
    return createEmptyIncognitoVault();
  }

  if (!rawEnvelope) {
    return createEmptyIncognitoVault();
  }

  try {
    const parsed = JSON.parse(rawEnvelope) as Partial<EncryptedVaultEnvelope>;
    if (!parsed || typeof parsed.iv !== 'string' || typeof parsed.ct !== 'string') {
      return createEmptyIncognitoVault();
    }

    const key = await getOrCreateVaultKey();
    const iv = base64ToBytes(parsed.iv);
    const ciphertext = base64ToBytes(parsed.ct);

    const plainBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      ciphertext
    );
    const jsonStr = new TextDecoder().decode(plainBuffer);
    return sanitizeLoadedVault(JSON.parse(jsonStr));
  } catch {
    // Key was rotated or ciphertext was corrupted — start cleanly with a fresh vault
    try {
      localStorage.removeItem(VAULT_STORAGE_KEY);
    } catch {}
    return createEmptyIncognitoVault();
  }
}

export function saveIncognitoVault(data: IncognitoVaultData): Promise<void> {
  const payload: IncognitoVaultData = {
    ...sanitizeLoadedVault(data),
    updatedAt: Date.now(),
  };

  writeChain = writeChain
    .catch(() => {})
    .then(async () => {
      try {
        const key = await getOrCreateVaultKey();
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const encoded = new TextEncoder().encode(JSON.stringify(payload));
        const encryptedBuffer = await crypto.subtle.encrypt(
          { name: 'AES-GCM', iv },
          key,
          encoded
        );

        const envelope: EncryptedVaultEnvelope = {
          v: 1,
          iv: bytesToBase64(iv),
          ct: bytesToBase64(new Uint8Array(encryptedBuffer)),
        };

        localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(envelope));
      } catch (err) {
        console.warn('Failed to encrypt and save Incognito vault:', err);
      }
    });

  return writeChain;
}

/**
 * Cryptographically erases the Incognito vault by deleting both the
 * encrypted ciphertext and the non-extractable AES-256-GCM key in IndexedDB.
 */
export async function destroyIncognitoVault(): Promise<void> {
  writeChain = writeChain.catch(() => {});
  await writeChain;

  cachedKey = null;
  try {
    localStorage.removeItem(VAULT_STORAGE_KEY);
  } catch {}
  try {
    await deleteKeyFromIdb();
  } catch {}
}
