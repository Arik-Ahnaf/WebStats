# Packaging

Nothing is packaged yet. The commands below are **Planned** and use WXT's built-in `zip` command. Distribution channels are an **open decision**.

## Formats

| Target | Format | Tool | Status |
|---|---|---|---|
| Chromium (Chrome, Edge, Brave, ...) | `.zip` of the MV3 build | `wxt zip` | Planned |
| Firefox | `.zip` of the MV3 build, plus a sources `.zip` for AMO review | `wxt zip -b firefox --mv3` | Planned |
| Store listings | Chrome Web Store, Firefox Add-ons (AMO), Microsoft Edge Add-ons | Store dashboards | Undecided |

## Before You Package

1. Make a release build as described in [BUILD.md](BUILD.md#release-build), and run the checks there.
2. Bump `version` in `package.json` (WXT copies it into the manifest).
3. Confirm the manifest requests only the permissions the code uses (expected: `tabs`, `storage`, `alarms`, `idle`, plus host access for the guard content script) and that `browser_specific_settings.gecko.id` is set for Firefox.

## Package

```bash
npm run zip         # wxt zip
npm run zip:firefox # wxt zip -b firefox --mv3
```

Output in `.output/`: `<name>-<version>-chrome.zip`, `<name>-<version>-firefox.zip`, and `<name>-<version>-sources.zip` (AMO requires source code because the bundle is minified).

## Signing

The stores sign extensions on upload; there are no local signing keys. Self-distributed Firefox builds must still be signed through AMO (unlisted). Store API credentials, if automated submission is added later, go in environment variables such as `CHROME_CLIENT_ID`, `CHROME_CLIENT_SECRET`, `CHROME_REFRESH_TOKEN`, `CHROME_EXTENSION_ID`, `FIREFOX_JWT_ISSUER`, `FIREFOX_JWT_SECRET`, `FIREFOX_EXTENSION_ID` (used by `wxt submit`). Never commit their values.

## Verify the Package

1. Unzip each package into a clean folder and load it unpacked in a fresh browser profile (Chromium `chrome://extensions`, Firefox `about:debugging` > Load Temporary Add-on).
2. Check that the popup and dashboard open, tracking records time on a test site, a short Light and Aggressive Guard limit triggers the overlay, and the version shown matches `package.json`.
3. Restart the browser and confirm data and guard state survive.

## Distribution

Undecided. Agents produce packages only; uploading or publishing to any store happens only when the user asks.
