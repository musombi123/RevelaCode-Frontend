import { readAccessToken, readTokenType } from "../auth/tokenStorage.mjs";

const DB_NAME = "revelacode-referential-cache-v1";
const STORE_NAME = "records";
const DB_VERSION = 1;

let dbPromise;

function nativeDatabase() {
  if (typeof window === "undefined") return null;
  return window.Capacitor?.Plugins?.RevelaLocalDatabase || null;
}

function desktopDatabaseInvoke() {
  if (typeof window === "undefined") return null;
  const invoke = window.__TAURI__?.core?.invoke;
  return typeof invoke === "function" ? invoke : null;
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
      if (result?.value !== undefined && result?.value !== null) return result.value?.value ?? result.value;
    } catch (error) {
      console.warn("Referential SQLite read unavailable; checking browser cache.", error);
    }
  }

  const invoke = desktopDatabaseInvoke();
  if (invoke) {
    try {
      const result = await invoke("offline_kv_get", { storeName: "referential", key: safeKey });
      if (result?.value !== undefined && result?.value !== null) return result.value?.value ?? result.value;
    } catch (error) {
      console.warn("Referential desktop SQLite read unavailable; checking browser cache.", error);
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

  const invoke = desktopDatabaseInvoke();
  if (invoke) {
    try {
      await invoke("offline_kv_put", {
        storeName: "referential",
        key: safeKey,
        value: { value, savedAt: new Date().toISOString() },
      });
      return { stored: true, engine: "sqlite" };
    } catch (error) {
      console.warn("Referential desktop SQLite write unavailable; using browser cache.", error);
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

const API = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_REVELACODE_URL ||
  import.meta.env.VITE_BACKEND_URL ||
  "https://revelacode-backend.onrender.com"
).replace(/\/+$/, "");

function referentialAuthHeaders(json = false) {
  const token = readAccessToken();
  const headers = { Accept: "application/json" };
  if (json) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `${readTokenType() || "Bearer"} ${token}`;
  return headers;
}

export async function pushReferentialChain(userId, chain) {
  if (!userId || userId === "guest" || !chain?.id) return { synced: false, reason: "authentication-required" };
  if (typeof navigator !== "undefined" && navigator.onLine === false) return { synced: false, reason: "offline" };
  const response = await fetch(API + "/api/study/referential/chains", {
    method: "POST",
    headers: referentialAuthHeaders(true),
    credentials: "include",
    body: JSON.stringify(chain),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.message || payload?.error || "Referential synchronization failed.");
  return { synced: true, chain: payload?.chain || { ...chain, syncStatus: "synced" } };
}

export async function synchronizeReferentialChains(userId, localChains = []) {
  const local = Array.isArray(localChains) ? localChains : [];
  if (!userId || userId === "guest" || (typeof navigator !== "undefined" && navigator.onLine === false)) return local;
  const response = await fetch(API + "/api/study/referential/chains", {
    method: "GET",
    headers: referentialAuthHeaders(),
    credentials: "include",
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.message || payload?.error || "Could not download synchronized research.");
  const remote = Array.isArray(payload?.chains) ? payload.chains : [];
  const merged = new Map();
  for (const chain of remote) if (chain?.id) merged.set(String(chain.id), { ...chain, syncStatus: "synced" });
  for (const chain of local) {
    if (!chain?.id) continue;
    if (chain.syncStatus === "local-only") {
      merged.set(String(chain.id), chain);
      continue;
    }
    const remoteChain = merged.get(String(chain.id));
    const localTime = Date.parse(chain.updatedAt || 0) || 0;
    const remoteTime = Date.parse(remoteChain?.updatedAt || 0) || 0;
    if (!remoteChain || localTime >= remoteTime) {
      try {
        const result = await pushReferentialChain(userId, chain);
        merged.set(String(chain.id), { ...chain, ...(result.chain || {}), syncStatus: "synced" });
      } catch {
        merged.set(String(chain.id), { ...chain, syncStatus: "pending" });
      }
    }
  }
  return [...merged.values()].sort((a, b) => (Date.parse(b.updatedAt || 0) || 0) - (Date.parse(a.updatedAt || 0) || 0)).slice(0, 100);
}
