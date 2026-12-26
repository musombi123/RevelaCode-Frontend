import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

const dashboard = read("../src/components/AIAssistantDashboard.jsx");
const sidebar = read("../src/components/Sidebar.jsx");
const composer = read("../src/components/InputBar.jsx");
const voice = read("../src/ai/RevelaAIVoiceChat.jsx");
const voiceOrb = read("../src/ai/v2-free/VoiceOrbFree.jsx");
const premiumStar = read("../src/premium/PremiumPlansStar.jsx");
const message = read("../src/components/Message.jsx");
const appShell = read("../src/components/MainDashboardV2.jsx");
const offlineStatus = read("../src/components/OfflineSyncStatus.jsx");

test("Home ecosystem overview binds each metric icon before rendering it", () => {
  const home = read("../src/components/dashboardConfig.jsx");
  assert.ok(home.includes("const Icon = item.icon || WalletCards;"));
  assert.ok(home.includes("<Icon size={17} />"));
});

test("AI sidebar exposes user actions and a persistent weak-network mode toggle", () => {
  for (const label of [
    "AI Identity",
    "Voice",
    "Vision",
    "Weak-network free mode",
  ]) {
    assert.ok(sidebar.includes(label), `Missing sidebar action: ${label}`);
  }
  assert.doesNotMatch(sidebar, /Plans|onOpenPlans/);
  assert.match(sidebar, /onToggleFreeMode/);
  assert.match(sidebar, /aria-controls="revelaai-sidebar-tools"/);
  assert.match(sidebar, /onDeleteChat/);
  assert.match(sidebar, /onRenameChat/);
  assert.match(dashboard, /revelaai\.free_mode\.v1/);
});

test("user-facing dashboard has no Guardian/core-tool dock", () => {
  assert.doesNotMatch(dashboard, /RevelaAIGuardianDock/);
  assert.doesNotMatch(dashboard, /Guardian tool dock/);
  for (const prop of [
    "onOpenIdentity",
    "onOpenVoice",
    "onOpenVision",
    "onToggleFreeMode",
  ]) {
    assert.ok(dashboard.includes(prop), `Dashboard does not wire ${prop}`);
  }
});

test("assistant chat hides internal USECT/Core Mesh status and strips it from response metadata", () => {
  assert.doesNotMatch(message, /USECT Core Mesh|Advisory route|Route selection is advisory only|Core Mesh routing status|Execution details/);
  assert.doesNotMatch(message, /USECT-ZERO|Genesis · Core-One|Infinite Mind · Core-Two/);
  for (const key of ["core_mesh", "coreMesh", "usect_zero_tool", "usectZeroTool"]) {
    assert.match(dashboard, new RegExp("delete responseMeta\\." + key));
  }
  assert.doesNotMatch(dashboard, /usect_zero_tool:\s*payload\?\.meta/);
});

test("Premium plans are opened by the global star event, not a RevelaAI dashboard section", () => {
  assert.match(premiumStar, /data-premium-plans-star="true"/);
  assert.match(premiumStar, /revelacode:premium-open/);
  assert.match(appShell, /addEventListener\("revelacode:premium-open"/);
  assert.match(appShell, /<PlansModal/);
  assert.doesNotMatch(dashboard, /revela-ai-revenue-panel|HubRevenueOffers|aiRevenueOpen/);
  assert.doesNotMatch(sidebar, /Plans|onOpenPlans/);
});

test("fullscreen AI close button stays above the Workspace saved status pill", () => {
  assert.match(appShell, /function FullscreenAIAssistant/);
  assert.match(appShell, /z-\[10050\]/);
  assert.match(appShell, /aria-label="Close AI"/);
  assert.match(appShell, /onClick=\{onClose\}/);
  assert.match(offlineStatus, /z-\[10000\]/);
  assert.ok(
    appShell.indexOf("z-[10050]") >= 0 &&
      offlineStatus.indexOf("z-[10000]") >= 0,
    "Fullscreen AI must render above the global Workspace saved status pill.",
  );
});

test("the identity panel describes local mode and distinguishes its limitations", () => {
  assert.match(dashboard, /Meet RevelaAI/);
  assert.match(dashboard, /not a complete local language model|not a full local language model/i);
  assert.match(dashboard, /pixel statistics cannot prove object identity|pixel measurements cannot prove object identity/i);
});

test("Free mode uses local text and never takes the hosted text branch", () => {
  assert.match(dashboard, /answerLocally\(cleaned \|\| requestMessage/);
  assert.match(dashboard, /revelaai-free-local-rules/);
  assert.match(dashboard, /!freeMode/);
  assert.match(dashboard, /localFallbackNotice/);
});

test("Live Vision can run on-device in Free mode and reports pixel-analysis limits", () => {
  assert.match(composer, /if \(freeMode\)/);
  assert.match(composer, /analyzePixels\(context\.getImageData/);
  assert.match(composer, /visionProvider: freeMode \? "local-pixel-math"/);
  assert.match(composer, /does not identify objects, read text/);
});

test("voice respects Free mode and microphone errors are visible", () => {
  assert.match(voice, /if \(!freeMode && isAuthenticated/);
  assert.match(voice, /Free voice mode uses this device's speech recognition/);
  assert.match(voiceOrb, /setError/);
  assert.match(voiceOrb, /role="alert"/);
  assert.match(voiceOrb, /role="status"/);
  assert.match(composer, /onClick=\{\(\) => onMic\?\.\(\)\}/);
});


test("AI composer awaits send acceptance and preserves rejected drafts", () => {
  assert.match(composer, /const submit = async \(\) =>/);
  assert.match(composer, /const accepted = await onSend\?\.\(/);
  assert.match(composer, /if \(accepted === false\) return;/);
  assert.match(composer, /finally \{\s*setSubmitting\(false\);\s*\}/);
  assert.match(dashboard, /setComplianceError\("Read and acknowledge the current RevelaAI use notice before sending a chat message\."\);\s*return false;/);
  assert.equal((dashboard.match(/onSend=\{async \(\.\.\.args\) => \{/g) || []).length, 2);
  assert.equal((dashboard.match(/const accepted = await sendMessage\(\.\.\.args\);/g) || []).length, 2);
  assert.equal((dashboard.match(/return accepted;/g) || []).length, 2);
});


test("AI compliance notice loading has a recovery action when the notice API is unavailable", () => {
  assert.match(dashboard, /complianceRetryKey/);
  assert.match(dashboard, /complianceStatus === "error" && \([\s\S]*?Retry loading notices/);
  assert.match(dashboard, /setComplianceRetryKey\(\(current\) => current \+ 1\)/);
});




test("Bible dashboard retains labels for all supported return destinations", () => {
  const bibleDashboard = read("../src/components/BibleDashboard.jsx");
  const labelsStart = bibleDashboard.indexOf("const dashboardLabels = Object.freeze({");
  const labelsEnd = bibleDashboard.indexOf("});", labelsStart);
  assert.ok(labelsStart >= 0 && labelsEnd > labelsStart, "Bible dashboard must define dashboardLabels before using the back-navigation label.");
  const labelsBlock = bibleDashboard.slice(labelsStart, labelsEnd);
  for (const [key, label] of Object.entries({
    home: "Home",
    faith: "Faith",
    education: "Education",
    shamba: "Shamba",
    biashara: "Biashara",
    community: "Community",
    events: "Events",
    prophecy: "Prophecy",
    referential: "Referential",
    profile: "Profile",
    settings: "Settings",
  })) {
    assert.ok(
      labelsBlock.includes(`${key}: "${label}"`),
      "Missing Bible return-navigation label: " + key,
    );
  }
  assert.ok(bibleDashboard.includes("dashboardLabels[previousDashboard]"));
  assert.ok(bibleDashboard.includes('.replace(/[-_]/g, " ")'));
});


test("Home mobile hero renders one AI composer and one suggestion row", () => {
  const config = read("../src/components/dashboardConfig.jsx");
  const home = config.slice(config.indexOf("function HomeDashboard"), config.indexOf("GLOBAL DASHBOARD REGISTRY"));
  assert.equal((home.match(/className="rc-home-ai-compose"/g) || []).length, 1);
  assert.equal((home.match(/className="rc-home-ai-suggestions"/g) || []).length, 1);
  assert.match(home, /className="rc-home-ai-input"/);
  assert.match(home, /setHomeAiDraft\(t\("Plan my week"\)\)/);
  assert.match(home, /setHomeAiDraft\(t\("Daily lesson"\)\)/);
  assert.match(home, /setHomeAiDraft\(t\("Write"\)\)/);
  assert.doesNotMatch(home, /<DemoLauncher/);
  assert.doesNotMatch(home, /formatNumber\(uses\).*opens/);
});

test("Home mobile hero and hub list use compact grouped mobile styling", () => {
  const styles = read("../src/index.css");
  assert.match(styles, /\.rc-home-ai-compose[\s\S]*height: 52px/);
  assert.match(styles, /\.rc-home-hub-list[\s\S]*background: #0b1120/);
  assert.match(styles, /\.rc-home-hub-icon[\s\S]*36px/);
});


test("Adaptive document attachments are uploaded intact to the authenticated server reader", () => {
  assert.match(dashboard, /uploadForm\.append\("file", attachedFile/);
  assert.match(dashboard, /\/api\/chat\/upload/);
  assert.match(dashboard, /uploadForm\.append\("context", JSON\.stringify\(uploadContext\)\)/);
  assert.match(dashboard, /Switch to Adaptive mode to use RevelaAI's secure server-side document reader/);
  assert.match(dashboard, /hostedVisionCompleted = true; \/\/ The server has already interpreted the extracted document/);
  assert.doesNotMatch(dashboard, /export it as TXT, MD, CSV or JSON for local analysis/);
});


test("RevelaCode 2027 Home overview reads authenticated service data without sample metrics", () => {
  const home = read("../src/components/dashboardConfig.jsx");
  const start = home.indexOf("function HomeDashboard");
  const end = home.indexOf("GLOBAL DASHBOARD REGISTRY", start);
  const component = home.slice(start, end);
  for (const api of ["api.getWalletLedger()", "api.getBiasharaDashboard()", "api.getShambaDashboard()"]) {
    assert.ok(component.includes(api), "Missing live Home data source: " + api);
  }
  assert.match(component, /Promise\.allSettled/);
  assert.match(component, /overviewConnectionStatus/);
  assert.match(component, /const displayHubs = \["faith", "education", "biashara", "shamba"\]/);
  assert.match(component, /rc-home-quick-actions/);
});

test("Home mobile dock preserves the five reference destinations and real navigation handlers", () => {
  const shell = read("../src/components/MainDashboardV2.jsx");
  const homeDock = shell.slice(shell.indexOf("rc-home-2027-bottom-nav"), shell.indexOf("</nav>", shell.indexOf("rc-home-2027-bottom-nav")));
  for (const label of ["Home", "Learn", "Work", "Community", "More"]) {
    assert.ok(homeDock.includes("<span>" + label + "</span>"), "Missing Home dock destination: " + label);
  }
  assert.match(homeDock, /handleNavigate\("community"\)/);
  assert.match(homeDock, /setSidebarOpen\(true\)/);
});

test("Home 2027 design includes mobile and desktop responsive surfaces", () => {
  const styles = read("../src/index.css");
  assert.match(styles, /\.rc-home-2027[\s\S]*grid-template-columns: repeat\(12, minmax\(0, 1fr\)\)/);
  assert.match(styles, /\.rc-home-2027-bottom-nav/);
  assert.match(styles, /@media \(min-width: 900px\)/);
  assert.match(styles, /@media \(max-width: 560px\)/);
});


test("Home exposes four primary hub cards while Community remains in navigation", () => {
  const home = read("../src/components/dashboardConfig.jsx");
  assert.match(home, /const displayHubs = \["faith", "education", "biashara", "shamba"\]/);
  assert.match(home, /key: "community"[\s\S]*title: "Community"/);
  assert.match(home, /handleHubOpen\(hub\.key\)/);
});

test("Jumuiya Community 2027 uses real member activity and removes sample featured content", () => {
  const hub = read("../src/Dashboard/Community/CommunityHubDashboard.jsx");
  assert.match(hub, /memberHighlights/);
  assert.match(hub, /posts\.length/);
  assert.match(hub, /aroundYouItems\.length/);
  assert.match(hub, /posts\[1\] \|\| posts\[0\]/);
  assert.doesNotMatch(hub, /482 members online|Amina|Brian|Africa's Digital Future: Opportunities for Our Youth/);
  const styles = read("../src/Dashboard/Community/CommunityHubDashboard.css");
  assert.match(styles, /#06132d/);
  assert.match(styles, /#57d7e7/);
});


test("Home keeps the RevelaAI entry point in Quick Actions and shows four primary hub cards", () => {
  const main = read("../src/components/MainDashboardV2.jsx");
  const home = read("../src/components/dashboardConfig.jsx");
  const styles = read("../src/index.css");

  assert.match(home, /const displayHubs = \["faith", "education", "biashara", "shamba"\]/);
  assert.match(home, /className="rc-home-ai-launcher"/);
  assert.match(home, /onClick=\{\(\) => onOpenAI\?\.\(\{ contextType: "home" \}\)\}/);
  assert.match(home, /Ask RevelaAI anything/);
  assert.doesNotMatch(main, /rc-home-nav-ai/);
  assert.ok(main.includes("<span>Learn</span>"));
  assert.ok(main.includes("<span>Work</span>"));
  assert.match(main, /handleNavigate\("community"\)/);
  assert.ok(main.includes("<span>More</span>"));
  assert.match(styles, /\.rc-home-ai-launcher/);
  assert.match(styles, /grid-template-columns: repeat\(4, minmax\(0,1fr\)\) 48px/);
});


test("Home mobile hub cards stay in a two-column grid after legacy cascade overrides", () => {
  const styles = read("../src/index.css");
  const finalHomeRules = styles.slice(styles.lastIndexOf("Exact Home reference correction"));
  assert.match(finalHomeRules, /\.rc-home-hub-list[\s\S]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\) !important/);
  assert.match(finalHomeRules, /\.rc-home-hub-list > button\.rc-home-hub[\s\S]*min-height: 108px !important/);
  const home = read("../src/components/dashboardConfig.jsx");
  assert.match(home, /className="rc-home-ai-launcher"/);
  assert.match(home, /const displayHubs = \["faith", "education", "biashara", "shamba"\]/);
});


test("Home mobile sections follow the reference hierarchy", () => {
  const styles = read("../src/index.css");
  const hierarchy = styles.slice(styles.lastIndexOf("Home mobile hierarchy"));
  const positions = [
    /\.rc-home-hero\s*\{\s*order:\s*1 !important/,
    /\.rc-home-ai-card\s*\{\s*order:\s*2 !important/,
    /\.rc-home-mobile-hub-heading\s*\{\s*order:\s*3 !important/,
    /\.rc-home-hubs\s*\{\s*order:\s*4 !important/,
    /\.rc-home-quick-actions\s*\{\s*order:\s*5 !important/,
    /\.rc-home-overview\s*\{\s*order:\s*6 !important/,
  ];
  for (const rule of positions) assert.match(hierarchy, rule);
  assert.ok(hierarchy.indexOf("order: 4 !important") < hierarchy.indexOf("order: 5 !important"));
  assert.ok(hierarchy.indexOf("order: 5 !important") < hierarchy.indexOf("order: 6 !important"));
});


test("Home mobile places Quick Actions before the unframed Today overview", () => {
  const styles = read("../src/index.css");
  const finalComposition = styles.slice(styles.lastIndexOf("Final Home mobile composition"));
  assert.match(finalComposition, /\.rc-home-quick-actions\s*\{\s*order:\s*5 !important/);
  assert.match(finalComposition, /\.rc-home-overview\s*\{\s*order:\s*6 !important/);
  assert.match(finalComposition, /\.rc-home-hubs\s*\{[\s\S]*border:\s*0 !important[\s\S]*background:\s*transparent !important[\s\S]*box-shadow:\s*none !important/);
  assert.match(finalComposition, /\.rc-home-overview \.rc-home-section-heading\s*\{[\s\S]*flex-direction:\s*row !important[\s\S]*justify-content:\s*space-between !important/);
  assert.match(finalComposition, /\.rc-home-overview \.rc-home-date-chip\s*\{[\s\S]*margin-left:\s*auto !important/);
});


test("Home markup keeps each section title with its own collection in the intended order", () => {
  const home = read("../src/components/dashboardConfig.jsx");
  const quickStart = home.indexOf('<section className="rc-home-quick-actions"');
  const quickTitle = home.indexOf('t("QUICK ACTIONS")', quickStart);
  const quickCollection = home.indexOf('<div className="rc-home-quick-grid">', quickStart);
  const overviewStart = home.indexOf('<section className="rc-home-overview"');
  const overviewTitle = home.indexOf('t("TODAY AT A GLANCE")', overviewStart);
  const overviewDate = home.indexOf('className="rc-home-date-chip"', overviewStart);
  const overviewCollection = home.indexOf('<div className="rc-home-stats">', overviewStart);
  assert.ok(quickStart >= 0 && quickTitle > quickStart && quickCollection > quickTitle);
  assert.ok(overviewStart > quickCollection);
  assert.ok(overviewTitle > overviewStart && overviewDate > overviewTitle && overviewCollection > overviewDate);
  assert.match(home.slice(quickStart, overviewStart), /aria-label=\{t\("Quick actions"\)\}/);
  assert.match(home.slice(overviewStart, overviewStart + 700), /aria-label=\{t\("Today at a glance"\)\}/);
});


test("Home mobile visibly renders Quick Actions and Today headings with their own collections", () => {
  const styles = read("../src/index.css");
  const visibilityFix = styles.slice(styles.lastIndexOf("Final mobile visibility fix"));
  assert.match(visibilityFix, /\.rc-home-quick-actions \.rc-home-section-heading\s*\{[\s\S]*display:\s*flex !important/);
  assert.match(visibilityFix, /\.rc-home-quick-actions \.rc-home-section-heading > div > span\s*\{[\s\S]*display:\s*inline !important[\s\S]*visibility:\s*visible !important/);
  assert.match(visibilityFix, /\.rc-home-overview \.rc-home-section-heading\s*\{[\s\S]*display:\s*flex !important/);
  assert.match(visibilityFix, /\.rc-home-overview \.rc-home-section-heading > div > span\s*\{[\s\S]*display:\s*inline !important[\s\S]*visibility:\s*visible !important/);
  assert.match(visibilityFix, /\.rc-home-overview \.rc-home-date-chip\s*\{[\s\S]*margin-left:\s*auto !important/);
});
