// The few lines of a mail worth reading first.

const CLUES = [
  [/deadline|last date|due|on or before|within \d+ (?:hour|day)/i, 4],
  [/\b(?:register|registration|apply|submit|upload|pay|attend|report|complete)\b/i, 2],
  [/₹|\blakh\b|\bLPA\b|stipend|package|prize|internship/i, 2],
  [/eligib|batch|CGPA/i, 2],
  [/mandatory|compulsory|venue|interview|exam|assessment|shortlist/i, 2],
];
const FILLER = /^(?:dear|hi|hello|good (?:morning|afternoon|evening)|thank|regards|all the best|we appreciate)/i;

export function findHighlights(text) {
  const lines = text
    .split(/\n+|(?<=[.!?])\s+(?=[A-Z])/)
    .map((line) => line.replace(/```\w*/g, '').replace(/^[-*•\s]+/, '').trim())
    .filter((line) => line.length > 15 && line.length <= 220 && !FILLER.test(line) && !/https?:|^(subject|from|to|date):/i.test(line));

  return [...new Set(lines)]
    .map((line, order) => ({ line, order, score: CLUES.reduce((sum, [clue, points]) => sum + (clue.test(line) ? points : 0), 0) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .sort((a, b) => a.order - b.order)
    .map((item) => item.line);
}
