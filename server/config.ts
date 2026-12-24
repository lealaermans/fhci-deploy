/**
 * Server-side settings for the Claude integration. Read from environment variables
 * (.env.local locally, Project Settings → Environment Variables on Vercel).
 * The API key is only ever read here, on the server: never in code under src/.
 */
export const N_QUESTIONS = 10;
export const N_CANDIDATES = 40;
/** Max. items from the catalog that go into the first prompt. */
export const PREFILTER_LIMIT = 250;
/** Code-side rules: the model only proposes, these bounds are enforced by us. */
export const MAX_DELTA = 20;
export const MIN_WEIGHT = 0;
export const MAX_WEIGHT = 100;
/** Start weights stay close together, so the first answers can still reshape the top 3. */
export const START_MAX_WEIGHT = 60;
/** The first questions are broad (which kinds of gifts?); after that they sort the leaders. */
export const N_BROAD_QUESTIONS = 4;
/** After the broad questions the focus narrows: questions 5-8 compare the top 10, questions 9-10 the top 5. */
export const LEADERS_WIDE = 10;
export const LEADERS_FINAL = 5;
export const FINAL_FROM_QUESTION = 9;
/** Prefilter: extra score per additional chosen hobby a gift touches (0.25 = +25%). */
export const COMBO_BONUS = 0.25;
/** Number of gifts the model writes an explanation for after each answer (fewer = faster). */
export const N_EXPLANATIONS = 3;

/**
 * Bump this whenever a system prompt or a rule above changes, so every
 * logged call can be traced back to the exact prompt version (methodesectie).
 */
export const PROMPT_VERSION = 'studie-v4-2026-12-24';

export interface ServerSettings {
  apiKey: string | undefined;
  model: string;
  /** Use the deterministic fallback for every call (no API cost), for front-end work and tests. */
  mock: boolean;
  /** Mock mode only: wait this long per call, to try out the waiting times without API cost. */
  mockDelayMs: number;
  catalog: 'shopify-all' | 'shopify' | 'sample';
  stateSecret: string | undefined;
  timeoutMs: number;
  /** Code every visitor must enter before using the app. Required on Vercel. */
  accessCode: string | undefined;
  /** Running as a Vercel deployment (Vercel sets VERCEL=1). */
  onVercel: boolean;
}

export function readSettings(env: Record<string, string | undefined> = process.env): ServerSettings {
  const catalog = env.GIFT_CATALOG === 'shopify' || env.GIFT_CATALOG === 'sample' ? env.GIFT_CATALOG : 'shopify-all';
  return {
    apiKey: env.ANTHROPIC_API_KEY?.trim() || undefined,
    // Fixed model id. Do not change during data collection (see the plan document).
    model: env.CLAUDE_MODEL?.trim() || 'claude-haiku-5-5',
    mock: env.CLAUDE_MOCK === '1' || env.CLAUDE_MOCK === 'true',
    mockDelayMs: Math.min(Number(env.CLAUDE_MOCK_DELAY_MS) || 0, 30_000),
    catalog,
    stateSecret: env.SESSION_SECRET?.trim() || undefined,
    timeoutMs: Number(env.CLAUDE_TIMEOUT_MS) > 0 ? Number(env.CLAUDE_TIMEOUT_MS) : 30_000,
    accessCode: env.STUDY_ACCESS_CODE?.trim() || undefined,
    onVercel: env.VERCEL === '1',
  };
}
