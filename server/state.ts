import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { AboutRecipient, QuizMode } from '../src/types';

/**
 * Vercel functions keep no memory between requests, so the session state travels
 * with the browser as a signed token. The signature makes sure the browser cannot
 * change weights, candidates or question texts that end up in the next prompt.
 * Contains no personal data (no name; only age group, budget, hobbies and choices).
 */
export interface StoredOption { id: string; label: string; emoji: string; info: string }
export interface StoredQuestion {
  id: string;
  prompt: string;
  options: [StoredOption, StoredOption];
  source: 'claude' | 'reserve';
  /** Short subject of the question, so the model doesn't ask the same thing twice. */
  topic?: string;
}

export interface HistoryItem {
  questionId: string;
  prompt: string;
  a: string;
  b: string;
  chosen: 0 | 1;
  source: StoredQuestion['source'];
  topic?: string;
}

export interface SessionState {
  v: 1;
  sessionId: string;
  mode: QuizMode;
  about: AboutRecipient;
  profile: string;
  /** giftId -> weight 0..100 */
  weights: Record<string, number>;
  /** giftId -> code-side reasons from weight changes (last few). */
  reasons: Record<string, { questionId: string; label: string; delta: number }[]>;
  /** giftId -> latest explanation by the model. */
  explanations: Record<string, string>;
  history: HistoryItem[];
  /** Current, not yet answered question (null after the last one). */
  question: StoredQuestion | null;
}

const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64url');
const unb64 = (s: string) => Buffer.from(s, 'base64url').toString('utf8');

export function secretFrom(stateSecret: string | undefined, apiKey: string | undefined, mock: boolean): string {
  if (stateSecret) return stateSecret;
  // Derived from the API key, so no extra variable is needed; the key itself never leaves the server.
  if (apiKey) return createHash('sha256').update(`fhci-session-state:${apiKey}`).digest('hex');
  if (mock) return 'mock-mode-only-not-secret';
  throw new Error('No SESSION_SECRET or ANTHROPIC_API_KEY configured');
}

export function sign(state: SessionState, secret: string): string {
  const body = b64(JSON.stringify(state));
  const mac = createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${mac}`;
}

export function verify(token: unknown, secret: string): SessionState | null {
  if (typeof token !== 'string' || token.length > 200_000) return null;
  const [body, mac] = token.split('.');
  if (!body || !mac) return null;
  const expected = createHmac('sha256', secret).update(body).digest();
  const given = Buffer.from(mac, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const state = JSON.parse(unb64(body)) as SessionState;
    return state.v === 1 ? state : null;
  } catch {
    return null;
  }
}
