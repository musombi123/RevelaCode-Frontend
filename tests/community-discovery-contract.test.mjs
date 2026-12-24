import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("Jumuiya Discover loads real authenticated member-directory records", () => {
  const api = read("../src/services/jumuiyaApi.jsx");
  const discover = read("../src/Dashboard/Community/CommunityDiscoverWorkspace.jsx");
  assert.match(api, /getCommunityMembers:\s*\(\{ page = 1, limit = 12, search = "" \} = \{\}\) =>\s*getData\(withQuery\("\/community\/members"/);
  assert.match(discover, /getCommunityMembers\(\{ page: 1, limit: 8, search: submittedQuery \}\)/);
  assert.match(discover, /member\?\.avatar_url/);
  assert.match(discover, /member\?\.joined_at/);
  assert.match(discover, /Verified, active RevelaCode members/);
});

test("Jumuiya Discover marketplace cards are sourced from active Biashara listings", () => {
  const discover = read("../src/Dashboard/Community/CommunityDiscoverWorkspace.jsx");
  assert.match(discover, /getMarketplaceListings\(\{ hub: "biashara" \}\)/);
  assert.match(discover, /listing\?\.title/);
  assert.match(discover, /listing\?\.location/);
  assert.match(discover, /listing\?\.price/);\n  assert.match(discover, /visibleListings/);\n  assert.match(discover, /search: submittedQuery/);
  assert.match(discover, /Active Biashara listings from the marketplace/);
});

test("Jumuiya Discover does not fabricate popularity, distance, ratings or profile details", () => {
  const discover = read("../src/Dashboard/Community/CommunityDiscoverWorkspace.jsx");
  assert.doesNotMatch(discover, /2\.4k online|0\.8 km|1\.2 km|4\.8|4\.9|Achieng Odhiambo|Brian Mwangi|Wanjiku Kamau/);
  assert.match(discover, /People to discover/);
  assert.match(discover, /Marketplace picks/);
  assert.match(discover, /No active listings yet/);
});
