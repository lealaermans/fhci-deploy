import Anthropic from '@anthropic-ai/sdk';
import { afterEach, describe, expect, it } from 'vitest';
import { N_CANDIDATES } from './config';
import { handleApi } from './http';
import { setClientForTests } from './session';
import type { SessionResponse } from '../shared/apiTypes';

/** Fake Messages API: returns `output` as the model's JSON text and records the request. */
function fakeClient(outputs: ((req: Record<string, unknown>) => unknown)[], seen: Record<string, unknown>[], stop = 'end_turn') {
  let i = 0;
  return new Anthropic({
    apiKey: 'test',
    maxRetries: 0,
    fetch: async (_url, init) => {
      const req = JSON.parse(String(init?.body));
      seen.push(req);
      const out = outputs[Math.min(i++, outputs.length - 1)](req);
      return new Response(JSON.stringify({
        id: 'msg_1', type: 'message', role: 'assistant', model: req.model, stop_reason: stop, stop_sequence: null,
        content: [{ type: 'text', text: JSON.stringify(out) }],
        usage: { input_tokens: 1000, output_tokens: 200 },
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    },
  });
}

const env = { ANTHROPIC_API_KEY: 'test', GIFT_CATALOG: 'shopify-all' };
const about = { ageGroupId: '25-39', budgetMax: 50, hobbyIds: ['baking'] };
const question = { topic: 'taart of brood', prompt: 'Bakt {name} liever taart of brood?', rationale: 'x', option_a: { label: 'Taart', emoji: '🎂', info: 'Zoet' }, option_b: { label: 'Brood', emoji: '🍞', info: 'Hartig' } };

afterEach(() => setClientForTests(null));

describe('model path (fake API)', () => {
  it('sends a JSON schema, no name, and applies the proposals in code', async () => {
    const seen: Record<string, unknown>[] = [];
    let ids: string[] = [];
    setClientForTests(fakeClient([
      (req) => {
        const msg = (req.messages as { content: string }[])[0].content;
        ids = [...msg.matchAll(/^(shopify_\d+) \|/gm)].map((m) => m[1]);
        return {
          profile_summary: 'Bakt graag.',
          candidates: ids.slice(0, 25).map((id, k) => ({ gift_id: id, weight: 60 - k, reason: 'Past bij bakken' })),
          top_explanations: [{ gift_id: ids[0], explanation: '{name} bakt graag.' }],
          first_question: question,
        };
      },
      () => ({ gekozen_optie: 'Taart', weight_updates: [{ gift_id: ids[5], delta: 99, reason: 'koos taart' }], top_explanations: [{ gift_id: ids[5], explanation: 'De ontvanger kiest taart.' }], next_question: { ...question, topic: 'zoet of hartig', option_a: { ...question.option_a, label: 'Koekjes' } } }),
    ], seen));

    const start = await handleApi('session/start', 'POST', { about: { ...about, name: 'Lea' }, mode: 'live' }, env);
    expect(start.status).toBe(200);
    const s = start.body as SessionResponse;
    expect(s.log.fallback).toBe(false);
    expect(s.ranking[0].explanation).toBe('{name} bakt graag.');
    expect(s.question?.options[0].label).toBe('Taart');
    const req = seen[0] as { model: string; output_config: { format: { type: string } } };
    expect(req.model).toBe('claude-haiku-5-5');
    expect(req.output_config.format.type).toBe('json_schema');
    expect(JSON.stringify(seen[0])).not.toContain('Lea');

    const step = (await handleApi('session/step', 'POST', { token: s.token, choice: 0 }, env)).body as SessionResponse;
    expect(step.log.fallback).toBe(false);
    const moved = step.ranking.find((r) => r.giftId === ids[5])!;
    expect(moved.weight).toBe(55 + 20); // 60-5 plus the clamped delta
    expect(moved.reasons[0]).toMatchObject({ optionLabel: 'Taart', contribution: 20 });
    const stepPrompt = (seen[1].messages as { content: string }[])[0].content;
    expect(stepPrompt).toContain('GEKOZEN: "Taart"');
    expect(stepPrompt).toContain('NIET GEKOZEN: "Brood"');
    expect(stepPrompt).toContain('ONDERWERPEN AL GEVRAAGD: taart of brood');
    expect(moved.explanation).toBe('{name} kiest taart.');
    expect(step.log.attempts).toBe(1);
  });

  it('asks again when the model misreads the chosen option, and never applies the wrong one', async () => {
    const seen: Record<string, unknown>[] = [];
    let ids: string[] = [];
    const start = (req: Record<string, unknown>) => {
      ids = [...String((req.messages as { content: string }[])[0].content).matchAll(/^(shopify_\d+) \|/gm)].map((m) => m[1]);
      return { profile_summary: '', candidates: ids.slice(0, 25).map((id) => ({ gift_id: id, weight: 50, reason: '' })), top_explanations: [], first_question: question };
    };
    const wrong = () => ({ gekozen_optie: 'Brood', weight_updates: [{ gift_id: ids[0], delta: 20, reason: 'koos brood' }], top_explanations: [], next_question: { ...question, topic: 'x' } });
    const right = () => ({ gekozen_optie: 'Taart', weight_updates: [{ gift_id: ids[1], delta: 10, reason: 'koos taart' }], top_explanations: [], next_question: { ...question, topic: 'y' } });

    // Wrong once, then right: the second answer is applied.
    setClientForTests(fakeClient([start, wrong, right], seen));
    let s = (await handleApi('session/start', 'POST', { about, mode: 'live' }, env)).body as SessionResponse;
    let step = (await handleApi('session/step', 'POST', { token: s.token, choice: 0 }, env)).body as SessionResponse;
    expect(step.log).toMatchObject({ fallback: false, attempts: 2 });
    expect(step.log.rejected).toHaveLength(1);
    expect(step.ranking.find((r) => r.giftId === ids[0])!.weight).toBe(50);
    expect(step.ranking.find((r) => r.giftId === ids[1])!.weight).toBe(60);

    // Wrong twice: fallback, nothing from the model applied, reserve question next.
    setClientForTests(fakeClient([start, wrong, wrong], seen));
    s = (await handleApi('session/start', 'POST', { about, mode: 'live' }, env)).body as SessionResponse;
    step = (await handleApi('session/step', 'POST', { token: s.token, choice: 0 }, env)).body as SessionResponse;
    expect(step.log).toMatchObject({ fallback: true, attempts: 2 });
    expect(step.ranking.every((r) => r.weight === 50)).toBe(true);
    expect(step.question?.id).toBe('q-free-time');
  });

  it('falls back to a reserve question when the answer is cut off', async () => {
    const seen: Record<string, unknown>[] = [];
    setClientForTests(fakeClient([() => ({})], seen, 'max_tokens'));
    const res = (await handleApi('session/start', 'POST', { about, mode: 'live' }, env)).body as SessionResponse;
    expect(res.log.fallback).toBe(true);
    expect(res.log.fallbackReason).toBeTruthy();
    expect(res.question?.id).toBe('q-free-time');
    expect(res.ranking.length).toBe(N_CANDIDATES);
  });
});
