import { defineConfig } from 'wxt';

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  // Builds and zips go to dist/ (WXT's default is .output/).
  outDir: 'dist',
  // Name the shared library chunks after their packages, so AMO reviewers can tell
  // library code (React DOM, ECharts) from WebStats code in the minified build.
  vite: () => ({
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
              { name: 'vendor-echarts', test: /node_modules[\\/](echarts|zrender|tslib)[\\/]/ },
            ],
          },
        },
      },
    },
  }),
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
              // Permanent AMO add-on ID: never change it after the first upload.
              id: 'webstats@arik-ahnaf',
              // 140 (current ESR) is the first desktop release that reads data_collection_permissions.
              strict_min_version: '140.0',
              // WebStats collects and transmits nothing; everything stays on the device.
              data_collection_permissions: { required: ['none'] },
            },
            // Android is out of scope, but the key needs 142 there; this keeps web-ext lint clean.
            gecko_android: { strict_min_version: '142.0' },
          },
        }
      : { minimum_chrome_version: '110' }),
  }),
});
