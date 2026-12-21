/**
 * Secure session storage for RevelaCode.
 *
 * Native Android and Tauri clients store auth tokens and the cached identity
 * snapshot in their encrypted SQLite/SQLCipher secure-session vault. A normal
 * browser keeps only a tab-scoped session copy. localStorage is read only once
 * for migration of older installations, then legacy credential keys are
 * removed.
 */

export const ACCESS_TOKEN_KEY = "revela_jwt";
export const REFRESH_TOKEN_KEY = "revela_refresh_token";
export const TOKEN_TYPE_KEY = "revelacode_token_type";
export const AUTH_SNAPSHOT_KEY = "revela_auth";

const ACCESS_TOKEN_ALIASES = ["revelacode_access_token", "access_token", "token"];
const TOKEN_VAULT_KEY = "tokens";
const SNAPSHOT_VAULT_KEY = "auth_snapshot";
const TRUSTED_DEVICE_VAULT_KEY = "trusted_device";
const LICENSE_KEYS = ["revela_license", "revela_license_token"];
const LEGACY_LOCAL_KEYS = [ACCESS_TOKEN_KEY, ...ACCESS_TOKEN_ALIASES, REFRESH_TOKEN_KEY, TOKEN_TYPE_KEY, ...LICENSE_KEYS];

let memoryTokens = { accessToken: "", refreshToken: "", tokenType: "Bearer" };
let memorySnapshot = null;
let memoryLicense = "";
let memoryTrustedDevice = "";

function browserStorage(name) {
  try {
    return typeof globalThis !== "undefined" ? globalThis[name] || null : null;
  } catch {
    return null;
  }
}

function safeGet(storage, key) {
  try { return storage?.getItem(key) || ""; } catch { return ""; }
}

function safeSet(storage, key, value) {
  if (!storage) return false;
  try { storage.setItem(key, value); return true; } catch { return false; }
}

function safeRemove(storage, key) {
  try { storage?.removeItem(key); } catch { /* storage may be disabled */ }
}

function removeLegacyLocalCredentials() {
  const local = browserStorage("localStorage");
  for (const key of LEGACY_LOCAL_KEYS) safeRemove(local, key);
}

async function nativeSecureSessionCall(method, payload = {}) {
  if (typeof window === "undefined") return null;
  const plugin = window.Capacitor?.Plugins?.RevelaLocalDatabase;
  if (plugin && typeof plugin[method] === "function") return plugin[method](payload);
  const invoke = window.__TAURI__?.core?.invoke;
  if (typeof invoke !== "function") return null;
  const commands = {
    secureSessionGet: "offline_secure_session_get",
    secureSessionSet: "offline_secure_session_set",
    secureSessionDelete: "offline_secure_session_delete",
  };
  const command = commands[method];
  if (!command) throw new Error("Unsupported secure-session operation.");
  return invoke(command, payload);
}

function tokenFromStorage(sessionStorageRef) {
  for (const key of [ACCESS_TOKEN_KEY, ...ACCESS_TOKEN_ALIASES]) {
    const value = safeGet(sessionStorageRef, key).trim();
    if (value) return value.replace(/^Bearer\s+/i, "");
  }
  return "";
}

function readLegacyLocalToken() {
  const local = browserStorage("localStorage");
  for (const key of [ACCESS_TOKEN_KEY, ...ACCESS_TOKEN_ALIASES]) {
    const value = safeGet(local, key).trim();
    if (value) return value.replace(/^Bearer\s+/i, "");
  }
  return "";
}

function parseTokenBundle(value) {
  if (!value || typeof value !== "object") return null;
  const accessToken = String(value.accessToken || value.access_token || "").trim().replace(/^Bearer\s+/i, "");
  if (!accessToken) return null;
  return {
    accessToken,
    refreshToken: String(value.refreshToken || value.refresh_token || "").trim(),
    tokenType: String(value.tokenType || value.token_type || "Bearer").trim() || "Bearer",
  };
}

export function readAccessToken(_legacyLocalStorageRef = null, sessionStorageRef = browserStorage("sessionStorage")) {
  return memoryTokens.accessToken || tokenFromStorage(sessionStorageRef);
}

export function readRefreshToken(_legacyLocalStorageRef = null, sessionStorageRef = browserStorage("sessionStorage")) {
  return memoryTokens.refreshToken || safeGet(sessionStorageRef, REFRESH_TOKEN_KEY).trim();
}

export function readTokenType(_legacyLocalStorageRef = null, sessionStorageRef = browserStorage("sessionStorage")) {
  return memoryTokens.tokenType || safeGet(sessionStorageRef, TOKEN_TYPE_KEY).trim() || "Bearer";
}

export async function hydrateStoredTokens() {
  const session = browserStorage("sessionStorage");
  try {
    const trusted = await nativeSecureSessionCall("secureSessionGet", { key: TRUSTED_DEVICE_VAULT_KEY });
    memoryTrustedDevice = String(trusted?.value || "").trim();
  } catch (error) {
    if (typeof window !== "undefined" && (window.Capacitor?.Plugins?.RevelaLocalDatabase || window.__TAURI__?.core?.invoke)) {
      console.error("[RevelaCode auth] Trusted-device vault could not be opened.", error);
      throw error;
    }
  }
  try {
    const native = await nativeSecureSessionCall("secureSessionGet", { key: TOKEN_VAULT_KEY });
    const parsed = native?.value ? JSON.parse(native.value) : null;
    const stored = parseTokenBundle(parsed);
    if (stored) memoryTokens = stored;
  } catch (error) {
    // Fail closed for native secure storage errors. Never migrate credentials
    // into a weaker browser store when the native vault is present but broken.
    if (typeof window !== "undefined" && (window.Capacitor?.Plugins?.RevelaLocalDatabase || window.__TAURI__?.core?.invoke)) {
      console.error("[RevelaCode auth] Secure token vault could not be opened.", error);
      throw error;
    }
  }

  if (!memoryTokens.accessToken) {
    const sessionToken = tokenFromStorage(session);
    const legacyToken = sessionToken || readLegacyLocalToken();
    const legacyBundle = legacyToken ? {
      accessToken: legacyToken,
      refreshToken: safeGet(session, REFRESH_TOKEN_KEY) || safeGet(browserStorage("localStorage"), REFRESH_TOKEN_KEY),
      tokenType: safeGet(session, TOKEN_TYPE_KEY) || safeGet(browserStorage("localStorage"), TOKEN_TYPE_KEY) || "Bearer",
    } : null;
    if (legacyBundle) {
      memoryTokens = legacyBundle;
      const nativeAvailable = Boolean(
        typeof window !== "undefined" &&
        (window.Capacitor?.Plugins?.RevelaLocalDatabase || window.__TAURI__?.core?.invoke)
      );
      if (nativeAvailable) await persistTokens(legacyBundle);
      else {
        safeSet(session, ACCESS_TOKEN_KEY, legacyBundle.accessToken);
        safeSet(session, TOKEN_TYPE_KEY, legacyBundle.tokenType);
        if (legacyBundle.refreshToken) safeSet(session, REFRESH_TOKEN_KEY, legacyBundle.refreshToken);
      }
    }
  }
  try {
    const nativeLicense = await nativeSecureSessionCall("secureSessionGet", { key: "license" });
    memoryLicense = String(nativeLicense?.value || "");
  } catch (error) {
    if (typeof window !== "undefined" && (window.Capacitor?.Plugins?.RevelaLocalDatabase || window.__TAURI__?.core?.invoke)) {
      throw error;
    }
  }
  if (!memoryLicense) {
    memoryLicense = LICENSE_KEYS.map((key) => safeGet(session, key) || safeGet(browserStorage("localStorage"), key)).find(Boolean) || "";
    if (memoryLicense) {
      try {
        const native = await nativeSecureSessionCall("secureSessionSet", { key: "license", value: memoryLicense });
        if (native === null) safeSet(session, "revela_license", memoryLicense);
      } catch (error) {
        console.warn("[RevelaCode auth] Could not migrate the license credential to secure storage.", error);
      }
    }
  }
  removeLegacyLocalCredentials();
  return Boolean(memoryTokens.accessToken);
}

export async function persistTokens(
  { accessToken, tokenType = "Bearer", refreshToken = "" } = {},
  _legacyLocalStorageRef = null,
  sessionStorageRef = browserStorage("sessionStorage"),
) {
  const bundle = parseTokenBundle({ accessToken, tokenType, refreshToken });
  if (!bundle) return false;
  memoryTokens = bundle;
  const serialized = JSON.stringify(bundle);

  try {
    const native = await nativeSecureSessionCall("secureSessionSet", { key: TOKEN_VAULT_KEY, value: serialized });
    if (native !== null) {
      removeLegacyLocalCredentials();
      for (const key of LEGACY_LOCAL_KEYS) safeRemove(sessionStorageRef, key);
      return native?.saved !== false;
    }
  } catch (error) {
    console.error("[RevelaCode auth] Could not persist tokens in the native encrypted vault.", error);
    return false;
  }

  const saved = safeSet(sessionStorageRef, ACCESS_TOKEN_KEY, bundle.accessToken)
    && safeSet(sessionStorageRef, TOKEN_TYPE_KEY, bundle.tokenType);
  if (bundle.refreshToken) safeSet(sessionStorageRef, REFRESH_TOKEN_KEY, bundle.refreshToken);
  removeLegacyLocalCredentials();
  return saved;
}

export async function clearStoredTokens(
  _legacyLocalStorageRef = null,
  sessionStorageRef = browserStorage("sessionStorage"),
) {
  memoryTokens = { accessToken: "", refreshToken: "", tokenType: "Bearer" };
  try {
    await nativeSecureSessionCall("secureSessionDelete", { key: TOKEN_VAULT_KEY });
  } catch (error) {
    console.warn("[RevelaCode auth] Could not clear the native token vault.", error);
  }
  for (const key of LEGACY_LOCAL_KEYS) safeRemove(sessionStorageRef, key);
  removeLegacyLocalCredentials();
}

export async function persistAuthSnapshot(snapshot) {
  const serialized = JSON.stringify(snapshot || null);
  if (serialized.length > 32768) throw new Error("Cached identity snapshot exceeds 32 KB.");
  memorySnapshot = snapshot || null;
  try {
    const native = await nativeSecureSessionCall("secureSessionSet", { key: SNAPSHOT_VAULT_KEY, value: serialized });
    if (native !== null) {
      safeRemove(browserStorage("localStorage"), AUTH_SNAPSHOT_KEY);
      safeRemove(browserStorage("sessionStorage"), AUTH_SNAPSHOT_KEY);
      return native?.saved !== false;
    }
  } catch (error) {
    console.error("[RevelaCode auth] Could not persist identity snapshot in the native vault.", error);
    return false;
  }
  const saved = safeSet(browserStorage("sessionStorage"), AUTH_SNAPSHOT_KEY, serialized);
  safeRemove(browserStorage("localStorage"), AUTH_SNAPSHOT_KEY);
  return saved;
}

export async function restoreAuthSnapshot() {
  try {
    const native = await nativeSecureSessionCall("secureSessionGet", { key: SNAPSHOT_VAULT_KEY });
    if (native?.value) {
      memorySnapshot = JSON.parse(native.value);
      safeRemove(browserStorage("localStorage"), AUTH_SNAPSHOT_KEY);
      return memorySnapshot;
    }
  } catch (error) {
    if (typeof window !== "undefined" && (window.Capacitor?.Plugins?.RevelaLocalDatabase || window.__TAURI__?.core?.invoke)) {
      console.error("[RevelaCode auth] Secure identity vault could not be opened.", error);
      throw error;
    }
  }

  const session = browserStorage("sessionStorage");
  const stored = safeGet(session, AUTH_SNAPSHOT_KEY) || safeGet(browserStorage("localStorage"), AUTH_SNAPSHOT_KEY);
  if (!stored) return null;
  try {
    memorySnapshot = JSON.parse(stored);
  } catch {
    memorySnapshot = null;
  }
  if (memorySnapshot && !safeGet(session, AUTH_SNAPSHOT_KEY)) {
    await persistAuthSnapshot(memorySnapshot);
  }
  safeRemove(browserStorage("localStorage"), AUTH_SNAPSHOT_KEY);
  return memorySnapshot;
}

export async function clearAuthSnapshot() {
  memorySnapshot = null;
  try {
    await nativeSecureSessionCall("secureSessionDelete", { key: SNAPSHOT_VAULT_KEY });
  } catch (error) {
    console.warn("[RevelaCode auth] Could not clear cached identity snapshot.", error);
  }
  safeRemove(browserStorage("sessionStorage"), AUTH_SNAPSHOT_KEY);
  safeRemove(browserStorage("localStorage"), AUTH_SNAPSHOT_KEY);
}

export function readLicenseToken() {
  return memoryLicense || LICENSE_KEYS.map((key) => safeGet(browserStorage("sessionStorage"), key)).find(Boolean) || "";
}

export async function persistLicenseToken(value) {
  memoryLicense = String(value || "").trim();
  if (!memoryLicense) return false;
  try {
    const native = await nativeSecureSessionCall("secureSessionSet", { key: "license", value: memoryLicense });
    if (native !== null) {
      for (const key of LICENSE_KEYS) safeRemove(browserStorage("sessionStorage"), key);
      for (const key of LICENSE_KEYS) safeRemove(browserStorage("localStorage"), key);
      return native?.saved !== false;
    }
  } catch (error) {
    console.warn("[RevelaCode auth] Could not store the license credential securely.", error);
    return false;
  }
  const saved = safeSet(browserStorage("sessionStorage"), "revela_license", memoryLicense);
  for (const key of LICENSE_KEYS) safeRemove(browserStorage("localStorage"), key);
  return saved;
}



/**
 * Trusted-device credentials are separate from login sessions so sign-out
 * does not silently untrust this device. Native clients keep the opaque token
 * only in the encrypted secure-session vault; browsers use the HttpOnly cookie.
 */
export function readTrustedDeviceToken() {
  return memoryTrustedDevice;
}

/**
 * Read the native vault at sign-in time as well as during app hydration.
 * This closes the startup race where login can begin before the trusted
 * credential has been restored. Browsers continue to use the HttpOnly cookie.
 */
export async function loadTrustedDeviceToken() {
  try {
    const stored = await nativeSecureSessionCall("secureSessionGet", {
      key: TRUSTED_DEVICE_VAULT_KEY,
    });
    if (stored !== null) {
      memoryTrustedDevice = String(stored?.value || "").trim();
    }
    return memoryTrustedDevice;
  } catch (error) {
    console.error("[RevelaCode auth] Trusted-device credential could not be read from secure storage.");
    throw error;
  }
}

export async function persistTrustedDeviceToken(value) {
  const token = String(value || "").trim();
  if (!token) return false;
  try {
    const native = await nativeSecureSessionCall("secureSessionSet", {
      key: TRUSTED_DEVICE_VAULT_KEY,
      value: token,
    });
    if (native === null) return false;
    memoryTrustedDevice = token;
    return native?.saved !== false;
  } catch (error) {
    console.error("[RevelaCode auth] Could not persist trusted-device credential.", error);
    return false;
  }
}

export async function clearTrustedDeviceToken() {
  memoryTrustedDevice = "";
  try {
    await nativeSecureSessionCall("secureSessionDelete", { key: TRUSTED_DEVICE_VAULT_KEY });
  } catch (error) {
    console.warn("[RevelaCode auth] Could not clear trusted-device credential.", error);
  }
}
