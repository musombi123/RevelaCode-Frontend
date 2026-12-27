import test from "node:test";
import assert from "node:assert/strict";
import {
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  TOKEN_TYPE_KEY,
  clearStoredTokens,
  persistTokens,
  readAccessToken,
  readRefreshToken,
  readTokenType,
} from "../src/auth/tokenStorage.mjs";

function memoryStorage() {
  const values = new Map();
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
    snapshot() { return Object.fromEntries(values.entries()); },
  };
}

test("persists browser credentials only in the tab-scoped session store", async () => {
  const local = memoryStorage();
  const session = memoryStorage();
  await clearStoredTokens(local, session);
  assert.equal(await persistTokens({
    accessToken: "eyJ.access.signature",
    tokenType: "Bearer",
    refreshToken: "refresh-123",
  }, local, session), true);

  assert.equal(local.getItem(ACCESS_TOKEN_KEY), null);
  assert.equal(local.getItem("revelacode_access_token"), null);
  assert.equal(local.getItem("access_token"), null);
  assert.equal(local.getItem("token"), null);
  assert.equal(session.getItem(ACCESS_TOKEN_KEY), "eyJ.access.signature");
  assert.equal(session.getItem(TOKEN_TYPE_KEY), "Bearer");
  assert.equal(readAccessToken(local, session), "eyJ.access.signature");
  assert.equal(readRefreshToken(local, session), "refresh-123");
  assert.equal(readTokenType(local, session), "Bearer");
});

test("restores a legacy token from sessionStorage after reload", async () => {
  const local = memoryStorage();
  const session = memoryStorage();
  await clearStoredTokens(local, session);
  session.setItem("access_token", "Bearer test-access-abc-987654");
  assert.equal(readAccessToken(local, session), "test-access-abc-987654");
});

test("logout cleanup clears access and refresh tokens from the session store", async () => {
  const local = memoryStorage();
  const session = memoryStorage();
  await persistTokens({ accessToken: "access", refreshToken: "refresh" }, local, session);
  await clearStoredTokens(local, session);
  assert.equal(readAccessToken(local, session), "");
  assert.equal(readRefreshToken(local, session), "");
  assert.equal(local.getItem(REFRESH_TOKEN_KEY), null);
  assert.equal(session.getItem(ACCESS_TOKEN_KEY), null);
});

test("does not persist an empty access token", async () => {
  const local = memoryStorage();
  const session = memoryStorage();
  await clearStoredTokens(local, session);
  assert.equal(await persistTokens({ accessToken: "" }, local, session), false);
  assert.deepEqual(local.snapshot(), {});
  assert.deepEqual(session.snapshot(), {});
});


test("native trusted-device credential is persisted independently from the login session", async () => {
  const { readTrustedDeviceToken, persistTrustedDeviceToken, clearTrustedDeviceToken } = await import("../src/auth/tokenStorage.mjs");
  const saved = new Map();
  globalThis.window = {
    Capacitor: {
      Plugins: {
        RevelaLocalDatabase: {
          async secureSessionGet({ key }) { return { value: saved.get(key) || "" }; },
          async secureSessionSet({ key, value }) { saved.set(key, value); return { saved: true }; },
          async secureSessionDelete({ key }) { saved.delete(key); return { deleted: true }; },
        },
      },
    },
  };
  try {
    await clearTrustedDeviceToken();
    assert.equal(await persistTrustedDeviceToken("opaque-device-secret"), true);
    assert.equal(readTrustedDeviceToken(), "opaque-device-secret");
    const reloadedStorage = await import("../src/auth/tokenStorage.mjs?trusted-device-reload");
    await reloadedStorage.hydrateStoredTokens();
    assert.equal(reloadedStorage.readTrustedDeviceToken(), "opaque-device-secret");
    await clearTrustedDeviceToken();
    assert.equal(readTrustedDeviceToken(), "");
  } finally {
    delete globalThis.window;
  }
});

test("native sign-in can reload the trusted-device credential on demand before app hydration", async () => {
  const saved = new Map([["trusted_device", "opaque-device-secret-from-vault"]]);
  globalThis.window = {
    Capacitor: {
      Plugins: {
        RevelaLocalDatabase: {
          async secureSessionGet({ key }) { return { value: saved.get(key) || "" }; },
          async secureSessionSet({ key, value }) { saved.set(key, value); return { saved: true }; },
          async secureSessionDelete({ key }) { saved.delete(key); return { deleted: true }; },
        },
      },
    },
  };
  try {
    const storage = await import("../src/auth/tokenStorage.mjs?trusted-device-on-demand");
    assert.equal(await storage.loadTrustedDeviceToken(), "opaque-device-secret-from-vault");
    assert.equal(storage.readTrustedDeviceToken(), "opaque-device-secret-from-vault");
  } finally {
    delete globalThis.window;
  }
});
