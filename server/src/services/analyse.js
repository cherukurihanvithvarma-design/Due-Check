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
 * Training takes a while, so a model is rebuilt only when the mails behind it have changed.
 * That matters during a scan, which reads hundreds of mails one after another.
 */
function rememberFor(filter, build) {
  let stamp = null;
  let value = null;
  return async () => {
    const [count, latest] = await Promise.all([
      Mail.countDocuments(filter),
      Mail.findOne(filter, 'updatedAt').sort({ updatedAt: -1 }),
    ]);
    const next = `${count}:${latest?.updatedAt.getTime()}:${latest?._id}`;
    if (next !== stamp) {
      value = await build(filter);
      stamp = next;
    }
    return value;
  };
}

/**
 * What has been learned so far: the mails you taught, ready to compare against, and the
 * importance model trained on them and on every mail you marked yourself.
 */
async function learnImportance(filter) {
  const mails = await Mail.find(filter, 'title text from address category important source')
    .sort({ updatedAt: -1 })
    .limit(500);

  const taught = mails
    // Mail you called unimportant is nothing to watch for.
    .filter((mail) => mail.source !== 'scanned' && mail.important !== false)
    .map((mail) => ({
      _id: mail._id,
      title: mail.title,
      from: mail.from,
      address: mail.address,
      category: mail.category,
      important: mail.important,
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

export const loadLearned = rememberFor(
  { $or: [{ source: { $ne: 'scanned' } }, { important: { $ne: null } }] },
  learnImportance,
);

/** The kind classifier, trained on the built-in examples and the mail you confirmed. */
const loadKinds = rememberFor({ confirmed: true }, async (filter) => {
  const corrected = await Mail.find(filter, 'text from category').sort({ updatedAt: -1 }).limit(500);
  // Your own mail counts for more than the built-in examples.
  const yours = corrected.map((mail) => ({ text: mail.text, from: mail.from, category: mail.category, weight: 3 }));
  const kinds = new Set([...Object.keys(CATEGORIES), ...yours.map((mail) => mail.category)]);
  return { model: train([...kinds], [...STARTERS, ...yours]), learnedFrom: yours.length };
});

/**
 * Reads a mail: what it asks for, what kind it is, and how it relates to what you taught.
 * A correction changes the mails behind the model, so it takes effect on the very next one.
 */
export async function analyse(raw, receivedAt = new Date(), sender = {}) {
  const header = readHeader(raw);
  const text = header.text.slice(0, 20000);

  const { model, learnedFrom } = await loadKinds();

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
    learnedFrom,
  };
}
