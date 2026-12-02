/**
 * Browser permissions WebStats needs, and the first-run check that decides
 * whether the popup shows the Permission Prompt page.
 *
 * API permissions (`storage`, `tabs`, `idle`, `alarms`) are granted when the
 * extension is installed and cannot be withheld, so the prompt only ever asks
 * the browser for site access (`<all_urls>`). Site access is optional in
 * Firefox MV3 until the user grants it, and in Chromium the user can revoke it
 * from the extension's "Site access" setting.
 *
 * Keep these lists in sync with `permissions` and `host_permissions` in
 * `wxt.config.ts`.
 */

/** API permissions declared in the manifest. */
export const REQUIRED_PERMISSIONS = ['storage', 'tabs', 'idle', 'alarms'] as const;

/** Host permissions declared in the manifest (the Attention Guard overlay runs on any site). */
export const REQUIRED_ORIGINS = ['<all_urls>'] as const;

/** `browser.storage.local` key set once the user has seen and accepted the prompt. */
export const PERMISSIONS_ACK_KEY = 'onboarding.permissionsAccepted';

interface PermissionSet {
  permissions?: string[];
  origins?: string[];
}

/** The parts of `browser.permissions` the prompt uses, injectable for tests. */
export interface PermissionsApi {
  contains(set: PermissionSet): Promise<boolean>;
  request(set: PermissionSet): Promise<boolean>;
}

/** The parts of `browser.storage.local` the prompt uses, injectable for tests. */
export interface LocalStorageApi {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

/** True when every API permission and site permission WebStats needs is granted. */
export async function hasRequiredPermissions(api: PermissionsApi): Promise<boolean> {
  try {
    return await api.contains({
      permissions: [...REQUIRED_PERMISSIONS],
      origins: [...REQUIRED_ORIGINS],
    });
  } catch {
    return false;
  }
}

/**
 * Whether the popup should open on the Permission Prompt page: on first run
 * (until the user accepts once), and any time a required permission is missing.
 */
export async function shouldShowPermissionPrompt(
  permissions: PermissionsApi,
  storage: LocalStorageApi,
): Promise<boolean> {
  const [stored, granted] = await Promise.all([
    storage.get(PERMISSIONS_ACK_KEY).catch(() => ({}) as Record<string, unknown>),
    hasRequiredPermissions(permissions),
  ]);
  return stored[PERMISSIONS_ACK_KEY] !== true || !granted;
}

/**
 * Asks the browser for site access and records that the user accepted the
 * prompt. Must be called directly from a click handler: browsers only show the
 * permission dialog in response to a user gesture, so nothing may be awaited
 * before `request` runs.
 *
 * The acceptance flag is written before the dialog resolves because Firefox can
 * close the popup while its dialog is open, dropping the promise. If access was
 * denied the prompt still comes back, since `shouldShowPermissionPrompt` also
 * checks the grants.
 *
 * Resolves to true when every required permission is granted afterwards.
 */
export async function requestRequiredPermissions(
  permissions: PermissionsApi,
  storage: LocalStorageApi,
): Promise<boolean> {
  const requested = permissions.request({ origins: [...REQUIRED_ORIGINS] });
  const saved = storage.set({ [PERMISSIONS_ACK_KEY]: true }).catch(() => undefined);
  let granted: boolean;
  try {
    granted = await requested;
  } catch {
    granted = false;
  }
  await saved;
  return granted && (await hasRequiredPermissions(permissions));
}
