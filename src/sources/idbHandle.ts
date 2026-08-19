const DB_NAME = 'nightwave';
const STORE = 'handles';
const KEY = 'musicRoot';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const request = fn(db.transaction(STORE, mode).objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }),
  );
}

export function saveRootHandle(handle: FileSystemDirectoryHandle): Promise<unknown> {
  return tx('readwrite', (store) => store.put(handle, KEY));
}

export function loadRootHandle(): Promise<FileSystemDirectoryHandle | undefined> {
  return tx<FileSystemDirectoryHandle | undefined>('readonly', (store) => store.get(KEY));
}

export function clearRootHandle(): Promise<unknown> {
  return tx('readwrite', (store) => store.delete(KEY));
}