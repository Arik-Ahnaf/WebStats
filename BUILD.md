# Build

Commands below work unless marked planned. Lint, format and E2E scripts do not exist yet.

## Prerequisites

| Tool | Version | Install |
|---|---|---|
| Node.js | 20 LTS or newer | https://nodejs.org |
| npm | bundled with Node.js | Comes with Node.js |
| Chromium-based browser | 110+ | For manual testing and Playwright E2E |
| Firefox | 140+ | For manual testing of the Firefox build |

No OS-specific system dependencies. Builds are identical on Linux, macOS, and Windows, and one host builds both the Chromium and Firefox targets.

## Setup

Run from the project root (`.`):

```bash
git clone https://github.com/Arik-Ahnaf/WebStats && cd WebStats
npm install
```

No environment variables or secrets are needed to build or run.

**Firefox must be MV3.** WXT builds Firefox as MV2 by default. Set `manifestVersion: 3` in `wxt.config.ts` (or pass `--mv3`) so both targets share one manifest version, and set `browser_specific_settings.gecko.id` for Firefox.

## Run in Development

```bash
npm run dev         # Chromium, opens a browser with the extension loaded and hot reload
npm run dev:firefox # Firefox (wxt -b firefox)
```

The popup is the `popup` entrypoint; the full-page dashboard is an extension page (for example `entrypoints/dashboard/`), opened from the popup.

## Checks

| Check | Command |
|---|---|
| Type check | `npm run compile` (`tsc --noEmit`) |
| Firefox lint | `npm run lint:firefox` (`web-ext lint` on `dist/firefox-mv3`; build first) |
| Lint | `npm run lint` (ESLint, planned) |
| Format | `npm run format:check` (Prettier, planned) |
| Unit tests | `npm test` (Vitest; add the `WxtVitest()` plugin, fake browser APIs, and `fake-indexeddb` when tests need them) |
| E2E tests | `npm run test:e2e` (Playwright, loads `dist/chrome-mv3` unpacked in Chromium; build first; planned) |

Use fake timers and an injectable clock in unit tests for tracking, inactivity, daily reset, and timezone cases. Playwright cannot load extensions in Firefox, so Firefox coverage is unit tests plus manual checks with `npm run dev:firefox`.

## Release Build

```bash
npm run build         # Chromium
npm run build:firefox # Firefox (wxt build -b firefox --mv3)
```

Output: `dist/chrome-mv3/` and `dist/firefox-mv3/` (unpacked extensions, loadable via `chrome://extensions` "Load unpacked" or Firefox `about:debugging`).

For zips, store submissions, and releases, see [PACKAGING.md](PACKAGING.md).
