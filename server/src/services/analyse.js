import { Mail } from '../models/Mail.js';
import { CATEGORIES } from './categories.js';
import { classify, train } from './classifier.js';
import { findMeeting, parseEmail } from './emailParser.js';
import { countRelated, findFamiliar, vector } from './familiarity.js';
import { findHighlights } from './highlights.js';
import { importanceScore, trainImportance } from './importance.js';
import { readHeader } from './pastedMail.js';

const STARTERS = Object.entries(CATEGORIES).flatMap(([category, { examples }]) =>
  examples.map((text) => ({ text, category })),
);

/**
 * What has been learned so far: the mails you taught, ready to compare against, and the
 * importance model trained on them and on every mail you marked yourself.
 */
export async function loadLearned() {
  const mails = await Mail.find(
    { $or: [{ source: { $ne: 'scanned' } }, { important: { $ne: null } }] },
    'title text from address category important source',
  )
    .sort({ updatedAt: -1 })
    .limit(500);

  const taught = mails
    .filter((mail) => mail.source !== 'scanned')
    .map((mail) => ({
      _id: mail._id,
      title: mail.title,
      from: mail.from,
      address: mail.address,
      category: mail.category,
      vector: vector(mail.text),
    }));
  // Where you did not say, the kind of a taught mail says whether it matters.
  const model = trainImportance(
    mails.map((mail) => ({
      text: mail.text,
      from: mail.from,
      important: mail.important ?? (CATEGORIES[mail.category]?.weight ?? 1) > 0,
    })),
  );
  return { taught, model };
}

/**
 * Reads a mail: what it asks for, what kind it is, and how it relates to what you taught.
 * The model is rebuilt each time, so a correction takes effect on the very next mail.
 */
export async function analyse(raw, receivedAt = new Date(), sender = {}) {
  const header = readHeader(raw);
  const text = header.text.slice(0, 20000);

  const corrected = await Mail.find({ confirmed: true }, 'text from category').sort({ updatedAt: -1 }).limit(500);
  // Your own mail counts for more than the built-in examples.
  const yours = corrected.map((mail) => ({ text: mail.text, from: mail.from, category: mail.category, weight: 3 }));
  const kinds = new Set([...Object.keys(CATEGORIES), ...yours.map((mail) => mail.category)]);
  const model = train([...kinds], [...STARTERS, ...yours]);

  const facts = parseEmail(text, receivedAt);
  const draft = {
    ...facts,
    text,
    from: sender.from || header.from || facts.from,
    address: sender.address || header.address,
  };
  const guess = classify(model, `${draft.title}\n${text}`, draft.from);
  const { taught, model: boundary } = await loadLearned();
  const familiar = findFamiliar(text, taught);

  return {
    ...draft,
    // A close match to a mail you taught is better evidence than word statistics.
    category: familiar.category ?? guess.category,
    clues: guess.clues,
    familiar,
    related: countRelated(draft, taught),
    score: importanceScore(boundary, text, draft.from),
    highlights: findHighlights(text),
    meeting: findMeeting(text, receivedAt),
    learnedFrom: yours.length,
  };
}
