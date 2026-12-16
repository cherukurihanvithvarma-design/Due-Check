import { tokenize } from './classifier.js';

const RELATED = 0.35; // worth watching for
const SIMILAR = 0.55; // share enough wording to be the same kind of mail
const SAME = 0.95; // practically the same mail

/** A mail as word counts, with their length, ready to compare. */
export function vector(text) {
  const counts = tokenize(text).reduce((map, word) => map.set(word, (map.get(word) ?? 0) + 1), new Map());
  const length = Math.sqrt([...counts.values()].reduce((sum, n) => sum + n * n, 0));
  return { counts, length };
}

/** Cosine similarity: 0 is nothing in common, 1 is identical. */
export function similarity(a, b) {
  const dot = [...a.counts].reduce((sum, [word, n]) => sum + n * (b.counts.get(word) ?? 0), 0);
  return dot ? dot / (a.length * b.length) : 0;
}

/** Have you taught this mail, or one like it, before? */
export function findFamiliar(text, taught) {
  const mine = vector(text);
  let best = { score: 0 };
  for (const mail of taught) {
    const score = similarity(mine, mail.vector);
    if (score > best.score) best = { score, mail };
  }
  if (best.score < SIMILAR) return { match: 'new' };

  const { _id, title, category } = best.mail;
  return { match: best.score >= SAME ? 'same' : 'similar', id: _id, title, category };
}

/** How many taught mails point at this one: same sender, or close wording. */
export function countRelated(mail, taught) {
  const mine = vector(mail.text);
  let count = 0;
  let sameSender = 0;
  let importantSender = false;
  for (const other of taught) {
    if (mail._id && other._id.equals(mail._id)) continue;
    const sender =
      (mail.address && mail.address === other.address) ||
      (mail.from && mail.from.toLowerCase() === other.from.toLowerCase());
    if (sender) sameSender += 1;
    // Only a sender you called important is worth interrupting you for.
    if (sender && other.important) importantSender = true;
    if (sender || similarity(mine, other.vector) >= RELATED) count += 1;
  }
  return { count, sameSender, importantSender };
}
