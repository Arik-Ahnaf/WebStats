/**
 * The Attention Guard overlay, from the "Attention Guard Light mode" and
 * "Attention Guard Aggressive mode" frames of the design: the page blurred
 * under a dark-to-blue (Light) or dark-to-red (Aggressive) tint, a shield,
 * the message, and an Exit button. Light mode adds a close button at the top
 * right; Aggressive mode has none.
 *
 * While it is shown the page cannot be used:
 * - The overlay is a modal <dialog> in the browser's top layer, above any
 *   z-index, which makes the rest of the page inert (no clicks, focus or
 *   find-in-page). It is reopened if the page or the browser closes it, and
 *   re-attached if the page removes it.
 * - Keyboard input that is not for the overlay is swallowed before the page's
 *   own handlers run, wheel and touch scrolling is cancelled, and the page's
 *   scrollbars are hidden.
 * - Audio and video are paused and kept paused; fullscreen and
 *   picture-in-picture are exited so the overlay cannot be hidden behind them.
 *
 * It lives in a closed shadow root, so the page's styles and scripts cannot
 * reach into it, and it is built without innerHTML so it works on pages that
 * enforce Trusted Types.
 */
import css from './overlay.css?inline';

/** The family the content script registers DM Sans under, to stay clear of the page's own fonts. */
export const FONT_FAMILY = 'WebStats DM Sans';

export interface OverlayProps {
  /** Light mode: show the close button. */
  dismissible: boolean;
  mode: 'light' | 'aggressive';
  resetText: string;
  onDismiss(): void;
  onExit(): void;
}

export interface GuardOverlay {
  update(props: OverlayProps): void;
  destroy(): void;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/** The design's "circle-xmark-solid-full" icon: a filled circle with the cross cut out, drawn in a 128 px box. */
const CLOSE_PATH =
  'M51.2 102.4C79.48 102.4 102.4 79.48 102.4 51.2C102.4 22.92 79.48 0 51.2 0C22.92 0 0 22.92 0 51.2C0 79.48 22.92 102.4 51.2 102.4Z' +
  'M33.4 33.4C35.28 31.52 38.32 31.52 40.18 33.4L51.18 44.4L62.18 33.4C64.06 31.52 67.1 31.52 68.96 33.4C70.82 35.28 70.84 38.32 68.96 40.18' +
  'L57.96 51.18L68.96 62.18C70.84 64.06 70.84 67.1 68.96 68.96C67.08 70.82 64.04 70.84 62.18 68.96L51.18 57.96L40.18 68.96' +
  'C38.3 70.84 35.26 70.84 33.4 68.96C31.54 67.08 31.52 64.04 33.4 62.18L44.4 51.18L33.4 40.18C31.52 38.3 31.52 35.26 33.4 33.4Z';
const SHIELD_PATH =
  'M112.625 20.919L64.625 0.919C63.163 0.312 61.595 0 60.012 0C58.43 0 56.862 0.312 55.4 0.919L7.4 20.919C2.925 22.769 0 27.144 0 31.994C0 81.619 28.625 115.919 55.375 127.069C58.325 128.294 61.65 128.294 64.6 127.069C86.025 118.144 120 87.319 120 31.994C120 27.144 117.075 22.769 112.625 20.919ZM60.025 111.569L60 16.319L103.975 34.644C103.15 72.494 83.45 99.919 60.025 111.569Z';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  children: (Node | string)[] = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

function svg(viewBox: string, className: string, path: string, attrs: Record<string, string>): SVGSVGElement {
  const root = document.createElementNS(SVG_NS, 'svg');
  root.setAttribute('viewBox', viewBox);
  root.setAttribute('class', className);
  root.setAttribute('aria-hidden', 'true');
  root.setAttribute('focusable', 'false');
  const shape = document.createElementNS(SVG_NS, 'path');
  shape.setAttribute('d', path);
  for (const [name, value] of Object.entries(attrs)) shape.setAttribute(name, value);
  root.append(shape);
  return root;
}

/** Sets inline `!important` styles, which beat anything the page's stylesheets say about the element. */
function forceStyles(node: HTMLElement, styles: Record<string, string>): void {
  for (const [name, value] of Object.entries(styles)) node.style.setProperty(name, value, 'important');
}

function adoptStyles(shadow: ShadowRoot): void {
  try {
    // Constructed stylesheets are not subject to the page's Content Security Policy.
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    shadow.adoptedStyleSheets = [sheet];
  } catch {
    shadow.append(el('style', {}, [css]));
  }
}

export function mountOverlay(initial: OverlayProps): GuardOverlay {
  let props = initial;
  let destroyed = false;

  const host = document.createElement('webstats-guard');
  forceStyles(host, {
    all: 'initial',
    display: 'block',
    position: 'fixed',
    top: '0',
    left: '0',
    width: '0',
    height: '0',
    'z-index': '2147483647',
  });
  const shadow = host.attachShadow({ mode: 'closed' });
  adoptStyles(shadow);

  const closeButton = el('button', { type: 'button', class: 'close', 'aria-label': 'Close' }, [
    svg('0 0 128 128', 'close-icon', CLOSE_PATH, { transform: 'translate(12.8 12.8)', fill: 'currentColor' }),
  ]);
  const resetLine = el('p', { class: 'reset' });
  const exitButton = el('button', { type: 'button', class: 'exit' }, ['Exit']);
  const dialog = el(
    'dialog',
    // Focusable itself, so focus starts on the dialog without a focus ring on a button.
    { class: 'guard', role: 'alertdialog', tabindex: '-1', 'aria-labelledby': 'title', 'aria-describedby': 'message' },
    [
      el('div', { class: 'content' }, [
        svg('0 0 128 128', 'shield', SHIELD_PATH, { transform: 'translate(4 0.006)', fill: 'currentColor' }),
        el('h1', { id: 'title', class: 'title' }, ['Attention Guard Activated']),
        el('p', { id: 'message', class: 'message' }, ["You have used today's allotted time for this site"]),
        resetLine,
        exitButton,
      ]),
    ],
  );
  shadow.append(dialog);

  closeButton.addEventListener('click', () => props.onDismiss());
  exitButton.addEventListener('click', () => props.onExit());

  function render() {
    dialog.classList.toggle('light', props.mode === 'light');
    dialog.classList.toggle('aggressive', props.mode === 'aggressive');
    resetLine.textContent = props.resetText;
    if (props.dismissible && !closeButton.isConnected) dialog.prepend(closeButton);
    if (!props.dismissible && closeButton.isConnected) closeButton.remove();
  }

  function show() {
    if (destroyed) return;
    if (!host.isConnected) document.documentElement.append(host);
    if (dialog.open && dialog.matches(':modal')) return;
    if (dialog.open) dialog.close();
    try {
      dialog.showModal();
    } catch {
      // Not allowed right now (the document is not ready); the observer below tries again.
      return;
    }
    dialog.focus({ preventScroll: true });
  }

  // Escape must not close the dialog; if it closes anyway (the browser can force it), open it again.
  dialog.addEventListener('cancel', (event) => event.preventDefault());
  dialog.addEventListener('close', () => queueMicrotask(show));

  const unlock = lockPage(host, () => {
    if (!dialog.contains(shadow.activeElement)) dialog.focus({ preventScroll: true });
  });

  // Re-attach if the page removes the overlay (or rewrites <html>'s children).
  const observer = new MutationObserver(() => {
    if (!host.isConnected || !dialog.open) show();
  });
  observer.observe(document, { childList: true, subtree: false });
  if (document.documentElement) observer.observe(document.documentElement, { childList: true });

  render();
  show();

  return {
    update(next) {
      props = next;
      render();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      observer.disconnect();
      unlock();
      dialog.close();
      host.remove();
    },
  };
}

const BLOCKED_KEY_EVENTS = ['keydown', 'keypress', 'keyup'] as const;
const BLOCKED_SCROLL_EVENTS = ['wheel', 'touchmove'] as const;

/**
 * Keeps the page from being used while the overlay is up. Returns a function
 * that undoes it. Media that was paused stays paused.
 */
function lockPage(host: HTMLElement, refocus: () => void): () => void {
  const root = document.documentElement;
  const overflow = { value: root.style.getPropertyValue('overflow'), priority: root.style.getPropertyPriority('overflow') };
  root.style.setProperty('overflow', 'hidden', 'important');

  const onKey = (event: Event) => {
    const fromOverlay = event.composedPath().includes(host);
    if (fromOverlay && (event as KeyboardEvent).key !== 'Escape') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!fromOverlay) refocus();
  };
  // Keys pressed on the overlay's buttons still bubble out of it; keep them from the page's shortcuts.
  const stopAtHost = (event: Event) => event.stopPropagation();
  const onScroll = (event: Event) => {
    if (event.cancelable) event.preventDefault();
  };

  const pause = (media: Element | EventTarget | null) => {
    if (media instanceof HTMLMediaElement && !media.paused) media.pause();
  };
  const pauseAll = () => {
    document.querySelectorAll('video, audio').forEach(pause);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    if (document.pictureInPictureElement) void document.exitPictureInPicture().catch(() => undefined);
  };
  const onPlay = (event: Event) => pause(event.target);

  for (const type of BLOCKED_KEY_EVENTS) {
    window.addEventListener(type, onKey, true);
    host.addEventListener(type, stopAtHost);
  }
  for (const type of BLOCKED_SCROLL_EVENTS) window.addEventListener(type, onScroll, { capture: true, passive: false });
  // `play` does not bubble, but capture sees it for every media element in the document.
  document.addEventListener('play', onPlay, true);
  document.addEventListener('fullscreenchange', pauseAll);
  // Players that start media in ways `play` misses (or inside their own shadow roots) are caught here.
  const interval = setInterval(pauseAll, 1000);
  pauseAll();

  return () => {
    clearInterval(interval);
    for (const type of BLOCKED_KEY_EVENTS) {
      window.removeEventListener(type, onKey, true);
      host.removeEventListener(type, stopAtHost);
    }
    for (const type of BLOCKED_SCROLL_EVENTS) window.removeEventListener(type, onScroll, { capture: true });
    document.removeEventListener('play', onPlay, true);
    document.removeEventListener('fullscreenchange', pauseAll);
    root.style.removeProperty('overflow');
    if (overflow.value) root.style.setProperty('overflow', overflow.value, overflow.priority);
  };
}
