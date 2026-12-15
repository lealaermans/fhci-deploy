import { QuizFlow } from '../features/quiz/QuizFlow';

/** Condition B: recommendations are only shown on the results screen. */
export function StaticPage() {
  return <QuizFlow mode="static" />;
}
