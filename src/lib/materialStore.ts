import type { MaterialDoc } from '../types';

const DB_NAME = 'skilltrail.materials';
const STORE = 'materials';

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open the local material store.'));
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | undefined> {
  if (!hasIndexedDb()) return undefined;
  const db = await openDb();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      let result: T | undefined;
      if (request) {
        request.onsuccess = () => {
          result = request.result;
        };
        request.onerror = () => reject(request.error ?? new Error('Material store request failed.'));
      }
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error ?? new Error('Material store transaction failed.'));
      tx.onabort = () => reject(tx.error ?? new Error('Material store transaction aborted.'));
    });
  } finally {
    db.close();
  }
}

export async function saveMaterialDoc(doc: MaterialDoc): Promise<void> {
  await withStore('readwrite', (store) => {
    store.put(doc);
  });
}

export async function loadMaterialDoc(id: string): Promise<MaterialDoc | null> {
  const result = await withStore<MaterialDoc>('readonly', (store) => store.get(id));
  return result ?? null;
}

export async function loadMaterialDocs(ids: string[]): Promise<MaterialDoc[]> {
  if (!hasIndexedDb() || ids.length === 0) return [];
  const docs = await Promise.all(ids.map((id) => loadMaterialDoc(id)));
  return docs.filter((doc): doc is MaterialDoc => Boolean(doc));
}

export async function deleteMaterialDoc(id: string): Promise<void> {
  await withStore('readwrite', (store) => {
    store.delete(id);
  });
}

export async function listMaterialCount(): Promise<number> {
  const result = await withStore<number>('readonly', (store) => store.count());
  return result ?? 0;
}
