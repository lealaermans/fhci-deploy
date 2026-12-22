import type { QuizMode } from '../types';

/**
 * Lightweight event log for the user study (live vs static).
 * Stored in sessionStorage for this tab only; download it via ?research on the results screen.
 */
export interface StudyEvent {
  at: string;
  ms: number;
  mode: QuizMode;
  type: 'start' | 'about' | 'answer' | 'shown' | 'previous' | 'info_flip' | 'results' | 'restart' | 'ai' | 'ai_error';
  data?: Record<string, unknown>;
}

const KEY = 'gift-finder-study-log';

function read(): StudyEvent[] {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as StudyEvent[];
  } catch {
    return [];
  }
}

export const studyLog = {
  log(mode: QuizMode, type: StudyEvent['type'], data?: Record<string, unknown>) {
    const event: StudyEvent = { at: new Date().toISOString(), ms: Math.round(performance.now()), mode, type, data };
    try {
      sessionStorage.setItem(KEY, JSON.stringify([...read(), event]));
    } catch {
      /* storage unavailable: logging is best-effort */
    }
    if (import.meta.env.DEV) console.debug('[study]', type, data ?? '');
  },

  all: read,

  clear() {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  },

  download() {
    const blob = new Blob([JSON.stringify(read(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `gift-finder-log-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  },
};
