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
import { GiftLoader } from './GiftLoader';
import { StepPrefetcher } from './stepPrefetcher';

type Step = 'intro' | 'about' | 'quiz';

interface Props {
  mode: QuizMode;
  /** Study flow: recipient's name from the start screen (shown read-only on the intro). */
  presetName?: string;
  /** Study flow: replaces "Opnieuw beginnen" on the results screen with "Ik heb de aanbevelingen gelezen". */
  onFinished?: () => void;
  /** Label of the results button when onFinished is set (default: "Ik heb de aanbevelingen gelezen"). */
  finishLabel?: string;
  /**
   * Study flow, after the round: only show the saved results again (no "Vorige",
   * so the recommendations can no longer change). Needs persistKey.
   */
  reviewOnly?: boolean;
  /**
   * Study flow: sessionStorage key to keep this round's progress, so a reload
   * returns to the same screen. Holds no name and no AI log, only what is
   * needed to show the same screen again; the study flow removes it when the round is done.
   */
  persistKey?: string;
}

/** What is kept for a reload (the name comes from presetName, never stored here). */
interface SavedRound {
  step: Step;
  about: AboutRecipient | null;
  current: SessionResponse | null;
  previous: SessionResponse | null;
  gifts: Gift[];
}

function loadRound(key: string | undefined): SavedRound | null {
  if (!key) return null;
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? 'null') as SavedRound | null;
  } catch {
    return null;
  }
}

/** The AI log (prompts, model output) is not needed to show a screen again: leave it out. */
const withoutLog = (res: SessionResponse | null) => (res ? { ...res, log: undefined as unknown as SessionResponse['log'] } : null);

/**
 * Same screens as the rule-based QuizFlow, but the questions, weights and
 * explanations come from Claude Haiku via our backend. /live and /static make
 * exactly the same API calls; only the LivePanel differs.
 *
 * While a question is on screen, both possible next steps are computed in advance
 * (StepPrefetcher), so the participant rarely waits after answering. Both versions
 * do this, so waiting times stay comparable between conditions.
 *
 * The recipient's name stays in this component (React state) and is never sent.
 */
export function ClaudeQuizFlow({ mode, presetName, onFinished, finishLabel, reviewOnly = false, persistKey }: Props) {
  const [saved] = useState(() => loadRound(persistKey));
  const [step, setStep] = useState<Step>(saved?.step ?? 'intro');
  const [name, setName] = useState(presetName ?? '');
  const [about, setAbout] = useState<AboutRecipient | null>(saved?.about ?? null);
  const [gifts, setGifts] = useState<Map<string, Gift>>(() => new Map((saved?.gifts ?? []).map((g) => [g.id, g])));
  const [current, setCurrent] = useState<SessionResponse | null>(saved?.current ?? null);
  /** Response before the last answer: for arrows/"new" in the live panel and for "Previous" (one step). */
  const [previous, setPrevious] = useState<SessionResponse | null>(saved?.previous ?? null);
  const [busy, setBusy] = useState<null | { optionId?: string }>(null);
  const [error, setError] = useState<null | { retry: () => void }>(null);
  /** First call to Claude: the loading gift is shown, and briefly finished ("done") before question 1. */
  const [loader, setLoader] = useState<null | 'running' | 'done'>(
    saved?.step === 'about' && saved.about && !saved.current ? 'running' : null, // reloaded during the first call: resumed below
  );
  const [showResultsOf, setShowResultsOf] = useState<SessionResponse | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true; // also after React StrictMode's test unmount
    return () => { mounted.current = false; };
  }, []);

  const recipientName = name || copy.intro.fallbackName;

  // Keep this round's progress for a reload (study flow only).
  useEffect(() => {
    if (!persistKey) return;
    const round: SavedRound = { step, about, current: withoutLog(current), previous: withoutLog(previous), gifts: [...gifts.values()] };
    try {
      sessionStorage.setItem(persistKey, JSON.stringify(round));
    } catch {
      /* storage full or unavailable: only reload support is lost */
    }
  }, [persistKey, step, about, current, previous, gifts]);

  const logResponse = (res: SessionResponse) => {
    studyLog.log(mode, 'ai', { ...res.log, callId: 'start' });
  };

  // One prefetcher per session screen. Every finished call is logged once, used or not.
  const prefetcherRef = useRef<StepPrefetcher | null>(null);
  prefetcherRef.current ??= new StepPrefetcher({
    fetchStep: (token, choice) => claudeApi.step({ token, choice }),
    onSettled: ({ callId, choice, prefetch, startedAt, settledAt, response, error }) => {
      const call = { callId, branch: choice, prefetch, clientMs: settledAt - startedAt };
      if (response) studyLog.log(mode, 'ai', { ...response.log, ...call });
      else studyLog.log(mode, 'ai_error', { ...call, message: error instanceof Error ? error.message : String(error) });
    },
  });
  const prefetcher = prefetcherRef.current;

  // As soon as a question is on screen: start computing both answers.
  const shownAt = useRef(0);
  useEffect(() => {
    if (!current?.question) return;
    shownAt.current = Date.now();
    prefetcher.prefetch(current.token);
  }, [current, prefetcher]);

  const start = async (aboutInput: AboutRecipient) => {
    setLoader('running');
    setError(null);
    try {
      const res = await claudeApi.start({ about: aboutInput, mode });
      if (!mounted.current) return;
      logResponse(res);
      // Let the gift finish coloring in and do its little plop before question 1 appears.
      setLoader('done');
      await new Promise((r) => setTimeout(r, config.loaderFinishMs));
      if (!mounted.current) return;
      setGifts(new Map((res.gifts ?? []).map((g) => [g.id, g])));
      setCurrent(res);
      setPrevious(null);
      setStep('quiz');
    } catch (e) {
      studyLog.log(mode, 'ai_error', { step: 'start', message: e instanceof Error ? e.message : String(e) });
      setError({ retry: () => void start(aboutInput) });
    } finally {
      if (mounted.current) setLoader(null);
    }
  };

  const resumed = useRef(false);
  useEffect(() => {
    if (resumed.current) return;
    resumed.current = true;
    if (saved?.step === 'about' && saved.about && !saved.current) void start(saved.about);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const answer = async (from: SessionResponse, choice: 0 | 1, isRetry = false) => {
    const question = from.question!;
    const clickedAt = Date.now();
    setBusy({ optionId: question.options[choice].id });
    setError(null);
    // The prefetched call for this answer (finished or still running), or a new call.
    const taken = prefetcher.take(from.token, choice);
    studyLog.log(mode, 'answer', {
      questionId: question.id,
      prompt: question.prompt,
      optionLabel: question.options[choice].label,
      index: from.answered,
      thinkMs: clickedAt - shownAt.current,
      readyAtClick: taken.ready,
      callId: taken.callId,
      otherCallId: taken.otherCallId,
      ...(isRetry ? { retry: true } : {}),
    });
    // Let the choice be visible for a moment, as in the rule-based version.
    const minDelay = new Promise((r) => setTimeout(r, config.advanceDelayMs));
    try {
      const [res] = await Promise.all([taken.promise, minDelay]);
      if (!mounted.current) return;
      // What the participant actually waited, from click to the next screen.
      studyLog.log(mode, 'shown', { afterIndex: from.answered, next: res.question ? 'question' : 'results', waitMs: Date.now() - clickedAt, callId: taken.callId });
      setPrevious(from);
      setCurrent(res);
      if (!res.question) setShowResultsOf(res);
    } catch {
      // Already logged as ai_error by the prefetcher.
      setError({ retry: () => void answer(from, choice, true) });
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
    prefetcher.clear();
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
        presetName={presetName}
        onStart={(n) => {
          studyLog.log(mode, 'start', { hasName: n.trim().length > 0, recommender: 'claude' });
          setName(n.trim());
          setStep('about');
        }}
      />
    );
  }

  if (step === 'about') {
    if (error) return <StatusScreen error={error} />;
    if (loader) return <LoadingScreen done={loader === 'done'} recipientName={recipientName} />;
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

  if (!current || !view || !about) return error ? <StatusScreen error={error} /> : <LoadingScreen done={false} recipientName={recipientName} />;

  if (!current.question) {
    return (
      <ResultsScreen
        recipientName={recipientName}
        top={view.top}
        profile={view.profile}
        canGoBack={previous !== null}
        onBack={goBack}
        onRestart={onFinished ?? restart}
        restartLabel={onFinished ? finishLabel ?? copy.study.readRecommendations : undefined}
        showBack={!reviewOnly}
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

function StatusScreen({ error }: { error: { retry: () => void } }) {
  return (
    <Screen>
      <div className="status claude-status" role="alert">
        <p className="status--error">{copy.claude.error}</p>
        <button type="button" className="btn btn--primary" onClick={error.retry}>{copy.claude.retry}</button>
      </div>
    </Screen>
  );
}

function LoadingScreen({ done, recipientName }: { done: boolean; recipientName: string }) {
  const text = copy.claude.loading;
  return (
    <Screen className="screen--loading">
      <GiftLoader
        done={done}
        label={text.label}
        messages={text.messages.map((m) => fillName(m, recipientName))}
        lateMessage={text.late}
      />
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
