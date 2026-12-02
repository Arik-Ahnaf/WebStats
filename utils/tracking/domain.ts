/**
 * How WebStats turns a tab's URL into the domain its time is counted under.
 *
 * Grouping rule: time is grouped by registrable domain ("eTLD+1") from the
 * Public Suffix List, including its private section, via `tldts`. So
 * `www.youtube.com`, `m.youtube.com` and `youtube.com/watch?v=1` are all
 * `youtube.com`, and `news.bbc.co.uk` is `bbc.co.uk`. Private suffixes keep
 * separately owned sites apart: `alice.github.io` and `bob.github.io` are two
 * domains, not one `github.io`.
 *
 * Hosts with no registrable domain are kept as their hostname: IP addresses
 * (`192.168.1.1`, `::1`), single-label hosts (`localhost`, `intranet`), and a
 * bare public suffix such as `github.io`. Ports are ignored.
 *
 * Only `http:` and `https:` pages are tracked. Browser pages (`chrome://`,
 * `about:`), extension pages, `file:` URLs and new-tab pages are not.
 */
import { parse } from 'tldts';

export interface TrackedUrl {
  /** The key usage is grouped under, such as `youtube.com`. */
  domain: string;
  /** The page's full hostname, lowercased, such as `m.youtube.com`. */
  hostname: string;
}

/** Splits a tracked URL into its grouping domain and hostname, or null if it is not tracked. */
export function parseTrackedUrl(url: string): TrackedUrl | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;

  // URL lowercases and punycodes the host; drop IPv6 brackets and a trailing dot.
  const hostname = parsed.hostname.replace(/^\[(.*)\]$/, '$1').replace(/\.$/, '');
  if (!hostname) return null;

  const info = parse(hostname, { allowPrivateDomains: true, extractHostname: false });
  return { domain: info.domain ?? hostname, hostname };
}

/** The domain a URL's time is counted under, or null if the URL is not tracked. */
export function domainForUrl(url: string): string | null {
  return parseTrackedUrl(url)?.domain ?? null;
}

/**
 * True when `hostname` is one of the excluded sites or a subdomain of one.
 * Excluding `google.com` covers `mail.google.com`; excluding `mail.google.com`
 * leaves `docs.google.com` tracked. Entries are bare domains as stored by the
 * Settings page (see `normalizeDomain` in `utils/limits.ts`).
 */
export function isExcludedHost(hostname: string, excludedSites: readonly string[]): boolean {
  const host = hostname.toLowerCase();
  return excludedSites.some((entry) => {
    const site = entry.trim().toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
    return site !== '' && (host === site || host.endsWith(`.${site}`));
  });
}
