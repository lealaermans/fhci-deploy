import { useEffect, useMemo, useRef, useState } from 'react';
import { BackButton } from '../../components/BackButton';
import { ProgressBar } from '../../components/ProgressBar';
import { BottomBar, Screen } from '../../components/Screen';
import { config } from '../../config';
import { copy } from '../../content/copy';
import { withMovement } from '../../engine';
import { claudeApi, fillName } from '../../services/claudeApi';
import { studyLog } from '../../services/studyLog';
import type { AboutRecipient, Gift, ProductLabelWeights, QuizMode, ScoredGift } from '../../types';
import type { SessionResponse } from '../../../shared/apiTypes';
import { AboutScreen } from '../about/AboutScreen';
import { IntroScreen } from '../intro/IntroScreen';
import { ThisOrThat } from '../quiz/ThisOrThat';
import { LivePanel } from '../recommendations/LivePanel';
import { chartShares } from '../recommendations/useRecommendations';
import { ResultsScreen } from '../results/ResultsScreen';

type Step = 'intro' | 'about' | 'quiz';

/**
 * Same screens as the rule-based QuizFlow, but the questions, weights and
 * explanations come from Claude Haiku via our backend. /live and /static make
 * exactly the same API calls; only the LivePanel differs.
 *
 * The recipient's name stays in this component (React state) and is never sent.
 */
export function ClaudeQuizFlow({ mode }: { mode: QuizMode }) {
  const [step, setStep] = useState<Step>('intro');
  const [name, setName] = useState('');
  const [about, setAbout] = useState<AboutRecipient | null>(null);
  const [gifts, setGifts] = useState<Map<string, Gift>>(new Map());
  const [current, setCurrent] = useState<SessionResponse | null>(null);
  /** Response before the last answer: for arrows/"new" in the live panel and for "Previous" (one step). */
  const [previous, setPrevious] = useState<SessionResponse | null>(null);
  const [busy, setBusy] = useState<null | { optionId?: string }>(null);
  const [error, setError] = useState<null | { retry: () => void }>(null);
  const [showResultsOf, setShowResultsOf] = useState<SessionResponse | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true; // also after React StrictMode's test unmount
    return () => { mounted.current = false; };
  }, []);

  const recipientName = name || copy.intro.fallbackName;

  const logResponse = (res: SessionResponse) => {
    studyLog.log(mode, 'ai', { ...res.log });
  };

  const start = async (aboutInput: AboutRecipient) => {
    setBusy({});
    setError(null);
    try {
      const res = await claudeApi.start({ about: aboutInput, mode });
      if (!mounted.current) return;
      logResponse(res);
      setGifts(new Map((res.gifts ?? []).map((g) => [g.id, g])));
      setCurrent(res);
      setPrevious(null);
      setStep('quiz');
    } catch (e) {
      studyLog.log(mode, 'ai_error', { step: 'start', message: e instanceof Error ? e.message : String(e) });
      setError({ retry: () => void start(aboutInput) });
    } finally {
      if (mounted.current) setBusy(null);
    }
  };

  const answer = async (from: SessionResponse, choice: 0 | 1) => {
    const question = from.question!;
    setBusy({ optionId: question.options[choice].id });
    setError(null);
    studyLog.log(mode, 'answer', { questionId: question.id, prompt: question.prompt, optionLabel: question.options[choice].label, index: from.answered });
    // Let the choice be visible for a moment, as in the rule-based version.
    const minDelay = new Promise((r) => setTimeout(r, config.advanceDelayMs));
    try {
      const [res] = await Promise.all([claudeApi.step({ token: from.token, choice }), minDelay]);
      if (!mounted.current) return;
      logResponse(res);
      setPrevious(from);
      setCurrent(res);
      if (!res.question) setShowResultsOf(res);
    } catch (e) {
      studyLog.log(mode, 'ai_error', { step: `step${from.answered + 1}`, message: e instanceof Error ? e.message : String(e) });
      setError({ retry: () => void answer(from, choice) });
    } finally {
      if (mounted.current) setBusy(null);
    }
  };

  const goBack = () => {
    if (!previous) return;
    studyLog.log(mode, 'previous', { fromIndex: current?.answered });
    setCurrent(previous);
    setPrevious(null);
    setShowResultsOf(null);
  };

  const restart = () => {
    studyLog.log(mode, 'restart');
    setStep('intro');
    setName('');
    setAbout(null);
    setCurrent(null);
    setPrevious(null);
    setShowResultsOf(null);
    setGifts(new Map());
  };

  // Ranking → the same RankedGift shape the existing components use.
  const view = useMemo(() => {
    if (!current) return null;
    const toScored = (res: SessionResponse): ScoredGift[] =>
      res.ranking.flatMap((r) => {
        const gift = gifts.get(r.giftId);
        if (!gift) return [];
        return [{
          gift,
          score: r.weight / 100,
          matchPercent: r.weight,
          reasons: r.reasons.slice(0, config.maxReasons),
          explanation: r.explanation ? fillName(r.explanation, recipientName) : undefined,
        }];
      });
    const now = toScored(current);
    const before = previous ? toScored(previous) : now;
    return {
      top: withMovement(now, before, config.topN),
      profile: profileFrom(now),
    };
  }, [current, previous, gifts, recipientName]);

  useEffect(() => {
    if (showResultsOf && view) studyLog.log(mode, 'results', { top: view.top.map((t) => t.gift.id), sessionId: showResultsOf.sessionId });
  }, [showResultsOf]); // eslint-disable-line react-hooks/exhaustive-deps

  if (step === 'intro') {
    return (
      <IntroScreen
        mode={mode}
        onStart={(n) => {
          studyLog.log(mode, 'start', { hasName: n.trim().length > 0, recommender: 'claude' });
          setName(n.trim());
          setStep('about');
        }}
      />
    );
  }

  if (step === 'about') {
    if (busy || error) return <StatusScreen error={error} />;
    return (
      <AboutScreen
        recipientName={recipientName}
        onDone={(a) => {
          studyLog.log(mode, 'about', { ...a });
          setAbout(a);
          void start(a);
        }}
      />
    );
  }

  if (!current || !view || !about) return <StatusScreen error={error} />;

  if (!current.question) {
    return (
      <ResultsScreen
        recipientName={recipientName}
        top={view.top}
        profile={view.profile}
        canGoBack={previous !== null}
        onBack={goBack}
        onRestart={restart}
      />
    );
  }

  const question = current.question;
  return (
    <Screen className={`screen--quiz screen--${mode}`}>
      <header className="screen__progress">
        <ProgressBar current={current.answered + 1} total={current.total} />
      </header>

      {mode === 'live' && (
        <LivePanel
          top={view.top}
          profile={view.profile}
          updateKey={current.token.slice(-16)}
          hasPreferences
          updating={busy !== null}
        />
      )}

      <ThisOrThat
        question={question}
        recipientName={recipientName}
        selectedOptionId={busy?.optionId}
        busy={busy !== null}
        onAnswer={(optionId) => {
          if (busy) return;
          const choice = question.options.findIndex((o) => o.id === optionId);
          if (choice === 0 || choice === 1) void answer(current, choice);
        }}
        onFlip={(optionId) => studyLog.log(mode, 'info_flip', { questionId: question.id, optionId })}
      />

      <BottomBar>
        <BackButton
          label={copy.quiz.previous}
          disabled={previous === null || busy !== null}
          disabledHint={copy.quiz.previousLimit}
          onClick={goBack}
        />
        {error ? (
          <button type="button" className="btn btn--primary" onClick={error.retry}>{copy.claude.retry}</button>
        ) : (
          <span className="bottom-bar__hint" aria-live="polite">{busy ? copy.claude.thinking : copy.quiz.tapHint}</span>
        )}
      </BottomBar>
    </Screen>
  );
}

function StatusScreen({ error }: { error: null | { retry: () => void } }) {
  return (
    <Screen>
      <div className="status claude-status" aria-live="polite">
        {error ? (
          <>
            <p className="status--error">{copy.claude.error}</p>
            <button type="button" className="btn btn--primary" onClick={error.retry}>{copy.claude.retry}</button>
          </>
        ) : (
          <>
            <span className="claude-spinner" aria-hidden />
            <p>{copy.claude.starting}</p>
          </>
        )}
      </div>
    </Screen>
  );
}

/** Donut: product labels of the 8 strongest candidates, weighted by their weight. */
function profileFrom(scored: ScoredGift[]): ProductLabelWeights {
  const sum: ProductLabelWeights = {};
  for (const s of scored.slice(0, 8)) {
    for (const [label, w] of Object.entries(s.gift.productLabelWeights ?? {})) sum[label] = (sum[label] ?? 0) + w * s.score;
  }
  return chartShares(sum);
}
