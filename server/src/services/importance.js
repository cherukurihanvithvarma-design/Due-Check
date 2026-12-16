// A linear support vector machine that separates mail worth your attention from the rest,
// written out in full so every answer can be explained. It looks for the boundary with the
// widest margin between the two groups, so it can flag a mail that has no deadline at all.
import { CATEGORIES } from './categories.js';
import { tokenize } from './classifier.js';

const PASSES = 40;
const LAMBDA = 0.01; // how strongly large weights are discouraged

// Important mail often has no date in it. These show the model what that looks like.
const EXTRA_IMPORTANT = [
  'you have been selected offer letter joining details will follow keep your documents ready',
  'your application is under review the recruiter has viewed your profile and wants to talk',
  'marks correction attendance shortage detention list report to your department',
];
const EXTRA_NORMAL = [
  'jobs you may be interested in daily job alert recommended for you see all jobs',
  'someone viewed your profile new connections trending posts weekly digest',
];

const STARTERS = [
  ...Object.values(CATEGORIES).flatMap(({ weight, examples }) =>
    examples.map((text) => ({ text, important: weight > 0 })),
  ),
  ...EXTRA_IMPORTANT.map((text) => ({ text, important: true })),
  ...EXTRA_NORMAL.map((text) => ({ text, important: false })),
];

/** Each different word once, scaled so long mails do not outweigh short ones. */
function features(text, from) {
  const words = [...new Set(tokenize(text, from))];
  const value = 1 / Math.sqrt(words.length || 1);
  return words.map((word) => [word, value]);
}

const margin = (weights, bias, x) => x.reduce((sum, [word, value]) => sum + (weights.get(word) ?? 0) * value, bias);

/** `yours` is a list of { text, from, important }. Your own mails count three times as much. */
export function trainImportance(yours = []) {
  const examples = [...STARTERS, ...yours.flatMap((mail) => [mail, mail, mail])].map((mail) => ({
    x: features(mail.text, mail.from),
    y: mail.important ? 1 : -1,
  }));

  // Pegasos: for each example inside the margin, move the boundary away from it.
  const weights = new Map();
  let bias = 0;
  let step = 0;
  for (let pass = 0; pass < PASSES; pass++) {
    for (const { x, y } of examples) {
      step += 1;
      const rate = 1 / (LAMBDA * (step + 10));
      const inside = y * margin(weights, bias, x) < 1;
      for (const [word, weight] of weights) weights.set(word, weight * (1 - rate * LAMBDA));
      if (inside) {
        for (const [word, value] of x) weights.set(word, (weights.get(word) ?? 0) + rate * y * value);
        bias += rate * y * 0.1;
      }
    }
  }
  return { weights, bias };
}

/** Above 0 is on the important side of the boundary; further from 0 is more certain. */
export function importanceScore({ weights, bias }, text, from = '') {
  return margin(weights, bias, features(text, from));
}
