import { describe, expect, it } from 'vitest';
import { handleApi } from './http';

const about = { ageGroupId: '25-39', budgetMax: 50, hobbyIds: [] };
const env = { CLAUDE_MOCK: '1', STUDY_ACCESS_CODE: 'cadeau-2027' };

describe('study access code', () => {
  it('accepts the right code and refuses a wrong or missing one', async () => {
    expect((await handleApi('access', 'POST', {}, env, 'cadeau-2027')).status).toBe(200);
    expect((await handleApi('access', 'POST', {}, env, ' cadeau-2027 ')).status).toBe(200);
    expect((await handleApi('access', 'POST', {}, env, 'fout')).body).toEqual({ ok: false });
    expect((await handleApi('access', 'POST', {}, env, null)).status).toBe(401);
  });

  it('blocks the Claude endpoints without the code, before any call is made', async () => {
    const res = await handleApi('session/start', 'POST', { about }, env, 'fout');
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ accessDenied: true });
    expect((await handleApi('session/step', 'POST', { token: 'x', choice: 0 }, env)).status).toBe(401);
    expect((await handleApi('session/start', 'POST', { about }, env, 'cadeau-2027')).status).toBe(200);
  });

  it('is off locally without a code, but refuses to run on Vercel without one', async () => {
    expect((await handleApi('access', 'POST', {}, { CLAUDE_MOCK: '1' })).status).toBe(200);
    expect((await handleApi('session/start', 'POST', { about }, { CLAUDE_MOCK: '1', VERCEL: '1' })).status).toBe(500);
  });
});
