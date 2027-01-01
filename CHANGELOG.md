# Changelog

All notable changes to ExpenseTrack are documented here.

---

## [Unreleased]

### Changed
- Updated build and test tools: `tsx` 4.23.18.

## [1.3.3] - 2027-01-01

### Security
- Updated Electron from 45.8.2 to 45.8.3.
- Patched packages used to build and package the app: `minimatch` 11.0.31 and `tar` 8.2.3.
- The npm audit reports no known vulnerabilities.

### Validation
- The upgrade test now also covers 1.3.2.

## [1.3.2] - 2026-12-27

### Security
- The app's local server now accepts requests only from the app's own window. Requests addressed to another host name, or sent by another website or local app, are refused. Form posts were already refused.
- The server always listens on this computer only; the unused `HOST` setting that could change that is gone.

### Validation
- Added 12 security tests for requests from other websites. The upgrade test now also covers 1.3.1.

## [1.3.1] - 2026-12-27

### Changed
- Updated the remaining app and build packages to current releases, including the Radix UI controls, TanStack Query, Vite, TypeScript 7.1.2 and `tar` 8.2.2.
- Releases are built with Node.js 26. Updated the setup-node and release build actions.
- The `keyv` and `cacheable-request` security pins are unchanged.

### Removed
- Packages the app did not use: Supabase, Axios, Framer Motion, Passport, `express-session`, `memorystore`, `ws`, `bufferutil`, `date-fns`, `next-themes`, `react-icons`, `tw-animate-css`, `@hookform/resolvers`, `@jridgewell/trace-mapping`, `zod-validation-error`, `autoprefixer`, `@tailwindcss/typography`, and their type packages.

### Security
- Turned on GitHub vulnerability alerts for the repository.

### Validation
- The upgrade test now also covers 1.3.0.

## [1.3.0] - 2026-12-27

### Changed
- Foreign expenses convert at the exchange rate for the expense date instead of the latest rate. Weekends and holidays use the last rate published before them. Items without a date use the submitted date, or today on drafts, as mileage does.
- Rates are now European Central Bank daily reference rates, retrieved through Frankfurter. AED, which the ECB does not publish, uses a combined central bank rate.
- Changing an item's date or currency looks up the rate for that day. Changing only the amount keeps the item's saved rate. Saved items are not recalculated.

### Validation
- Extended the exchange rate tests to cover rates by date, date edits, undated items, days with no rate, and the currency menu.
- The upgrade test now also covers 1.2.2.

## [1.2.2] - 2026-12-27

### Security
- Updated Electron from 43.x to 45.8.2. Support for Electron 43 is scheduled to end on January 4, 2027.

### Changed
- Updated `better-sqlite3` from 12.x to 13.2.0. It ships one Windows binary that works across Node.js and Electron versions, so builds no longer recompile it for each Electron release. Existing data files open unchanged.
- Removed the vendored SQLite binary. Installing or testing from source requires Node.js 22 or later.

### Validation
- The upgrade test now covers 1.1.9, 1.2.0 and 1.2.1.

## [1.2.1] - 2026-12-27

### Added
- Deleting an expense item or a category (in Settings and in the report editor) asks for confirmation.
- Items with no exchange rate show a "Get rate" link in the editor and "exchange rate needed" on printed reports.

### Fixed
- Editing the amount of a saved foreign-currency item uses that item's saved exchange rate. Previously it could be converted at 1:1 when the current rate had not loaded.
- Loading a current exchange rate no longer recalculates other saved items in that currency.
- When a rate cannot be retrieved, the USD amount stays at $0.00 and is marked, rather than being converted at 1:1. It is converted when the rate becomes available.

### Validation
- Added exchange rate tests, and extended the Electron test to cover currency edits and delete confirmations. The upgrade test now covers 1.1.9 and 1.2.0.

## [1.2.0] - 2026-12-27

### Added
- Mileage rates can be viewed, added, edited, and deleted in Settings, each with an effective date. Deleting a rate asks for confirmation. Invalid dates, duplicate dates, and out-of-range rates are rejected.
- The report editor flags mileage whose saved rate differs from the rate for its date, with a one-click option to recalculate that item.

### Changed
- Mileage uses the rate in effect on the expense date: $0.725/mile from January 1, 2026 and $0.76/mile from July 1, 2026 ([IRS standard mileage rates](https://www.irs.gov/tax-professionals/standard-mileage-rates)). The latest rate continues until a newer one is added. Prepaid mileage uses the report's submitted date, or today's date while it is a draft.
- Saved mileage amounts are not recalculated by this update or by later rate changes. Printed reports show the rate each amount was calculated with.

### Fixed
- The "Report saved" message no longer prints over items at the bottom of PDF pages.
- Expense items no longer split across printed pages, and the summary, signatures, and footer stay together.
- New items and submitted dates use the local date. Previously, evening entries could be dated the next day.

### Security
- Cleared 18 npm audit advisories published since 1.1.9, mostly in build tools: updated `vite` to 8.4.6, `axios` to 1.23.0, `cross-spawn` to 7.1.2, and `es-toolkit` to 1.54.0, and set overrides for `tar` 8.1.12, `node-gyp` 13.2.0 (the first version compatible with `tar` 8), `minimatch` 11.0.10, `postcss-selector-parser` 6.1.6, and Electron Builder's `semver` 7.8.6.
- Updated the bundled Electron runtime to 43.10.1. The `keyv` and `cacheable-request` pins are unchanged.

### Validation
- Added mileage rate tests and an Electron test that prints a multi-page PDF from the built app. Both run in the Windows release workflow.

## [1.1.9] - 2026-11-29

### Changed
- Updated `@hookform/resolvers` to 7.0.10, `lucide-react` to 1.84.0, and `recharts` to 3.11.3.
- Pinned GitHub Actions to verified release commit SHAs and enabled pull-request validation without publishing a release.

### Validation
- The updated lockfile reports zero npm audit vulnerabilities. Windows runtime and installer checks run on the pull request; the repair test waits for process shutdown and retries executable removal.

## [1.1.8] - 2026-11-29

### Security
- Added Electron Builder's `minimatch` 11.0.1 override and a `postcss-selector-parser` 6.1.5 override for Tailwind; preserved the existing `keyv` and `cacheable-request` pins.

### Changed
- Refreshed the outdated resolver, React Query, Axios, BufferUtil, dotenv, Framer Motion, Lucide, React Hook Form, resizable-panels, Recharts, Tailwind Merge, and ws dependencies with in-range patch and minor updates.
- Updated the release workflow to Node.js 22 to match the Electron toolchain's declared runtime.
- Require successful custom-icon embedding and verify the packaged Electron SQLite binding before publishing.

### Documentation
- Updated the README release version, Node.js prerequisite, and native binding ABI note.

### Validation
- `npm audit` reports zero vulnerabilities; all 7 report-order tests, the TypeScript check, and production build pass.

## [1.1.7] — 2026-11-02

### Security
- Electron 43.4.0 -> 43.8.6 (patch release on the same major; fixes advisories against 43.4.0).
- Cleared the 1 critical and 12 high audit findings: axios 1.21.0, vite 8.3.5, zod 4.6.7, Express 5.3.0, plus transitive fixes for proxy-addr, body-parser, qs, @xmldom/xmldom, brace-expansion, fast-uri, follow-redirects, js-yaml, source-map-js and undici.
- `keyv` 4.5.4 and `cacheable-request` 7.0.4 overrides verified intact.

### Changed
- React / React DOM 19.3.1, framer-motion 14.9.0, @hookform/resolvers 7.0.1, dotenv 18.0.9, @supabase/supabase-js 2.118.0, drizzle-orm 0.45.4, electron-builder 26.18.1, Tailwind CSS 4.3.4, all Radix UI packages, and related UI, type and build tooling.
- Verified: TypeScript check, production build, report-ordering tests (7/7), all 135 backend tests (38 security, 22 validation, 75 boundary), and a headless-Chrome render confirming the page is still centered and resizes correctly (the v1.1.5 layout fix is intact) with no script errors.

### Notes
- Remaining 17 moderate findings are one minimatch denial-of-service advisory inside electron-builder's build-time toolchain; they do not ship in the installed app, and npm's only suggested "fix" is a downgrade to electron-builder 20.

---

## [1.1.6] - 2026-11-02

### Fixed
- Generated reports now show prepaid expenses first, followed by dated expenses
  from earliest to latest, regardless of entry order. Applies to monthly and
  travel reports, including each existing reimbursable/corporate-card section.
- Equal-date and prepaid entries retain their relative order. Blank or invalid
  dates appear after valid dated expenses. Editor order and totals are unchanged.
- Windows executable metadata now supports prerelease version labels.
- Refreshed the vendored Windows SQLite binding from the v1.1.5 installer
  to match Electron 43.4.0 / ABI 148.

### Validation
- All 233 automated checks passed, including report rendering and ordering.
- Type-checking and the production build passed.
- Windows runtime and database smoke tests passed under Wine.
- The user tested the 1.1.6-test.1 Windows installer and confirmed the update works.

---

## [1.1.5] — 2026-08-13

### Fixed
- **Layout pinned to the left with dead space on the right; content did not
  resize with the window.** Root cause: the Tailwind v3→v4 migration in
  v1.1.3 moved `client/src/index.css`'s custom base reset (`*, *::before,
  *::after { margin: 0; padding: 0; }`, plus the `html`/`body` rules) out
  from Tailwind's `base` layer. Tailwind v4's CSS-import pipeline
  (`@import "tailwindcss"`) processes everything declared after its own
  layer directives, and without an explicit `@layer base { ... }` wrapper
  this block ended up emitted a second time, positioned *after* the
  generated `utilities` layer in the compiled stylesheet. Because a plain
  `margin: 0` shorthand and a utility class's `margin-inline: auto`
  (used by `mx-auto`) both resolve to the same physical `margin-left`/
  `margin-right` longhands, whichever rule appears later in the cascade
  wins — so this trailing duplicate reset silently zeroed out `mx-auto`
  (and any other margin utility) everywhere in the app, collapsing every
  centered container to the left edge with a `max-width` that never
  responded to window resizing. Wrapped the custom base rules in an
  explicit `@layer base { ... }` in `client/src/index.css` so they merge
  correctly with Tailwind's own base layer and are ordered before
  `utilities` again.
  Verified with a real headless Chrome render (this sandbox cannot run
  Electron's GUI, so Puppeteer/Chrome-for-Testing was used to load the
  built production bundle): confirmed via Chrome DevTools Protocol that
  `.mx-auto`'s `margin-inline: auto` now wins the cascade, `<main>`'s
  computed `margin-left`/`margin-right` are equal and non-zero, and the
  content re-centers correctly at multiple window widths (1600px → 288px
  margins each side; 900px → full width, since that's narrower than the
  1024px `max-w-5xl` cap).

---

## [1.1.4] — 2026-08-13

### Fixed
- **App would not close / required Task Manager to force-quit.** The report
  editor registers a DOM `beforeunload` handler that blocks closing while a
  report has unsaved changes (e.g. an open "draft" report). In a normal
  browser, cancelling `beforeunload` shows a built-in "Leave site?"
  confirmation dialog the user can accept or dismiss. Electron does **not**
  show any dialog for this — per Electron's own documentation, "returning a
  non-void value will silently cancel the close." With no handler in the
  main process to catch that cancellation, the window simply refused to
  close with no visible error, dialog, or feedback of any kind, which looked
  and behaved exactly like a hung/frozen application and required killing
  the process from Task Manager. Added a `will-prevent-unload` listener on
  the window's `webContents` in `electron/main.cjs` that shows a real native
  "Unsaved Changes — Close Without Saving / Cancel" dialog whenever the
  renderer's `beforeunload` handler tries to block the close, so the app now
  either closes cleanly (if the user discards changes) or stays open with a
  clear reason (if the user cancels) — matching the intended browser-style
  unsaved-changes prompt instead of hanging silently.
- Clarified in the report-list screenshot review that a second, unrelated
  desktop window (a different one of the user's apps) visible behind
  ExpenseTrack in a bug report was not a rendering defect inside
  ExpenseTrack itself; no separate UI change was needed for that report.

---

## [1.1.3] — 2026-08-13

### Changed
- **Complete dependency modernization.** Upgraded Electron to 43.4.0 and
  electron-builder to 26.15.3, with the complete dependency graph regenerated.
  Major upgrades include React/React DOM 19.2.8, Vite 8.2.1, Tailwind CSS
  4.3.3, TypeScript 7.0.2, Zod 4.4.3, Recharts 3.10.1, DayPicker 10.0.1,
  react-resizable-panels 4.12.2, Framer Motion 13.1.0, date-fns 4.4.0,
  Express 5.2.1, and current Radix UI, Drizzle, Supabase, Axios, ws, tsx,
  esbuild, type packages, and supporting libraries.
- **Modernized integration code.** Replaced Tailwind 3/PostCSS processing with
  the Tailwind 4 Vite plugin; removed TypeScript's obsolete `baseUrl`;
  migrated Zod enum error handling; updated DayPicker v10 class/component
  mappings, react-resizable-panels v4 primitives, and Recharts 3 tooltip and
  legend types. See the [React 19 guide](https://react.dev/blog/2024/04/25/react-19-upgrade-guide),
  [Vite migration guide](https://vite.dev/guide/migration), [Tailwind v4
  guide](https://tailwindcss.com/docs/upgrade-guide), [Zod v4 guide](https://zod.dev/v4/changelog),
  [DayPicker guide](https://daypicker.dev/upgrading), and [Recharts guide](https://github.com/recharts/recharts/wiki/3.0-migration-guide).

### Security
- Preserved the required exact `keyv@4.5.4` and
  `cacheable-request@7.0.4` overrides after a clean reinstall.
- Kept `better-sqlite3` on the verified 12.x line (`^12.11.1`). The current
  13.x release segfaults in the Node 20 sandbox, while the installed native
  module passed an in-memory SQLite smoke test.

### Validation
- `npm run check` passed with TypeScript 7.
- `npm run build` passed with the Vite 8 client and esbuild server bundle.
- This repository has no configured `npm test` script/test runner (pre-existing).

---

## [1.1.2] — 2026-08-08

### Fixed
- **Launching Expense Track opened TimeTrack instead when TimeTrack was already running.** Both applications embed a local Express server and both hard-coded port **5000**. When TimeTrack started first it owned the port; Expense Track's own `listen()` then lost the race, but the startup readiness probe (`GET /api/reports`, accepting any status below 500) was happily answered by **TimeTrack's** server. The main process treated that as "my server is up" and pointed the `BrowserWindow` at `http://localhost:5000`, which rendered TimeTrack's UI inside the Expense Track window. Fixed at three levels:
  - **Dynamic port allocation.** `electron/port-utils.cjs` now probes a private range (5731–5738) at launch and falls back to an OS-assigned ephemeral port if all are taken. No port is hard-coded anywhere in the packaged app, so contention with TimeTrack — or any other local service — is structurally impossible. Port 5000 remains the default for `npm run dev` only.
  - **Server identity verification.** New `GET /api/health` returns `{ app: "expense-track", appId: "com.expensetrack.app", pid }`. The main process now waits for that specific response before loading the window and aborts with an explicit error if a different application answers, so the wrong UI can never be displayed even if a port is somehow reused.
  - **Fail-fast on collision.** The Express server now handles `EADDRINUSE` and exits with a clear message instead of leaving the shell to poll a port owned by another process.

### Changed
- **Server binds to `127.0.0.1` instead of `0.0.0.0`.** Expense Track is a single-user desktop application; the API and its SQLite-backed data were previously reachable from every network interface on the machine. Override with the `HOST` environment variable if a non-desktop deployment ever needs it.
- The `BrowserWindow` now loads `http://127.0.0.1:<port>` rather than `localhost`, avoiding IPv6/IPv4 `localhost` resolution ambiguity on Windows.

### Added
- `tests/port_isolation_tests.cjs` — 12 regression tests covering port allocation, preferred-range fallback, ephemeral fallback, rejection of a TimeTrack impostor, rejection of unidentified servers, oversized-response handling, and an end-to-end check that boots the real server bundle while a fake TimeTrack holds port 5000.

### Removed
- `electron/main.js` — dead, unshipped predecessor of `main.cjs` that also hard-coded port 5000 and spawned the server as a child process. Removed to keep a single source of truth for startup behaviour.

---

## [1.0.6] — 2026-05-09

### Changed
- **Saved Reports list now puts Draft reports on top.** Drafts appear first (newest draft → oldest draft), followed by completed reports (newest → oldest). Previously the list was sorted strictly by id descending, which buried in-progress drafts under older completed reports.

---

## [1.0.5] — 2026-05-09

### Fixed
- **Marking a report Complete reverted to Draft.** Saving a report (including the status change) sent the row’s `id` field in the PATCH body. The server passed the body straight into Drizzle’s `update().set()`, which attempted to overwrite the auto-increment primary key and aborted the write. The UI showed “Save failed” (or appeared to succeed) and the next page refresh showed status back at “draft.” Both server and client are fixed:
  - **Server:** `PATCH /api/reports/:id` now validates the body with a Zod schema (`updateExpenseReportSchema`), strips unknown keys (including `id`), enforces `status ∈ {draft, complete}` and `type ∈ {monthly, travel}`, returns a real error message on validation/storage failure, and returns 404 if the report does not exist instead of silently no-oping.
  - **Client:** `ReportEditorPage` builds the PATCH payload from a column whitelist (`buildReportPatch`), so the row’s `id` and any other non-column fields can never be sent again. Save errors are now surfaced in the toast description with the real server message.

### Added
- **Unsaved-changes prompt.** The editor now tracks dirty state across all report-meta and line-item edits and warns you before discarding them.
  - A small amber **Unsaved** badge appears next to the report type while there are pending changes.
  - Clicking **Back / New / Open / Print** while dirty opens an alert dialog with three choices: **Save and continue**, **Discard changes**, or **Cancel**.
  - Closing the Electron window or refreshing while dirty triggers Chromium’s native “Changes you made may not be saved” warning (`beforeunload` handler).

### Changed
- `shared/schema.ts`: added `REPORT_STATUSES` enum, `updateExpenseReportSchema` (partial PATCH schema), and `ReportStatus` type. `insertExpenseReportSchema` now also enforces the `status` and `type` enums.

---

## [1.0.4] — 2026-05-09

### Fixed
- **Hotfix for 1.0.3 — "better_sqlite3.node is not a valid Win32 application" startup error.** The 1.0.3 zip was built on a Linux host and inadvertently shipped the Linux x86_64 `better_sqlite3.node` shared object, which Windows cannot load. The Express server failed to start and the app showed a Startup Error dialog before any window appeared.

### Changed
- Vendored the official Windows x64 prebuild of `better-sqlite3` 12.9.0 for Electron 41 (Node ABI 145) at `build/native-win-x64/better_sqlite3.node`.
- `electron-builder.yml` now bundles that vendored Windows binary instead of `node_modules/better-sqlite3/build/Release/better_sqlite3.node`, so the Windows zip can be produced from any host without picking up a host-platform `.node` by accident.
- The AppUserModelID + single-instance-lock fix from 1.0.3 is preserved.

---

## [1.0.3] — 2026-05-09

### Fixed
- **Windows shortcut activation collision with TimeTrack** — launching Expense Track while TimeTrack was already running would bring the TimeTrack window forward instead of starting Expense Track. Root cause: neither app called `app.setAppUserModelId()`, so Windows treated both Electron apps as the same application for shortcut routing, and the existing TimeTrack single-instance lock captured the activation.

### Changed
- `electron/main.cjs` now calls `app.setAppUserModelId("com.expensetrack.app")` on Windows before any other lifecycle hook.
- Added `app.requestSingleInstanceLock()` so a second launch of Expense Track focuses the existing window instead of spawning a duplicate process. Lock is scoped to the explicit AppUserModelID, eliminating cross-app collisions.
- The matching change has shipped in TimeTrack 1.2.2 (`com.timetrack.app`). Both apps must be on these versions or later for the fix to be complete.

---

## [1.0.2] — 2026-04-24

### Added
- **Input validation** — Zod schemas in `shared/schema.ts` now enforce strict rules on all numeric fields:
  - `amount`, `amountUsd`: must be finite and ≥ 0
  - `exchangeRate`: must be finite and > 0 (zero blocked — would corrupt totals)
  - `miles`: must be finite and ≥ 0; mileage items require miles > 0 (cross-field check via `superRefine`)
  - `currency`: validated against the 20 supported ISO codes
- **PATCH validation** — `updateExpenseItemSchema` applies the same per-field rules to partial updates (`PATCH /api/items/:id`)
- **HTTP 201 on item creation** — `POST /api/reports/:id/items` now returns `201 Created` (was `200`)

### Security (from 1.0.1)
- Removed `X-Powered-By: Express` header
- `DELETE /api/reports/:id` returns 404 for non-existent IDs (was silently returning `{ok:true}`)
- `POST /api/reports/:id/items` returns 404 if the parent report does not exist (prevents orphaned items)
- `DELETE /api/items/:id` returns 404 for non-existent items
- `DELETE /api/categories/:id` returns 404 for non-existent categories

### Tests
- 23 input validation tests (all passing)
- 75 boundary/totals-accuracy tests (all passing)

---

## [1.0.1] — 2026-04-24

### Fixed
- **Server startup on Windows** — removed `reusePort: true` from `httpServer.listen()` (Linux-only option, crashes on Windows)
- **Static file serving** — `server/static.ts` now reads the `STATIC_DIR` environment variable instead of using `path.resolve(__dirname, "public")`. In the packaged app, `__dirname` inside the bundled server resolves to `resources/server/`, not where the React frontend lives.
- **Electron main** — `main.cjs` sets `STATIC_DIR` to `resources/public/` before requiring the server bundle

### Security
- Removed `X-Powered-By: Express` header via `app.disable("x-powered-by")`
- Fixed IDOR: `DELETE /api/reports/:id` now returns 404 for non-existent reports
- Fixed IDOR: `POST /api/reports/:id/items` now returns 404 if parent report does not exist
- Fixed IDOR: `DELETE /api/items/:id` now validates existence
- Fixed IDOR: `DELETE /api/categories/:id` now validates existence
- Added `getCategory` to `IStorage` interface and implementation

### Tests
- 34 security tests covering SQL injection, path traversal, XSS, mass assignment, HTTP method tampering, malformed input, IDOR, and header injection (all passing)

---

## [1.0.0] — 2026-04-23

### Initial release

#### Features
- Monthly and travel expense reports
- Categories:
  - Monthly: Equipment, Supplies, Rental Cars, Gas, Public Transportation, Meals, Meeting Registration, Software & Subscriptions, Mileage Reimbursement, Miscellaneous
  - Travel: Airfare, Public Transportation, Rental Car, Gas, Meals, Meeting Registration, Supplies, Mileage Reimbursement, Miscellaneous
- Mileage reimbursement at 2026 IRS rate ($0.725/mile)
- Foreign currency entry with live exchange rate conversion (20 currencies)
- Corporate credit card tracking — items split into reimbursable vs. corporate card subtotals
- Tax deductibility reporting — all items 100% deductible except meals (50%)
- File menu: New, Open, Save, Save As (`.etf` JSON format)
- Print-formatted report output
- Custom category management
- Dark mode support

#### Packaging
- Delivered as Windows x64 desktop application (Electron 41, ABI 145)
- Self-contained zip: ~138 MB, 81 files
- SQLite database persisted to `%APPDATA%/ExpenseTrack/data.db`
- All server dependencies bundled into a single `dist/index.cjs` via esbuild (down from 38,000 files)

#### Architecture
- Express server runs in-process inside Electron (no child process)
- Native `better-sqlite3` binding loaded via `BETTER_SQLITE3_BINDING` environment variable
- React frontend served from `STATIC_DIR` environment variable
