# Changelog

## [1.2.1] - 2026-12-20

### Fixed
- The tooltip on the "Time spent by website" donut now stays inside the popup instead of being cut off on the left
- A hovered donut slice is no longer clipped at the edge of the chart
- Long site names in the "Time spent by website" list are shortened with "…" so their times stay visible

## [1.2.0] - 2026-12-20

### Added
- Idle time: while you are idle on a site, the time is now logged as idle time for that site instead of being dropped
- Total time (including idle) alongside interaction time in the popup's trend chart, the dashboard's sidebar and summary cards, and the Graph page's website table

### Changed
- Firefox now requires version 140 or newer (Firefox for Android 142 or newer), so the add-on can declare that it collects no data, as Firefox Add-ons requires

### Fixed
- Site names in chart tooltips are now escaped, so an unusual site name can no longer break the tooltip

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
