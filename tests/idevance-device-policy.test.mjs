import test from "node:test";
import assert from "node:assert/strict";
import {
  isMobileOrTabletDevice,
  shouldBlockFoundryOnDevice,
} from "../apps/nexora/src/devicePolicy.mjs";

test("blocks Android phones and tablets, including desktop-mode client hints", () => {
  assert.equal(isMobileOrTabletDevice({ userAgent: "Mozilla/5.0 (Linux; Android 14; Mobile)" }), true);
  assert.equal(isMobileOrTabletDevice({
    userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140 Safari/537.36",
    userAgentData: { mobile: true, platform: "Android" },
  }), true);
});

test("blocks iPhone and iPad desktop-mode user agents", () => {
  assert.equal(isMobileOrTabletDevice({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)" }), true);
  assert.equal(isMobileOrTabletDevice({
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)",
    platform: "MacIntel",
    maxTouchPoints: 5,
  }), true);
});

test("allows normal desktop browsers and touch-enabled Windows PCs", () => {
  assert.equal(isMobileOrTabletDevice({
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140 Safari/537.36",
    platform: "Win32",
    maxTouchPoints: 10,
  }), false);
});

test("allows the native Tauri desktop runtime", () => {
  assert.equal(shouldBlockFoundryOnDevice(
    { userAgent: "Mozilla/5.0 (Linux; Android 14; Mobile)" },
    { __TAURI_INTERNALS__: {} },
  ), false);
});

test("blocks mobile browser even when a desktop-sized viewport is used", () => {
  assert.equal(shouldBlockFoundryOnDevice(
    { userAgent: "Mozilla/5.0 (Linux; Android 14; Mobile)" },
    { innerWidth: 1920, innerHeight: 1080 },
  ), true);
});
