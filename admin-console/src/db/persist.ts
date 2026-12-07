/* IndexedDB, wrapped as two functions.
   The store is written on commit, debounced, and read once at boot. Everything
   about this is best-effort: a private window, cleared site data or a blocked
   origin all give back nothing, and the app seeds instead. Nothing here is
   allowed to throw into React. */

const DB_NAME = 'monocle-admin-console';
const STORE = 'store';
const KEY = 'current';
const SCHEMA_VERSION = 1;

interface Saved { schemaVersion: number; seedVersion: string; savedAt: number; snapshot: string }

export interface Restored { snapshot: string | null; savedAt: number | null; staleFrom: string | null }

function open(): Promise<IDBDatabase | null> {
  return new Promise(resolve => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
}

/** `seedVersion` is a fingerprint of the seed, not a number anybody types. */
export async function load(seedVersion: string): Promise<Restored> {
  const empty: Restored = { snapshot: null, savedAt: null, staleFrom: null };
  const db = await open();
  if (!db) return empty;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(KEY);
      req.onsuccess = () => {
        const v = req.result as Saved | undefined;
        if (!v || v.schemaVersion !== SCHEMA_VERSION) return resolve(empty);
        if (v.seedVersion !== seedVersion) {
          return resolve({ snapshot: null, savedAt: v.savedAt, staleFrom: v.seedVersion ?? 'an earlier build' });
        }
        resolve({ snapshot: v.snapshot, savedAt: v.savedAt, staleFrom: null });
      };
      req.onerror = () => resolve(empty);
    } catch { resolve(empty); }
  });
}

export async function save(snapshot: string, seedVersion: string): Promise<boolean> {
  const db = await open();
  if (!db) return false;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(
        { schemaVersion: SCHEMA_VERSION, seedVersion, savedAt: Date.now(), snapshot } satisfies Saved,
        KEY,
      );
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch { resolve(false); }
  });
}

export async function wipe(): Promise<void> {
  const db = await open();
  if (!db) return;
  try {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(KEY);
  } catch { /* nothing to do */ }
}

/** Debounced writer, so a burst of commits costs one write. */
export function autosave(get: () => string, seedVersion: string, ms = 400): () => void {
  let timer: number | undefined;
  return () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(() => { void save(get(), seedVersion); }, ms) as unknown as number;
  };
}
