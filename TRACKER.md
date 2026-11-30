# Tracker

> **Agents: do not read this file unless it is truly necessary.** It is a write-mostly history log. Open it only to investigate a regression, understand why a past change was made, or answer a question about project history, and then search for what you need (`grep -n "keyword" TRACKER.md`) instead of reading it top to bottom.
>
> **Writing:** after each major implementation (feature, significant fix, refactor, dependency or infrastructure change), append one entry at the **end** of this file. Take the timestamp from `date '+%Y-%m-%d %H:%M %Z'`. Never edit or reorder past entries.

<!-- Entry format. Keep the "Files" line short: main paths only. Omit "Limitations" when there are none.

## YYYY-MM-DD HH:MM TZ — Short title of what was implemented
- **What:** What changed and why, in one to three sentences.
- **Files:** Main files or modules touched.
- **Verified:** Checks actually run and their results, or "not verified".
- **Limitations:** Known gaps or follow-ups, if any.
-->

## 2026-11-30 06:04 UTC — Project documentation initialized
- **What:** Created AGENTS.md, BUILD.md, PACKAGING.md, TRACKER.md, and a CLAUDE.md that loads AGENTS.md, for a new, empty repository. Package manager is npm; targets are Chrome 110+ and Firefox 115+.
- **Files:** AGENTS.md, BUILD.md, PACKAGING.md, TRACKER.md, CLAUDE.md
- **Verified:** Documentation only; build and packaging commands not run.
- **Limitations:** Store distribution channels undecided. Figma file contents not reviewed (API rate limit), so screen details are not recorded.
