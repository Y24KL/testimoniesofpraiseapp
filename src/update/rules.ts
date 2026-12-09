/**
 * In-app update prompt: the decision, without React Native, so it is tested in Node (tests/appUpdate.test.mjs).
 *
 * The admin portal sets settings/appUpdate:
 *   latestVersion  "2.4.0"   newest version people should have        -> "Update available" (can be dismissed)
 *   minVersion     "2.3.0"   oldest version still allowed (or empty)   -> "Update required" (cannot be dismissed)
 *   message        a short note shown in the prompt
 *   downloadUrl    where Update opens (https only)
 * Versions are compared as numbers part by part (2.10.0 is newer than 2.9.0).
 */
export const DEFAULT_DOWNLOAD_URL = 'https://testimoniesofpraiseapp.com/#/download';
export const MAX_MESSAGE = 300;

const VERSION = /^\d{1,3}\.\d{1,3}\.\d{1,3}$/;

export function parseVersion(v: unknown): [number, number, number] | null {
  if (typeof v !== 'string' || !VERSION.test(v.trim())) return null;
  const [a, b, c] = v.trim().split('.').map(Number);
  return [a, b, c];
}

/** -1 when a is older than b, 0 when equal, 1 when newer. Null when either is not a version. */
export function compareVersions(a: unknown, b: unknown): -1 | 0 | 1 | null {
  const x = parseVersion(a);
  const y = parseVersion(b);
  if (!x || !y) return null;
  for (let i = 0; i < 3; i += 1) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  return 0;
}

export interface UpdateConfig {
  latestVersion: string;
  minVersion: string | null;
  message: string;
  downloadUrl: string;
}

const isHttps = (u: unknown): u is string => typeof u === 'string' && /^https:\/\/\S{1,490}$/i.test(u.trim());

/** The stored setting, checked. Null when there is no usable latest version. */
export function readUpdateConfig(data: unknown): UpdateConfig | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (!parseVersion(d.latestVersion)) return null;
  return {
    latestVersion: String(d.latestVersion).trim(),
    minVersion: parseVersion(d.minVersion) ? String(d.minVersion).trim() : null,
    message: typeof d.message === 'string' ? d.message.replace(/\s+/g, ' ').trim().slice(0, MAX_MESSAGE) : '',
    downloadUrl: isHttps(d.downloadUrl) ? String(d.downloadUrl).trim() : DEFAULT_DOWNLOAD_URL,
  };
}

export type UpdateDecision =
  | { kind: 'none' }
  | { kind: 'optional' | 'required'; latestVersion: string; message: string; downloadUrl: string };

/**
 * What to show for the installed version. An unknown installed version shows nothing (never lock someone out
 * by mistake). "Later" hides the optional prompt for that latest version only; a newer one shows again.
 */
export function updateDecision(installed: unknown, config: UpdateConfig | null, dismissedVersion: string | null = null): UpdateDecision {
  if (!config || !parseVersion(installed)) return { kind: 'none' };
  const show = { latestVersion: config.latestVersion, message: config.message, downloadUrl: config.downloadUrl };
  if (config.minVersion && compareVersions(installed, config.minVersion) === -1) return { kind: 'required', ...show };
  if (compareVersions(installed, config.latestVersion) === -1 && dismissedVersion !== config.latestVersion) return { kind: 'optional', ...show };
  return { kind: 'none' };
}
