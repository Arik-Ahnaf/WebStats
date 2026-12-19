# Tracker

> **Agents: do not read this file unless it is truly necessary.** It is a write-mostly history log. Open it only to investigate a regression, understand why a past change was made, or answer a question about project history, and then search for what you need (`grep -n "keyword" TRACKER.md`) instead of reading it top to bottom.
>
> **Writing:** after each major implementation (feature, significant fix, refactor, dependency or infrastructure change), append one entry at the **end** of this file. Take the timestamp from `date '+%Y-%m-%d %H:%M %Z'`. Never edit or reorder past entries.

<!-- Entry format. Keep the "Files" line short: main paths only. Omit "Limitations" when there are none.

## YYYY-MM-DD HH:MM TZ — Short title of what was implemented
- **What:** What changed and why, in one to three sentences.
- **Files:** Main files or modules touched.
- **Verified:** Checks actually run and their results, or "not verified".
- **Limitations:** Known gaps or follow-ups, if any.
-->

## 2026-11-30 06:04 UTC — Project documentation initialized
- **What:** Created AGENTS.md, BUILD.md, PACKAGING.md, TRACKER.md, and a CLAUDE.md that loads AGENTS.md, for a new, empty repository. Package manager is npm; targets are Chrome 110+ and Firefox 115+.
- **Files:** AGENTS.md, BUILD.md, PACKAGING.md, TRACKER.md, CLAUDE.md
- **Verified:** Documentation only; build and packaging commands not run.
- **Limitations:** Store distribution channels undecided. Figma file contents not reviewed (API rate limit), so screen details are not recorded.

## 2026-11-30 07:40 UTC — Popup Home and Analytics UI (mock data)
- **What:** Built the 300×500 toolbar popup from the FigCraft design: Home (today's total, hourly bars, top websites, Attention Guard strip) and Analytics (range dropdown, donut of time per site, 4-period trend line, most-visited bar list, "View data" button), a shared bottom nav, and placeholder Guard, Settings and dashboard screens. All data is mock data in `utils/mock-data.ts`; no tracking or storage code yet. Design tokens and icons were read from the FigCraft file through the owner's local `figcraft` MCP server.
- **Files:** components/, assets/icons/, styles/global.css, entrypoints/popup/, entrypoints/dashboard/, utils/format.ts, utils/mock-data.ts, wxt.config.ts, public/icon/
- **Verified:** `npm run compile` clean; `npm test` 6/6 pass; Chrome and Firefox MV3 builds and zips succeed; loaded the unpacked Chrome build in Playwright Chromium, checked element positions against the design coordinates, tab switching, range dropdown, and that "View data" opens dashboard.html with no console errors.
- **Limitations:** Firefox build not run in a real Firefox. The Analytics screen (766px in the design) scrolls inside the 500px popup with the bottom nav pinned. Guard, Settings and the full-page dashboard are placeholders.

## 2026-11-30 08:10 UTC — Popup Attention Guard page UI (mock data)
- **What:** Built the Guard tab from the FigCraft "Attention Guard Page": enable-guard and shared-limits toggles, an add-group form, an add-website form (domain, minutes, group), website limit cards with Save limit and Remove, and group cards with Turn off and Remove. Changes live in React state seeded from `utils/mock-data.ts` and reset when the popup closes; nothing is stored yet. The design has no Light vs Aggressive mode control, so none was built.
- **Files:** entrypoints/popup/pages/GuardPage.tsx, components/ (Toggle, TextInput, Select, Field.module.css, FieldLabel, SettingCard, WebsiteLimitCard, GroupCard, LimitChip, SiteAvatar, SecondaryButton, TextButton, PrimaryButton small size), utils/limits.ts
- **Verified:** `npm run compile` clean; `npm test` 10/10 pass; Chrome build loaded unpacked in Playwright Chromium with every card, field and button at the design's coordinates; adding a site (URL normalised to youtube.com), adding a group, invalid-domain error, Turn off and the guard toggle all work with no console errors.
- **Limitations:** The design shows the site's individual limit applying only when it is not in a group, while AGENTS.md says both limits apply; the backend must settle this. Off and focus states for toggles and inputs were not in the design and were added to match the existing tokens.

## 2026-11-30 08:24 UTC — Guard mode picker, individual-over-group limits, dist output
- **What:** Added Light and Aggressive buttons to the "Enable guard" card, first in the FigCraft design (card now 124px tall, with a separate "Aggressive selected" frame) and then in code as `GuardModePicker`. The selected Light button uses fg-color, the selected Aggressive button uses error-color, and the unselected one uses muted-color. Changed the limit rule so a site's individual limit overrides its group limit (`effectiveLimit` in `utils/limits.ts`); a grouped site can pick "Group limit" to fall back to the group. Build and zip output moved from `.output/` to `dist/`.
- **Files:** components/GuardModePicker.tsx, components/WebsiteLimitCard.tsx, entrypoints/popup/pages/GuardPage.tsx, utils/limits.ts, utils/mock-data.ts, wxt.config.ts, AGENTS.md, BUILD.md, PACKAGING.md
- **Verified:** `npm run compile` clean; `npm test` 13/13 pass; Chromium check: mode buttons at the design's positions and colours, page sections at the moved design positions, no console errors.

## 2026-11-30 13:21 UTC — Popup Settings page UI (mock data)
- **What:** Replaced the Settings placeholder with the FigCraft "Settings Page": an Enable tracking toggle, a Theme select (Dark, Light, Match system), and an Excluded websites card with a domain field, "+ Add" button and rows with Remove. Changes live in React state seeded from `utils/mock-data.ts`; nothing is stored and the theme does not switch yet. Inputs now inherit DM Sans (they were falling back to the system font).
- **Files:** entrypoints/popup/pages/SettingsPage.tsx, components/ExcludedSiteRow.tsx, components/SettingCard.tsx (controlAlign), entrypoints/popup/App.tsx, utils/mock-data.ts, styles/global.css
- **Verified:** `npm run compile` clean; `npm test` 13/13 pass; Chrome and Firefox MV3 builds and zips succeed; built popup served over HTTP and checked at 300×500: cards and rows at the design's y positions, adding `https://www.YouTube.com/watch?v=1` normalises to youtube.com, an invalid domain shows the error, toggle and Remove work, no console errors.
- **Limitations:** The design has no inactivity detection, inactivity threshold, daily reset time, data retention or export/import controls, so none were built. Only a dark theme exists. Not loaded as an installed extension in a real browser.

## 2026-12-01 04:18 UTC — Full-page dashboard UI (mock data)
- **What:** Replaced the dashboard placeholder with the FigCraft "Full Page" frame (1920×1080): a navigation panel (Dashboard, Graph, About, this period's total, Attention Guard status, GitHub link, theme button) and the Graph view with a range dropdown, four summary cards, a smoothed "Browsing activity" chart comparing this period with the previous one (tooltip shown on 21 Nov at first load, as in the design), a time-by-website donut and a most-visited bar list. Summary numbers are derived from the range data (`summarize` in `utils/dashboard-data.ts`). The design only covers Graph, so Dashboard and About show placeholders; the view is kept in the URL hash. "View data" and the theme button do nothing yet. Below 1100px the panels stack.
- **Files:** entrypoints/dashboard/, components/ActivityChart.tsx, components/EChart.tsx (resize instead of re-init, onRender), components/DonutChart.tsx (innerRatio, large variant), components/Dropdown.tsx (className), hooks/useElementWidth.ts, utils/dashboard-data.ts, utils/format.ts (durationAxisRange, formatPercentDelta), assets/icons/
- **Verified:** `npm run compile` clean; `npm test` 19/19 pass; Chrome and Firefox MV3 zips build; built dashboard.html served over HTTP and checked at 1920×1080 against the design screenshot, range switching (Today, This year) and a 1000px stacked layout, no console errors; popup Analytics still renders.
- **Limitations:** Not loaded as an installed extension in a real browser. Dashboard and About sections are not designed yet. Hourly, weekly and yearly mock series are invented to fill the other ranges.

## 2026-12-01 04:35 UTC — Full-page dashboard fits the window
- **What:** The dashboard now fills exactly one window with no scrollbars. Every size in the dashboard CSS is a multiple of `--u` (one design pixel, `min(100vw/1920, 100vh/1080)`), font sizes have a readable floor, and the Browsing activity chart takes the leftover height (`useElementSize` measures width and height). Below 900px wide or 520px tall it falls back to a stacked, scrolling layout.
- **Files:** entrypoints/dashboard/*.module.css, entrypoints/dashboard/GraphView.tsx, hooks/useElementSize.ts
- **Verified:** `npm run compile` clean; `npm test` 19/19; no document, sidebar or viewer overflow at 1920×1080, 1366×768 and 1280×1024; zips rebuilt.

## 2026-12-02 10:50 UTC — First-run Permission Prompt page
- **What:** Added the FigCraft "Permission Prompt Page" as the popup's first screen. It shows on first open, and again whenever a required permission is missing, and its button requests site access through `browser.permissions.request`. Declared the manifest permissions for both targets (`storage`, `tabs`, `idle`, `alarms`, host `<all_urls>`). Rewrote the design's permission copy to match real browser permissions: "Read your tabs" became "Access browser tabs", the unused "Show notifications" row became "Access all websites" (Guard overlay), and "add-on" wording was made browser-neutral.
- **Files:** entrypoints/popup/pages/PermissionPromptPage.tsx, entrypoints/popup/App.tsx, entrypoints/popup/index.html, utils/permissions.ts, wxt.config.ts, styles/global.css
- **Verified:** `npm run compile` clean; `npm test` 28/28 pass; Chrome and Firefox MV3 builds succeed with the new permissions in both manifests; loaded the unpacked Chrome build in Playwright Chromium, checked element positions against the design, clicked Grant permissions, and confirmed the prompt does not return on reopen, with no console errors.
- **Limitations:** Not run in a real Firefox, where site access is the permission that actually triggers a browser dialog. Only the popup shows the prompt; there is no background script yet to open it on install.

## 2026-12-02 11:16 UTC — Core time-tracking backend
- **What:** Added the background script and tracking engine. Time counts for the active tab of the focused window, grouped by registrable domain (Public Suffix List via `tldts`, private suffixes kept apart), and pauses when the window loses focus, the screen locks, or the user is idle (default 60s, audible tabs keep counting). Usage is stored in IndexedDB (`idb`) per local date, local hour and domain with time and visits; the open session is saved with every 5s heartbeat in the same transaction as the usage it flushes, so a suspend, crash or restart loses at most one heartbeat. While tracking, the heartbeat keeps the Chromium service worker alive and a one-minute alarm is a fallback wake-up (the only one on Firefox event pages); a `storage.session` flag tells a worker wake-up from a browser restart. Tracking settings (`settings.tracking`: enabled, excluded sites, idle detection, threshold) are read from storage and re-applied on change.
- **Files:** entrypoints/background.ts, utils/tracking/ (domain, local-time, tracker, observe, service, usage-db, settings, settings-item), AGENTS.md, package.json
- **Verified:** `npm run compile` clean; `npm test` 85/85 pass (domain grouping, DST and half-hour zones, reset hours, timezone change, tab switching, focus loss, idle/locked/audible, suspend, restart recovery, clock jumps, visits, atomic IndexedDB commits); Chrome and Firefox MV3 builds succeed; loaded the unpacked Chrome build in Playwright Chromium, browsed youtube.com and github.com and read the expected usage back from IndexedDB, then closed and relaunched the browser and confirmed only time up to the last heartbeat was kept, with no service worker errors.
- **Limitations:** The popup and dashboard still show mock data; `readUsageForDays` is ready for them. The Settings page does not write `settings.tracking` yet. Daily reset is applied when reading and supports whole hours only. Not run in a real Firefox, where an event page that sleeps between alarms makes crash loss up to a minute. Retention cleanup, export/import and Attention Guard enforcement are not built.

## 2026-12-02 11:34 UTC — UI wired to real tracking data and stored settings
- **What:** Replaced the mock data in the popup (Home, Analytics) and full-page dashboard with live usage from IndexedDB, and made the Guard and Settings pages save to `browser.storage.local` (`settings.guard`, `settings.tracking`, `settings.appearance`). View models are pure builders in `utils/stats/views.ts` over stats-day periods (`utils/stats/periods.ts`, Monday-start weeks); comparisons use the previous period up to the same moment, so Home and the dashboard agree. Pages re-read today every 5s (past days are cached) and only re-render on whole-minute changes, since charts animate. Home's guard strip shows the smallest time left across individual and shared limits (`minutesRemainingToday`). `utils/mock-data.ts` and `utils/dashboard-data.ts` were removed; sites show as their domain (`youtube.com`).
- **Files:** utils/stats/ (periods, views, load), utils/settings/ (guard, appearance, items), utils/limits.ts, hooks/useUsage.ts, hooks/useStoredSettings.ts, entrypoints/popup/pages/, entrypoints/dashboard/, components/GuardStatus.tsx, components/DonutChart.tsx
- **Verified:** `npm run compile` clean; `npm test` 104/104 pass; Chrome and Firefox MV3 builds succeed; in Playwright Chromium with the unpacked build and 70 days of seeded history: Home, Analytics and the dashboard (This month, Today) show the seeded numbers, Home and dashboard "vs. yesterday" match, an excluded site and a new guard site are saved and survive reopening the popup, no console errors.
- **Limitations:** Daily reset hour is fixed at midnight (`DEFAULT_RESET_HOUR`) until a setting exists. The theme choice is saved but only the dark theme exists. The dashboard's Dashboard and About sections and its "View data" export are still placeholders. Guard limits are saved but not enforced, and Home uses today's settings rather than a reset-time snapshot.

## 2026-12-02 15:40 UTC — Attention Guard enforcement and blocking overlay
- **What:** Limits are now enforced. The background `GuardService` keeps today's state in `storage.local` (`guard.state`): a copy of the limits taken at the daily reset, used-up limits, dismissals and the blocked domains. It re-checks after each tracker heartbeat on a limited site, on settings changes, at startup and at the reset alarm. A document_start content script reads that state on every http(s) page and shows the overlay from the FigCraft "Attention Guard Light mode" / "Aggressive mode" frames: a modal `<dialog>` in a closed shadow root that blurs and dims the page, swallows keys, scrolling and clicks, and pauses media. Light mode adds the top-right close button, which lifts that limit's block until the reset; Exit closes the tab. Per the owner: new or lowered limits apply at once, while raising, removing or turning off limits waits for the next reset. Time on a blocked page is not counted, and Home's guard strip uses today's limits.
- **Files:** utils/guard/ (state, evaluate, service, base64), entrypoints/guard.content/, entrypoints/background.ts, utils/limits.ts, utils/tracking/service.ts, entrypoints/popup/pages/HomePage.tsx, AGENTS.md
- **Verified:** `npm run compile` clean; `npm test` 148/148 pass; Chrome and Firefox MV3 builds and zips succeed; in Playwright Chromium with the unpacked build: individual, group and subdomain blocks show the overlay, typing, clicks, wheel and PageDown don't reach the page, Escape and removing the element don't close it, it returns on reload, the close button frees the site in every tab until the reset, Aggressive has no close button, Exit closes the tab, audio is paused, turning the guard off unblocks, no console errors.
- **Limitations:** Not run in a real Firefox; there, the fonts or constructed stylesheet may fall back (system font, `<style>`). Tabs already open when the extension is installed or reloaded get the overlay after they reload. The overlay's DM Sans is sent by the background as base64 so no file is exposed to websites. The guard switch and mode still change at once, so turning the guard off or switching to Light unblocks immediately.

## 2026-12-03 14:32 UTC — Light theme
- **What:** Added the Light Mode from the FigCraft "WebStats" variable collection. The Settings Theme choice (Dark, Light, Match system) now applies at once: `ThemeProvider` (`hooks/useTheme.tsx`) sets `data-theme` on <html>, which swaps the CSS variables in `styles/global.css`; ECharts colours come from `utils/theme/palette.ts` via `usePalette`. Single-colour SVG icons render through `components/Icon.tsx` (CSS mask) so they follow the theme. The dashboard lightbulb toggles dark and light.
- **Files:** styles/global.css, utils/theme/palette.ts, hooks/useTheme.tsx, components/Icon.tsx, chart components, dashboard Sidebar and GraphView, popup main, Analytics and Permission Prompt pages
- **Verified:** `npm run compile` clean; `npm test` 145/145 pass; Chrome and Firefox MV3 builds succeed; Playwright Chromium screenshots of the popup and dashboard in light.
- **Limitations:** The design has no light frame for the full-page dashboard, so it uses the popup's light tokens. The guard overlay keeps its own colours. Select chevrons stay grey in both themes.

## 2026-12-03 15:30 UTC — About page in the dashboard
- Added `entrypoints/dashboard/AboutView.tsx` (+ CSS module) from the FigCraft "About Page" frame: story card and four social cards. Replaces the About placeholder; uses theme variables so dark and light both work.

## 2026-12-03 15:46 UTC — Dashboard and Graph pages split to match the new design
- The old Graph content (summary cards, activity chart, time by site, most visited) is now the Dashboard view (`DashboardView.tsx`), the default section.
- New Graph view: weekday × two-hour heatmap with a busiest-slot insight, top-4 site trend lines (`SiteTrendsChart`), and an all-websites table (time, visits, avg. session, change vs. previous period) with sort and show-all. Data from `utils/stats/graph.ts`.
- Day/Week/Month/Year switch on the Graph page; Custom is shown disabled until custom ranges exist. Sidebar icons now tint with the active state.

## 2026-12-03 16:00 UTC — 1.0.0 pre-ship changes
- Version bumped to 1.0.0; README.md added with description and install steps for Chromium browsers and Firefox.
- Turning Attention Guard off now asks for confirmation (`components/ConfirmDialog.tsx`): "Keep guard on" / "Turn off anyway".
- Switching from Aggressive to Light mode waits for the next daily reset (`evaluateGuard` keeps today's Aggressive mode); the Guard page says so. Aggressive still applies at once.
- Graph page: the disabled Custom range button shows a "will be implemented soon" tooltip.

## 2026-12-11 02:20 UTC — Clear data button on the popup Analytics page
- **What:** Added a "Clear data" button beside "View data" on the popup Analytics page. It asks for confirmation (`ConfirmDialog`: "Keep data" / "Clear data"), then the background deletes all usage history and the open session (`TrackingService.clearData`, `clearUsage`) in one transaction and resumes counting from now. Settings and Attention Guard state are kept. Today's time per site is saved first (`guard.carriedUsage`, `utils/guard/carried-usage.ts`) and still counts toward today's limits until the next reset, so clearing never gives an allowance back. Open pages drop their cached days via the `usage.clearedAt` storage key.
- **Files:** entrypoints/popup/pages/AnalyticsPage.tsx, entrypoints/background.ts, utils/guard/carried-usage.ts, utils/tracking/{messages,service,usage-db}.ts, utils/stats/load.ts, hooks/useUsage.ts
- **Verified:** `npm run compile`, `npm test` (160 passed, 7 new); both zips built; checked in Chromium via Playwright in dark and light themes: dialog, cancel, confirm, IndexedDB empty afterwards, settings kept, today's per-site time saved in `guard.carriedUsage`.

## 2026-12-11 03:01 UTC — Light Guard close button matches the FigCraft design
- **What:** The Light mode blocker's close button is now the design's solid circle-xmark (filled #f2f2f2 circle with the cross cut out), 128 design px at 120 px from the top and 89 px from the right of the 1877 × 1047 frame, replacing the thin white stroked cross.
- **Files:** `entrypoints/guard.content/overlay.ts`, `entrypoints/guard.content/overlay.css`.
- **Verified:** `npm run compile` and `npm test` (153 passed); rendered the button in Chromium and compared it with the "Attention Guard Light mode" frame.

## 2026-12-13 02:45 UTC — Idle time logging and total vs interaction time in the UI
- **What:** While the user is idle on a tracked page (idle detection on, no audio), the tracker now opens an idle run on that domain and stores its time as `idleMs` next to active `ms` in each hourly usage record; a locked screen still counts as neither. Idle runs add no visits, do not split visits, skip the guard limit check, and are saved by the one-minute fallback alarm instead of the 5-second heartbeat. The UI follows the FigCraft "total vs interaction" design: dashed secondary "Total time (incl. idle)" line and legend on the popup trend card (272×208), "Total time" + divider + primary "Interaction time" in the dashboard sidebar, a fifth "Total time" summary card, "interaction" chart subtitles, and a Total time column, total-time sort and idle note in the Graph table. Released as 1.2.0.
- **Files:** `utils/tracking/{observe,tracker,service,usage-db}.ts`, `utils/stats/{views,graph}.ts`, `components/TrendChart.tsx`, `entrypoints/popup/pages/AnalyticsPage.*`, `entrypoints/dashboard/{Sidebar,DashboardView,GraphView,App}.*`.
- **Verified:** `npm run compile` clean; `npm test` 164 passed (new tracker, service, observe and stats cases); Chrome and Firefox zips built; loaded the Chrome build in Playwright Chromium with seeded idle data and checked the popup trend card (legend at y 180, card 208 tall), dashboard and Graph pages against the design description, no console errors.
- **Limitations:** Stored records from before this change have no idle time. The design was read from the owner's FigCraft file; the popup Home page and Settings have no idle elements, so none were added.

## 2026-12-15 14:45 UTC — Firefox Add-ons (AMO) submission prep
- **What:** Raised the Firefox minimum to 140 (Android 142) so `data_collection_permissions: ["none"]` is supported and `web-ext lint` has no manifest warnings. Added `web-ext` with `lint:firefox`, `amo`, `amo:zip` and `amo:sources` scripts (`scripts/zip-sources.mjs`, `git archive HEAD`, refuses a dirty tree), split React DOM and ECharts into named vendor chunks for reviewers, escaped site names in the Graph tooltip HTML, and added SOURCE_BUILD_README.md with reviewer build steps. Audit found no `chrome.*` calls; all APIs used work in Firefox 140 MV3.
- **Files:** wxt.config.ts, package.json, scripts/zip-sources.mjs, SOURCE_BUILD_README.md, components/SiteTrendsChart.tsx, utils/format.ts, PACKAGING.md, BUILD.md, AGENTS.md, README.md
- **Verified:** `npm run compile`, `npm test` (165 passed); `web-ext lint` 0 errors, 5 warnings (innerHTML inside React DOM and ECharts vendor code); rebuilt from the extracted sources zip and diffed against the package; Chrome build loaded in Playwright Chromium, popup and dashboard render with no console errors.
- **Limitations:** The 5 library innerHTML warnings remain. Firefox does not report a "locked" idle state, so a locked screen counts as idle there.

## 2026-12-20 03:15 +06 — Fix clipping in the Time spent by website card (1.2.1)
- **What:** Donut tooltip placed by `placeTooltip` (`utils/chart-tooltip.ts`) beside the pointer, flipped and clamped to the window, since ECharts' default only knew the 92px chart box and always opened left. Donut canvas padded by a few pixels so the hover scale isn't clipped. Legend list gets `min-width: 0` and the value `flex: none` so long names truncate (popup and dashboard). PR #17, released as 1.2.1.
