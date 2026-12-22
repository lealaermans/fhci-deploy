import { describe, expect, it } from 'vitest';
import type { SessionResponse } from '../../../shared/apiTypes';
import { StepPrefetcher, type CallInfo, type Choice } from './stepPrefetcher';

/** Fake backend: every call stays open until the test resolves or rejects it. */
function setup() {
  const calls: { token: string; choice: Choice; resolve: (r: SessionResponse) => void; reject: (e: unknown) => void }[] = [];
  const settled: CallInfo[] = [];
  const prefetcher = new StepPrefetcher({
    fetchStep: (token, choice) => new Promise<SessionResponse>((resolve, reject) => calls.push({ token, choice, resolve, reject })),
    onSettled: (info) => settled.push(info),
  });
  const response = (token: string) => ({ token }) as SessionResponse;
  const flush = () => new Promise((r) => setTimeout(r, 0));
  return { prefetcher, calls, settled, response, flush };
}

describe('StepPrefetcher', () => {
  it('starts both answers once per question', () => {
    const { prefetcher, calls } = setup();
    prefetcher.prefetch('T1');
    prefetcher.prefetch('T1'); // e.g. React running the effect twice
    expect(calls.map((c) => c.choice)).toEqual([0, 1]);
  });

  it('uses the finished prefetch for the chosen answer, without a new call', async () => {
    const { prefetcher, calls, settled, response, flush } = setup();
    prefetcher.prefetch('T1');
    calls[1].resolve(response('T2b'));
    await flush();
    const taken = prefetcher.take('T1', 1);
    expect(taken).toMatchObject({ ready: true, callId: 'c2', otherCallId: 'c1' });
    expect((await taken.promise).token).toBe('T2b');
    expect(calls).toHaveLength(2);
    expect(settled[0]).toMatchObject({ callId: 'c2', choice: 1, prefetch: true });
  });

  it('waits for a prefetch that is still running instead of calling twice', async () => {
    const { prefetcher, calls, response } = setup();
    prefetcher.prefetch('T1');
    const taken = prefetcher.take('T1', 0);
    expect(taken.ready).toBe(false);
    calls[0].resolve(response('T2a'));
    expect((await taken.promise).token).toBe('T2a');
    expect(calls).toHaveLength(2);
  });

  it('calls again after a failed prefetch, and reports both', async () => {
    const { prefetcher, calls, settled, response, flush } = setup();
    prefetcher.prefetch('T1');
    calls[0].reject(new Error('netwerk'));
    await flush();
    const taken = prefetcher.take('T1', 0);
    expect(calls).toHaveLength(3);
    expect(taken.callId).toBe('c3');
    calls[2].resolve(response('T2a'));
    await taken.promise;
    expect(settled.map((s) => [s.callId, s.prefetch, s.error ? 'error' : 'ok'])).toEqual([
      ['c1', true, 'error'],
      ['c3', false, 'ok'],
    ]);
  });

  it('starts a normal call when nothing was prefetched', () => {
    const { prefetcher, calls } = setup();
    const taken = prefetcher.take('T1', 1);
    expect(taken).toMatchObject({ ready: false, otherCallId: undefined });
    expect(calls).toEqual([expect.objectContaining({ token: 'T1', choice: 1 })]);
  });

  it('reuses everything after "Vorige" + the same answer: same next question, no new calls', async () => {
    const { prefetcher, calls, response, flush } = setup();
    prefetcher.prefetch('T1');
    calls[0].resolve(response('T2'));
    await flush();
    prefetcher.take('T1', 0);
    prefetcher.prefetch('T2'); // question 2 on screen
    prefetcher.prefetch('T1'); // "Vorige": question 1 again
    const again = prefetcher.take('T1', 0);
    expect(again).toMatchObject({ ready: true, callId: 'c1' });
    prefetcher.prefetch((await again.promise).token);
    expect(calls).toHaveLength(4);
  });

  it('forgets questions older than the last four', () => {
    const { prefetcher, calls } = setup();
    for (const t of ['T1', 'T2', 'T3', 'T4', 'T5']) prefetcher.prefetch(t);
    expect(calls).toHaveLength(10);
    prefetcher.take('T2', 0); // still kept
    expect(calls).toHaveLength(10);
    prefetcher.take('T1', 0); // forgotten: new call
    expect(calls).toHaveLength(11);
  });
});
