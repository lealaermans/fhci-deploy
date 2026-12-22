/** App-wide settings. Tweak here instead of hunting through components. */
export const config = {
  /** How many recommendations are shown (live panel + results). */
  topN: 3,
  /** Max number of "Because you chose …" reasons per gift. */
  maxReasons: 2,
  /**
   * Total weight of the chosen hobbies in the profile, however many are picked.
   * One this/that answer adds ~3, so the 10 questions (~30) stay decisive.
   */
  hobbyWeight: 4,
  /** Delay before moving to the next question after clicking an option (ms), so the choice is visible. */
  advanceDelayMs: 250,
  /** Claude version: usual duration of the first call (ms). The loading gift is colored in at this pace. */
  loaderExpectedMs: 18000,
  /** Claude version: time for the last fast fill + the little "ready" plop before question 1 (ms). */
  loaderFinishMs: 800,
  /** Add ?research to the URL to show research tools (e.g. download session log). */
  researchQueryParam: 'research',
} as const;
