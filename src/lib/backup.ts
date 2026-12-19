import type { UserData } from '../types';
import { STORAGE_SCHEMA_VERSION, normalizeStoredData } from './storage';

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/** Build the JSON payload used for manual backups of a workspace. */
export function serializeUserData(data: UserData): string {
  return JSON.stringify(
    {
      version: STORAGE_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      items: data.items,
      activity: data.activity,
    },
    null,
    2,
  );
}

/**
 * Parse a backup file. Invalid JSON or a payload without an items array is
 * rejected so a wrong file never wipes or corrupts the current workspace.
 */
export function parseUserDataBackup(text: string): UserData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Invalid backup file.');
  }
  if (!isRecord(parsed) || !Array.isArray(parsed.items)) {
    throw new Error('Invalid backup file.');
  }
  return normalizeStoredData(parsed);
}

/** Trigger a browser download of the current workspace as a JSON backup. */
export function downloadUserDataBackup(data: UserData): void {
  const blob = new Blob([serializeUserData(data)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  anchor.href = url;
  anchor.download = `skilltrail-backup-${stamp}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
