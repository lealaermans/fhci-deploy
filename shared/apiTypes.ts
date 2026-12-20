/**
 * Contract between the browser and our own API (/api/session/...).
 * Only types, so both the front-end and the server can import it.
 *
 * Privacy (PRET G-2026-12288): the browser never sends the recipient's name.
 * Generated texts use the placeholder {name}; the browser fills it in locally.
 */
import type { AboutRecipient, Gift, Question, QuizMode } from '../src/types';

export interface StartRequest {
  about: AboutRecipient;
  mode: QuizMode;
}

export interface StepRequest {
  /** Signed session state from the previous response. */
  token: string;
  /** 0 = first option, 1 = second option of the current question. */
  choice: 0 | 1;
}

export interface RankedCandidate {
  giftId: string;
  /** 0..100, managed by our code (the model only proposes changes). */
  weight: number;
  /** Text by the model for the participant, may contain {name}. */
  explanation?: string;
  /** Answers that raised this gift the most (code-side, from the weight changes). */
  reasons: { questionId: string; optionLabel: string; contribution: number }[];
}

/** One line per model call for the study log (no personal data). */
export interface AiCallLog {
  sessionId: string;
  mode: QuizMode;
  step: string;
  model: string;
  promptVersion: string;
  /** true = the model was not used for this step (error, mock or invalid output). */
  fallback: boolean;
  fallbackReason?: string;
  durationMs: number;
  usage?: { input_tokens: number; output_tokens: number };
  stopReason?: string | null;
  system?: string;
  prompt?: string;
  /** Raw structured output of the model. */
  output?: unknown;
  /** Number of model calls for this step (2 = first answer was rejected and asked again). */
  attempts?: number;
  /** Outputs our code rejected (e.g. the model misread which option was chosen). */
  rejected?: unknown[];
  /** What our code actually applied. */
  applied?: unknown;
}

export interface SessionResponse {
  token: string;
  sessionId: string;
  /** Number of answered this/that questions. */
  answered: number;
  total: number;
  /** Next question, or null when all questions are answered. */
  question: Question | null;
  /** All candidates, highest weight first (ties by id). */
  ranking: RankedCandidate[];
  /** Details of the candidates (only in the start response). */
  gifts?: Gift[];
  log: AiCallLog;
}

export interface ApiError {
  error: string;
  /** true = the study access code is missing or wrong: show the access screen. */
  accessDenied?: boolean;
}

/** Response of POST /api/access (checks the study access code). */
export interface AccessResponse {
  ok: boolean;
}

/** Header that carries the study access code on every API call. */
export const ACCESS_HEADER = 'x-study-code';
