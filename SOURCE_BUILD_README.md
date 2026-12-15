# Building WebStats from source (for AMO reviewers)

The Firefox package is built with [WXT](https://wxt.dev), which bundles and minifies the TypeScript and React sources with Vite (Rolldown). This file explains how to rebuild the exact files in the uploaded `webstats-<version>-firefox.zip` from this source archive.

The build uses no environment variables, secrets, remote code, or network access beyond installing npm packages from the public registry. All third-party code comes from `package-lock.json`.

## Environment

| Tool | Version used for the release | Supported |
|---|---|---|
| OS | Linux x86_64 (Ubuntu) | Linux, macOS, or Windows; output is the same |
| Node.js | 22.23.5 | 20 LTS or newer |
| npm | 10.9.9 (bundled with Node.js) | 10 or newer |

Download Node.js from https://nodejs.org (npm comes with it). No other system tools are needed.

## Build

Run from the folder that contains `package.json` (the root of the source archive):

```bash
npm ci                  # installs the exact versions in package-lock.json; runs `wxt prepare` afterwards
npm run build:firefox   # wxt build -b firefox --mv3
```

The unpacked extension is written to `dist/firefox-mv3/`, with `manifest.json` at its root. Its files are identical to the contents of the uploaded `webstats-<version>-firefox.zip`. To compare, unzip the upload into an empty folder and run `diff -r <that folder> dist/firefox-mv3`.

To rebuild the zip itself (lint, then `web-ext build` into `dist/amo/`):

```bash
npm run lint:firefox    # web-ext lint --source-dir dist/firefox-mv3
npm run amo:zip         # web-ext build --source-dir dist/firefox-mv3 --artifacts-dir dist/amo
```

## Where the code lives

| Output file | Source |
|---|---|
| `background.js` | `entrypoints/background.ts` and `utils/` |
| `content-scripts/guard.js` | `entrypoints/guard.content/` (Attention Guard overlay) |
| `popup.html`, `chunks/popup-*.js` | `entrypoints/popup/`, `components/`, `hooks/` |
| `dashboard.html`, `chunks/dashboard-*.js` | `entrypoints/dashboard/`, `components/`, `hooks/` |
| `chunks/vendor-react-*.js` | `react`, `react-dom`, `scheduler` (npm) |
| `chunks/vendor-echarts-*.js` | `echarts`, `zrender`, `tslib` (npm) |
| `assets/*.woff`, `assets/*.woff2` | DM Sans from `@fontsource/dm-sans` (npm), bundled locally |

Key library versions (exact versions are pinned in `package-lock.json`): wxt 0.21.5, vite 8.4.0, rolldown 1.3.4, react and react-dom 19.3.1, echarts 6.1.0, tldts 7.5.4, idb 8.0.4, typescript 5.9.3.

## Notes for review

- **No data collection.** WebStats stores everything in `browser.storage.local`, `storage.session` and IndexedDB on the user's device. It makes no network requests; the only `fetch` reads the extension's own bundled font files (`runtime.getURL`). The manifest declares `data_collection_permissions: { required: ["none"] }`.
- **Permissions.** `tabs` (read the active tab's URL to time the site), `idle` (pause the timer when the user is away), `alarms` (daily reset and periodic save), `storage` (settings and guard state), and `<all_urls>` host access for the Attention Guard content script, which shows a blocking overlay on sites whose daily time limit is used up.
- **`web-ext lint` warnings.** The only remaining warnings are `UNSAFE_VAR_ASSIGNMENT` (innerHTML) inside `vendor-react-*.js` (React DOM's `dangerouslySetInnerHTML` support, which WebStats does not use) and `vendor-echarts-*.js` (ECharts' HTML tooltips and chart export). WebStats' own tooltip strings escape any site name before ECharts renders them (`escapeHtml` in `utils/format.ts`). The Attention Guard overlay is built with DOM methods, without innerHTML.
- **Tests.** `npm test` runs the Vitest unit tests.
