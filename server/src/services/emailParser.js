// Turns the text of an assignment email into a draft. Plain text rules, no AI,
// so the result is always a suggestion that the user reviews before saving.

const BULLET = /^\s*(?:[-*•●▪◦‣]|\[[ xX]?\])\s+(.+)$/;
const NUMBERED = /^\s*\d{1,2}[.)]\s+(.+)$/;
// Some emails list deliverables as plain lines under a sentence such as
// "Please submit the following:".
const LIST_INTRO = /(?:following|submit|include|provide|contain|complete)[^.:]{0,60}:\s*$/i;
const NOT_AN_ITEM = /^(?:you|we|please|important|note|the submission)\b/i;
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july',
  'august', 'september', 'october', 'november', 'december'];
const MONTH = `(${MONTHS.map((m) => `${m.slice(0, 3)}(?:${m.slice(3)})?`).join('|')})`;

export function parseEmail(text, receivedAt = new Date()) {
  const { company, role } = findRole(text);
  return {
    company,
    role,
    deadline: findDeadline(text, receivedAt),
    link: text.match(/https?:\/\/[^\s<>()"]+/)?.[0].replace(/[.,;]+$/, '') ?? '',
    checklist: findChecklist(text).map((item) => ({ text: item, done: false })),
  };
}

export function findChecklist(text) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== '');
  const items = [];

  const add = (raw) => {
    const item = raw.replace(/\*\*/g, '').trim().slice(0, 500);
    // Lines ending in a percentage are marking criteria, not things to submit.
    if (item && !/\d\s*%$/.test(item) && !items.includes(item)) items.push(item);
  };
  let inPlainList = false;

  lines.forEach((line, index) => {
    const bullet = line.match(BULLET);
    const numbered = line.match(NUMBERED);

    if (bullet || numbered) {
      inPlainList = false;
      // A numbered line followed by bullets is a section heading, not a task.
      if (numbered && BULLET.test(lines[index + 1] ?? '')) return;
      add((bullet ?? numbered)[1]);
    } else if (LIST_INTRO.test(line.trim())) {
      inPlainList = true;
    } else if (inPlainList) {
      // The list ends at the first line that does not read like an entry.
      const text = line.trim();
      inPlainList = /[.;]$/.test(text) && text.length <= 150 && !NOT_AN_ITEM.test(text);
      if (inPlainList) add(text);
    }
  });

  return items.slice(0, 100);
}

export function findDeadline(text, receivedAt) {
  const within = text.match(/within\s+(\d{1,3})\s*(hour|day)s?/i);
  if (within) {
    const hours = Number(within[1]) * (within[2].toLowerCase() === 'day' ? 24 : 1);
    return new Date(receivedAt.getTime() + hours * 3_600_000).toISOString();
  }

  // Only trust a written date that follows a word such as "by" or "deadline".
  const cue = String.raw`(?:by|before|deadline|due)\b[^\n\d]{0,30}?\n?\s*`;
  const dayFirst = text.match(new RegExp(`${cue}(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH},?\\s*(\\d{4})?`, 'i'));
  if (dayFirst) return toDeadline(dayFirst[1], dayFirst[2], dayFirst[3], receivedAt);

  const monthFirst = text.match(new RegExp(`${cue}${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s*(\\d{4})?`, 'i'));
  if (monthFirst) return toDeadline(monthFirst[2], monthFirst[1], monthFirst[3], receivedAt);

  return null;
}

/** A date without a time means the end of that day. */
function toDeadline(day, monthName, year, receivedAt) {
  const month = MONTHS.findIndex((m) => m.startsWith(monthName.toLowerCase()));
  const date = new Date(Number(year ?? receivedAt.getFullYear()), month, Number(day), 23, 59);
  if (date.getDate() !== Number(day)) return null; // e.g. 31 February

  // "by 3 January" written in December means next year.
  if (!year && date < receivedAt) date.setFullYear(date.getFullYear() + 1);
  return date.toISOString();
}

export function findRole(text) {
  const match = text.match(
    /(?:for|in|to) the (?:position of |role of )?([A-Z][\w /&-]{2,80}?) (?:position|role)?\s*at ([A-Z][\w&' -]{1,60}?)(?=[.,!\n]| as | and |$)/,
  );
  if (!match) return { company: '', role: '' };

  const role = match[1].replace(/ (?:position|role)$/i, '').trim();
  return { company: match[2].trim(), role };
}
