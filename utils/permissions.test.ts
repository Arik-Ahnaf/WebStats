import { describe, expect, it, vi } from 'vitest';
import {
  PERMISSIONS_ACK_KEY,
  REQUIRED_ORIGINS,
  REQUIRED_PERMISSIONS,
  hasRequiredPermissions,
  requestRequiredPermissions,
  shouldShowPermissionPrompt,
  type LocalStorageApi,
  type PermissionsApi,
} from './permissions';

function fakePermissions(granted: { api?: boolean; origins?: boolean; userAccepts?: boolean } = {}) {
  const state = { api: granted.api ?? true, origins: granted.origins ?? false };
  const api: PermissionsApi = {
    contains: vi.fn(async ({ permissions = [], origins = [] }) => {
      return (permissions.length === 0 || state.api) && (origins.length === 0 || state.origins);
    }),
    request: vi.fn(async ({ origins = [] }) => {
      if (granted.userAccepts ?? true) {
        if (origins.length > 0) state.origins = true;
        return true;
      }
      return false;
    }),
  };
  return { api, state };
}

function fakeStorage(initial: Record<string, unknown> = {}) {
  const data = { ...initial };
  const api: LocalStorageApi = {
    get: vi.fn(async (key: string) => (key in data ? { [key]: data[key] } : {})),
    set: vi.fn(async (items: Record<string, unknown>) => {
      Object.assign(data, items);
    }),
  };
  return { api, data };
}

describe('hasRequiredPermissions', () => {
  it('checks every manifest permission and origin', async () => {
    const { api } = fakePermissions({ origins: true });
    await expect(hasRequiredPermissions(api)).resolves.toBe(true);
    expect(api.contains).toHaveBeenCalledWith({
      permissions: [...REQUIRED_PERMISSIONS],
      origins: [...REQUIRED_ORIGINS],
    });
  });

  it('is false when site access is missing or the check throws', async () => {
    await expect(hasRequiredPermissions(fakePermissions({ origins: false }).api)).resolves.toBe(false);
    const throwing: PermissionsApi = {
      contains: () => Promise.reject(new Error('boom')),
      request: async () => false,
    };
    await expect(hasRequiredPermissions(throwing)).resolves.toBe(false);
  });
});

describe('shouldShowPermissionPrompt', () => {
  it('shows on first run even when the browser already granted everything (Chromium)', async () => {
    const { api } = fakePermissions({ origins: true });
    await expect(shouldShowPermissionPrompt(api, fakeStorage().api)).resolves.toBe(true);
  });

  it('hides once accepted and everything is granted', async () => {
    const { api } = fakePermissions({ origins: true });
    const storage = fakeStorage({ [PERMISSIONS_ACK_KEY]: true });
    await expect(shouldShowPermissionPrompt(api, storage.api)).resolves.toBe(false);
  });

  it('shows again when site access was revoked after accepting', async () => {
    const { api } = fakePermissions({ origins: false });
    const storage = fakeStorage({ [PERMISSIONS_ACK_KEY]: true });
    await expect(shouldShowPermissionPrompt(api, storage.api)).resolves.toBe(true);
  });
});

describe('requestRequiredPermissions', () => {
  it('requests site access only and records acceptance', async () => {
    const { api } = fakePermissions({ origins: false });
    const storage = fakeStorage();
    await expect(requestRequiredPermissions(api, storage.api)).resolves.toBe(true);
    expect(api.request).toHaveBeenCalledWith({ origins: [...REQUIRED_ORIGINS] });
    expect(storage.data[PERMISSIONS_ACK_KEY]).toBe(true);
    await expect(shouldShowPermissionPrompt(api, storage.api)).resolves.toBe(false);
  });

  it('calls request before anything is awaited, so the user gesture is kept', () => {
    const { api } = fakePermissions();
    void requestRequiredPermissions(api, fakeStorage().api);
    expect(api.request).toHaveBeenCalledTimes(1);
  });

  it('resolves false and keeps prompting when the user declines', async () => {
    const { api } = fakePermissions({ origins: false, userAccepts: false });
    const storage = fakeStorage();
    await expect(requestRequiredPermissions(api, storage.api)).resolves.toBe(false);
    await expect(shouldShowPermissionPrompt(api, storage.api)).resolves.toBe(true);
  });

  it('resolves false when the request throws', async () => {
    const api: PermissionsApi = {
      contains: async () => true,
      request: () => Promise.reject(new Error('not allowed')),
    };
    await expect(requestRequiredPermissions(api, fakeStorage().api)).resolves.toBe(false);
  });
});
