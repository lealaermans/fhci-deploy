import { createHash, timingSafeEqual } from 'node:crypto';
import type { ServerSettings } from './config.js';

export type AccessCheck = 'ok' | 'denied' | 'not-configured';

/**
 * Study access code: every API call must carry it (header x-study-code).
 * Without STUDY_ACCESS_CODE the check is off locally, but on Vercel the API refuses
 * to run, so a deployment can never be open by accident.
 */
export function checkAccess(settings: ServerSettings, given: string | undefined | null): AccessCheck {
  if (!settings.accessCode) return settings.onVercel ? 'not-configured' : 'ok';
  if (!given) return 'denied';
  // Compare hashes in constant time, so response times reveal nothing about the code.
  const a = createHash('sha256').update(given.trim()).digest();
  const b = createHash('sha256').update(settings.accessCode).digest();
  return timingSafeEqual(a, b) ? 'ok' : 'denied';
}
