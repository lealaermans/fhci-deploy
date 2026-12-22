import { useEffect, useRef, useState } from 'react';
import { BackButton } from '../../components/BackButton';
import { ProgressBar } from '../../components/ProgressBar';
import { BottomBar, Screen } from '../../components/Screen';
import { config } from '../../config';
import { copy } from '../../content/copy';
import { questions } from '../../data/questions';
import { useGifts } from '../../hooks/useGifts';
import { studyLog } from '../../services/studyLog';
import type { Gift, QuizMode } from '../../types';
import { AboutScreen } from '../about/AboutScreen';
import { ClaudeQuizFlow } from '../claude/ClaudeQuizFlow';
import { IntroScreen } from '../intro/IntroScreen';
import { LivePanel } from '../recommendations/LivePanel';
import { useRecommendations } from '../recommendations/useRecommendations';
import { ResultsScreen } from '../results/ResultsScreen';
import { ThisOrThat } from './ThisOrThat';
import { useQuiz } from './useQuiz';

/**
 * The whole app flow (intro → about → questions → results), shared by both versions.
 * The ONLY difference between /live and /static is the LivePanel
 * (donut + top 3) above the questions, so the two study conditions stay comparable.
 */
export function QuizFlow({ mode }: { mode: QuizMode }) {
  // Default: Claude Haiku via our backend. VITE_RECOMMENDER=local brings back the rule-based engine.
  return import.meta.env.VITE_RECOMMENDER === 'local' ? <LocalQuizFlow mode={mode} /> : <ClaudeQuizFlow mode={mode} />;
}

function LocalQuizFlow({ mode }: { mode: QuizMode }) {
  const giftsState = useGifts();

  if (giftsState.status === 'loading') return <Screen><p className="status">{copy.status.loading}</p></Screen>;
  if (giftsState.status === 'error') return <Screen><p className="status status--error">{copy.status.error}</p></Screen>;
  if (giftsState.gifts.length === 0) return <Screen><p className="status">{copy.status.noGifts}</p></Screen>;

  return <QuizFlowInner mode={mode} gifts={giftsState.gifts} />;
}

function QuizFlowInner({ mode, gifts }: { mode: QuizMode; gifts: Gift[] }) {
  const quiz = useQuiz(questions);
  const recs = useRecommendations({ gifts, questions, answers: quiz.answers, lastAnsweredId: quiz.lastAnsweredId, about: quiz.about });
  const recipientName = quiz.recipientName || copy.intro.fallbackName;

  // Briefly show the clicked option as selected before moving on.
  const [pending, setPending] = useState<string | null>(null);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    // Log once when entering the results step.
    if (quiz.step === 'results') {
      studyLog.log(mode, 'results', { top: recs.top.map((t) => t.gift.id), answers: quiz.answers, about: quiz.about });
    }
  }, [quiz.step]); // eslint-disable-line react-hooks/exhaustive-deps

  if (quiz.step === 'intro') {
    return (
      <IntroScreen
        mode={mode}
        onStart={(name) => {
          studyLog.log(mode, 'start', { hasName: name.trim().length > 0 });
          quiz.start(name);
        }}
      />
    );
  }

  if (quiz.step === 'about') {
    return (
      <AboutScreen
        recipientName={recipientName}
        onDone={(about) => {
          studyLog.log(mode, 'about', { ...about });
          quiz.setAbout(about);
        }}
      />
    );
  }

  if (quiz.step === 'results') {
    return (
      <ResultsScreen
        recipientName={recipientName}
        top={recs.top}
        profile={recs.profile}
        canGoBack={quiz.canGoBack}
        onBack={() => {
          studyLog.log(mode, 'previous', { fromIndex: quiz.total });
          quiz.previous();
        }}
        onRestart={() => {
          studyLog.log(mode, 'restart');
          quiz.restart();
        }}
      />
    );
  }

  const question = quiz.currentQuestion;

  const handleAnswer = (optionId: string) => {
    if (pending) return;
    setPending(optionId);
    studyLog.log(mode, 'answer', { questionId: question.id, optionId, index: quiz.index });
    timer.current = window.setTimeout(() => {
      quiz.answer(question.id, optionId);
      setPending(null);
    }, config.advanceDelayMs);
  };

  return (
    <Screen className={`screen--quiz screen--${mode}`}>
      <header className="screen__progress">
        <ProgressBar current={quiz.index + 1} total={quiz.total} />
      </header>

      {mode === 'live' && (
        <LivePanel
          top={recs.top}
          profile={recs.profile}
          updateKey={recs.updateKey}
          hasPreferences={recs.hasPreferences}
        />
      )}

      <ThisOrThat
        question={question}
        recipientName={recipientName}
        selectedOptionId={pending ?? quiz.answers[question.id]}
        onAnswer={handleAnswer}
        onFlip={(optionId) => studyLog.log(mode, 'info_flip', { questionId: question.id, optionId })}
      />

      <BottomBar>
        <BackButton
          label={copy.quiz.previous}
          disabled={!quiz.canGoBack || pending !== null}
          disabledHint={copy.quiz.previousLimit}
          onClick={() => {
            studyLog.log(mode, 'previous', { fromIndex: quiz.index });
            quiz.previous();
          }}
        />
        <span className="bottom-bar__hint">{copy.quiz.tapHint}</span>
      </BottomBar>
    </Screen>
  );
}
