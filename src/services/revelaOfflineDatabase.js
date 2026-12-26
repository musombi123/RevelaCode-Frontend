const DB_NAME = "revelacode-domain-offline-v1";
const DB_VERSION = 2;
const MAX_BATCH_SIZE = 100;

const ENTITY_TABLE = Object.freeze({
  user: "users",
  profile: "users",
  student: "students",
  fee: "fees",
  inventory: "inventory",
  inventory_movement: "inventory",
  sale: "transactions",
  expense: "transactions",
  transaction: "transactions",
  crop: "crops",
  plot: "plots",
  crop_lifecycle: "crop_journey",
  livestock_group: "livestock_groups",
  livestock_animal: "livestock_animals",
  livestock_production: "livestock_production",
  livestock_reproduction: "livestock_reproduction",
  veterinary_record: "veterinary_records",
  farm_task: "farm_tasks",
  farm_ledger: "transactions",
  attendance: "attendance",
  assessment: "assessments",
  soil_test: "soil_tests",
  activity: "activities",
  harvest: "harvests",
  product: "products",
});

const APPEND_ONLY_TABLES = new Set(["fees", "inventory", "transactions", "attendance", "assessments", "soil_tests", "activities", "harvests", "crop_journey", "livestock_production", "livestock_animals", "livestock_reproduction", "veterinary_records"]);

const OFFLINE_EVENT_CONTRACTS = Object.freeze({
  elimu: Object.freeze({
    student: ["create", "append", "update"],
    fee: ["append"],
    attendance: ["append"],
    assessment: ["append"],
  }),
  biashara: Object.freeze({
    product: ["create", "update"],
    inventory: ["append", "adjust"],
    sale: ["create", "append"],
    expense: ["create", "append"],
  }),
  shamba: Object.freeze({
    crop: ["create", "update"],
    plot: ["create", "update"],
    crop_lifecycle: ["append"],
    livestock_group: ["create", "update"],
    livestock_animal: ["append"],
    livestock_production: ["append"],
    livestock_reproduction: ["append"],
    veterinary_record: ["append"],
    farm_task: ["create", "update"],
    farm_ledger: ["append"],
    soil_test: ["create", "append"],
    activity: ["create", "append"],
    harvest: ["create", "append"],
  }),
});

let browserDbPromise;

function clean(value, max = 160) {
  return String(value ?? "").trim().slice(0, max);
}

function uuid() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  throw new Error("A secure random ID generator is required for offline records.");
}

export function normalizeOfflineEvent(input, defaults = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Offline record must be an object.");
  const record = input.record;
  if (!record || typeof record !== "object" || Array.isArray(record)) throw new TypeError("record must be a JSON object.");
  const scope = clean(input.scope ?? defaults.scope, 180);
  const module = clean(input.module, 32).toLowerCase();
  const entity = clean(input.entity, 48).toLowerCase();
  const operation = clean(input.operation || "create", 16).toLowerCase();
  const recordId = clean(input.recordId ?? input.record_id ?? record.id ?? record._id, 180);
  if (!scope) throw new TypeError("An authenticated user/tenant scope is required.");
  if (!["elimu", "biashara", "shamba"].includes(module)) throw new TypeError("Unsupported offline sync module. Faith, Identity and Community require their own domain-specific sync contracts.");
  if (!entity) throw new TypeError("entity is required.");
  if (!["create", "append", "adjust", "update"].includes(operation)) throw new TypeError("Unsupported offline operation.");
  if (APPEND_ONLY_TABLES.has(ENTITY_TABLE[entity]) && operation === "update") throw new TypeError("Financial events are append-only and cannot be updated.");
  const allowedOperations = OFFLINE_EVENT_CONTRACTS[module]?.[entity];
  if (!allowedOperations || !allowedOperations.includes(operation)) {
    throw new TypeError("Unsupported offline event for " + module + ": " + entity + "/" + operation + ".");
  }
  if (operation === "update" && !recordId) throw new TypeError("recordId is required for an update.");
  const version = Number.isSafeInteger(input.version) && input.version > 0 ? input.version : 1;
  const updatedAt = clean(input.updatedAt ?? input.updated_at ?? new Date().toISOString(), 64);
  const eventId = clean(input.eventId ?? input.event_id, 160) || uuid();
  if (!/^[A-Za-z0-9._:-]{1,160}$/.test(eventId)) throw new TypeError("eventId is invalid.");
  const deviceId = clean(input.deviceId ?? input.device_id ?? defaults.deviceId, 160) || defaults.deviceId || "device-unregistered";
  const initialStatus = input.syncStatus === "reconciliation_required" || input.sync_status === "reconciliation_required"
    ? "reconciliation_required"
    : "pending";
  const table = ENTITY_TABLE[entity] || "records";
  return {
    event_id: eventId,
    module,
    entity,
    operation,
    record_id: recordId || eventId,
    record,
    scope,
    business_id: clean(input.businessId ?? input.business_id, 180),
    sync_status: initialStatus,
    device_id: deviceId,
    version,
    updated_at: updatedAt,
    table,
    created_at: Date.now(),
  };
}

function getCapacitorPlugin() {
  if (typeof window === "undefined") return null;
  return window.Capacitor?.Plugins?.RevelaLocalDatabase || null;
}

function getTauriInvoke() {
  if (typeof window === "undefined") return null;
  const invoke = window.__TAURI__?.core?.invoke;
  return typeof invoke === "function" ? invoke : null;
}

async function nativeCall(method, payload = {}) {
  const plugin = getCapacitorPlugin();
  if (plugin && typeof plugin[method] === "function") return plugin[method](payload);
  const invoke = getTauriInvoke();
  if (invoke) {
    const commands = {
      saveRecord: "offline_save_record",
      pendingBatch: "offline_pending_sync_batch",
      pendingCount: "offline_pending_sync_count",
      reconciliationList: "offline_reconciliation_list",
      approveReconciliation: "offline_approve_reconciliation",
      acknowledgeBatch: "offline_acknowledge_sync_batch",
      failBatch: "offline_fail_sync_batch",
      listRecords: "offline_list_records",
      kvGet: "offline_kv_get",
      kvPut: "offline_kv_put",
      kvDelete: "offline_kv_delete",
      kvList: "offline_kv_list",
      getDeviceId: "offline_device_id",
    };
    const command = commands[method];
    if (!command) throw new Error("Unsupported desktop database method.");
    return invoke(command, payload);
  }
  return null;
}

function openBrowserDatabase() {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("SQLite is unavailable and this browser does not provide IndexedDB."));
  if (browserDbPromise) return browserDbPromise;
  browserDbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("records")) db.createObjectStore("records", { keyPath: "key" });
      if (!db.objectStoreNames.contains("sync_queue")) {
        const queue = db.createObjectStore("sync_queue", { keyPath: "event_id" });
        queue.createIndex("scope_status_created", ["scope", "status", "created_at"], { unique: false });
      }
      if (!db.objectStoreNames.contains("record_history")) db.createObjectStore("record_history", { keyPath: "id", autoIncrement: true });
      if (!db.objectStoreNames.contains("local_meta")) db.createObjectStore("local_meta", { keyPath: "key" });
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error || new Error("Could not open the local offline database."));
    request.onblocked = () => reject(new Error("The offline database is busy in another RevelaCode window."));
  });
  return browserDbPromise;
}

function recordKey(event) {
  const key = APPEND_ONLY_TABLES.has(event.table) ? event.event_id : event.record_id;
  return [event.scope, event.module, event.table, key].join("::");
}

async function saveInBrowser(event) {
  const db = await openBrowserDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["records", "sync_queue", "record_history"], "readwrite");
    const records = tx.objectStore("records");
    const queue = tx.objectStore("sync_queue");
    const history = tx.objectStore("record_history");
    const key = recordKey(event);
    if (APPEND_ONLY_TABLES.has(event.table)) {
      records.add({ key, ...event });
    } else {
      const get = records.get(key);
      get.onsuccess = () => {
        const existing = get.result;
        if (existing && Number(existing.version) < event.version) {
          history.add({
            scope: event.scope,
            module: event.module,
            entity: event.entity,
            record_id: event.record_id,
            payload: existing.record,
            version: existing.version,
            archived_at: new Date().toISOString(),
          });
        }
        if (!existing || event.version >= Number(existing.version || 0)) records.put({ key, ...event });
      };
    }
    queue.add({ ...event, status: event.sync_status || "pending", attempts: 0, last_error: "" });
    tx.oncomplete = () => resolve({ event_id: event.event_id, status: "pending" });
    tx.onerror = () => reject(tx.error || new Error("The local save transaction failed."));
    tx.onabort = () => reject(tx.error || new Error("The local save transaction was aborted."));
  });
}

async function resolveDeviceId() {
  const nativeDevice = await nativeCall("getDeviceId");
  const supplied = clean(nativeDevice?.deviceId || nativeDevice?.device_id, 160);
  if (supplied) return supplied;

  const nativeStored = await nativeCall("kvGet", { storeName: "device", key: "installation" });
  const nativeValue = nativeStored?.value ?? nativeStored;
  const nativeId = clean(nativeValue?.device_id || nativeValue?.deviceId, 160);
  if (nativeId) return nativeId;

  const db = await openBrowserDatabase();
  const stored = await new Promise((resolve, reject) => {
    const request = db.transaction("local_meta", "readonly").objectStore("local_meta").get("device_id");
    request.onsuccess = () => resolve(request.result?.value || "");
    request.onerror = () => reject(request.error || new Error("Could not read the installation ID."));
  });
  if (clean(stored, 160)) return clean(stored, 160);

  const id = uuid();
  await new Promise((resolve, reject) => {
    const tx = db.transaction("local_meta", "readwrite");
    tx.objectStore("local_meta").put({ key: "device_id", value: id });
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error || new Error("Could not persist the installation ID."));
  });
  return id;
}

export async function saveLocally(input, defaults = {}) {
  const deviceId = clean(defaults.deviceId || defaults.device_id, 160) || await resolveDeviceId();
  const event = normalizeOfflineEvent(input, { ...defaults, deviceId });
  const native = await nativeCall("saveRecord", { event });
  const saved = native ?? await saveInBrowser(event);
  return {
    saved: true,
    label: "Saved ✓",
    status: "pending",
    event_id: saved?.event_id || saved?.eventId || event.event_id,
    record_id: event.record_id,
    scope: event.scope,
  };
}

async function pendingEvents(scope, limit = MAX_BATCH_SIZE) {
  const bounded = Math.max(1, Math.min(MAX_BATCH_SIZE, Number(limit) || MAX_BATCH_SIZE));
  const native = await nativeCall("pendingBatch", { scope, limit: bounded });
  if (native) return Array.isArray(native.items) ? native.items : [];
  const db = await openBrowserDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("sync_queue", "readonly");
    const store = tx.objectStore("sync_queue");
    const request = store.getAll();
    request.onsuccess = () => resolve((request.result || [])
      .filter((item) => item.scope === scope && item.status === "pending")
      .sort((a, b) => Number(a.created_at || 0) - Number(b.created_at || 0))
      .slice(0, bounded)
      .map(({ table, scope: _scope, created_at: _createdAt, status: _status, attempts: _attempts, last_error: _error, ...event }) => event));
    request.onerror = () => reject(request.error || new Error("Could not read the sync queue."));
  });
}

export async function getOfflineReconciliationEvents(scope, limit = 20) {
  const owner = clean(scope, 180);
  if (!owner) return [];
  const bounded = Math.max(1, Math.min(100, Number(limit) || 20));
  const native = await nativeCall("reconciliationList", { scope: owner, limit: bounded });
  if (native) return Array.isArray(native.items) ? native.items : [];
  const db = await openBrowserDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction("sync_queue", "readonly").objectStore("sync_queue").getAll();
    request.onsuccess = () => resolve((request.result || [])
      .filter((item) => item.scope === owner && item.status === "reconciliation_required")
      .sort((a, b) => Number(a.created_at || 0) - Number(b.created_at || 0))
      .slice(0, bounded)
      .map((item) => ({
        event_id: item.event_id,
        module: item.module,
        entity: item.entity,
        record_id: item.record_id,
        created_at: item.created_at,
        last_error: item.last_error || "The previous request may have reached the server.",
      })));
    request.onerror = () => reject(request.error || new Error("Could not read events requiring reconciliation."));
  });
}

export async function approveOfflineReconciliationEvent(scope, eventId) {
  const owner = clean(scope, 180);
  const id = clean(eventId, 160);
  if (!owner || !id) throw new TypeError("Scope and event ID are required.");
  const native = await nativeCall("approveReconciliation", { scope: owner, eventId: id });
  if (native) return native?.approved === true;
  const db = await openBrowserDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("sync_queue", "readwrite");
    const store = tx.objectStore("sync_queue");
    const request = store.get(id);
    request.onsuccess = () => {
      const item = request.result;
      if (item?.scope === owner && item.status === "reconciliation_required") {
        store.put({ ...item, status: "pending", last_error: "", attempts: Number(item.attempts || 0) });
      }
    };
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error || new Error("Could not approve the offline retry."));
  });
}

async function acknowledgeEvents(scope, eventIds) {
  if (!eventIds.length) return;
  const native = await nativeCall("acknowledgeBatch", { scope, eventIds });
  if (native) return;
  const db = await openBrowserDatabase();
  await new Promise((resolve, reject) => {
    const tx = db.transaction("sync_queue", "readwrite");
    const store = tx.objectStore("sync_queue");
    eventIds.forEach((id) => {
      const request = store.get(id);
      request.onsuccess = () => {
        if (request.result?.scope === scope) store.delete(id);
      };
    });
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error || new Error("Could not acknowledge synced records."));
  });
}

async function failEvents(scope, failed) {
  if (!failed.length) return;
  const native = await nativeCall("failBatch", { scope, failed });
  if (native) return;
  const db = await openBrowserDatabase();
  await new Promise((resolve, reject) => {
    const tx = db.transaction("sync_queue", "readwrite");
    const store = tx.objectStore("sync_queue");
    failed.forEach((item) => {
      const request = store.get(item.event_id);
      request.onsuccess = () => {
        if (request.result?.scope === scope) store.put({
          ...request.result,
          status: "failed",
          attempts: Number(request.result.attempts || 0) + 1,
          last_error: clean(item.message || "The server rejected this event.", 500),
        });
      };
    });
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error || new Error("Could not record rejected sync events."));
  });
}

export async function getPendingOfflineCount(scope) {
  const owner = clean(scope, 180);
  if (!owner) return 0;
  const native = await nativeCall("pendingCount", { scope: owner });
  if (native !== null) return Number(native?.count ?? native ?? 0) || 0;
  const db = await openBrowserDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction("sync_queue", "readonly").objectStore("sync_queue").getAll();
    request.onsuccess = () => resolve((request.result || []).filter((item) => item.scope === owner && item.status === "pending").length);
    request.onerror = () => reject(request.error || new Error("Could not count queued offline events."));
  });
}

export async function listLocalRecords({ scope, entity, limit = 500 } = {}) {
  const table = ENTITY_TABLE[clean(entity, 48).toLowerCase()] || "records";
  const native = await nativeCall("listRecords", { scope, entity: clean(entity, 48), limit: Math.min(1000, Math.max(1, Number(limit) || 500)) });
  if (native) return Array.isArray(native.items) ? native.items : [];
  const db = await openBrowserDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction("records", "readonly").objectStore("records").getAll();
    request.onsuccess = () => resolve((request.result || [])
      .filter((item) => item.scope === scope && (!entity || item.table === table))
      .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))
      .slice(0, Math.min(1000, Math.max(1, Number(limit) || 500)))
      .map(({ key: _key, table: _table, ...item }) => item));
    request.onerror = () => reject(request.error || new Error("Could not read local records."));
  });
}

export async function syncWhenOnline({ scope, authFetch, deviceId, limit = MAX_BATCH_SIZE, maxBatches = 20 } = {}) {
  const owner = clean(scope, 180);
  if (!owner) throw new TypeError("An authenticated user/tenant scope is required.");
  if (typeof authFetch !== "function") throw new TypeError("authFetch is required.");
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { online: false, savedLocally: true, synced: 0, pending: await getPendingOfflineCount(owner) };
  }

  let totalSynced = 0;
  let totalFailed = 0;
  let totalProcessing = 0;
  let batches = 0;
  let installationId = clean(deviceId, 160);
  try {
    if (!installationId) installationId = await resolveDeviceId();
    while (batches < Math.max(1, Math.min(100, Number(maxBatches) || 20))) {
      if (typeof navigator !== "undefined" && navigator.onLine === false) break;
      const items = await pendingEvents(owner, limit);
      if (!items.length) break;
      const response = await authFetch("/api/jumuiya/sync/batch", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ device_id: installationId, items }),
      });
      if (!response?.ok) {
        return {
          online: true,
          synced: totalSynced,
          pending: await getPendingOfflineCount(owner),
          failed: totalFailed,
          httpStatus: response?.status || 0,
          batches,
        };
      }
      const body = await response.json();
      const payload = body?.data ?? body?.result ?? body;
      const results = Array.isArray(payload?.results) ? payload.results : [];
      const acknowledged = results.filter((item) => item.status === "completed").map((item) => item.event_id).filter(Boolean);
      const rejected = results.filter((item) => item.status === "failed" || item.status === "rejected");
      await acknowledgeEvents(owner, acknowledged);
      await failEvents(owner, rejected);
      totalSynced += acknowledged.length;
      totalFailed += rejected.length;
      totalProcessing += results.filter((item) => item.status === "processing").length;
      batches += 1;
      // Stop rather than spin on a processing/unknown receipt or malformed response.
      if (!acknowledged.length && !rejected.length) break;
      if (results.length < items.length) break;
    }
    return {
      online: !(typeof navigator !== "undefined" && navigator.onLine === false),
      savedLocally: true,
      synced: totalSynced,
      pending: await getPendingOfflineCount(owner),
      failed: totalFailed,
      processing: totalProcessing,
      batches,
    };
  } catch (error) {
    // Connectivity failure is a sync state, not a failed local save.
    return {
      online: false,
      savedLocally: true,
      synced: totalSynced,
      pending: await getPendingOfflineCount(owner),
      failed: totalFailed,
      batches,
      error: clean(error?.message || "Network unavailable.", 300),
    };
  }
}
