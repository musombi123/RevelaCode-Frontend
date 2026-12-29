import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const dashboard = readFileSync(
  new URL("../src/Dashboard/CommunityDashboard.jsx", import.meta.url),
  "utf8",
);
const registry = readFileSync(
  new URL("../src/components/dashboardConfig.jsx", import.meta.url),
  "utf8",
);

test("Community dashboard exposes one binding as named and default exports", () => {
  assert.match(dashboard, /function CommunityDashboard\\s*\\(/);
  assert.match(dashboard, /export \\{ CommunityDashboard, CommunityDashboard as default \\};/);
});

test("Community lazy loader resolves the named component before validating the module", () => {
  assert.match(registry, /import\("@\/Dashboard\/CommunityDashboard\.jsx"\)\.then\(\(module\) => \(\{/);
  assert.match(registry, /default:\s*module\?\.CommunityDashboard\s*\|\|\s*module\?\.default/);
});
