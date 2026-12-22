import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Screen } from '../../components/Screen';
import { copy } from '../../content/copy';
import { ACCESS_DENIED_EVENT, accessCode, takeCodeFromUrl } from '../../services/accessCode';
import { checkAccessCode } from '../../services/claudeApi';

type Status = 'checking' | 'locked' | 'open' | 'error';

/**
 * Shown before anything else: the visitor must enter the study access code.
 * The real check happens on the server for every Claude call; this screen only
 * keeps visitors without a code out of the app.
 */
export function AccessGate({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('checking');
  const [code, setCode] = useState('');
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  const tryCode = async (candidate: string, silent = false) => {
    setBusy(true);
    try {
      const ok = await checkAccessCode(candidate);
      if (ok) {
        accessCode.set(candidate);
        setStatus('open');
      } else {
        accessCode.clear();
        setWrong(!silent);
        setStatus('locked');
      }
    } catch {
      setStatus('error');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    // Only once (React StrictMode runs effects twice in development).
    if (!started.current) {
      started.current = true;
      const fromUrl = takeCodeFromUrl();
      // An empty code still asks the server: locally without STUDY_ACCESS_CODE the gate opens by itself.
      void tryCode(fromUrl ?? accessCode.get() ?? '', !fromUrl);
    }

    // The server refused a code during the session (e.g. changed after the study): lock again.
    const lock = () => {
      accessCode.clear();
      setWrong(false);
      setStatus('locked');
    };
    window.addEventListener(ACCESS_DENIED_EVENT, lock);
    return () => window.removeEventListener(ACCESS_DENIED_EVENT, lock);
  }, []);

  if (status === 'open') return <>{children}</>;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (code.trim() && !busy) void tryCode(code.trim());
  };

  return (
    <Screen className="screen--access">
      <div className="intro">
        <div className="intro__hero">
          <h1>{copy.access.title}</h1>
          <p className="intro__lead">{copy.access.lead}</p>
        </div>
        {status === 'checking' ? (
          <p className="status" aria-live="polite">{copy.access.checking}</p>
        ) : (
          <form onSubmit={submit} className="intro__form">
            <label htmlFor="access-code">{copy.access.label}</label>
            <input
              id="access-code"
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setWrong(false);
              }}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              maxLength={100}
              aria-invalid={wrong}
              aria-describedby={wrong || status === 'error' ? 'access-error' : undefined}
            />
            {(wrong || status === 'error') && (
              <p id="access-error" className="about__missing" role="alert">
                {status === 'error' ? copy.access.error : copy.access.wrong}
              </p>
            )}
            <button type="submit" className="btn btn--primary" disabled={busy || !code.trim()}>
              {busy ? copy.access.checking : copy.access.submit}
            </button>
          </form>
        )}
      </div>
    </Screen>
  );
}
