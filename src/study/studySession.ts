import type { RoundNumber, VersionNumber } from './studyConfig';

/**
 * Where the participant is in the study flow, so a reload lands on the same
 * round or questionnaire screen. Only in sessionStorage of this tab: nothing is
 * sent anywhere, and "Nieuwe deelnemer" wipes it. No study data is kept.
 */
export type StudyStage = 'round' | 'questionnaire' | 'done';

export interface StudySession {
  participant: string;
  version: VersionNumber;
  /** First names of person 1 and person 2. Never sent to the server. */
  names: [string, string];
  round: RoundNumber;
  stage: StudyStage;
}

const KEY = 'gift-finder-study';
/** Progress inside one round (ClaudeQuizFlow), cleared as soon as the round is done. */
export const roundStorageKey = (round: RoundNumber) => `gift-finder-study-round-${round}`;

export const studySession = {
  load(): StudySession | null {
    try {
      const s = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as StudySession | null;
      return s && s.participant && s.version && s.names?.length === 2 ? s : null;
    } catch {
      return null;
    }
  },
  save(s: StudySession) {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* storage unavailable: the flow still works, only without reload support */
    }
  },
  clearRound(round: RoundNumber) {
    try {
      sessionStorage.removeItem(roundStorageKey(round));
    } catch {
      /* ignore */
    }
  },
  /** "Nieuwe deelnemer": forget everything about this participant. */
  clearAll() {
    try {
      sessionStorage.removeItem(KEY);
      sessionStorage.removeItem(roundStorageKey(1));
      sessionStorage.removeItem(roundStorageKey(2));
    } catch {
      /* ignore */
    }
  },
};
