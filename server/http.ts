import type { AccessResponse, ApiError, SessionResponse } from '../shared/apiTypes';
import { checkAccess } from './access.js';
import { readSettings } from './config.js';
import { BadRequest, parseStartRequest, startSession, stepSession, toResponse } from './session.js';
import { secretFrom, sign, verify } from './state.js';

export interface ApiResult { status: number; body: SessionResponse | AccessResponse | ApiError }

/**
 * Framework-free API, used by the Vercel function (api/index.ts) and by the
 * Vite dev server (vite.config.ts). route = 'session/start' | 'session/step'.
 */
export async function handleApi(
  route: string, method: string, body: unknown, env: Record<string, string | undefined> = process.env, accessCode?: string | null,
): Promise<ApiResult> {
  if (method !== 'POST') return { status: 405, body: { error: 'Alleen POST' } };
  const settings = readSettings(env);

  // Study access code first: without it, nothing reaches Claude.
  const access = checkAccess(settings, accessCode);
  if (access === 'not-configured') return { status: 500, body: { error: 'STUDY_ACCESS_CODE is niet ingesteld op de server.' } };
  if (route === 'access') {
    if (access === 'denied') await wrongCodeDelay();
    return { status: access === 'ok' ? 200 : 401, body: { ok: access === 'ok' } };
  }
  if (access === 'denied') {
    await wrongCodeDelay();
    return { status: 401, body: { error: 'Ongeldige toegangscode', accessDenied: true } };
  }

  if (!settings.apiKey && !settings.mock) {
    return { status: 500, body: { error: 'ANTHROPIC_API_KEY is niet ingesteld op de server (of zet CLAUDE_MOCK=1).' } };
  }
  const secret = secretFrom(settings.stateSecret, settings.apiKey, settings.mock);

  try {
    if (route === 'session/start') {
      const { state, log, gifts } = await startSession(parseStartRequest(body), settings);
      return { status: 200, body: toResponse(state, sign(state, secret), log, gifts) };
    }
    if (route === 'session/step') {
      const b = body as { token?: unknown; choice?: unknown } | null;
      const prev = verify(b?.token, secret);
      if (!prev) return { status: 400, body: { error: 'Ongeldige of verlopen sessie' } };
      if (b?.choice !== 0 && b?.choice !== 1) return { status: 400, body: { error: 'choice moet 0 of 1 zijn' } };
      const { state, log } = await stepSession(prev, b.choice, settings);
      return { status: 200, body: toResponse(state, sign(state, secret), log) };
    }
    return { status: 404, body: { error: 'Onbekende route' } };
  } catch (e) {
    if (e instanceof BadRequest) return { status: 400, body: { error: e.message } };
    // No prompts or keys in server logs: only the error type.
    console.error('[api]', route, e instanceof Error ? e.name : 'error');
    return { status: 500, body: { error: 'Serverfout' } };
  }
}

/** Slows down guessing a little (no shared state between Vercel instances for a real lockout). */
const wrongCodeDelay = () => new Promise((r) => setTimeout(r, 700));

/** "/api/session/start" or "/api?path=session/start" → "session/start". */
export function routeFromUrl(url: URL): string {
  const fromQuery = url.searchParams.get('path');
  const raw = fromQuery ?? url.pathname.replace(/^\/api\/?/, '');
  return raw.replace(/^\/+|\/+$/g, '');
}
