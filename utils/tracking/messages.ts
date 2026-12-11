/**
 * Messages extension pages (popup, dashboard) send to the background about
 * usage data. Wiping goes through the background because it owns the open
 * session: a page that cleared the database itself would have the tracker
 * write the session's time back on its next heartbeat.
 */

import { storage } from 'wxt/utils/storage';

/**
 * When usage was last cleared (epoch ms). The background sets it after a wipe,
 * so every open page (popup, dashboard) drops its cached days and re-reads.
 */
export const usageClearedAtItem = storage.defineItem<number>('local:usage.clearedAt', { fallback: 0 });

/** Delete all browsing history (usage). Settings and Attention Guard state are kept. */
export interface ClearUsageMessage {
  type: 'data:clear';
}

export interface ClearUsageReply {
  ok: boolean;
}

export const isClearUsageMessage = (message: unknown): message is ClearUsageMessage =>
  !!message && typeof message === 'object' && (message as { type?: unknown }).type === 'data:clear';
