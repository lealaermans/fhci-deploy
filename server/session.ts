import { randomUUID } from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import type { z } from 'zod';
import { ageGroupById, budgetSlider, hobbyById } from '../src/data/about.js';
import { questions as reserveQuestions } from '../src/data/questions.js';
import type { AboutRecipient, Gift, Question, QuizMode } from '../src/types';
import type { AiCallLog, RankedCandidate, SessionResponse, StartRequest } from '../shared/apiTypes';
import { loadCatalog } from './catalog.js';
import {
  MAX_DELTA, MAX_WEIGHT, MIN_WEIGHT, START_MAX_WEIGHT, N_CANDIDATES, N_EXPLANATIONS, N_QUESTIONS, PROMPT_VERSION, type ServerSettings,
} from './config.js';
import { asLine, labelOverlap, LINE_FORMAT, prefilter } from './prefilter.js';
import {
  LastStepSchema, leadersFor, StartSchema, StepSchema, SYSTEM_START, stepLabel, systemStep,
  type ModelQuestion, type StartOutput, type StepOutput,
} from './prompts.js';
import type { HistoryItem, SessionState, StoredQuestion } from './state.js';

export class BadRequest extends Error {}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** The k gifts with the highest weight (ties: by id), computed in code so the model does not have to sort 40 numbers. */
export function leaders(weights: Record<string, number>, k: number): string[] {
  return Object.entries(weights).sort(([a, wa], [b, wb]) => wb - wa || a.localeCompare(b)).slice(0, k).map(([id]) => id);
}
const clip = (s: string, n: number) => s.replace(/\s+/g, ' ').trim().slice(0, n);

/* ---------- input validation ---------- */

export function parseStartRequest(body: unknown): StartRequest {
  const b = body as Partial<StartRequest> | null;
  const about = b?.about as Partial<AboutRecipient> | undefined;
  if (!about || typeof about !== 'object') throw new BadRequest('about ontbreekt');
  if (typeof about.ageGroupId !== 'string' || !ageGroupById[about.ageGroupId]) throw new BadRequest('ongeldige leeftijdsgroep');
  const budget = about.budgetMax;
  if (budget !== null && (typeof budget !== 'number' || budget < budgetSlider.min || budget > budgetSlider.max)) {
    throw new BadRequest('ongeldig budget');
  }
  if (!Array.isArray(about.hobbyIds) || about.hobbyIds.length > 20 || !about.hobbyIds.every((h) => typeof h === 'string' && hobbyById[h])) {
    throw new BadRequest('ongeldige hobby’s');
  }
  const mode: QuizMode = b?.mode === 'static' ? 'static' : 'live';
  return { about: { ageGroupId: about.ageGroupId, budgetMax: budget ?? null, hobbyIds: [...new Set(about.hobbyIds)] }, mode };
}

/* ---------- model call ---------- */

let client: Anthropic | null = null;
/** Tests only: inject a client with a fake fetch. */
export function setClientForTests(c: Anthropic | null) { client = c; }
function getClient(settings: ServerSettings): Anthropic {
  if (!settings.apiKey) throw new Error('ANTHROPIC_API_KEY ontbreekt');
  client ??= new Anthropic({ apiKey: settings.apiKey, timeout: settings.timeoutMs, maxRetries: 1 });
  return client;
}

interface ModelResult<T> { output: T; usage: AiCallLog['usage']; stopReason: string | null }

async function callModel<S extends z.ZodType>(
  settings: ServerSettings, schema: S, system: string, prompt: string, maxTokens: number,
): Promise<ModelResult<z.infer<S>>> {
  const resp = await getClient(settings).messages.parse({
    model: settings.model,
    max_tokens: maxTokens,
    system,
    messages: [{ role: 'user', content: prompt }],
    output_config: { format: zodOutputFormat(schema) },
  });
  // Only trust the JSON when the model finished normally (max_tokens / refusal = incomplete).
  if (resp.stop_reason !== 'end_turn' || resp.parsed_output == null) {
    throw new Error(`onvolledig antwoord (stop_reason=${resp.stop_reason})`);
  }
  return {
    output: resp.parsed_output as z.infer<S>,
    usage: { input_tokens: resp.usage.input_tokens, output_tokens: resp.usage.output_tokens },
    stopReason: resp.stop_reason,
  };
}

/* ---------- questions ---------- */

const optionKey = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** Checks a generated question; null = not usable (then we take a reserve question). */
export function validateQuestion(q: ModelQuestion | undefined, history: HistoryItem[], number: number): StoredQuestion | null {
  if (!q) return null;
  // The name must never be filled in by the model; normalise the placeholder.
  const prompt = clip(q.prompt.replace(/\{\s*(naam|name|ontvanger)\s*\}/gi, '{name}'), 160);
  const opts = [q.option_a, q.option_b].map((o, i) => ({
    id: i === 0 ? 'a' : 'b',
    label: clip(o.label, 40),
    emoji: firstEmoji(o.emoji),
    info: clip(o.info, 160),
  }));
  if (prompt.length < 5 || opts.some((o) => !o.label)) return null;
  const [ka, kb] = opts.map((o) => optionKey(o.label));
  if (!ka || !kb || ka === kb) return null;
  const seen = new Set(history.flatMap((h) => [optionKey(h.a), optionKey(h.b)]));
  if (seen.has(ka) && seen.has(kb)) return null; // same question again
  const topic = clip(q.topic ?? '', 60);
  if (topic && history.some((h) => h.topic && optionKey(h.topic) === optionKey(topic))) return null; // same subject again
  return { id: `ai-q${number}`, prompt, options: [opts[0], opts[1]], source: 'claude', topic };
}

/** The model sometimes writes "de ontvanger" instead of {name}: make every explanation personal. */
export function withNamePlaceholder(text: string): string {
  return text.replace(/\b[Dd]e ontvanger\b/g, '{name}');
}

/** Did the model copy the chosen option (and not the other one)? */
export function echoMatches(echo: string, chosen: string, other: string): boolean {
  const e = optionKey(echo);
  const c = optionKey(chosen);
  const o = optionKey(other);
  return e === c || (e.includes(c) && !e.includes(o));
}

function firstEmoji(s: string): string {
  const m = s.match(/\p{Extended_Pictographic}\uFE0F?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*/u);
  return m ? m[0] : '✨';
}

/** Fixed reserve list = the team's original 10 questions, in order. */
export function reserveQuestion(history: HistoryItem[]): StoredQuestion {
  const used = new Set(history.map((h) => h.questionId));
  const q = reserveQuestions.find((r) => !used.has(r.id)) ?? reserveQuestions[history.length % reserveQuestions.length];
  return {
    id: q.id,
    prompt: q.prompt,
    options: [0, 1].map((i) => ({ id: q.options[i].id, label: q.options[i].label, emoji: q.options[i].emoji ?? '✨', info: q.options[i].info })) as StoredQuestion['options'],
    source: 'reserve',
    topic: `${q.options[0].label} of ${q.options[1].label}`,
  };
}

export function toQuestion(q: StoredQuestion | null): Question | null {
  if (!q) return null;
  const original = q.source === 'reserve' ? reserveQuestions.find((r) => r.id === q.id) : undefined;
  return {
    id: q.id,
    prompt: q.prompt,
    options: q.options.map((o, i) => ({ ...o, imageUrl: original?.options[i].imageUrl, effects: {} })) as Question['options'],
  };
}

/* ---------- ranking (code-side) ---------- */

export function ranking(state: SessionState): RankedCandidate[] {
  return Object.entries(state.weights)
    .sort(([a, wa], [b, wb]) => wb - wa || a.localeCompare(b))
    .map(([giftId, weight]) => ({
      giftId,
      weight,
      explanation: state.explanations[giftId],
      reasons: (state.reasons[giftId] ?? [])
        .filter((r) => r.delta > 0)
        .sort((a, b) => b.delta - a.delta)
        .slice(0, 2)
        .map((r) => ({ questionId: r.questionId, optionLabel: r.label, contribution: r.delta })),
    }));
}

function addReason(state: SessionState, giftId: string, item: HistoryItem, delta: number) {
  const label = item.chosen === 0 ? item.a : item.b;
  state.reasons[giftId] = [...(state.reasons[giftId] ?? []), { questionId: item.questionId, label, delta }].slice(-6);
}

/* ---------- start ---------- */

function aboutText(about: AboutRecipient): string {
  const age = ageGroupById[about.ageGroupId]?.label ?? about.ageGroupId;
  const hobbies = about.hobbyIds.map((id) => hobbyById[id]?.label).filter(Boolean);
  const budget = about.budgetMax === null ? 'maakt niet uit' : `ongeveer €${about.budgetMax}`;
  return `Leeftijdsgroep: ${age}\nHobby's: ${hobbies.length ? hobbies.join(', ') : 'geen opgegeven'}\nBudget: ${budget}`;
}

export interface Outcome { state: SessionState; log: AiCallLog; gifts?: Gift[] }

export async function startSession(req: StartRequest, settings: ServerSettings): Promise<Outcome> {
  const { gifts: catalog } = loadCatalog(settings.catalog);
  const pool = prefilter(catalog, req.about);
  if (pool.length === 0) throw new BadRequest('geen cadeaus binnen deze leeftijd en dit budget');

  const sessionId = randomUUID();
  const prompt = `ONTVANGER:\n${aboutText(req.about)}\n\nCADEAUS (${LINE_FORMAT}):\n${pool.map((p) => asLine(p.gift)).join('\n')}`;
  const base = { sessionId, mode: req.mode, step: 'start', model: settings.model, promptVersion: PROMPT_VERSION };
  const t0 = Date.now();

  let state: SessionState;
  let log: AiCallLog;
  try {
    if (settings.mock) await mockCall(settings);
    const r = await callModel(settings, StartSchema, SYSTEM_START, prompt, 8000);
    const applied = applyStart(r.output, pool.map((p) => p.gift.id));
    const question = validateQuestion(r.output.first_question, [], 1) ?? reserveQuestion([]);
    state = { v: 1, sessionId, mode: req.mode, about: req.about, profile: clip(r.output.profile_summary, 600), ...applied, reasons: {}, history: [], question };
    log = { ...base, fallback: false, durationMs: Date.now() - t0, usage: r.usage, stopReason: r.stopReason, system: SYSTEM_START, prompt, output: r.output, applied: { weights: applied.weights, question } };
  } catch (e) {
    state = fallbackStart(sessionId, req, pool);
    log = { ...base, fallback: true, fallbackReason: reasonOf(e), durationMs: Date.now() - t0, prompt, applied: { weights: state.weights, question: state.question } };
  }

  const byId = new Map(pool.map((p) => [p.gift.id, p.gift]));
  const gifts = Object.keys(state.weights).map((id) => byId.get(id)!).filter(Boolean);
  return { state, log, gifts };
}

/** Code rules on the first answer: known ids only, no duplicates, weights within 0..START_MAX_WEIGHT. */
export function applyStart(out: StartOutput, poolIds: string[]) {
  const allowed = new Set(poolIds);
  const weights: Record<string, number> = {};
  const explanations: Record<string, string> = {};
  for (const c of out.candidates) {
    if (!allowed.has(c.gift_id) || c.gift_id in weights || Object.keys(weights).length >= N_CANDIDATES) continue;
    weights[c.gift_id] = clamp(Math.round(c.weight), MIN_WEIGHT, START_MAX_WEIGHT);
    if (c.reason) explanations[c.gift_id] = withNamePlaceholder(clip(c.reason, 300));
  }
  // Model chose too few valid ids: top up from the prefilter order (marked by a low weight).
  const minimum = Math.min(10, poolIds.length);
  for (const id of poolIds) {
    if (Object.keys(weights).length >= minimum) break;
    if (!(id in weights)) weights[id] = 20;
  }
  for (const e of out.top_explanations) if (e.gift_id in weights && e.explanation) explanations[e.gift_id] = withNamePlaceholder(clip(e.explanation, 300));
  return { weights, explanations };
}

function fallbackStart(sessionId: string, req: StartRequest, pool: { gift: Gift; score: number }[]): SessionState {
  const chosen = pool.slice(0, N_CANDIDATES);
  const top = Math.max(0, ...chosen.map((c) => c.score));
  const weights: Record<string, number> = {};
  const explanations: Record<string, string> = {};
  for (const c of chosen) {
    weights[c.gift.id] = top > 0 ? Math.round(30 + (START_MAX_WEIGHT - 30) * (c.score / top)) : 45;
    explanations[c.gift.id] = c.score > 0
      ? 'Past bij de hobby’s die je voor {name} koos.'
      : 'Past bij de leeftijd van {name} en binnen je budget.';
  }
  return {
    v: 1, sessionId, mode: req.mode, about: req.about, profile: aboutText(req.about).replace(/\n/g, '; '),
    weights, explanations, reasons: {}, history: [], question: reserveQuestion([]),
  };
}

/* ---------- step ---------- */

export async function stepSession(prev: SessionState, choice: 0 | 1, settings: ServerSettings): Promise<{ state: SessionState; log: AiCallLog }> {
  if (!prev.question) throw new BadRequest('alle vragen zijn al beantwoord');
  if (choice !== 0 && choice !== 1) throw new BadRequest('ongeldige keuze');
  const { byId } = loadCatalog(settings.catalog);

  const q = prev.question;
  const item: HistoryItem = { questionId: q.id, prompt: q.prompt, a: q.options[0].label, b: q.options[1].label, chosen: choice, source: q.source, topic: q.topic };
  const state: SessionState = structuredClone(prev);
  state.history.push(item);
  const answered = state.history.length;
  const isLast = answered >= N_QUESTIONS;
  const chosenLabel = choice === 0 ? item.a : item.b;
  const otherLabel = choice === 0 ? item.b : item.a;
  const asked = (h: HistoryItem) => h.prompt.split('{name}').join('de ontvanger');

  const candidateLines = Object.keys(state.weights).map((id) => byId.get(id)).filter((g): g is Gift => !!g).map(asLine).join('\n');
  const system = systemStep(candidateLines, isLast, answered + 1);
  const earlier = state.history.slice(0, -1);
  const prompt = [
    `PROFIEL: ${state.profile}`,
    `KANDIDATEN MET HUIDIG GEWICHT:\n${Object.entries(state.weights).map(([id, w]) => `${id} | gewicht ${w}`).join('\n')}`,
    `EERDERE ANTWOORDEN (al verwerkt in de gewichten):\n${earlier.length
      ? earlier.map((h, i) => `${i + 1}. ${asked(h)} — "${h.a}" of "${h.b}" → gekozen: "${h.chosen === 0 ? h.a : h.b}"`).join('\n')
      : 'geen'}`,
    ...(leadersFor(answered + 1) && !isLast
      ? [`KOPLOPERS (top ${leadersFor(answered + 1)} vóór dit antwoord, hoogste gewicht eerst; jouw aanpassingen kunnen dit nog licht verschuiven):\n${leaders(state.weights, leadersFor(answered + 1)).map((id, i) => `${i + 1}. ${id} | ${byId.get(id)?.name ?? ''}`).join('\n')}`]
      : []),
    ...(isLast ? [] : [`ONDERWERPEN AL GEVRAAGD: ${state.history.map((h) => h.topic || asked(h)).join('; ')}`]),
    `LAATSTE ANTWOORD (${stepLabel(answered)}):\nVraag: ${asked(item)}\nGEKOZEN: "${chosenLabel}"\nNIET GEKOZEN: "${otherLabel}"${isLast ? '\n\nDit was de laatste vraag: bedenk geen nieuwe vraag.' : ''}`,
  ].join('\n\n');
  const base = { sessionId: state.sessionId, mode: state.mode, step: `step${answered}`, model: settings.model, promptVersion: PROMPT_VERSION };
  const t0 = Date.now();
  const rejected: unknown[] = [];
  let attempts = 0;

  try {
    if (settings.mock) await mockCall(settings);
    // The model must first copy the chosen option. If it misread the answer, ask once more;
    // if it is still wrong, this step falls back (weights from the wrong answer are never applied).
    let r: ModelResult<StepOutput> | undefined;
    while (attempts < 2) {
      attempts++;
      const attempt: ModelResult<StepOutput> = isLast
        ? await callModel(settings, LastStepSchema, system, prompt, 5000)
        : await callModel(settings, StepSchema, system, prompt, 5000);
      if (echoMatches(attempt.output.gekozen_optie, chosenLabel, otherLabel)) {
        r = attempt;
        break;
      }
      rejected.push(attempt.output);
    }
    if (!r) throw new Error(`gekozen_optie klopte ${attempts} keer niet met "${chosenLabel}"`);
    const applied = applyStep(state, item, r.output);
    state.question = isLast ? null : validateQuestion((r.output as z.infer<typeof StepSchema>).next_question, state.history, answered + 1) ?? reserveQuestion(state.history);
    return { state, log: { ...base, fallback: false, durationMs: Date.now() - t0, usage: r.usage, stopReason: r.stopReason, attempts, ...(rejected.length ? { rejected } : {}), system, prompt, output: r.output, applied: { ...applied, question: state.question } } };
  } catch (e) {
    // Never block a participant: keep or nudge the weights in code, take a reserve question.
    const applied = fallbackStep(state, item, byId);
    state.question = isLast ? null : reserveQuestion(state.history);
    return { state, log: { ...base, fallback: true, fallbackReason: reasonOf(e), durationMs: Date.now() - t0, attempts, ...(rejected.length ? { rejected } : {}), system, prompt, applied: { ...applied, question: state.question } } };
  }
}

/** Code rules per answer: delta within ±20, weight within 0..100, unknown ids ignored, one update per gift. */
export function applyStep(state: SessionState, item: HistoryItem, out: StepOutput) {
  const done = new Set<string>();
  const updates: { giftId: string; delta: number; reason: string }[] = [];
  for (const u of out.weight_updates) {
    if (!(u.gift_id in state.weights) || done.has(u.gift_id)) continue;
    done.add(u.gift_id);
    const delta = clamp(Math.round(u.delta), -MAX_DELTA, MAX_DELTA);
    if (delta === 0) continue;
    state.weights[u.gift_id] = clamp(state.weights[u.gift_id] + delta, MIN_WEIGHT, MAX_WEIGHT);
    addReason(state, u.gift_id, item, delta);
    updates.push({ giftId: u.gift_id, delta, reason: clip(u.reason, 200) });
  }
  for (const e of out.top_explanations.slice(0, N_EXPLANATIONS + 2)) {
    if (e.gift_id in state.weights && e.explanation) state.explanations[e.gift_id] = withNamePlaceholder(clip(e.explanation, 300));
  }
  return { updates, weights: { ...state.weights } };
}

function fallbackStep(state: SessionState, item: HistoryItem, byId: Map<string, Gift>) {
  const updates: { giftId: string; delta: number; reason: string }[] = [];
  const original = item.source === 'reserve' ? reserveQuestions.find((r) => r.id === item.questionId) : undefined;
  if (original) {
    const chosen = original.options[item.chosen].productLabels ?? {};
    const other = original.options[1 - item.chosen].productLabels ?? {};
    for (const id of Object.keys(state.weights)) {
      const g = byId.get(id);
      if (!g) continue;
      const delta = Math.round(MAX_DELTA * labelOverlap(g, chosen) - (MAX_DELTA / 2) * labelOverlap(g, other));
      if (!delta) continue;
      state.weights[id] = clamp(state.weights[id] + clamp(delta, -MAX_DELTA, MAX_DELTA), MIN_WEIGHT, MAX_WEIGHT);
      addReason(state, id, item, delta);
      updates.push({ giftId: id, delta, reason: 'terugval: productlabels van de reservevraag' });
    }
  }
  return { updates, weights: { ...state.weights } };
}

/** Mock mode: no API call, optionally after a delay that imitates the model's thinking time. */
async function mockCall(settings: ServerSettings): Promise<never> {
  if (settings.mockDelayMs > 0) await new Promise((r) => setTimeout(r, settings.mockDelayMs));
  throw new Error('mock');
}

function reasonOf(e: unknown): string {
  const msg = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
  return msg.slice(0, 300);
}

/* ---------- response ---------- */

export function toResponse(state: SessionState, token: string, log: AiCallLog, gifts?: Gift[]): SessionResponse {
  return {
    token,
    sessionId: state.sessionId,
    answered: state.history.length,
    total: N_QUESTIONS,
    question: toQuestion(state.question),
    ranking: ranking(state),
    ...(gifts ? { gifts } : {}),
    log,
  };
}
