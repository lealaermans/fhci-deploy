/**
 * The study access code, kept for this browser tab only (sessionStorage):
 * closing the tab means entering it again. Never written to the study log.
 */
const KEY = 'gift-finder-access-code';
export const ACCESS_DENIED_EVENT = 'gift-finder-access-denied';

export const accessCode = {
  get(): string | null {
    try {
      return sessionStorage.getItem(KEY);
    } catch {
      return null;
    }
  },
  set(code: string) {
    try {
      sessionStorage.setItem(KEY, code);
    } catch {
      /* storage unavailable: the code then only lasts until a reload */
    }
  },
  clear() {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  },
};

/**
 * A link like /live?code=XYZ fills in the code automatically. The code is then
 * removed from the address bar so it doesn't stay visible on screen.
 */
export function takeCodeFromUrl(): string | null {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  if (!code) return null;
  url.searchParams.delete('code');
  // Keep flags like ?research short (URLSearchParams would write ?research=).
  const search = url.search.replace(/=(?=&|$)/g, '');
  window.history.replaceState(null, '', url.pathname + search + url.hash);
  return code.trim();
}
