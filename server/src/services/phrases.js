/**
 * Builds one pattern from a list of phrases, so a long list can be written one phrase per line.
 * `edge` says where a match must start and end at a word boundary: 'both', 'start' or 'none'.
 */
export function anyOf(phrases, edge = 'none') {
  const body = `(?:${phrases.join('|')})`;
  const start = edge === 'none' ? '' : String.raw`\b`;
  const end = edge === 'both' ? String.raw`\b` : '';
  return new RegExp(`${start}${body}${end}`, 'i');
}
