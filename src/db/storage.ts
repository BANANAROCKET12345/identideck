import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  sanitizeVaultData,
  type SyncConfig,
  type VaultData,
} from '../types/vault';

const DB_NAME = 'identideck-vault-db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';

const KEYS = {
  vault: 'identideck_vault_v1',
  syncConfig: 'identideck_sync_config_v1',
  prePullSnapshot: 'identideck_pre_pull_snapshot_v1',
  deviceKey: 'identideck_device_key_v1',
  unreadableVaultBackup: 'identideck_vault_unreadable_backup_v1',
} as const;

interface IdentiDeckDB extends DBSchema {
  kv: {
    key: string;
    value: unknown;
  };
}

let dbPromise: Promise<IDBPDatabase<IdentiDeckDB>> | null = null;

function isIndexedDbSupported(): boolean {
  try {
    return typeof globalThis !== 'undefined' && typeof globalThis.indexedDB !== 'undefined';
  } catch {
    return false;
  }
}

async function getDb(): Promise<IDBPDatabase<IdentiDeckDB> | null> {
  if (!isIndexedDbSupported()) return null;
  try {
    if (!dbPromise) {
      dbPromise = openDB<IdentiDeckDB>(DB_NAME, DB_VERSION, {
        upgrade(db) {
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        },
      });
    }
    return await dbPromise;
  } catch {
    dbPromise = null;
    return null;
  }
}

function readLocalStorage<T>(key: string): T | null {
  try {
    if (typeof globalThis.localStorage === 'undefined') return null;
    const raw = globalThis.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeLocalStorage(key: string, value: unknown): void {
  try {
    if (typeof globalThis.localStorage === 'undefined') return;
    globalThis.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota or private mode; ignore gracefully
  }
}

function removeLocalStorage(key: string): void {
  try {
    if (typeof globalThis.localStorage === 'undefined') return;
    globalThis.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

async function kvGet<T>(key: string): Promise<T | null> {
  const db = await getDb();
  if (db) {
    try {
      const value = await db.get(STORE_NAME, key);
      if (value !== undefined && value !== null) {
        return value as T;
      }
    } catch {
      // Fallback to localStorage below
    }
  }
  return readLocalStorage<T>(key);
}

async function kvSet(key: string, value: unknown): Promise<void> {
  // Always mirror to localStorage as synchronous backup & fallback
  writeLocalStorage(key, value);
  const db = await getDb();
  if (db) {
    try {
      await db.put(STORE_NAME, value, key);
    } catch {
      // Already written to localStorage
    }
  }
}

async function kvDelete(key: string): Promise<void> {
  removeLocalStorage(key);
  const db = await getDb();
  if (db) {
    try {
      await db.delete(STORE_NAME, key);
    } catch {
      // Ignore
    }
  }
}

/* --------------------------------------------------------------------------
 * Vault at-rest encryption
 *
 * The vault (and the pre-pull snapshot) are sealed with the same
 * non-extractable device key as the sync token, so a copy of the browser's
 * storage files is unreadable elsewhere. Plaintext vaults from older versions
 * load normally and are sealed on the next save. Without IndexedDB (no device
 * key) the vault is stored as before. If a sealed vault ever cannot be opened,
 * the ciphertext is copied to a backup key first and is never overwritten.
 * ------------------------------------------------------------------------ */

interface SealedVaultRecord {
  sealedVault: SealedToken;
}

function isSealedVaultRecord(value: unknown): value is SealedVaultRecord {
  return Boolean(value && typeof value === 'object' && isSealedToken((value as SealedVaultRecord).sealedVault));
}

function asVault(raw: unknown): VaultData | null {
  if (!raw || typeof raw !== 'object') return null;
  const v = raw as VaultData;
  if (!Array.isArray(v.identities) || !Array.isArray(v.bindings)) return null;
  return sanitizeVaultData(v);
}

async function sealVault(vault: VaultData): Promise<SealedVaultRecord | VaultData> {
  const clean = sanitizeVaultData(vault);
  const sealed = await sealToken(JSON.stringify(clean));
  return sealed ? { sealedVault: sealed } : clean;
}

async function readVaultRecord(key: string): Promise<VaultData | null> {
  const raw = await kvGet<unknown>(key);
  if (!raw) return null;
  if (!isSealedVaultRecord(raw)) return asVault(raw);
  const json = await unsealToken(raw.sealedVault);
  if (json) {
    try {
      return asVault(JSON.parse(json));
    } catch {
      // fall through to the backup path
    }
  }
  if (key === KEYS.vault) {
    // Keep the unreadable ciphertext safe before the app starts fresh.
    await kvSet(KEYS.unreadableVaultBackup, { ...raw, backedUpAt: Date.now() });
  }
  return null;
}

let vaultWriteChain: Promise<void> = Promise.resolve();

export async function loadVaultFromStorage(): Promise<VaultData | null> {
  return readVaultRecord(KEYS.vault);
}

export function saveVaultToStorage(vault: VaultData): Promise<void> {
  vaultWriteChain = vaultWriteChain
    .catch(() => undefined)
    .then(async () => kvSet(KEYS.vault, await sealVault(vault)));
  return vaultWriteChain;
}

/* --------------------------------------------------------------------------
 * Sync token at-rest encryption
 *
 * The Personal Access Token is never written to storage in plaintext. It is
 * sealed with AES-256-GCM under a per-device key that is generated as a
 * NON-EXTRACTABLE WebCrypto CryptoKey and kept only in IndexedDB. The raw key
 * bytes cannot be read back out by any script, so copying localStorage / the
 * IndexedDB files to another machine does not reveal the token.
 * Limits (stated honestly): code running inside this origin can still ask the
 * browser to decrypt with the key, so this protects data at rest, not against
 * an XSS on the live page. Without IndexedDB the token stays in memory only.
 * ------------------------------------------------------------------------ */

interface SealedToken {
  v: 1;
  iv: string;
  data: string;
}

type StoredSyncConfig = Omit<SyncConfig, 'token'> & {
  token?: string;
  tokenSealed?: SealedToken;
};

type DeviceKeyProvider = () => Promise<CryptoKey | null>;

function toB64(bytes: Uint8Array): string {
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin);
}

function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

const isCryptoKey = (value: unknown): value is CryptoKey =>
  Boolean(value) && typeof value === 'object' && 'algorithm' in (value as object);

async function loadOrCreateDeviceKey(): Promise<CryptoKey | null> {
  const subtle = globalThis.crypto?.subtle;
  const db = await getDb();
  if (!subtle || !db) return null;
  try {
    const existing = await db.get(STORE_NAME, KEYS.deviceKey);
    if (isCryptoKey(existing)) return existing;
    const key = await subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
      'encrypt',
      'decrypt',
    ]);
    try {
      // `add` only succeeds if no key exists yet. If another tab created one in
      // the meantime, use theirs: two different keys would make one side's
      // sealed data unreadable.
      await db.add(STORE_NAME, key, KEYS.deviceKey);
      return key;
    } catch {
      const winner = await db.get(STORE_NAME, KEYS.deviceKey);
      return isCryptoKey(winner) ? winner : null;
    }
  } catch {
    return null;
  }
}

// Concurrent saves in this tab share one lookup instead of each generating a key.
let deviceKeyPromise: Promise<CryptoKey | null> | null = null;

function idbDeviceKeyProvider(): Promise<CryptoKey | null> {
  if (!deviceKeyPromise) {
    deviceKeyPromise = loadOrCreateDeviceKey().then((key) => {
      if (!key) deviceKeyPromise = null; // allow a retry later
      return key;
    });
  }
  return deviceKeyPromise;
}

let deviceKeyProvider: DeviceKeyProvider = idbDeviceKeyProvider;

/** Test hook: swap the device-key source (jsdom has no IndexedDB). */
export function setDeviceKeyProviderForTesting(provider: DeviceKeyProvider | null): void {
  deviceKeyProvider = provider ?? idbDeviceKeyProvider;
}

async function sealToken(token: string): Promise<SealedToken | null> {
  const key = await deviceKeyProvider();
  if (!key) return null;
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const cipher = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(token),
  );
  return { v: 1, iv: toB64(iv), data: toB64(new Uint8Array(cipher)) };
}

async function unsealToken(sealed: SealedToken): Promise<string> {
  try {
    const key = await deviceKeyProvider();
    if (!key) return '';
    const plain = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromB64(sealed.iv) },
      key,
      fromB64(sealed.data),
    );
    return new TextDecoder().decode(plain);
  } catch {
    return '';
  }
}

function isSealedToken(value: unknown): value is SealedToken {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return v.v === 1 && typeof v.iv === 'string' && typeof v.data === 'string';
}

export async function loadSyncConfigFromStorage(): Promise<SyncConfig | null> {
  const raw = await kvGet<StoredSyncConfig>(KEYS.syncConfig);
  if (!raw || typeof raw !== 'object') return null;

  let token = '';
  if (isSealedToken(raw.tokenSealed)) {
    token = await unsealToken(raw.tokenSealed);
  } else if (typeof raw.token === 'string' && raw.token) {
    // Legacy plaintext token from an older version: use it once, then re-save
    // sealed so the plaintext copy is wiped from storage.
    token = raw.token;
  }

  const config: SyncConfig = {
    provider: raw.provider === 'gitee' ? 'gitee' : 'github',
    token,
    gistId: typeof raw.gistId === 'string' ? raw.gistId : '',
    ...(typeof raw.lastSyncedAt === 'number' ? { lastSyncedAt: raw.lastSyncedAt } : {}),
    ...(typeof raw.lastRemoteUpdatedAt === 'number'
      ? { lastRemoteUpdatedAt: raw.lastRemoteUpdatedAt }
      : {}),
  };

  if (typeof raw.token === 'string' && raw.token) {
    await saveSyncConfigToStorage(config);
  }
  return config;
}

// Saves are chained so rapid edits (typing a token) land in order.
let syncConfigWriteChain: Promise<void> = Promise.resolve();

export function saveSyncConfigToStorage(config: SyncConfig): Promise<void> {
  syncConfigWriteChain = syncConfigWriteChain
    .catch(() => undefined)
    .then(() => writeSyncConfig(config));
  return syncConfigWriteChain;
}

async function writeSyncConfig(config: SyncConfig): Promise<void> {
  const { token, ...rest } = config;
  const stored: StoredSyncConfig = { ...rest, token: '' };
  const cleanToken = token.trim();
  if (cleanToken) {
    const sealed = await sealToken(cleanToken);
    if (sealed) stored.tokenSealed = sealed;
  }
  await kvSet(KEYS.syncConfig, stored);
}

export async function savePrePullSnapshot(vault: VaultData): Promise<void> {
  await kvSet(KEYS.prePullSnapshot, await sealVault(vault));
}

export async function loadPrePullSnapshot(): Promise<VaultData | null> {
  return readVaultRecord(KEYS.prePullSnapshot);
}

export async function clearPrePullSnapshot(): Promise<void> {
  await kvDelete(KEYS.prePullSnapshot);
}

export async function clearAllVaultStorage(): Promise<void> {
  await Promise.all([
    kvDelete(KEYS.vault),
    kvDelete(KEYS.syncConfig),
    kvDelete(KEYS.prePullSnapshot),
    kvDelete(KEYS.deviceKey),
  ]);
}
