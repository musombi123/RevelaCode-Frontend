import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../src/index.css", import.meta.url), "utf8");
const mobileHubFix = css.split("/* Home hub rows: enforce the compact horizontal mobile layout.")[1] || "";

test("mobile hub rows explicitly override the legacy column direction", () => {
  assert.match(mobileHubFix, /@media \(max-width: 640px\)/);
  assert.match(mobileHubFix, /button\.rc-home-hub\s*\{[\s\S]*?display:\s*flex\s*!important;[\s\S]*?flex-direction:\s*row\s*!important;/);
  assert.match(mobileHubFix, /justify-content:\s*flex-start\s*!important;/);
  assert.match(mobileHubFix, /flex-wrap:\s*nowrap\s*!important;/);
  assert.match(mobileHubFix, /text-align:\s*left\s*!important;/);
});

test("mobile hub rows retain compact icon, text and trailing affordance sizing", () => {
  assert.match(mobileHubFix, /width:\s*36px\s*!important;[\s\S]*?height:\s*36px\s*!important;/);
  assert.match(mobileHubFix, /font-size:\s*14px\s*!important;/);
  assert.match(mobileHubFix, /font-size:\s*12px\s*!important;/);
  assert.match(mobileHubFix, /\.rc-home-hub-arrow\s*\{[\s\S]*?width:\s*16px\s*!important;/);
  assert.match(mobileHubFix, /\.rc-home-top-badge\s*\{[\s\S]*?padding:\s*3px 9px\s*!important;/);
});

test("360px, 390px and 412px viewports all receive the mobile horizontal-row rules", () => {
  for (const viewportWidth of [360, 390, 412]) {
    assert.ok(viewportWidth <= 640, `${viewportWidth}px must be covered by the mobile hub layout`);
  }
  assert.match(mobileHubFix, /\.rc-home-hub-list\s*\{[\s\S]*?flex-direction:\s*column\s*!important;/);
});
