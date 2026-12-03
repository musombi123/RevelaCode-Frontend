import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const dashboardConfig = await readFile(
  new URL("../src/components/dashboardConfig.jsx", import.meta.url),
  "utf8",
);

const homeDashboard = dashboardConfig.split("function HomeDashboard({")[1]?.split("/* ======================================================\n   GLOBAL DASHBOARD REGISTRY")[0] || "";

test("Home dashboard does not reference activity and hub-history values removed by the redesign", () => {
  assert.ok(homeDashboard, "HomeDashboard source must be present");
  assert.doesNotMatch(homeDashboard, /\bactivities\b/);
  assert.doesNotMatch(homeDashboard, /\bsortedHubs\b/);
  assert.doesNotMatch(homeDashboard, /\bhasHubHistory\b/);
  assert.doesNotMatch(homeDashboard, /\bresumeActivity\b/);
});

test("Home dashboard derives its greeting name from the authenticated user", () => {
  assert.match(homeDashboard, /const displayName = \([\s\S]*?user\?\.fullName/);
  assert.match(homeDashboard, /<h1>\{displayName\}<\/h1>/);
});
