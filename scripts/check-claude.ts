/**
 * One real call to Claude with your key (costs about €0.002), to check that the key,
 * the model id and the structured output work before you test in the browser.
 *
 *   npm run claude:check
 *
 * Reads ANTHROPIC_API_KEY from .env.local. Sends no personal data: a fixed test profile.
 */
import { handleApi } from '../server/http';
import type { SessionResponse } from '../shared/apiTypes';

const env: Record<string, string | undefined> = { ...process.env, CLAUDE_MOCK: '' };
if (!env.ANTHROPIC_API_KEY) {
  console.error('ANTHROPIC_API_KEY ontbreekt. Zet hem in .env.local (zie .env.example).');
  process.exit(1);
}

const t0 = Date.now();
const res = await handleApi('session/start', 'POST', { about: { ageGroupId: '25-39', budgetMax: 50, hobbyIds: ['baking', 'reading'] }, mode: 'live' }, env);
if (res.status !== 200) {
  console.error('Fout:', res.status, res.body);
  process.exit(1);
}
const body = res.body as SessionResponse;
const { log } = body;
if (log.fallback) {
  console.error(`Claude werd NIET gebruikt (terugval). Reden: ${log.fallbackReason}`);
  process.exit(1);
}
console.log(`OK in ${Date.now() - t0} ms met ${log.model} (prompt ${log.promptVersion})`);
console.log(`Tokens: ${log.usage?.input_tokens} in / ${log.usage?.output_tokens} uit`);
console.log(`Eerste vraag: ${body.question?.prompt}  →  ${body.question?.options.map((o) => `${o.emoji} ${o.label}`).join('  |  ')}`);
console.log('Top 3:');
for (const r of body.ranking.slice(0, 3)) {
  const gift = body.gifts?.find((g) => g.id === r.giftId);
  console.log(`  ${r.weight}  ${gift?.name}  —  ${r.explanation ?? ''}`);
}
