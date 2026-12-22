import type { SessionResponse } from '../../../shared/apiTypes';

/**
 * While the participant is still thinking about a this/that question, both possible
 * next steps are already computed (one per option). The backend keeps no state, so
 * this happens entirely in the browser: two normal /api/session/step calls with the
 * same token and a different choice. When the participant answers, the matching call
 * is used (or awaited, if it is not finished yet); the other one is simply not used.
 *
 * Every finished call is reported once via onSettled, used or not, so the study log
 * has the full cost and every model output.
 */

export type Choice = 0 | 1;

export interface CallInfo {
  callId: string;
  choice: Choice;
  /** true = started before the participant answered (speculative). */
  prefetch: boolean;
  startedAt: number;
  settledAt: number;
  response?: SessionResponse;
  error?: unknown;
}

export interface Taken {
  promise: Promise<SessionResponse>;
  callId: string;
  /** The answer was already computed when the participant clicked. */
  ready: boolean;
  /** Call computed for the other option, if one was started. */
  otherCallId?: string;
}

interface Entry {
  token: string;
  callId: string;
  promise: Promise<SessionResponse>;
  status: 'pending' | 'ok' | 'error';
}

export interface StepPrefetcherOptions {
  fetchStep: (token: string, choice: Choice) => Promise<SessionResponse>;
  onSettled?: (info: CallInfo) => void;
  /** Number of most recent questions whose calls are kept (for "Vorige"). */
  keep?: number;
  now?: () => number;
}

export class StepPrefetcher {
  private entries = new Map<string, Entry>();
  /** Tokens of the most recent questions, oldest first. */
  private recent: string[] = [];
  private counter = 0;
  private readonly now: () => number;
  private readonly keep: number;

  constructor(private readonly options: StepPrefetcherOptions) {
    this.now = options.now ?? (() => Date.now());
    this.keep = options.keep ?? 4;
  }

  /** Start both branches for this question. Calling it again for the same token does nothing. */
  prefetch(token: string): void {
    this.touch(token);
    for (const choice of [0, 1] as const) {
      if (!this.entries.has(key(token, choice))) this.start(token, choice, true);
    }
  }

  /** The call for the given answer: the running/finished prefetch, or a new call if there is none (or it failed). */
  take(token: string, choice: Choice): Taken {
    this.touch(token);
    let entry = this.entries.get(key(token, choice));
    const ready = entry?.status === 'ok';
    if (!entry || entry.status === 'error') entry = this.start(token, choice, false);
    return { promise: entry.promise, callId: entry.callId, ready, otherCallId: this.entries.get(key(token, other(choice)))?.callId };
  }

  clear(): void {
    this.entries.clear();
    this.recent = [];
  }

  /**
   * Remember the calls of the last few questions, so going back with "Vorige" and answering
   * again reuses them (same next question, no new calls). Older ones are forgotten; calls that
   * are still running then finish in the background and are still reported.
   */
  private touch(token: string): void {
    this.recent = [...this.recent.filter((t) => t !== token), token];
    if (this.recent.length <= this.keep) return;
    const dropped = new Set(this.recent.slice(0, this.recent.length - this.keep));
    this.recent = this.recent.slice(-this.keep);
    for (const [k, entry] of this.entries) if (dropped.has(entry.token)) this.entries.delete(k);
  }

  private start(token: string, choice: Choice, prefetch: boolean): Entry {
    const callId = `c${++this.counter}`;
    const startedAt = this.now();
    const report = (info: Pick<CallInfo, 'response' | 'error'>) =>
      this.options.onSettled?.({ callId, choice, prefetch, startedAt, settledAt: this.now(), ...info });

    const promise = this.options.fetchStep(token, choice).then(
      (response) => {
        entry.status = 'ok';
        report({ response });
        return response;
      },
      (error: unknown) => {
        entry.status = 'error';
        report({ error });
        throw error;
      },
    );
    // A failed prefetch nobody waits for must not show up as an unhandled rejection.
    promise.catch(() => undefined);
    const entry: Entry = { token, callId, status: 'pending', promise };
    this.entries.set(key(token, choice), entry);
    return entry;
  }
}

const key = (token: string, choice: Choice) => `${choice}|${token}`;
const other = (choice: Choice): Choice => (choice === 0 ? 1 : 0);
