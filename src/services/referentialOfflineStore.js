const DB_NAME = "revelacode-referential-cache-v1";
const STORE_NAME = "records";
const DB_VERSION = 1;

let dbPromise;

function nativeDatabase() {
  if (typeof window === "undefined") return null;
  return window.Capacitor?.Plugins?.RevelaLocalDatabase || null;
}

function openBrowserDatabase() {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  if (!dbPromise) {
    dbPromise = new Promise(resolve => {
      let request;
      try {
        request = indexedDB.open(DB_NAME, DB_VERSION);
      } catch {
        resolve(null);
        return;
      }
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "key" });
        }
      };
      request.onsuccess = () => {
        request.result.onversionchange = () => request.result.close();
        resolve(request.result);
      };
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    });
  }
  return dbPromise;
}

export async function readReferentialLocal(key) {
  const safeKey = String(key || "").trim();
  if (!safeKey) return null;

  const native = nativeDatabase();
  if (native?.kvGet) {
    try {
      const result = await native.kvGet({ storeName: "referential", key: safeKey });
      if (result?.value !== undefined && result?.value !== null) return result.value;
    } catch (error) {
      console.warn("Referential SQLite read unavailable; checking browser cache.", error);
    }
  }

  const db = await openBrowserDatabase();
  if (db) {
    try {
      const value = await new Promise(resolve => {
        const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(safeKey);
        request.onsuccess = () => resolve(request.result?.value ?? null);
        request.onerror = () => resolve(null);
      });
      if (value !== null) return value;
    } catch {
      // Continue to the compatibility fallback.
    }
  }

  try {
    const raw = window.localStorage.getItem("revelacode_referential_v1::" + safeKey);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function writeReferentialLocal(key, value) {
  const safeKey = String(key || "").trim();
  if (!safeKey) throw new TypeError("A Referential storage key is required.");

  const native = nativeDatabase();
  if (native?.kvPut) {
    try {
      await native.kvPut({
        storeName: "referential",
        key: safeKey,
        value: { value, savedAt: new Date().toISOString() },
      });
      return { stored: true, engine: "sqlite" };
    } catch (error) {
      console.warn("Referential SQLite write unavailable; using browser cache.", error);
    }
  }

  const db = await openBrowserDatabase();
  if (db) {
    try {
      const stored = await new Promise(resolve => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put({ key: safeKey, value, savedAt: new Date().toISOString() });
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      });
      if (stored) return { stored: true, engine: "indexeddb" };
    } catch {
      // Continue to the compatibility fallback.
    }
  }

  try {
    window.localStorage.setItem("revelacode_referential_v1::" + safeKey, JSON.stringify(value));
    return { stored: true, engine: "localstorage" };
  } catch (error) {
    throw new Error("Could not save Referential data on this device: " + (error?.message || "storage unavailable"));
  }
}
