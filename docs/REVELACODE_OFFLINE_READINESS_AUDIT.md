# RevelaCode Offline Readiness Audit

**Audit baseline:** 2026-12-03 (updated after Phase 1 merges)  
**Scope inspected:** Frontend, Backend, Android native SQLite bridge  
**Target:** At least 90% of ordinary user workflows remain usable without a network connection; queued changes synchronize safely when connectivity returns.

## Executive finding

RevelaCode already has a substantial offline foundation, but it does **not yet demonstrate 90% offline workflow coverage**. The application has multiple storage and sync mechanisms rather than one fully unified offline data layer. Android has a native SQLite database, Tauri exposes SQLite-backed commands, and ordinary browsers use IndexedDB fallbacks. The backend provides an authenticated, idempotent batch-sync API for a bounded set of Elimu, Biashara and Shamba operations.

Do not represent the whole ecosystem as 90% offline until each hub's critical workflows pass airplane-mode and reconnect tests.

## Existing foundations verified in source

| Capability | Current implementation | Assessment |
|---|---|---|
| Android persistence | `RevelaLocalDatabasePlugin`, SQLite, WAL, encrypted payloads using Android Keystore AES-GCM | Implemented; append-only schema parity PR #20 pending validation |
| Desktop persistence | Tauri `offline_*` commands consumed by the shared local database adapter | Adapter present; desktop runtime verification still required |
| Browser persistence | IndexedDB in `revelaOfflineDatabase.js` and `offlineHubSync.js` | Implemented; browser storage is not SQLite |
| Offline event outbox | `sync_queue`, bounded batches, retry states and reconciliation for uncertain delivery | Implemented |
| Server sync | `POST /api/jumuiya/sync/batch`, authenticated user identity, per-user event receipts and payload fingerprints | Implemented for supported event types |
| Cached API reads | `offlineHubSync.js`, 14-day TTL and sensitive-path exclusions | Infrastructure exists; coverage depends on callers |
| Referential research | Local store and separate authenticated research-chain synchronization | Implemented in recent frontend/backend changes |
| Offline AI | Local session/cache support exists; generation still needs an available inference provider | Partial |

## Certified domain-event sync currently supported

The backend batch processor explicitly supports these domain writes:

- **Elimu:** student create/update, fee append, attendance append, assessment append.
- **Biashara:** product create/update, inventory add/remove movements, sales append, expenses append.
- **Shamba:** crop create/update, soil-test append, activity append, harvest append.

Financial and operational events must remain append-only where the domain requires it. Payments, wallet transfers, invoices, staff invitations, access changes, payroll, and other high-impact actions must not be replayed merely because a generic queue can store an HTTP request.

### Important gap found and corrected in Phase 1

The frontend event normalizer previously accepted `faith`, `identity`, and `community` as if they were supported by the batch-sync API. The backend explicitly rejects those module names. Phase 1 now fails fast for those unsupported batch events instead of saving a change that cannot be accepted by that endpoint.

The local entity mapping also previously treated several valid Elimu and Shamba append events as generic mutable records. Phase 1 gives attendance, assessments, soil tests, activities and harvests dedicated append-only table identities in the browser adapter. Android's matching SQLite schema migration is being prepared separately.

## Hub-by-hub readiness

| Hub / surface | Offline capabilities observed | Remaining work |
|---|---|---|
| Faith / Referential | Bundled Faith Atlas data, RootWord result caching, local research chains, native SQLite study-material cache on Android, local study caches and offline quarter work | Audit every reader, notes, bookmarks, progress and material download path; add a domain-specific outbox for supported user-generated Faith changes |
| Elimu | Selected student, fee, attendance and assessment writes can be queued; local database supports scoped records | Expand local reads and safe writes to timetable, marks, parent/student portal, library and reports; never queue invitations, permissions or sensitive finance actions without explicit contracts |
| Biashara | Selected product, stock movement, sales and expense events have domain mappings | Audit order, contract, HR, manufacturing and storefront workflows; keep payments and wallet operations online-only |
| Shamba | Crop, soil test, activity and harvest event mappings exist | Audit farm profile, inputs, buyers, orders, weather and market information; clearly mark live data stale/offline |
| Jumuiya / Community | Shared local cache, activity and session persistence | Community writes are deliberately not queued generically until endpoint-level idempotency and ownership rules are implemented |
| Identity | Offline session persistence, state-setting profile PUT and user-history replay | Authentication, MFA, password, passkey and permission changes remain online-only; validate profile cache boundaries |
| RevelaAI | Local conversation/session support | AI inference is not guaranteed offline; retain drafts/history and label provider-dependent features accurately |

## 90% measurement standard

Measure user workflows, not the percentage of components that import an offline library.

For each hub, list the top user journeys and assign a result:
- **Offline-ready:** read/write completes locally, survives app restart, and has a verified sync or intentional local-only policy.
- **Read-only offline:** cached content is usable but edits are not safely synchronized.
- **Online-dependent:** requires a server, live data, payment provider or inference provider.
- **Unsafe to queue:** must never be replayed automatically (for example payment execution or access-control changes).

Calculate coverage as:

`offline-ready critical workflows / all critical workflows × 100`

The 90% target is met only when the weighted critical-workflow coverage reaches at least 90%, and no high-risk action is incorrectly queued.

## Phase plan

1. **Phase 1 — Contract correctness:** align frontend event types with backend-supported operations, enforce append-only local entities, add regression tests, and prevent generic replay of endpoints without proven idempotency. (Merged in frontend PRs #310, #311 and #312.)
2. **Phase 2 — SQLite parity:** Android append-only table migration and product table mapping are proposed in Android PR #20; validation is pending. Verify Tauri command parity; keep IndexedDB as the web fallback.
3. **Phase 3 — Hub data inventory:** enumerate every API read/write per hub and classify cacheability, local persistence, sync ownership and risk.
4. **Phase 4 — Domain sync:** add missing domain-specific sync contracts only where the backend can validate ownership, permissions, idempotency and conflict handling.
5. **Phase 5 — Offline UX:** expose pending, syncing, synced, failed, stale and needs-review states consistently; never show a false success for a server-only action.
6. **Phase 6 — Device validation:** test airplane mode, app termination/restart, token expiry, duplicate delivery, concurrent devices, conflicts, low storage and reconnect.
7. **Release gate:** publish a measured coverage report; do not claim 90% before passing the gate.

## Non-negotiable data rules

- Local user data is scoped by authenticated user and tenant/business where applicable.
- The server derives ownership from the authenticated session, never from an untrusted client owner ID.
- Use stable event IDs and server-side idempotency receipts.
- Ambiguous delivery outcomes require reconciliation; never blindly replay money movement or other irreversible operations.
- Keep private notes and research private unless the user explicitly shares them.
- Cache only data permitted for that user and device; never persist secrets, OTPs, payment credentials or access tokens in ordinary domain caches.
- Cloud synchronization is eventual consistency; local save success and server sync success are separate states.
