# Build

The repository has no code yet. Every command below is **Planned**: it works once the WXT project is scaffolded and the matching `package.json` scripts exist. Replace this note once they are verified.

## Prerequisites

| Tool | Version | Install |
|---|---|---|
| Node.js | 20 LTS or newer | https://nodejs.org |
| npm | bundled with Node.js | Comes with Node.js |
| Chromium-based browser | 110+ | For manual testing and Playwright E2E |
| Firefox | 115+ | For manual testing of the Firefox build |

No OS-specific system dependencies. Builds are identical on Linux, macOS, and Windows, and one host builds both the Chromium and Firefox targets.

## Setup

Run from the project root (`.`):

```bash
git clone https://github.com/Arik-Ahnaf/WebStats && cd WebStats
npm install
```

Planned scaffold (one-time, for the first implementation): `npx wxt@latest init . --template react --pm npm`.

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
| Lint | `npm run lint` (ESLint, planned) |
| Format | `npm run format:check` (Prettier, planned) |
| Unit tests | `npm test` (Vitest with `WxtVitest()` plugin, fake browser APIs, and `fake-indexeddb`) |
| E2E tests | `npm run test:e2e` (Playwright, loads `.output/chrome-mv3` unpacked in Chromium; build first) |

Use fake timers and an injectable clock in unit tests for tracking, inactivity, daily reset, and timezone cases. Playwright cannot load extensions in Firefox, so Firefox coverage is unit tests plus manual checks with `npm run dev:firefox`.

## Release Build

```bash
npm run build         # Chromium
npm run build:firefox # Firefox (wxt build -b firefox --mv3)
```

Output: `.output/chrome-mv3/` and `.output/firefox-mv3/` (unpacked extensions, loadable via `chrome://extensions` "Load unpacked" or Firefox `about:debugging`).

For zips, store submissions, and releases, see [PACKAGING.md](PACKAGING.md).
