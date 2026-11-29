const DB_NAME = 'beppho_local_vault_v1';
const DB_VERSION = 1;
const STORE_NAME = 'snapshots';

export interface LocalSyncStats {
  lastSyncedAt: string | null;
  collections: Record<string, number>;
}

function openVaultDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveLocalCollection<T>(key: string, data: T[]): Promise<void> {
  try {
    const db = await openVaultDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const serialized = JSON.parse(
      JSON.stringify(data, (_k, value) => {
        if (value && typeof value === 'object' && 'seconds' in value) {
          return new Date((value.seconds || 0) * 1000).toISOString();
        }
        return value;
      })
    );
    store.put({
      key,
      data: serialized,
      count: data.length,
      updatedAt: new Date().toISOString(),
    });
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    try {
      localStorage.setItem(`beppho_vault_${key}`, JSON.stringify({ data, updatedAt: new Date().toISOString() }));
    } catch {
      // Ignore storage quota errors
    }
  }
}

export async function loadLocalCollection<T>(key: string): Promise<T[]> {
  try {
    const db = await openVaultDB();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(key);
    const result = await new Promise<{ data?: T[] } | undefined>((resolve, reject) => {
      req.onsuccess = () => resolve(req.result as { data?: T[] } | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (result?.data) return result.data;
  } catch {
    // Fallback to localStorage
  }

  try {
    const raw = localStorage.getItem(`beppho_vault_${key}`);
    if (raw) {
      const parsed = JSON.parse(raw) as { data?: T[] };
      return parsed.data || [];
    }
  } catch {
    // Ignore parse error
  }
  return [];
}

export async function getLocalSyncStats(): Promise<LocalSyncStats> {
  const stats: LocalSyncStats = { lastSyncedAt: null, collections: {} };
  try {
    const db = await openVaultDB();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    const rows = await new Promise<Array<{ key: string; count: number; updatedAt: string }>>((resolve, reject) => {
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    db.close();

    for (const row of rows) {
      stats.collections[row.key] = row.count ?? 0;
      if (!stats.lastSyncedAt || row.updatedAt > stats.lastSyncedAt) {
        stats.lastSyncedAt = row.updatedAt;
      }
    }
  } catch {
    // Ignore error
  }
  return stats;
}

export async function exportLocalBackupJson(): Promise<void> {
  const keys = ['branches', 'products', 'rewards', 'bankAccounts', 'orders', 'users', 'promotions', 'notifications'];
  const payload: Record<string, unknown> = {
    exportedAt: new Date().toISOString(),
    app: 'Bếp Phố Cloud + Local Sync Vault',
  };
  for (const key of keys) {
    payload[key] = await loadLocalCollection(key);
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `BepPho_Backup_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
