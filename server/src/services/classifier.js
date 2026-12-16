/**
 * A small naive Bayes text classifier, written out in full so every answer can be explained.
 * Training counts how often each word appears in each category. To classify a mail, each
 * category is scored by how likely it is to produce the mail's words.
 */
const STOP_WORDS = new Set(
  ('the and for you your are with this that from have has will all any our was not but can ' +
    'please dear students student regards thanks hello sir madam mail email kindly').split(' '),
);

export function tokenize(text, from = '') {
  const words = (text.toLowerCase().match(/[a-z][a-z-]{2,}/g) ?? []).filter((word) => !STOP_WORDS.has(word));
  // The sender is kept as one extra word, so the model learns who sends what.
  if (from) words.push(`from:${from.toLowerCase().trim()}`);
  return words;
}

/** `examples` is a list of { text, from, category, weight }. */
export function train(categories, examples) {
  const counts = Object.fromEntries(categories.map((name) => [name, { words: new Map(), total: 0 }]));
  const vocabulary = new Set();

  for (const { text, from, category, weight = 1 } of examples) {
    const bucket = counts[category];
    if (!bucket) continue;
    for (const word of tokenize(text, from)) {
      bucket.words.set(word, (bucket.words.get(word) ?? 0) + weight);
      bucket.total += weight;
      vocabulary.add(word);
    }
  }
  return { counts, vocabulary };
}

export function classify({ counts, vocabulary }, text, from = '') {
  // Words never seen before say nothing about the category.
  const words = tokenize(text, from).filter((word) => vocabulary.has(word));
  if (words.length === 0) return { category: 'Other', confidence: 0, clues: [] };

  // Adding 1 to every count stops one unseen word from ruling a category out.
  const chance = (category, word) =>
    Math.log(((counts[category].words.get(word) ?? 0) + 1) / (counts[category].total + vocabulary.size));

  const scores = Object.keys(counts)
    .map((category) => ({ category, score: words.reduce((sum, word) => sum + chance(category, word), 0) }))
    .sort((a, b) => b.score - a.score);

  const [best, second] = scores;
  const total = scores.reduce((sum, item) => sum + Math.exp(item.score - best.score), 0);

  // The words that counted most for the winner over the runner-up.
  const clues = [...new Set(words)]
    .filter((word) => !word.startsWith('from:'))
    .map((word) => ({ word, gain: chance(best.category, word) - chance(second.category, word) }))
    .filter((item) => item.gain > 0)
    .sort((a, b) => b.gain - a.gain)
    .slice(0, 4)
    .map((item) => item.word);

  return { category: best.category, confidence: 1 / total, clues };
}
