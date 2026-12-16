// Decides whether an email matters. A simple points system, so every flag can be explained.
export const THRESHOLD = 2;

export function scoreEmail({ sender, subject, snippet }, { words, senders }) {
  let score = 0;
  const matched = new Set();

  for (const word of words) {
    const pattern = wholeWord(word);
    if (pattern.test(subject)) {
      score += 2; // a word in the subject counts more
      matched.add(word);
    } else if (pattern.test(snippet)) {
      score += 1;
      matched.add(word);
    }
  }

  for (const pinned of senders) {
    if (sender.toLowerCase().includes(pinned.toLowerCase())) {
      score += 3;
      matched.add(pinned);
    }
  }

  return { score, matchedWords: [...matched], flagged: score >= THRESHOLD };
}

function wholeWord(word) {
  const literal = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${literal}($|[^a-z0-9])`, 'i');
}
