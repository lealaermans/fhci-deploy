/// <reference types="vitest" />
import type { IncomingMessage } from 'node:http';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Serves /api/* during `npm run dev` with the same code as the Vercel function,
 * so the Claude API key stays on the (dev) server and never reaches the browser.
 * Reads ANTHROPIC_API_KEY etc. from .env.local (not committed).
 */
function claudeApiDev(mode: string): Plugin {
  return {
    name: 'claude-api-dev',
    configureServer(server) {
      const env = { ...process.env, ...loadEnv(mode, process.cwd(), '') };
      server.middlewares.use('/api', async (req, res) => {
        try {
          const { handleApi, routeFromUrl } = (await server.ssrLoadModule('/server/http.ts')) as typeof import('./server/http');
          const url = new URL(req.originalUrl ?? req.url ?? '/', 'http://localhost');
          const body = req.method === 'POST' ? JSON.parse((await readBody(req)) || 'null') : null;
          const code = req.headers['x-study-code'];
          const out = await handleApi(routeFromUrl(url), req.method ?? 'GET', body, env, Array.isArray(code) ? code[0] : code);
          res.statusCode = out.status;
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify(out.body));
        } catch (e) {
          res.statusCode = 500;
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify({ error: e instanceof Error ? e.message : 'Serverfout' }));
        }
      });
    },
  };
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => (data += chunk));
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), claudeApiDev(mode)],
  test: {
    environment: 'node',
  },
}));
