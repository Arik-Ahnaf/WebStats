# WebStats

WebStats is a privacy-focused browser extension that shows how much time you spend on each website. It turns that time into clear analytics: daily, weekly, monthly and yearly totals, the hours you browse most, trends for your top sites, and comparisons with earlier periods.

It also has an optional blocker, **Attention Guard**. You give sites or groups of sites a daily time limit, and once a limit is used up the guard blocks those sites until the next daily reset:

- **Light mode** shows a full-screen reminder that you can dismiss once a day.
- **Aggressive mode** blocks the site with no way to dismiss it.

Your data stays on your device. WebStats has no account, no server, no sync and no telemetry.

## Install

WebStats isn't in the browser stores yet, so you install it from a release zip, or build it yourself (see [Build from source](#build-from-source)).

### Chrome, Brave, Edge and other Chromium browsers

1. Download `webstats-1.1.0-chrome.zip` and unzip it to a folder you'll keep. The browser loads the extension from that folder.
2. Open `chrome://extensions` (`brave://extensions` in Brave, `edge://extensions` in Edge).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the unzipped folder, the one that contains `manifest.json`.
5. Pin WebStats from the extensions menu in the toolbar, then click its icon and grant the permissions it asks for.

### Firefox (115 or newer)

1. Download `webstats-1.1.0-firefox.zip`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on…** and select the zip file, or `manifest.json` inside the unzipped folder.
4. Click the WebStats toolbar icon and grant the permissions it asks for.

A temporary add-on is removed when Firefox restarts. To keep WebStats installed for good, the zip has to be signed through addons.mozilla.org. Firefox Developer Edition and Nightly can also run unsigned add-ons once you set `xpinstall.signatures.required` to `false` in `about:config`.

## Build from source

You need Node.js 20 or newer.

```bash
npm install
npm run build           # Chromium build in dist/chrome-mv3
npm run build:firefox   # Firefox build in dist/firefox-mv3
npm run zip && npm run zip:firefox   # Zips in dist/
```

[BUILD.md](BUILD.md) covers development and tests, and [PACKAGING.md](PACKAGING.md) covers releases.
