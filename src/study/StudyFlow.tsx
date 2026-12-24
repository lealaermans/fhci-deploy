import { useEffect, useState } from 'react';
import { Screen } from '../components/Screen';
import { copy } from '../content/copy';
import { ClaudeQuizFlow } from '../features/claude/ClaudeQuizFlow';
import { studyLog } from '../services/studyLog';
import { QuestionnaireScreen } from './QuestionnaireScreen';
import { roundOf } from './studyConfig';
import { roundStorageKey, studySession, type StudySession } from './studySession';
import { StudyStartScreen } from './StudyStartScreen';

/**
 * Study flow: start screen → round 1 → questionnaire → round 2 → questionnaire → thanks.
 * The version number decides which condition and which name each round gets
 * (see STUDY_ORDER). Each round is a fresh ClaudeQuizFlow (new key, new server
 * session), so nothing from round 1 reaches round 2 or the language model.
 * Nothing is stored or sent: the state lives in sessionStorage only so a reload
 * lands on the same screen, and "Nieuwe deelnemer" wipes it.
 */
export function StudyFlow() {
  const [session, setSession] = useState<StudySession | null>(() => studySession.load());

  const update = (next: StudySession) => {
    studySession.save(next);
    setSession(next);
  };

  // Every new screen starts at the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [session?.stage, session?.round]);

  // A finished round leaves nothing behind (after this render, so the quiz can't write it back).
  useEffect(() => {
    if (!session) return;
    if (session.stage !== 'round' || session.round === 2) studySession.clearRound(1);
    if (session.stage !== 'round') studySession.clearRound(2);
  }, [session]);

  if (!session) {
    return (
      <StudyStartScreen
        onStart={(start) => {
          studySession.clearAll();
          studyLog.clear();
          update({ ...start, round: 1, stage: 'round' });
        }}
      />
    );
  }

  const round = roundOf(session.version, session.round);

  if (session.stage === 'round') {
    return (
      <ClaudeQuizFlow
        key={`round-${session.round}`}
        mode={round.mode}
        presetName={session.names[round.person - 1]}
        persistKey={roundStorageKey(session.round)}
        onFinished={() => update({ ...session, stage: 'questionnaire' })}
      />
    );
  }

  if (session.stage === 'questionnaire') {
    return (
      <QuestionnaireScreen
        key={session.round}
        participant={session.participant}
        code={round.code}
        isLast={session.round === 2}
        onContinue={() => update(session.round === 1 ? { ...session, round: 2, stage: 'round' } : { ...session, stage: 'done' })}
      />
    );
  }

  return (
    <Screen className="screen--intro screen--study">
      <div className="intro">
        <div className="intro__hero">
          <h1>{copy.study.thanks.title}</h1>
          <p className="intro__lead">{copy.study.thanks.lead}</p>
        </div>
        <div className="study-actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              studySession.clearAll();
              studyLog.clear();
              setSession(null);
            }}
          >
            {copy.study.thanks.newParticipant}
          </button>
        </div>
      </div>
    </Screen>
  );
}
