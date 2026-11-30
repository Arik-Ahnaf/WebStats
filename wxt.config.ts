import { defineConfig } from 'wxt';

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  // Firefox defaults to MV2 in WXT; both targets ship as MV3.
  manifestVersion: 3,
  manifest: {
    name: 'WebStats',
    description:
      'Privacy-focused time tracking and analytics for the websites you visit, with an optional Attention Guard blocker.',
    action: { default_title: 'WebStats' },
    browser_specific_settings: {
      gecko: { id: 'webstats@arik-ahnaf', strict_min_version: '115.0' },
    },
    minimum_chrome_version: '110',
  },
});
