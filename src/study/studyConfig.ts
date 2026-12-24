import type { QuizMode } from '../types';

/**
 * Study design: every participant uses the app twice in a row, once per
 * condition, each time for a different person. The version number decides
 * the order. The code is what the participant fills in on the questionnaire:
 * L = live, S = static, the digit = the person (first or second name entered),
 * NOT the round.
 */
export type StudyCode = 'L1' | 'L2' | 'S1' | 'S2';
export type VersionNumber = 1 | 2 | 3 | 4;
export type RoundNumber = 1 | 2;

export interface StudyRound {
  mode: QuizMode;
  /** 1 = first name entered on the start screen, 2 = second name. */
  person: 1 | 2;
  code: StudyCode;
}

export const STUDY_ORDER: Record<VersionNumber, readonly [StudyRound, StudyRound]> = {
  1: [{ mode: 'live', person: 1, code: 'L1' }, { mode: 'static', person: 2, code: 'S2' }],
  2: [{ mode: 'live', person: 2, code: 'L2' }, { mode: 'static', person: 1, code: 'S1' }],
  3: [{ mode: 'static', person: 1, code: 'S1' }, { mode: 'live', person: 2, code: 'L2' }],
  4: [{ mode: 'static', person: 2, code: 'S2' }, { mode: 'live', person: 1, code: 'L1' }],
};

export function roundOf(version: VersionNumber, round: RoundNumber): StudyRound {
  return STUDY_ORDER[version][round - 1];
}

/** Participant numbers P01–P40, plus P00 for testing. */
export const PARTICIPANT_MIN = 0;
export const PARTICIPANT_MAX = 40;

/** "P07", "p7", "7", " P 07 " → "P07". Anything else (or out of range) → null. */
export function normalizeParticipant(input: string): string | null {
  const m = input.trim().match(/^p?\s*(\d{1,2})$/i);
  if (!m) return null;
  const n = Number(m[1]);
  if (n < PARTICIPANT_MIN || n > PARTICIPANT_MAX) return null;
  return `P${String(n).padStart(2, '0')}`;
}

export function parseVersion(input: string): VersionNumber | null {
  const m = input.trim().match(/^[1-4]$/);
  return m ? (Number(m[0]) as VersionNumber) : null;
}
