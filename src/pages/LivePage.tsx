import { QuizFlow } from '../features/quiz/QuizFlow';

/** Condition A: the top 3 is visible and updates after every answer. */
export function LivePage() {
  return <QuizFlow mode="live" />;
}
