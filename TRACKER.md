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
