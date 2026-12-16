import { tokenize } from './classifier.js';

const SIMILAR = 0.55; // share enough wording to be the same kind of mail
const SAME = 0.95; // practically the same mail

/** Cosine similarity of two mails' word counts: 0 is nothing in common, 1 is identical. */
export function similarity(first, second) {
  const count = (text) => tokenize(text).reduce((map, word) => map.set(word, (map.get(word) ?? 0) + 1), new Map());
  const [a, b] = [count(first), count(second)];
  const length = (map) => Math.sqrt([...map.values()].reduce((sum, n) => sum + n * n, 0));
  const dot = [...a].reduce((sum, [word, n]) => sum + n * (b.get(word) ?? 0), 0);
  return dot ? dot / (length(a) * length(b)) : 0;
}

/** Have you kept this mail, or one like it, before? */
export function findFamiliar(text, saved) {
  let best = { score: 0 };
  for (const mail of saved) {
    const score = similarity(text, mail.text);
    if (score > best.score) best = { score, mail };
  }
  if (best.score < SIMILAR) return { match: 'new' };

  const { _id, title, category } = best.mail;
  return { match: best.score >= SAME ? 'same' : 'similar', id: _id, title, category };
}
