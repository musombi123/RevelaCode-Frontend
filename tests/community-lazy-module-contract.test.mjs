import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

test("Community dashboard is a real React component when Vite loads the production module graph", async () => {
  const vite = await createServer({
    configFile: true,
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
    logLevel: "error",
  });

  try {
    const module = await vite.ssrLoadModule("/src/Dashboard/CommunityDashboard.jsx");
    const component = module?.CommunityDashboard ?? module?.default;

    assert.ok(component, "Community module must expose a component");
    assert.ok(
      typeof component === "function" ||
        typeof component === "string" ||
        (typeof component === "object" && component !== null && Boolean(component.$$typeof)),
      "Community export must be a valid React component type",
    );
    assert.equal(module.default, component, "Default and named exports must resolve to the same component");
  } finally {
    await vite.close();
  }
});
