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
const MONTH = `(?:${MONTHS.map((m) => `${m.slice(0, 3)}(?:${m.slice(3)})?`).join('|')})`;
const MARKS = /\d\s*(?:%|points?|marks?)$/i;
const ORDINAL = '(?:st|nd|rd|th)?';
const DATE_AFTER_CUE = new RegExp(
  String.raw`(?:by|before|deadline|due)\b[^\n\d]{0,30}?\n?\s*(?:` +
    String.raw`(?<day>\d{1,2})${ORDINAL}\s+(?<month>${MONTH})\b,?(?:\s*(?<year>\d{4}))?` +
    String.raw`|(?<month2>${MONTH})\s+(?<day2>\d{1,2})${ORDINAL}\b,?(?:\s*(?<year2>\d{4}))?` +
    String.raw`|(?<iso>\d{4}-\d{2}-\d{2})` +
    String.raw`|(?<first>\d{1,2})/(?<second>\d{1,2})/(?<year3>\d{4}))`,
  'i',
);
const ABOUT_REPLYING = /\b(?:reply|respond|rsvp|confirm (?:you|your|receipt|participation|attendance))/i;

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
    // Lines ending in a score are marking criteria, not things to submit.
    if (item && !MARKS.test(item) && !items.includes(item)) items.push(item);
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
  // "Please confirm within 2 days" is about replying, not about the work.
  const relevant = text
    .split(/(?<=[.!?])\s+|\n\s*\n/)
    .filter((sentence) => !ABOUT_REPLYING.test(sentence))
    .join('\n');

  // A written date is more exact than "within N hours", so it is tried first.
  const written = findWrittenDate(relevant, receivedAt);
  if (written) return written;

  const within = relevant.match(/within\s+(\d{1,3})\s*(hour|day)s?/i);
  if (!within) return null;
  const hours = Number(within[1]) * (within[2].toLowerCase() === 'day' ? 24 : 1);
  return new Date(receivedAt.getTime() + hours * 3_600_000).toISOString();
}

function findWrittenDate(text, receivedAt) {
  // Only trust a date that follows a word such as "by" or "deadline".
  const match = text.match(DATE_AFTER_CUE);
  if (!match) return null;

  const { day, month, day2, month2, year, year2, iso, first, second, year3 } = match.groups;
  if (iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return toDeadline(y, m - 1, d, text, match, receivedAt);
  }
  if (first) {
    // 03/04 could mean either order, so only accept numbers that can be read one way.
    if (first <= 12 && second <= 12 && first !== second) return null;
    const [d, m] = Number(second) > 12 ? [second, first] : [first, second];
    return toDeadline(Number(year3), m - 1, Number(d), text, match, receivedAt);
  }
  const name = (month ?? month2).toLowerCase();
  const monthIndex = MONTHS.findIndex((candidate) => candidate.startsWith(name));
  return toDeadline(Number(year ?? year2) || null, monthIndex, Number(day ?? day2), text, match, receivedAt);
}

/** Without a stated time, a date means the end of that day. */
function toDeadline(year, month, day, text, match, receivedAt) {
  const after = text.slice(match.index + match[0].length);
  const { hours, minutes } = findTime(after);
  const date = new Date(year ?? receivedAt.getFullYear(), month, day, hours, minutes);
  if (date.getDate() !== day || date.getMonth() !== month) return null; // e.g. 31 February

  // "by 3 January" written in December means next year.
  if (!year && date < receivedAt) date.setFullYear(date.getFullYear() + 1);
  return date.toISOString();
}

/** Reads "at 5pm", "5:30 PM" or "17:00" written straight after a date. */
function findTime(after) {
  const time = after.match(/^[\s,]*(?:at\s+|by\s+)?(\d{1,2})(?::(\d{2}))?\s*([ap]\.?m\.?)?/i);
  if (!time || (!time[2] && !time[3])) return { hours: 23, minutes: 59 };

  let hours = Number(time[1]);
  if (time[3]) hours = (hours % 12) + (time[3].toLowerCase().startsWith('p') ? 12 : 0);
  return { hours, minutes: Number(time[2] ?? 0) };
}
export function findRole(text) {
  const match = text.match(
    /(?:for|in|to) the (?:position of |role of )?([A-Z][\w /&-]{2,80}?) (?:position|role)?\s*at ([A-Z][\w&' -]{1,60}?)(?=[.,!\n]| as | and |$)/,
  );
  if (!match) return { company: '', role: '' };

  const role = match[1].replace(/ (?:position|role)$/i, '').trim();
  // "to the Hiring Team at Acme" names people, not a job.
  return { company: match[2].trim(), role: /\bteam$/i.test(role) ? '' : role };
}
