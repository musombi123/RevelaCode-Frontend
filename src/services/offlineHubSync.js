import { saveLocally } from "./revelaOfflineDatabase.js";

const DB_NAME = "revelacode-offline-workspace-v1";
const DB_VERSION = 1;
const CACHE_TTL = 14 * 24 * 60 * 60 * 1000;
const QUEUE_STORE = "mutations";
const CACHE_STORE = "apiCache";
const SESSION_STORE = "sessions";
const ACTIVITY_STORE = "activity";
const locks = new Set();

function hasIndexedDb() {
  return typeof indexedDB !== "undefined";
}

function safeScope(scope) {
  return String(scope || "").trim().replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
}

export function offlineScopeForUser(user, tenantId = "") {
  const id = user && (user.id || user._id || user.user_id || user.userId || user.uid);
  if (id === undefined || id === null || String(id).trim() === "") return "";
  const base = "user:" + safeScope(id);
  return tenantId ? base + ":tenant:" + safeScope(tenantId) : base;
}

export function isBrowserOffline() {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

function openDatabase() {
  if (!hasIndexedDb()) return Promise.resolve(null);
  return new Promise((resolve) => {
    let settled = false;
    let timeoutId = null;
    const finish = (db) => {
      if (settled) {
        // A request may succeed after the timeout/blocked fallback was selected.
        try { db?.close(); } catch { /* ignore late database handles */ }
        return;
      }
      settled = true;
      if (timeoutId !== null) clearTimeout(timeoutId);
      if (db) db.onversionchange = () => db.close();
      resolve(db || null);
    };

    // A blocked or stalled IndexedDB open fails closed; real records are never written to localStorage.
    timeoutId = setTimeout(() => finish(null), 1800);
    let request;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      finish(null);
      return;
    }

    request.onupgradeneeded = () => {
      try {
        const db = request.result;
        if (!db.objectStoreNames.contains(QUEUE_STORE)) db.createObjectStore(QUEUE_STORE, { keyPath: "id" });
        if (!db.objectStoreNames.contains(CACHE_STORE)) db.createObjectStore(CACHE_STORE, { keyPath: "key" });
        if (!db.objectStoreNames.contains(SESSION_STORE)) db.createObjectStore(SESSION_STORE, { keyPath: "key" });
        if (!db.objectStoreNames.contains(ACTIVITY_STORE)) db.createObjectStore(ACTIVITY_STORE, { keyPath: "id" });
      } catch {
        finish(null);
      }
    };
    request.onsuccess = () => finish(request.result);
    request.onerror = () => finish(null);
    request.onblocked = () => finish(null);
  });
}

async function nativeStoreCall(method, payload = {}) {
  if (typeof window === "undefined") return null;
  const plugin = window.Capacitor?.Plugins?.RevelaLocalDatabase;
  if (plugin && typeof plugin[method] === "function") {
    return plugin[method](payload);
  }
  const invoke = window.__TAURI__?.core?.invoke;
  if (typeof invoke === "function") {
    const commands = {
      kvGet: "offline_kv_get",
      kvPut: "offline_kv_put",
      kvDelete: "offline_kv_delete",
      kvList: "offline_kv_list",
    };
    const command = commands[method];
    if (command) return invoke(command, payload);
  }
  return null;
}

async function storeGet(storeName, key) {
  try {
    const native = await nativeStoreCall("kvGet", { storeName, key });
    if (native !== null) return native && Object.prototype.hasOwnProperty.call(native, "value") ? native.value : native;
    const db = await openDatabase();
    if (!db) return null;
    return await new Promise((resolve, reject) => {
      const request = db.transaction(storeName, "readonly").objectStore(storeName).get(key);
      request.onsuccess = () => {
        const value = request.result || null;
        db.close();
        resolve(value);
      };
      request.onerror = () => {
        db.close();
        reject(request.error);
      };
    });
  } catch (error) {
    console.warn("[Offline workspace] Durable local read failed:", error);
    return null;
  }
}

async function storePut(storeName, item) {
  const key = item?.key || item?.id;
  if (!key) return false;
  try {
    const native = await nativeStoreCall("kvPut", { storeName, key, value: item });
    if (native !== null) return native?.saved !== false && native !== false;
    const db = await openDatabase();
    if (!db) return false;
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, "readwrite");
      transaction.objectStore(storeName).put(item);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error || new Error("Offline storage transaction aborted."));
    });
    db.close();
    return true;
  } catch (error) {
    console.warn("[Offline workspace] Durable local write failed:", error);
    return false;
  }
}

async function storeDelete(storeName, key) {
  try {
    const native = await nativeStoreCall("kvDelete", { storeName, key });
    if (native !== null) return;
    const db = await openDatabase();
    if (!db) return;
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, "readwrite");
      transaction.objectStore(storeName).delete(key);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error || new Error("Offline storage transaction aborted."));
    });
    db.close();
  } catch (error) {
    console.warn("[Offline workspace] Durable local delete failed:", error);
  }
}

async function storeAll(storeName) {
  try {
    const native = await nativeStoreCall("kvList", { storeName });
    if (native !== null) return Array.isArray(native?.items) ? native.items : Array.isArray(native) ? native : [];
    const db = await openDatabase();
    if (!db) return [];
    return await new Promise((resolve, reject) => {
      const request = db.transaction(storeName, "readonly").objectStore(storeName).getAll();
      request.onsuccess = () => {
        const values = Array.isArray(request.result) ? request.result : [];
        db.close();
        resolve(values);
      };
      request.onerror = () => {
        db.close();
        reject(request.error);
      };
    });
  } catch (error) {
    console.warn("[Offline workspace] Durable local list failed:", error);
    return [];
  }
}

function readHeader(headers, name) {
  if (headers && typeof headers.get === "function") return headers.get(name) || "";
  const target = String(name).toLowerCase();
  const entry = Object.entries(headers || {}).find(([key]) => String(key).toLowerCase() === target);
  return entry ? String(entry[1] || "") : "";
}

function emitChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("revelacode:offline-sync-change"));
  }
}

function isSensitiveOrUnsafePath(url) {
  let path = "";
  try {
    path = new URL(url, typeof window !== "undefined" ? window.location.origin : "https://localhost").pathname.toLowerCase();
  } catch {
    path = String(url || "").toLowerCase();
  }
  return /\/(auth|login|logout|password|token|otp|checkout|payment|payments|wallet|billing|subscription|subscriptions|entitlement|entitlements|fees|invoice|invoices|receipt|receipts|reconcile|refund|admin|moderation|verification|review|invite|invitations|permissions|access|hr|attendance|employees?|payroll|salary|media|upload|documents?\/upload)(\/|$)/i.test(path);
}

function hasSensitivePayload(value, depth = 0) {
  if (!value || typeof value !== "object" || depth > 8) return false;
  if (Array.isArray(value)) return value.some((item) => hasSensitivePayload(item, depth + 1));
  return Object.entries(value).some(([key, item]) =>
    /password|passkey|token|secret|otp|pin|credential|authorization|auth_code|private_key/i.test(key) ||
    hasSensitivePayload(item, depth + 1)
  );
}


export function shouldQueueOfflineMutation(url, method, body) {
  const verb = String(method || "GET").toUpperCase();
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(verb)) return false;
  if (body === undefined || body === null || typeof body === "string") return false;
  if (hasSensitivePayload(body)) return false;
  if (typeof FormData !== "undefined" && body instanceof FormData) return false;
  if (body instanceof Blob || body instanceof ArrayBuffer || body instanceof URLSearchParams) return false;
  let path = "";
  try { path = new URL(url, typeof window !== "undefined" ? window.location.origin : "https://localhost").pathname.toLowerCase(); }
  catch { return false; }
  if (isSensitiveOrUnsafePath(path)) return false;
  // Domain events are handled by mapOfflineDomainMutation() and the
  // authenticated /sync/batch receipt system. Do not fall back to replaying
  // arbitrary hub URLs: most endpoints do not yet guarantee idempotency.
  // A profile PUT is state-setting, while history POST has a server-side
  // stable-entry-ID duplicate check.
  const profileWrite = path === "/api/jumuiya/identity/profile" && verb === "PUT";
  const historyWrite = path === "/api/user/history" && verb === "POST";
  return (profileWrite || historyWrite) && Boolean(path);
}

export function createOfflineQueuedError({ needsReview = false } = {}) {
  const error = new Error(
    needsReview
      ? "Saved ✓ on this device. The connection ended before the server confirmed the result. Verify the record first, then approve a retry to prevent duplicates."
      : "Saved ✓. This change will sync automatically when your connection returns.",
  );
  error.name = "OfflineQueuedError";
  error.status = 0;
  error.code = needsReview ? "offline_reconciliation_required" : "offline_queued";
  error.queued = true;
  error.needsReview = needsReview;
  return error;
}

export async function readCachedApiResponse(scope, url) {
  const owner = safeScope(scope);
  if (!owner || isSensitiveOrUnsafePath(url)) return { hit: false, payload: null };
  const key = owner + "::" + String(url);
  const item = await storeGet(CACHE_STORE, key);
  if (!item || !Number.isFinite(item.savedAt) || Date.now() - item.savedAt > CACHE_TTL) {
    if (item) await storeDelete(CACHE_STORE, key);
    return { hit: false, payload: null };
  }
  return { hit: true, payload: item.payload, savedAt: item.savedAt };
}

export async function writeCachedApiResponse(scope, url, payload) {
  const owner = safeScope(scope);
  if (!owner || isSensitiveOrUnsafePath(url)) return false;
  if (payload === undefined) return false;
  const key = owner + "::" + String(url);
  const saved = await storePut(CACHE_STORE, { key, scope: owner, url: String(url), payload, savedAt: Date.now() });
  if (saved) emitChange();
  return saved;
}

export function mapOfflineDomainMutation(url, method, body) {
  const verb = String(method || "GET").toUpperCase();
  if (!["POST", "PUT", "PATCH"].includes(verb) || !body || typeof body !== "object" || Array.isArray(body)) return null;
  if (hasSensitivePayload(body) || (typeof FormData !== "undefined" && body instanceof FormData)) return null;

  let path = "";
  try {
    path = new URL(url, typeof window !== "undefined" ? window.location.origin : "https://localhost").pathname;
  } catch {
    return null;
  }
  const segments = path.split("/").filter(Boolean);
  if (segments[0] !== "api" || segments[1] !== "jumuiya") return null;
  const module = segments[2];
  const rest = segments.slice(3);
  const record = { ...body };
  let event = null;

  if (module === "elimu") {
    if (rest.length === 1 && rest[0] === "students" && verb === "POST") {
      event = { module: "elimu", entity: "student", operation: "create" };
    } else if (rest.length === 2 && rest[0] === "students" && ["PUT", "PATCH"].includes(verb)) {
      event = { module: "elimu", entity: "student", operation: "update", recordId: decodeURIComponent(rest[1]) };
    } else if (rest.length === 1 && rest[0] === "fees" && verb === "POST") {
      event = { module: "elimu", entity: "fee", operation: "append" };
    } else if (rest.length === 1 && rest[0] === "attendance" && verb === "POST") {
      event = { module: "elimu", entity: "attendance", operation: "append" };
    } else if (rest.length === 1 && rest[0] === "assessments" && verb === "POST") {
      event = { module: "elimu", entity: "assessment", operation: "append" };
    }
  } else if (module === "biashara") {
    if (rest.length === 1 && rest[0] === "products" && verb === "POST") {
      event = { module: "biashara", entity: "product", operation: "create" };
    } else if (rest.length === 2 && rest[0] === "products" && ["PUT", "PATCH"].includes(verb)) {
      event = { module: "biashara", entity: "product", operation: "update", recordId: decodeURIComponent(rest[1]) };
    } else if (rest.length === 3 && rest[0] === "inventory" && rest[2] === "adjust" && verb === "POST") {
      event = { module: "biashara", entity: "inventory", operation: "adjust" };
      record.product_id = decodeURIComponent(rest[1]);
    } else if (rest.length === 1 && rest[0] === "sales" && verb === "POST") {
      event = { module: "biashara", entity: "sale", operation: "append" };
    } else if (rest.length === 1 && rest[0] === "expenses" && verb === "POST") {
      event = { module: "biashara", entity: "expense", operation: "append" };
    }
  } else if (module === "shamba" && rest[0] === "operations" && rest[1] === "farms" && rest.length >= 4) {
    record.farm_id = decodeURIComponent(rest[2]);
    const resource = rest[3];
    if (rest.length === 4 && resource === "plots" && verb === "POST") {
      event = { module: "shamba", entity: "plot", operation: "create" };
    } else if (rest.length === 5 && resource === "plots" && ["PUT", "PATCH"].includes(verb)) {
      event = { module: "shamba", entity: "plot", operation: "update", recordId: decodeURIComponent(rest[4]) };
    } else if (rest.length === 4 && resource === "livestock" && verb === "POST") {
      event = { module: "shamba", entity: "livestock_group", operation: "create" };
    } else if (rest.length === 5 && resource === "livestock" && ["PUT", "PATCH"].includes(verb)) {
      event = { module: "shamba", entity: "livestock_group", operation: "update", recordId: decodeURIComponent(rest[4]) };
    } else if (rest.length === 6 && resource === "livestock" && rest[5] === "animals" && verb === "POST") {
      event = { module: "shamba", entity: "livestock_animal", operation: "append" };
      record.group_id = decodeURIComponent(rest[4]);
    } else if (rest.length === 6 && resource === "livestock" && rest[5] === "reproduction" && verb === "POST") {
      event = { module: "shamba", entity: "livestock_reproduction", operation: "append" };
      record.group_id = decodeURIComponent(rest[4]);
    } else if (rest.length === 6 && resource === "livestock" && rest[5] === "production" && verb === "POST") {
      event = { module: "shamba", entity: "livestock_production", operation: "append" };
      record.group_id = decodeURIComponent(rest[4]);
    } else if (rest.length === 6 && resource === "livestock" && rest[5] === "veterinary" && verb === "POST") {
      event = { module: "shamba", entity: "veterinary_record", operation: "append" };
      record.group_id = decodeURIComponent(rest[4]);
    } else if (rest.length === 6 && resource === "crops" && rest[5] === "lifecycle" && verb === "POST") {
      event = { module: "shamba", entity: "crop_lifecycle", operation: "append" };
      record.crop_id = decodeURIComponent(rest[4]);
    } else if (rest.length === 4 && resource === "tasks" && verb === "POST") {
      event = { module: "shamba", entity: "farm_task", operation: "create" };
    } else if (rest.length === 5 && resource === "tasks" && ["PUT", "PATCH"].includes(verb)) {
      event = { module: "shamba", entity: "farm_task", operation: "update", recordId: decodeURIComponent(rest[4]) };
    } else if (rest.length === 4 && resource === "ledger" && verb === "POST") {
      event = { module: "shamba", entity: "farm_ledger", operation: "append" };
    }
  } else if (module === "shamba" && rest.length === 3 && rest[0] === "farms" && verb === "POST") {
    record.farm_id = decodeURIComponent(rest[1]);
    if (rest[2] === "crops") event = { module: "shamba", entity: "crop", operation: "create" };
    if (rest[2] === "activities") event = { module: "shamba", entity: "activity", operation: "append" };
    if (rest[2] === "soil-tests") event = { module: "shamba", entity: "soil_test", operation: "append" };
    if (rest[2] === "harvests") event = { module: "shamba", entity: "harvest", operation: "append" };
  }

  return event ? { ...event, record, recordId: event.recordId || "" } : null;
}

export async function queueOfflineMutation({ scope, url, method, body, headers = {}, deliveryUncertain = false }) {
  const owner = safeScope(scope);
  if (!owner) return false;
  const domainEvent = mapOfflineDomainMutation(url, method, body);
  if (!domainEvent && !shouldQueueOfflineMutation(url, method, body)) return false;
  let serializedBody;
  try { serializedBody = JSON.stringify(body); }
  catch { return false; }
  if (typeof serializedBody !== "string" || serializedBody.length > 1024 * 1024) return false;
  const suppliedId = readHeader(headers, "Idempotency-Key") || readHeader(headers, "X-Offline-Mutation-Id");
  const id = /^[A-Za-z0-9._:-]{1,160}$/.test(suppliedId)
    ? suppliedId
    : typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : "offline-" + Date.now() + "-" + Math.random().toString(36).slice(2);

  if (domainEvent) {
    try {
      const saved = await saveLocally({
        ...domainEvent,
        scope: owner,
        eventId: id,
        deviceId: readHeader(headers, "X-Device-ID") || "",
        businessId: readHeader(headers, "X-Business-ID") || "",
        syncStatus: deliveryUncertain ? "reconciliation_required" : "pending",
      });
      if (!saved?.saved) return false;
      await storePut(ACTIVITY_STORE, {
        id: "activity:" + id,
        scope: owner,
        kind: "offline_change_queued",
        title: deliveryUncertain ? "Saved — verify before retry" : "Change saved for sync",
        detail: deliveryUncertain
          ? domainEvent.module + " " + domainEvent.entity + " needs confirmation because the server response was lost"
          : domainEvent.module + " " + domainEvent.entity + " saved locally",
        createdAt: Date.now(),
      });
      emitChange();
      return true;
    } catch (error) {
      console.error("[Offline workspace] SQLite domain event could not be saved.", error);
      return false;
    }
  }

  const item = {
    id,
    key: id,
    scope: owner,
    url: String(url),
    method: String(method).toUpperCase(),
    body: serializedBody,
    businessId: readHeader(headers, "X-Business-ID").slice(0, 128),
    status: "pending",
    createdAt: Date.now(),
    attempts: 0,
    lastError: "",
  };
  const saved = await storePut(QUEUE_STORE, item);
  if (saved) {
    await storePut(ACTIVITY_STORE, {
      id: "activity:" + id,
      scope: owner,
      kind: "offline_change_queued",
      title: "Change saved for sync",
      detail: item.method + " " + new URL(item.url, typeof window !== "undefined" ? window.location.origin : "https://localhost").pathname,
      createdAt: item.createdAt,
    });
    emitChange();
  }
  return saved;
}

export async function getOfflineQueueStatus(scope) {
  const owner = safeScope(scope);
  if (!owner) return { pending: 0, failed: 0, total: 0, latest: [] };
  const rows = (await storeAll(QUEUE_STORE)).filter((item) => item && item.scope === owner);
  const pending = rows.filter((item) => item.status === "pending" || item.status === "sending").length;
  const failed = rows.filter((item) => item.status === "failed" || item.status === "blocked").length;
  return { pending, failed, total: rows.length, latest: rows.sort((a, b) => b.createdAt - a.createdAt).slice(0, 5) };
}

export async function recordOfflineActivity(scope, activity = {}) {
  const owner = safeScope(scope);
  if (!owner) return false;
  const id = "activity:" + owner + ":" + (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Date.now() + "-" + Math.random().toString(36).slice(2));
  const entry = {
    id,
    scope: owner,
    kind: String(activity.kind || "platform_activity").slice(0, 80),
    title: String(activity.title || "Platform activity").slice(0, 160),
    detail: String(activity.detail || "").slice(0, 400),
    createdAt: Date.now(),
  };
  const saved = await storePut(ACTIVITY_STORE, entry);
  if (saved) emitChange();
  return saved;
}

export async function getRecentOfflineActivity(scope, limit = 12) {
  const owner = safeScope(scope);
  if (!owner) return [];
  return (await storeAll(ACTIVITY_STORE))
    .filter((item) => item && item.scope === owner)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, Math.max(1, Math.min(50, Number(limit) || 12)));
}

export async function saveOfflineSession(scope, data = {}) {
  const owner = safeScope(scope);
  if (!owner) return false;
  const key = owner + "::session";
  return storePut(SESSION_STORE, {
    key,
    scope: owner,
    activeHub: String(data.activeHub || ""),
    pathname: String(data.pathname || "/"),
    search: String(data.search || ""),
    scrollY: Math.max(0, Number(data.scrollY) || 0),
    savedAt: Date.now(),
  });
}

export async function readOfflineSession(scope) {
  const owner = safeScope(scope);
  if (!owner) return null;
  return storeGet(SESSION_STORE, owner + "::session");
}

export async function flushOfflineQueue({ scope, authFetch }) {
  const owner = safeScope(scope);
  if (!owner || !authFetch || isBrowserOffline()) return { synced: 0, pending: 0, failed: 0 };
  if (locks.has(owner)) return getOfflineQueueStatus(owner);
  locks.add(owner);
  let synced = 0;
  try {
    const rows = (await storeAll(QUEUE_STORE))
      .filter((item) => item && item.scope === owner && item.status === "pending")
      .sort((a, b) => a.createdAt - b.createdAt);
    for (const item of rows) {
      if (isBrowserOffline()) break;
      await storePut(QUEUE_STORE, { ...item, status: "sending", attempts: (item.attempts || 0) + 1 });
      let response;
      try {
        response = await authFetch(item.url, {
          method: item.method,
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            "Idempotency-Key": item.id,
            "X-Offline-Mutation-Id": item.id,
            ...(item.businessId ? { "X-Business-ID": item.businessId } : {}),
          },
          body: item.method === "DELETE" && (!item.body || item.body === "null") ? undefined : item.body,
        });
      } catch (error) {
        await storePut(QUEUE_STORE, { ...item, status: "pending", attempts: (item.attempts || 0) + 1, lastError: error?.message || "Network unavailable." });
        break;
      }
      if (response && response.ok) {
        await storeDelete(QUEUE_STORE, item.id);
        await storePut(ACTIVITY_STORE, {
          id: "activity:synced:" + item.id,
          scope: owner,
          kind: "offline_change_synced",
          title: "Offline change synced",
          detail: item.method + " " + new URL(item.url, window.location.origin).pathname,
          createdAt: Date.now(),
        });
        synced += 1;
        emitChange();
        continue;
      }
      let message = "Server rejected the offline change (HTTP " + (response ? response.status : "unknown") + ").";
      try {
        const payload = await response.clone().json();
        message = payload?.message || payload?.error?.message || payload?.error || message;
      } catch { /* Response body may not be JSON. */ }
      const status = response && [400, 401, 403, 404, 409, 422].includes(response.status) ? "failed" : "pending";
      await storePut(QUEUE_STORE, { ...item, status, attempts: (item.attempts || 0) + 1, lastError: String(message).slice(0, 500) });
      emitChange();
      if (status === "pending") break;
    }
  } finally {
    locks.delete(owner);
  }
  const status = await getOfflineQueueStatus(owner);
  emitChange();
  return { synced, pending: status.pending, failed: status.failed };
}

export async function retryFailedOfflineMutation(scope, id) {
  const owner = safeScope(scope);
  const item = await storeGet(QUEUE_STORE, id);
  if (!owner || !item || item.scope !== owner || !["failed", "blocked"].includes(item.status)) return false;
  const saved = await storePut(QUEUE_STORE, { ...item, status: "pending", lastError: "" });
  if (saved) emitChange();
  return saved;
}

export async function clearFailedOfflineMutation(scope, id) {
  const owner = safeScope(scope);
  const item = await storeGet(QUEUE_STORE, id);
  if (!owner || !item || item.scope !== owner || !["failed", "blocked"].includes(item.status)) return false;
  await storeDelete(QUEUE_STORE, id);
  emitChange();
  return true;
}

export function subscribeOfflineSync(listener) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  window.addEventListener("focus", listener);
  document.addEventListener("visibilitychange", listener);
  window.addEventListener("revelacode:offline-sync-change", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
    window.removeEventListener("focus", listener);
    document.removeEventListener("visibilitychange", listener);
    window.removeEventListener("revelacode:offline-sync-change", listener);
  };
}
