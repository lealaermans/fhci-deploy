import { describe, expect, it } from 'vitest';
import { STUDY_ORDER, normalizeParticipant, parseVersion, roundOf } from './studyConfig';

describe('normalizeParticipant', () => {
  it.each([
    ['P07', 'P07'], ['p7', 'P07'], ['7', 'P07'], ['07', 'P07'], [' P 7 ', 'P07'],
    ['P00', 'P00'], ['0', 'P00'], ['40', 'P40'], ['p40', 'P40'], ['P1', 'P01'],
  ])('%s → %s', (input, expected) => expect(normalizeParticipant(input)).toBe(expected));

  it.each(['', 'P', '41', 'P41', '100', 'P007', 'X07', '7a', '-1', 'P-1'])('rejects "%s"', (input) =>
    expect(normalizeParticipant(input)).toBeNull());
});

describe('parseVersion', () => {
  it('accepts 1–4', () => expect(['1', '2', ' 3 ', '4'].map(parseVersion)).toEqual([1, 2, 3, 4]));
  it.each(['', '0', '5', '12', 'a', '1.0'])('rejects "%s"', (input) => expect(parseVersion(input)).toBeNull());
});

describe('STUDY_ORDER', () => {
  it('matches the study design table', () => {
    expect([1, 2, 3, 4].map((v) => [roundOf(v as 1, 1).code, roundOf(v as 1, 2).code])).toEqual([
      ['L1', 'S2'], ['L2', 'S1'], ['S1', 'L2'], ['S2', 'L1'],
    ]);
  });

  it('code = L/S of the mode + the person, and each version uses both modes and both persons', () => {
    for (const rounds of Object.values(STUDY_ORDER)) {
      for (const r of rounds) expect(r.code).toBe(`${r.mode === 'live' ? 'L' : 'S'}${r.person}`);
      expect(new Set(rounds.map((r) => r.mode)).size).toBe(2);
      expect(new Set(rounds.map((r) => r.person)).size).toBe(2);
    }
  });
});
