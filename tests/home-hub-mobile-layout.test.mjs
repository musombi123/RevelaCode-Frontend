import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../src/index.css", import.meta.url), "utf8");
const mobileHubRules = css.slice(css.lastIndexOf("@media (max-width: 640px)"));

test("mobile Home hub buttons stay in one horizontal row", () => {
  assert.match(mobileHubRules, /button\.rc-home-hub\s*\{[\s\S]*?flex-direction:\s*row\s*!important/);
  assert.match(mobileHubRules, /button\.rc-home-hub\s*\{[\s\S]*?justify-content:\s*flex-start\s*!important/);
  assert.match(mobileHubRules, /button\.rc-home-hub\s*\{[\s\S]*?text-align:\s*left\s*!important/);
  assert.match(mobileHubRules, /\.rc-home-hub-copy\s*\{[\s\S]*?flex:\s*1 1 0%\s*!important/);
});

test("mobile Home hub rows retain compact dimensions and safe bottom clearance", () => {
  assert.match(mobileHubRules, /min-height:\s*64px\s*!important/);
  assert.match(mobileHubRules, /flex:\s*0 0 36px\s*!important/);
  assert.match(mobileHubRules, /padding-bottom:\s*calc\(5\.5rem \+ env\(safe-area-inset-bottom\)\)\s*!important/);
});
