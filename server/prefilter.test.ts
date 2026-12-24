import { describe, expect, it } from 'vitest';
import type { AboutRecipient, Gift } from '../src/types';
import { asLine, hobbyScore, interestsText, LINE_FORMAT } from './prefilter';
import { isBroadQuestion, leadersFor, SYSTEM_START, systemStep } from './prompts';
import { leaders } from './session';

const gift = (id: string, productLabelWeights: Record<string, number>): Gift =>
  ({ id, name: id, price: 20, description: 'Omschrijving', categories: {}, productLabelWeights }) as unknown as Gift;
const about = (hobbyIds: string[]): AboutRecipient => ({ ageGroupId: '25-39', budgetMax: 30, hobbyIds }) as AboutRecipient;

describe('combination bonus', () => {
  const puzzle = gift('puzzle', { Puzzelen: 1 });
  const dogPuzzle = gift('dog-puzzle', { Puzzelen: 0.5, Honden: 0.5 });

  it('gives a gift that touches two chosen hobbies extra points', () => {
    const both = about(['puzzles', 'animals']);
    expect(hobbyScore(dogPuzzle, both)).toBeGreaterThan(hobbyScore(puzzle, both));
  });
  it('gives no bonus with only one of those hobbies', () => {
    expect(hobbyScore(dogPuzzle, about(['puzzles']))).toBeLessThan(hobbyScore(puzzle, about(['puzzles'])));
  });
  it('gives no bonus for two interests of the same hobby when only that hobby is chosen', () => {
    const cooking = gift('cook', { Koken: 0.5, Bakken: 0.5 });
    expect(hobbyScore(cooking, about(['baking']))).toBe(hobbyScore(gift('k', { Koken: 1 }), about(['baking'])));
  });
  it('keeps the bonus small: extra points, not a guaranteed place', () => {
    const both = about(['puzzles', 'animals']);
    expect(hobbyScore(dogPuzzle, both)).toBeLessThanOrEqual(1.25 * hobbyScore(puzzle, both));
  });
});

describe('what the model sees', () => {
  it('shows the interests as percentages in each gift line', () => {
    expect(interestsText(gift('x', { Honden: 0.4, Puzzelen: 0.6 }))).toBe('Puzzelen 60%, Honden 40%');
    expect(asLine(gift('x', { Puzzelen: 1 }))).toContain('| Puzzelen 100% |');
    expect(SYSTEM_START).toContain(LINE_FORMAT);
  });
  it('asks broad questions first and sorts the leaders after that', () => {
    expect(isBroadQuestion(1)).toBe(true);
    expect(isBroadQuestion(4)).toBe(true);
    expect(isBroadQuestion(5)).toBe(false);
    expect(systemStep('', false, 3)).toContain('RUIME vraag');
    expect(systemStep('', false, 6)).toContain('de top 10');
    expect(systemStep('', false, 9)).toContain('de top 5');
    expect(systemStep('', true, 11)).not.toContain('next_question');
  });
  it('narrows the focus: all 40, then the top 10, then the top 5', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(leadersFor)).toEqual([0, 0, 0, 0, 10, 10, 10, 10, 5, 5]);
  });
  it('computes the leaders in code, highest weight first', () => {
    expect(leaders({ a: 40, b: 60, c: 50, d: 60 }, 3)).toEqual(['b', 'd', 'c']);
  });
});
