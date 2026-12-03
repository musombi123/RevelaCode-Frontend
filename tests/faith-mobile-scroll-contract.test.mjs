import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("Native mobile Faith uses the dashboard content root as its only vertical scroller", () => {
  const styles = read("../src/components/faith/faith-dashboard.css");
  const shell = read("../src/components/FaithDashboard.jsx");
  const app = read("../src/components/MainDashboardV2.jsx");

  const nativeScrollRoot = styles.slice(
    styles.indexOf('html[data-revelacode-native-app="true"] #revelacode-dashboard-content.faith-dashboard-host'),
    styles.indexOf("\n  }", styles.indexOf('html[data-revelacode-native-app="true"] #revelacode-dashboard-content.faith-dashboard-host')) + 4
  );

  assert.ok(nativeScrollRoot.includes("overflow-y: auto !important"));
  assert.ok(nativeScrollRoot.includes("-webkit-overflow-scrolling: touch"));
  assert.ok(nativeScrollRoot.includes("touch-action: pan-y"));
  assert.ok(!nativeScrollRoot.includes("overflow: visible"));
  assert.ok(app.includes('data-app-scroll-root="true"'));
  assert.ok(app.includes('id="revelacode-dashboard-content"'));
  assert.ok(shell.includes('className="faith-home-shell"'));
});

test("Faith mobile pages remain content-height so they do not create nested scroll containers", () => {
  const styles = read("../src/components/faith/faith-dashboard.css");
  const nativeShell = styles.slice(
    styles.indexOf('html[data-revelacode-native-app="true"] .faith-home-shell'),
    styles.indexOf("\n  }", styles.indexOf('html[data-revelacode-native-app="true"] .faith-home-shell')) + 4
  );
  const nativeMain = styles.slice(
    styles.indexOf('html[data-revelacode-native-app="true"] .faith-home-main'),
    styles.indexOf("\n  }", styles.indexOf('html[data-revelacode-native-app="true"] .faith-home-main')) + 4
  );

  assert.ok(nativeShell.includes("height: auto !important"));
  assert.ok(nativeShell.includes("overflow: visible !important"));
  assert.ok(nativeMain.includes("height: auto !important"));
  assert.ok(nativeMain.includes("overflow: visible !important"));
});


test("Faith dashboard does not render advertisements or request ad subscription status", () => {
  const dashboard = read("../src/components/FaithDashboard.jsx");
  const styles = read("../src/components/faith/faith-dashboard.css");

  for (const marker of [
    "FaithSponsoredBanner",
    "CommunityAdSenseUnit",
    "adSubscriptionStatus",
    "useRevenueApi",
    "adsbygoogle",
    "capacitor-admob-native",
  ]) {
    assert.ok(!dashboard.includes(marker), `Faith dashboard should not contain ${marker}`);
  }
  assert.ok(!styles.includes("faith-home-ad-slot"));
});


test("SDA Quarterly imports every rendered external-link icon", () => {
  const quarterly = read("../src/components/faith/SDAQuarterlyWorkspace.jsx");
  assert.match(quarterly, /import\\s*\\{[^}]*\\bExternalLink\\b[^}]*\\}\\s*from\\s*["']lucide-react["']/);
  assert.ok(quarterly.includes("<ExternalLink size={13}/>"));
});
