import { useCallback, useReducer } from 'react';
import type { AboutRecipient, Answers, Question } from '../../types';

export type QuizStep = 'intro' | 'about' | 'questions' | 'results';

export interface QuizState {
  step: QuizStep;
  recipientName: string;
  /** Age, budget and hobbies, filled in on the 'about' step. */
  about: AboutRecipient | null;
  /** Index of the question currently shown. */
  index: number;
  answers: Answers;
  /** The question answered most recently: used to show what that answer changed. */
  lastAnsweredId: string | null;
  /**
   * Furthest point reached: a question index, or `total` once the results
   * were shown. You may go back at most one step behind it.
   */
  furthest: number;
}

type Action =
  | { type: 'start'; name: string }
  | { type: 'about'; about: AboutRecipient }
  | { type: 'answer'; questionId: string; optionId: string; total: number }
  | { type: 'previous'; total: number }
  | { type: 'restart' };

const initialState: QuizState = { step: 'intro', recipientName: '', about: null, index: 0, answers: {}, lastAnsweredId: null, furthest: 0 };

/** Where the user is now: a question index, or `total` on the results screen. */
function position(state: QuizState, total: number): number {
  return state.step === 'results' ? total : state.index;
}

/**
 * Going back is limited to ONE question: only from the furthest point reached,
 * and never from the first question back to the intro.
 */
export function canGoBack(state: QuizState, total: number): boolean {
  if (state.step === 'intro' || state.step === 'about') return false;
  const pos = position(state, total);
  return pos > 0 && pos >= state.furthest;
}

export function reducer(state: QuizState, action: Action): QuizState {
  switch (action.type) {
    case 'start':
      return { ...initialState, step: 'about', recipientName: action.name.trim() };
    case 'about':
      return { ...state, step: 'questions', about: action.about };
    case 'answer': {
      const answers = { ...state.answers, [action.questionId]: action.optionId };
      const isLast = state.index >= action.total - 1;
      const next = isLast ? action.total : state.index + 1;
      return {
        ...state,
        furthest: Math.max(state.furthest, next),
        answers,
        lastAnsweredId: action.questionId,
        step: isLast ? 'results' : 'questions',
        index: isLast ? state.index : state.index + 1,
      };
    }
    case 'previous':
      if (!canGoBack(state, action.total)) return state;
      if (state.step === 'results') return { ...state, step: 'questions', index: action.total - 1 };
      return { ...state, index: state.index - 1 };
    case 'restart':
      return initialState;
  }
}

/** All quiz navigation state. Identical for the live and static versions. */
export function useQuiz(questions: Question[]) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const total = questions.length;

  return {
    ...state,
    total,
    canGoBack: canGoBack(state, total),
    currentQuestion: questions[state.index],
    start: useCallback((name: string) => dispatch({ type: 'start', name }), []),
    setAbout: useCallback((about: AboutRecipient) => dispatch({ type: 'about', about }), []),
    answer: useCallback(
      (questionId: string, optionId: string) => dispatch({ type: 'answer', questionId, optionId, total }),
      [total],
    ),
    previous: useCallback(() => dispatch({ type: 'previous', total }), [total]),
    restart: useCallback(() => dispatch({ type: 'restart' }), []),
  };
}
