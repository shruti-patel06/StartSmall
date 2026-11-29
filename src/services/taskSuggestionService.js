const MICRO_STEP_TEMPLATES = {
  reading: [
    'Open your lecture notes.',
    'Read the first two pages.',
    'Write down three important concepts.',
  ],
  problem_solving: [
    'Read one practice question.',
    'Identify the information provided.',
    'Try solving the first step.',
  ],
  coding: [
    'Open your code editor.',
    'Write a small test case.',
    'Implement one basic function.',
  ],
  revision: [
    'Open your revision notes.',
    'Recall three concepts without looking.',
    'Review one previously incorrect answer.',
  ],
};

const RESCUE_FALLBACKS = {
  reading: [
    'Read only the first bold heading and whisper what it means.',
    'Highlight 3 words in the very first paragraph — nothing else.',
  ],
  problem_solving: [
    'Write only "Given:" on a blank page and copy one number.',
    'Draw a quick box or diagram for question #1, even if messy.',
  ],
  coding: [
    'Open one file and type a single TODO comment on what comes next.',
    'Run the existing test or script once just to see the output.',
  ],
  revision: [
    'Write 2 keywords you remember on a blank page — typos allowed.',
    'Flip to one page of notes and read just the top bullet.',
  ],
};

/**
 * Returns deterministic, predefined micro-step suggestions for a given task category.
 */
export function getMicroStepsForCategory(categoryId) {
  return MICRO_STEP_TEMPLATES[categoryId] || MICRO_STEP_TEMPLATES.reading;
}

/**
 * Returns an ultra-tiny 15-second fallback action when a student freezes mid-session.
 */
export function getMicroRescueForCategory(categoryId, attemptIndex = 0) {
  const list = RESCUE_FALLBACKS[categoryId] || RESCUE_FALLBACKS.reading;
  return list[attemptIndex % list.length];
}
