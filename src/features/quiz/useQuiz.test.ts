import { describe, expect, it } from 'vitest';
import { canGoBack, reducer, type QuizState } from './useQuiz';

const total = 3;
const start = (): QuizState =>
  reducer(
    reducer({ step: 'intro', recipientName: '', about: null, index: 0, answers: {}, lastAnsweredId: null, furthest: 0 }, { type: 'start', name: 'Emma' }),
    { type: 'about', about: { ageGroupId: '6-9', budgetMax: null, hobbyIds: [] } },
  );
const answer = (s: QuizState, id: string) => reducer(s, { type: 'answer', questionId: id, optionId: 'x', total });
const back = (s: QuizState) => reducer(s, { type: 'previous', total });

describe('going back is limited to one question', () => {
  it('cannot go back from the first question', () => {
    const s = start();
    expect(canGoBack(s, total)).toBe(false);
    expect(back(s)).toEqual(s);
  });

  it('allows one step back, but not a second one', () => {
    let s = answer(answer(start(), 'q0'), 'q1'); // now on question index 2
    expect(canGoBack(s, total)).toBe(true);
    s = back(s);
    expect(s.index).toBe(1);
    expect(canGoBack(s, total)).toBe(false);
    expect(back(s).index).toBe(1);
  });

  it('allows going back again after answering the revisited question', () => {
    let s = back(answer(answer(start(), 'q0'), 'q1'));
    s = answer(s, 'q1');
    expect(s.index).toBe(2);
    expect(canGoBack(s, total)).toBe(true);
  });

  it('from the results only goes back to the last question, once', () => {
    let s = answer(answer(answer(start(), 'q0'), 'q1'), 'q2');
    expect(s.step).toBe('results');
    s = back(s);
    expect(s.step).toBe('questions');
    expect(s.index).toBe(2);
    expect(canGoBack(s, total)).toBe(false);
  });
});

describe('about step', () => {
  it('comes between the intro and the first question, and cannot be gone back to', () => {
    let s = reducer({ step: 'intro', recipientName: '', about: null, index: 0, answers: {}, lastAnsweredId: null, furthest: 0 }, { type: 'start', name: 'Emma' });
    expect(s.step).toBe('about');
    expect(canGoBack(s, total)).toBe(false);
    s = reducer(s, { type: 'about', about: { ageGroupId: '6-9', budgetMax: 25, hobbyIds: ['reading'] } });
    expect(s.step).toBe('questions');
    expect(s.index).toBe(0);
    expect(s.about?.hobbyIds).toEqual(['reading']);
  });
});
