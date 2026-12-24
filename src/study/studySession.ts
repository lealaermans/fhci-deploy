import type { RoundNumber, VersionNumber } from './studyConfig';

/**
 * Where the participant is in the study flow, so a reload lands on the same
 * round or questionnaire screen. Only in sessionStorage of this tab: nothing is
 * sent anywhere, and "Nieuwe deelnemer" wipes it. No study data is kept.
 */
/** review = looking at the recommendations of the round again, from the questionnaire screen. */
export type StudyStage = 'round' | 'questionnaire' | 'review' | 'done';

export interface StudySession {
  participant: string;
  version: VersionNumber;
  /** First names of person 1 and person 2. Never sent to the server. */
  names: [string, string];
  round: RoundNumber;
  stage: StudyStage;
}

const KEY = 'gift-finder-study';
/**
 * Progress inside one round (ClaudeQuizFlow). Kept on the questionnaire screen so the
 * recommendations can be viewed again; cleared when the participant moves on.
 */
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
  /** Are the final recommendations of this round still there (to view them again)? */
  hasResults(round: RoundNumber): boolean {
    try {
      const saved = JSON.parse(sessionStorage.getItem(roundStorageKey(round)) ?? 'null') as { current?: { question: unknown } | null } | null;
      return !!saved?.current && saved.current.question === null;
    } catch {
      return false;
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
