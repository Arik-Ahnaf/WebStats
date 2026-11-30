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
