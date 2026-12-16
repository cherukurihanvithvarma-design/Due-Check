import { Mail } from '../models/Mail.js';
import { CATEGORIES } from './categories.js';
import { classify, train } from './classifier.js';
import { parseEmail } from './emailParser.js';
import { findFamiliar } from './familiarity.js';

const STARTERS = Object.entries(CATEGORIES).flatMap(([category, { examples }]) =>
  examples.map((text) => ({ text, category })),
);

/**
 * Reads a mail: what it asks for, and what kind it is. The model is rebuilt from your saved
 * mails each time, so a correction takes effect on the very next paste.
 */
export async function analyse(text, receivedAt = new Date()) {
  const saved = await Mail.find({ confirmed: true }, 'title text from category').sort({ updatedAt: -1 }).limit(500);
  // Your own mail counts for more than the built-in examples.
  const yours = saved.map((mail) => ({ text: mail.text, from: mail.from, category: mail.category, weight: 3 }));
  const kinds = new Set([...Object.keys(CATEGORIES), ...yours.map((mail) => mail.category)]);
  const model = train([...kinds], [...STARTERS, ...yours]);

  const draft = parseEmail(text, receivedAt);
  const guess = classify(model, `${draft.title}\n${text}`, draft.from);
  const familiar = findFamiliar(text, saved);
  return {
    ...draft,
    text: text.slice(0, 20000),
    // A close match to a mail you kept is better evidence than word statistics.
    category: familiar.category ?? guess.category,
    clues: guess.clues,
    familiar,
    learnedFrom: yours.length,
  };
}
