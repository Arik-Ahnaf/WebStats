# WebStats

## General Description

WebStats is a privacy-focused, cross-browser extension that measures how much time the user spends on each website and turns it into detailed usage analytics. It includes an optional blocker, **Attention Guard**, that restricts access to sites once their configurable daily time limits are used up. All data stays on the user's device: there is no account, no server, no sync, and no telemetry. The extension has two UIs: a compact toolbar popup and a full-page dashboard, both following the FigCraft design.

## Target OS / Browser

| Target | Minimum version | Architecture | Notes |
|---|---|---|---|
| Chromium browsers (Chrome, Edge, Brave, Opera, Vivaldi) | Chrome 110+ | Any | Primary target. Background runs as an MV3 service worker. |
| Firefox-based browsers | Firefox 140 ESR+ | Any | Must be built as MV3 (WXT defaults Firefox to MV2). Background runs as an event page. |
| Desktop OS | Windows, macOS, Linux | x64, arm64 | Follows the browser; no OS-specific code. Mobile browsers are out of scope (TBD). |

## Tech Stack

Versions marked (planned) are not installed yet; the rest are in `package.json`.

| Area | Choice | Version |
|---|---|---|
| Language | TypeScript (strict) | 5.x |
| Extension framework | WXT (`@wxt-dev/module-react`) | 0.21 |
| UI | React + Vite (bundled by WXT), CSS modules | React 19 |
| Font | DM Sans, bundled locally via `@fontsource/dm-sans` | 5.x |
| Charts | Apache ECharts (`echarts`, tree-shaken imports, SVG renderer) | 6.x |
| Historical data | IndexedDB via `idb` (`utils/tracking/usage-db.ts`) | idb 8.x |
| Domain grouping | `tldts` (Public Suffix List, private section included) | 7.x |
| Settings and guard state | `browser.storage.local` (via WXT `storage`) | |
| Package manager | npm | bundled with Node.js |
| Runtime for tooling | Node.js | 20 LTS or newer |
| Firefox lint and AMO zip | `web-ext` (`npm run lint:firefox`, `npm run amo`) | 10.x |
| Unit tests | Vitest + `fake-indexeddb`; browser APIs as small injected fakes (or the WXT fake browser, `wxt/testing`) | Vitest 3 |
| E2E tests | Playwright (Chromium, unpacked extension) | (planned) |

Key browser APIs: `tabs`, `windows` (focus), `idle` (inactivity), `alarms` (daily reset and periodic flush), `storage`, and content scripts for the guard overlay.

## Important Behaviors

**Tracking**
- Count time only for the active tab of the focused browser window. Time stops when the window loses focus, the tab changes, or the browser is minimized.
- Group usage by domain, not URL. Subdomains and paths of one site roll up to the same domain entry: the registrable domain from the Public Suffix List, private suffixes included (`alice.github.io` stays separate from `bob.github.io`). The rule is documented in `utils/tracking/domain.ts`.
- Optional inactivity detection with a configurable threshold, default 60 seconds. When idle, stop counting interaction time and log the time as idle time on the same site instead (stored as `idleMs`); resume on activity. A locked screen counts as neither. The UI shows "Interaction time" (active) and "Total time" (active plus idle).
- The MV3 background can be suspended at any time. Persist the in-progress session often enough that a suspend, crash, or restart loses at most a few seconds, and recover cleanly on startup.

**Analytics**
- Daily, weekly, monthly, hourly, and custom date-range views, with website rankings and comparisons to earlier periods.
- Aggregate by the configured daily reset time and the user's local timezone; ranges must stay correct across DST changes and timezone changes.

**Attention Guard**
- Supports individual per-site daily limits and shared limits across a group of sites. A site's individual limit overrides its group's limit; a site in a group with no individual limit uses the group's shared limit (only while shared limits and that group are on). See `effectiveLimit` in `utils/limits.ts`.
- Light Guard: full-screen overlay that can be dismissed once per day per block; dismissing lifts that limit's block until the next reset.
- Aggressive Guard: blocking overlay with no dismissal option.
- While blocked, the page cannot be used, and reopening or reloading the site shows the overlay again at once.
- Changes that loosen limits (raising, removing, or turning off a limit, group, or shared limits, or switching from Aggressive to Light mode) take effect starting the next day. Turning the whole guard off applies at once, after a confirmation prompt. New or lowered limits apply at once. Today's limits are the stricter of the limits at the last reset and the current settings (`todaysRules` in `utils/guard/evaluate.ts`).
- Daily reset time is configurable (default midnight local time).
- Blocking states and dismissals persist across browser restarts until the next daily reset.

**Data**
- All data stays local. Keep it indefinitely by default, with optional automatic cleanup after a user-chosen retention period.
- Export to CSV and JSON. Import historical data from JSON (and CSV if supported), validating the file and rejecting corrupted or malformed input without damaging existing data.
- Never add network requests, analytics, or remote code.

**Testing expectations** (each behavior above needs coverage)
- Active-tab tracking, tab switching, and window focus changes.
- Inactivity detection, pause and resume, and session recovery after suspend or restart.
- Domain grouping across subdomains and URLs.
- Individual and shared limit math, including an individual limit overriding a group limit.
- Light Guard dismissal and Aggressive Guard enforcement.
- Daily resets, custom reset times, browser restarts, and next-day limit changes.
- Analytics aggregation across date ranges and timezones.
- CSV/JSON export, import, and corrupted-file handling.
- Data persistence, retention cleanup, and Chromium and Firefox compatibility.

## Branches and Pull Requests

- **New features and bug fixes:** work on a feature branch and open a pull request against `main`. Do not push them to `main` directly.
- **Everything else** (documentation, config, tooling, chores): push to `main` or to a temporary branch.

## When to Use the Other Docs

| Read this | When you are |
|---|---|
| [BUILD.md](BUILD.md) | Setting up the environment, running the app, running checks or tests, or making a build |
| [PACKAGING.md](PACKAGING.md) | Producing an installer or bundle, signing, or preparing a release or deployment |
| [TRACKER.md](TRACKER.md) | Almost never. Only to investigate a regression, understand why a past change was made, or answer a question about project history. Search it (for example with `grep -n "keyword" TRACKER.md`); do not read it top to bottom. |

## Project Links

| Resource | Link | Use it for |
|---|---|---|
| Repository | https://github.com/Arik-Ahnaf/WebStats | Source, issues, pull requests |
| Design (FigCraft) | `WebStats.figcraft`, open in the FigCraft app on the owner's computer; read it through the `figcraft` MCP server configured in `figcraft.mcp.json` in the owner's local checkout (not in the repo) | Popup and dashboard layouts and assets; the design is the source of truth for visuals |
| Figma copy | https://www.figma.com/design/YwJf5xDQbGDrxAbVL4dXYu/WebStats?node-id=0-1&p=f&t=fpyJe2QvAlU1FBnm-0 | Not the source of truth; the owner's Figma plan hits its MCP tool-call limit |

## Rules for These Documents

1. **Read only what the task needs.** Read BUILD.md or PACKAGING.md only when the task involves building or packaging.
2. **Do not read TRACKER.md routinely.** Open it only when history is truly necessary, and search for the relevant entries rather than reading the whole file. Tracker entries describe the past; check the current code before trusting them.
3. **Log every major implementation in TRACKER.md.** After completing a major feature, fix, refactor, or infrastructure change, append one entry to the end of TRACKER.md in the format described at its top. Get the timestamp from the system (`date '+%Y-%m-%d %H:%M %Z'`); never guess it. You can append without reading the file, for example with `cat >> TRACKER.md <<'EOF'`. Small edits, typo fixes, and work in progress do not get entries.
4. **Leave AGENTS.md, BUILD.md, and PACKAGING.md alone unless they are stale.** Edit them only when what they say is no longer true, such as a changed command, a new dependency, a new target, or a moved link. Fix the stale part only. Never add progress notes, achievements, or feature write-ups to them; that history belongs in TRACKER.md.
