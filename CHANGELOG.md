# Changelog

## [1.1.0] - 2026-12-11

Same changes as 1.0.1, released as a minor version because it adds a feature.

### Added
- Clear data button on the Analytics page that deletes your browsing history after a confirmation, keeping settings and Attention Guard state

### Fixed
- Clearing data no longer resets today's Attention Guard allowance: time already used today still counts toward limits until the next daily reset
- Light mode blocker close button now matches the design

## [1.0.1] - 2026-12-11

### Added
- Clear data button on the Analytics page that deletes your browsing history after a confirmation, keeping settings and Attention Guard state

### Fixed
- Clearing data no longer resets today's Attention Guard allowance: time already used today still counts toward limits until the next daily reset
- Light mode blocker close button now matches the design

## [1.0.0] - 2026-12-03

### Added
- Time tracking for the active tab of the focused window, grouped by website, with pause on inactivity and recovery after a browser restart
- Toolbar popup with Home, Analytics, Attention Guard and Settings pages
- Full-page view with a Dashboard (summary cards, browsing activity, time by website, most visited), a Graph page (when-you-browse heatmap, site trends, all-websites table) and an About page
- Attention Guard with per-site and shared group daily limits, in Light (dismissible once a day) or Aggressive (no dismissal) mode
- Confirmation prompt before turning Attention Guard off
- Switching from Aggressive to Light mode now waits for the next daily reset
- Light theme alongside the default dark theme
- First-run permission prompt
- README with install steps for Chromium browsers and Firefox

### Fixed
- Full-page view now scales to the window so nothing overflows
