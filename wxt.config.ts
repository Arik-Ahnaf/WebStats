import { defineConfig } from 'wxt';

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  // Builds and zips go to dist/ (WXT's default is .output/).
  outDir: 'dist',
  // WXT builds Firefox as MV2 by default; both targets ship as MV3.
  manifestVersion: 3,
  manifest: ({ browser }) => ({
    name: 'WebStats',
    description:
      'Privacy-focused time tracking and analytics for the websites you visit, with an optional Attention Guard blocker.',
    action: { default_title: 'WebStats' },
    // Keep in sync with REQUIRED_PERMISSIONS / REQUIRED_ORIGINS in utils/permissions.ts.
    // tabs: read the active tab's URL to time it; idle: pause when the user is away;
    // alarms: daily reset and periodic flush; storage: settings and guard state.
    permissions: ['storage', 'tabs', 'idle', 'alarms'],
    // Attention Guard injects its blocking overlay on any site. Optional in Firefox MV3
    // until granted, so the popup's Permission Prompt page requests it on first run.
    host_permissions: ['<all_urls>'],
    ...(browser === 'firefox'
      ? {
          browser_specific_settings: {
            gecko: {
              id: 'webstats@arik-ahnaf',
              strict_min_version: '115.0',
              // WebStats collects nothing; everything stays on the device.
              data_collection_permissions: { required: ['none'] },
            },
          },
        }
      : { minimum_chrome_version: '110' }),
  }),
});
