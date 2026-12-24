import { describe, expect, it } from 'vitest';
import { N_CANDIDATES, readSettings } from './config';
import { handleApi } from './http';
import { applyStart, applyStep, echoMatches, parseStartRequest, validateQuestion, withNamePlaceholder } from './session';
import type { SessionState } from './state';
import type { SessionResponse } from '../shared/apiTypes';

const mockEnv = { CLAUDE_MOCK: '1', GIFT_CATALOG: 'shopify-all' };
const about = { ageGroupId: '25-39', budgetMax: 50, hobbyIds: ['baking', 'reading'] };

describe('request validation', () => {
  it('drops anything that is not age group, budget or hobbies (no name reaches the model)', () => {
    const req = parseStartRequest({ about: { ...about, recipientName: 'Lea' }, mode: 'live', name: 'Lea' });
    expect(JSON.stringify(req)).not.toContain('Lea');
  });
  it('rejects unknown hobbies and budgets', () => {
    expect(() => parseStartRequest({ about: { ...about, hobbyIds: ['x'] } })).toThrow();
    expect(() => parseStartRequest({ about: { ...about, budgetMax: 9999 } })).toThrow();
  });
});

describe('code-side rules', () => {
  it('keeps only known ids, clamps start weights and tops up a too small list', () => {
    const out = applyStart({
      profile_summary: '', first_question: undefined as never,
      candidates: [{ gift_id: 'a', weight: 140, reason: 'r' }, { gift_id: 'zzz', weight: 50, reason: '' }, { gift_id: 'a', weight: 10, reason: '' }],
      top_explanations: [{ gift_id: 'a', explanation: 'Voor {name}.' }],
    }, ['a', 'b', 'c']);
    expect(out.weights).toEqual({ a: 60, b: 20, c: 20 });
    expect(out.explanations.a).toBe('Voor {name}.');
  });

  it('clamps deltas to ±20 and weights to 0..100, once per gift', () => {
    const state = { weights: { a: 90, b: 5 }, reasons: {}, explanations: {} } as unknown as SessionState;
    const item = { questionId: 'q1', prompt: '', a: 'Buiten', b: 'Binnen', chosen: 0 as const, source: 'claude' as const };
    applyStep(state, item, {
      gekozen_optie: 'Buiten',
      weight_updates: [{ gift_id: 'a', delta: 50, reason: '' }, { gift_id: 'b', delta: -30, reason: '' }, { gift_id: 'a', delta: -20, reason: '' }, { gift_id: 'x', delta: 5, reason: '' }],
      top_explanations: [],
    });
    expect(state.weights).toEqual({ a: 100, b: 0 });
    expect(state.reasons.a[0]).toMatchObject({ label: 'Buiten', delta: 20 });
  });

  it('rejects identical or repeated options and fixes the name placeholder', () => {
    const q = (a: string, b: string, prompt = 'Wat kiest {naam}?', topic = '') => ({ topic, prompt, rationale: '', option_a: { label: a, emoji: '🌳', info: '' }, option_b: { label: b, emoji: 'x', info: '' } });
    expect(validateQuestion(q('Buiten', 'buiten!'), [], 1)).toBeNull();
    const history = [{ questionId: 'q', prompt: '', a: 'Thee', b: 'Koffie', chosen: 0 as const, source: 'claude' as const }];
    expect(validateQuestion(q('Koffie', 'Thee'), history, 2)).toBeNull();
    const ok = validateQuestion(q('Buiten', 'Binnen'), history, 2)!;
    expect(ok.prompt).toBe('Wat kiest {name}?');
    expect(ok.options[1].emoji).toBe('✨');
    const withTopic = [{ ...history[0], topic: 'Soort training' }];
    expect(validateQuestion(q('Rennen', 'Fietsen', 'Wat doet {name}?', 'soort training!'), withTopic, 2)).toBeNull();
    expect(validateQuestion(q('Rennen', 'Fietsen', 'Wat doet {name}?', 'alleen of samen'), withTopic, 2)?.topic).toBe('alleen of samen');
  });

  it('turns "de ontvanger" into {name} and checks the copied choice', () => {
    expect(withNamePlaceholder('De ontvanger houdt van darts, dus past dit bij de ontvanger.')).toBe('{name} houdt van darts, dus past dit bij {name}.');
    expect(echoMatches('Uithoudingsvermogen en snelheid', 'Uithoudingsvermogen en snelheid', 'Precisie bij spelletjes')).toBe(true);
    expect(echoMatches('GEKOZEN: "uithoudingsvermogen en snelheid"', 'Uithoudingsvermogen en snelheid', 'Precisie bij spelletjes')).toBe(true);
    expect(echoMatches('Precisie bij spelletjes', 'Uithoudingsvermogen en snelheid', 'Precisie bij spelletjes')).toBe(false);
  });
});

describe('full session in mock mode (no API calls)', () => {
  it('runs 10 steps with reserve questions and returns a ranked top', async () => {
    const start = await handleApi('session/start', 'POST', { about, mode: 'static' }, mockEnv);
    expect(start.status).toBe(200);
    let res = start.body as SessionResponse;
    expect(res.gifts!.length).toBe(N_CANDIDATES);
    expect(res.log.fallback).toBe(true);
    expect(res.question?.prompt).toContain('{name}');

    for (let i = 0; i < 10; i++) {
      const next = await handleApi('session/step', 'POST', { token: res.token, choice: (i % 2) as 0 | 1 }, mockEnv);
      expect(next.status).toBe(200);
      res = next.body as SessionResponse;
      expect(res.answered).toBe(i + 1);
    }
    expect(res.question).toBeNull();
    expect(res.ranking[0].weight).toBeGreaterThanOrEqual(res.ranking[1].weight);
    const again = await handleApi('session/step', 'POST', { token: res.token, choice: 0 }, mockEnv);
    expect(again.status).toBe(400);
  });

  it('refuses a tampered token', async () => {
    const start = (await handleApi('session/start', 'POST', { about, mode: 'live' }, mockEnv)).body as SessionResponse;
    const [body, mac] = start.token.split('.');
    const state = JSON.parse(Buffer.from(body, 'base64url').toString());
    state.weights[Object.keys(state.weights)[0]] = 100;
    const forged = `${Buffer.from(JSON.stringify(state)).toString('base64url')}.${mac}`;
    expect((await handleApi('session/step', 'POST', { token: forged, choice: 0 }, mockEnv)).status).toBe(400);
  });

  it('needs a key unless mock mode is on', async () => {
    expect(readSettings({}).model).toBe('claude-haiku-5-5');
    expect((await handleApi('session/start', 'POST', { about }, {})).status).toBe(500);
  });
});
