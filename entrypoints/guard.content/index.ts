/**
 * Attention Guard's content script. It runs at document_start on every page
 * and reads today's guard state from `browser.storage.local`; when the page's
 * site is blocked it shows the blocking overlay before the page can be used,
 * and it shows or hides the overlay as the state changes (a limit running
 * out, a dismissal in another tab, the daily reset).
 *
 * Kept small on purpose because it loads on every page: no React, no
 * `tldts`. The background does the domain and limit math and saves the
 * blocked domains in the state.
 */
import { browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { base64ToBytes } from '@/utils/guard/base64';
import {
  findBlock,
  GUARD_STATE_KEY,
  resetText,
  restoreGuardState,
  type GuardFont,
  type GuardMessage,
  type GuardState,
} from '@/utils/guard/state';
import { FONT_FAMILY, mountOverlay, type GuardOverlay } from './overlay';

/** setTimeout's longest delay; a reset further away is re-checked when the timer fires. */
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

export default defineContentScript({
  matches: ['http://*/*', 'https://*/*'],
  runAt: 'document_start',
  main() {
    let state: GuardState | null = null;
    let overlay: GuardOverlay | null = null;
    let resetTimer: ReturnType<typeof setTimeout> | undefined;

    const send = (message: GuardMessage) => browser.runtime.sendMessage(message);

    function render() {
      clearTimeout(resetTimer);
      const block = findBlock(state, location.hostname, Date.now());
      if (!state || !block) {
        overlay?.destroy();
        overlay = null;
        return;
      }
      const props = {
        dismissible: state.mode === 'light',
        mode: state.mode,
        resetText: resetText(state.resetHour),
        onDismiss: () => {
          send({ type: 'guard:dismiss', key: block.key }).catch(() => {
            // The extension was reloaded or removed, so nothing can record the dismissal; just close it here.
            overlay?.destroy();
            overlay = null;
          });
        },
        onExit: () => {
          send({ type: 'guard:exit' }).catch(() => location.replace('about:blank'));
        },
      };
      if (overlay) overlay.update(props);
      else if (!document.documentElement) {
        // Too early in the page load to attach anything; try again once <html> exists.
        new MutationObserver((_, observer) => {
          if (!document.documentElement) return;
          observer.disconnect();
          render();
        }).observe(document, { childList: true });
        return;
      } else {
        overlay = mountOverlay(props);
        void loadFonts();
      }
      // Lift the block at the reset even if the background has not written the new day yet.
      resetTimer = setTimeout(render, Math.min(Math.max(0, state.resetsAt - Date.now()), MAX_TIMEOUT_MS));
    }

    function apply(value: unknown) {
      state = restoreGuardState(value);
      render();
    }

    const reload = () =>
      browser.storage.local.get(GUARD_STATE_KEY).then(
        (items) => apply(items[GUARD_STATE_KEY]),
        () => undefined,
      );

    browser.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && GUARD_STATE_KEY in changes) apply(changes[GUARD_STATE_KEY]?.newValue);
    });
    // A page restored from the back/forward cache may have missed changes while it was frozen.
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) void reload();
    });
    void reload();
  },
});

let fontsRequested = false;

/**
 * Adds DM Sans to the page's fonts for the overlay. A content script cannot
 * load files from the extension without exposing them to every website, so
 * the background sends the font data; fonts built from bytes are not
 * subject to the page's Content Security Policy. Until they load (or if they
 * cannot), the overlay uses a system font.
 */
async function loadFonts(): Promise<void> {
  if (fontsRequested) return;
  fontsRequested = true;
  try {
    const reply = (await browser.runtime.sendMessage({ type: 'guard:fonts' } satisfies GuardMessage)) as
      | { fonts?: GuardFont[] }
      | undefined;
    await Promise.all(
      (reply?.fonts ?? []).map(async ({ weight, data }) => {
        const face = new FontFace(FONT_FAMILY, base64ToBytes(data).buffer as ArrayBuffer, { weight });
        await face.load();
        document.fonts.add(face);
      }),
    );
  } catch (error) {
    console.debug('[WebStats] guard fonts unavailable:', error);
  }
}
