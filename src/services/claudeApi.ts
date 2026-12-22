import { ACCESS_HEADER, type AccessResponse, type ApiError, type SessionResponse, type StartRequest, type StepRequest } from '../../shared/apiTypes';
import { ACCESS_DENIED_EVENT, accessCode } from './accessCode';

/**
 * Talks to OUR backend (/api, a Vercel function or the Vite dev server).
 * The browser never talks to Anthropic directly and never sees the API key.
 * The recipient's name is never sent: it only lives in this browser tab.
 */
async function post<T>(path: string, body: unknown, code = accessCode.get() ?? ''): Promise<{ status: number; data: T | ApiError }> {
  const response = await fetch(`/api/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', [ACCESS_HEADER]: code },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({ error: `HTTP ${response.status}` }))) as T | ApiError;
  return { status: response.status, data };
}

async function call<T>(path: string, body: unknown): Promise<T> {
  const { status, data } = await post<T>(path, body);
  if (status === 401 && (data as ApiError).accessDenied) window.dispatchEvent(new Event(ACCESS_DENIED_EVENT));
  if (status !== 200) throw new Error((data as ApiError).error ?? `HTTP ${status}`);
  return data as T;
}

/** true = code accepted. Throws when the server can't be reached or isn't configured. */
export async function checkAccessCode(code: string): Promise<boolean> {
  const { status, data } = await post<AccessResponse>('access', {}, code);
  if (status === 200 || status === 401) return (data as AccessResponse).ok === true;
  throw new Error((data as ApiError).error ?? `HTTP ${status}`);
}

export const claudeApi = {
  start: (req: StartRequest) => call<SessionResponse>('session/start', req),
  step: (req: StepRequest) => call<SessionResponse>('session/step', req),
};

/** Fill in the recipient's name locally in texts written by the model. */
export function fillName(text: string, name: string): string {
  return text.split('{name}').join(name);
}
