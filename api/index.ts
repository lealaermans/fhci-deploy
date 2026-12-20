import { ACCESS_HEADER } from '../shared/apiTypes.js';
import { handleApi, routeFromUrl } from '../server/http.js';

/**
 * The only Vercel function. vercel.json rewrites /api/<path> to /api?path=<path>.
 * The Claude API key is read from ANTHROPIC_API_KEY, the study access code from STUDY_ACCESS_CODE.
 */
export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    let body: unknown = null;
    if (request.method === 'POST') {
      const text = await request.text();
      if (text.length > 300_000) return Response.json({ error: 'Te groot verzoek' }, { status: 413 });
      try {
        body = text ? JSON.parse(text) : null;
      } catch {
        return Response.json({ error: 'Ongeldige JSON' }, { status: 400 });
      }
    }
    const { status, body: out } = await handleApi(routeFromUrl(url), request.method, body, process.env, request.headers.get(ACCESS_HEADER));
    return Response.json(out, { status, headers: { 'cache-control': 'no-store' } });
  },
};
