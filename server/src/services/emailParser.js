// Pulls the facts out of a mail: title, sender, deadline, link and things to send.
// Plain text rules, so the result is always a suggestion that you check before saving.

const BULLET = /^\s*(?:[-*•●▪◦‣]|\[[ xX]?\])\s+(.+)$/;
const NUMBERED = /^\s*\d{1,2}[.)]\s+(.+)$/;
// Some mails list things as plain lines under "Please submit the following:".
const LIST_INTRO = /(?:following|submit|include|provide|contain|complete)[^.:]{0,60}:\s*$/i;
const NOT_AN_ITEM = /^(?:you|we|please|important|note|the submission)\b/i;
const SUBMIT_HEADING = /^(?:[\w ]{0,20}submission requirements|please submit the following)\b/i;
const NEXT_HEADING = /^(?:evaluation|submission deadline|selection|marking)\b/i;
const MARKS = /\d\s*(?:%|points?|marks?)$/i;

const HALF_YEAR = 182 * 24 * 3_600_000;
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july',
  'august', 'september', 'october', 'november', 'december'];
// A month as written: "dec", "december", "sept".
const MONTH = `(?:sept|${MONTHS.map((m) => `${m.slice(0, 3)}(?:${m.slice(3)})?`).join('|')})`;
const ORDINAL = '(?:st|nd|rd|th)?'; // the "th" in 20th

// The ways a date is written. Each shape has its own group names, so readDate can tell them apart.
const DAY_MONTH_YEAR = String.raw`(?<day>\d{1,2})${ORDINAL}[\s-]+(?<month>${MONTH})\b[,-]?(?:\s*(?<year>\d{4}))?`; // 20 December 2026
const MONTH_DAY_YEAR = String.raw`(?<month2>${MONTH})[.,]?\s+(?<day2>\d{1,2})${ORDINAL}\b,?(?:\s*(?<year2>\d{4}))?`; // Dec. 20, 2026
const ISO_DATE = String.raw`(?<iso>\d{4}-\d{2}-\d{2})`; // 2026-12-20
const NUMERIC_DATE = String.raw`(?<first>\d{1,2})[/.-](?<second>\d{1,2})[/.-](?<year3>\d{4})`; // 20/12/2026
const DATE = `(?:${DAY_MONTH_YEAR}|${MONTH_DAY_YEAR}|${ISO_DATE}|${NUMERIC_DATE})`;

// "5 PM on" written before the date: "Deadline: 5 PM on 20 December".
const TIME_FIRST = String.raw`(?:(?<before>\d{1,2}(?::\d{2})?\s*[ap]\.?m\.?)\s*(?:on\s+|,\s*)?)?`;

/** A cue word, a few characters, then a date: "deadline: 20 December". */
const afterCue = (cue) => new RegExp(String.raw`\b(?:${cue})\b[^\n\d]{0,30}?\n?\s*${TIME_FIRST}${DATE}`, 'i');

const DEADLINE_WORDS = String.raw`deadline|last date|due(?!\s+to\b)|on or before|latest by`;
const SENDING_WORDS = 'submit|send|complete|apply|register|fill|upload|confirm|share|return|pay';
const LIMIT_WORDS = 'by|before|till|until';
const EVENT_WORDS = 'scheduled on|scheduled for|held on|(?:exam|test|interview)(?: is| will be)?(?: held)? on';

// Tried in order. Words that announce a deadline beat looser ones, and the date of an exam or an
// interview comes after anything that has to be sent in first.
const DATE_PATTERNS = [
  afterCue(DEADLINE_WORDS),
  // "Submit your form by" is a deadline; "results by" is not, so it waits for its turn below.
  afterCue(String.raw`(?:${SENDING_WORDS})\w*\b[^.\n\d]{0,60}?\b(?:${LIMIT_WORDS})`),
  afterCue(EVENT_WORDS),
  afterCue(LIMIT_WORDS),
];

// An event over several days, such as "18-20 December 2026". It is over after the last day.
const DAY_RANGE_START = String.raw`\b\d{1,2}${ORDINAL}\s*(?:-|–|—|to)\s*`;
const DAYS = new RegExp(
  String.raw`${DAY_RANGE_START}(?<day>\d{1,2})${ORDINAL}[\s-]+(?<month>${MONTH})\b,?(?:\s*(?<year>\d{4}))?`,
  'i',
);

// Sentences about answering, or about when something was posted, do not set a deadline.
const REPLY_WORDS = 'reply|respond|rsvp|get back to you|confirm (?:you|your|receipt|participation|attendance)';
const ABOUT_REPLYING = new RegExp(String.raw`\b(?:${REPLY_WORDS})\b`, 'i');
const ABOUT_THE_WORK = /\b(?:submit|submission|solution|assignment|resume|résumé|cv|documents?|form)\b/i;
// "Posted by HR on 14 December": only this phrase is removed, not the rest of the sentence.
const POSTED_WORDS = 'posted|published|shared|updated|sent';
const POSTED_ON = new RegExp(String.raw`\b(?:${POSTED_WORDS})(?:\s+by\s+[\w ]{1,30}?)?\s+on\s+${DATE}`, 'gi');

export function parseEmail(text, receivedAt = new Date()) {
  return {
    title: findTitle(text),
    from: findSender(text),
    deadline: findDeadline(text, receivedAt),
    link: findLink(text),
    checklist: findChecklist(text).map((item) => ({ text: item, done: false })),
  };
}

/** The subject line if pasted, otherwise the first line that is not a greeting. */
export function findTitle(text) {
  const subject = text.match(/^\s*subject\s*:\s*(.+)$/im)?.[1];
  const skipped = /^(?:dear|hi|hello|good (?:morning|afternoon|evening)|greetings|from:|to:|date:)\b/i;
  const firstLine = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 3 && !skipped.test(line));
  return shorten((subject ?? firstLine ?? 'Untitled mail').trim());
}

/** A long opening sentence is cut at a comma, so the title still reads as one. */
function shorten(line) {
  if (line.length <= 70) return line;
  const start = line.slice(0, 70);
  const comma = start.lastIndexOf(',');
  return comma > 30 ? start.slice(0, comma) : `${start.slice(0, start.lastIndexOf(' '))}...`;
}

export function findSender(text) {
  const patterns = [
    /^\s*from\s*:\s*"?([^"<\n]{2,80}?)"?\s*(?:<[^>\n]*>)?\s*$/im, // From: line
    /^\s*"?([^"<\n]{2,80}?)"?\s*<[^@\s>]+@[^>\s]+>/m, // Name <address>
    /\b(?:at|join) ([A-Z][\w&'-]*(?: [A-Z][\w&'-]*){0,3})(?=[\s.,!]|$)/,
    /^\s*([A-Z][\w&' -]{2,60}?) is (?:hiring|recruiting)\b/m,
    /(?:regards|thanks|sincerely),?\s*\n+\s*(.{2,60})$/im,
  ];
  for (const pattern of patterns) {
    const found = text.match(pattern)?.[1].trim();
    if (found) return found.slice(0, 200);
  }
  return '';
}

/** Prefers the link you are meant to act on over footers. */
export function findLink(text) {
  const links = [...text.matchAll(/https?:\/\/[^\s<>()"']+/g)]
    .map((match) => ({
      url: match[0].replace(/[.,;:]+$/, ''),
      // The words since the previous sentence, such as "Apply here:".
      lead: text.slice(Math.max(0, match.index - 60), match.index).split(/[.!?]\s|\n\n/).pop(),
    }))
    // Very long links are tracking redirects and would not fit in the record.
    .filter((link) => link.url.length <= 1000 && !/unsubscribe|preferences|privacy/i.test(link.url));
  const wanted = links.find((link) => /apply|register|submit|form|test|link|join|assessment/i.test(link.lead));
  return (wanted ?? links[0])?.url ?? '';
}

/** A long brief lists many requirements. If it says what to submit, only that part is the checklist. */
function submissionSection(lines) {
  const start = lines.findIndex((line) => SUBMIT_HEADING.test(line.trim()));
  if (start === -1) return lines;
  const length = lines.slice(start + 1).findIndex((line) => NEXT_HEADING.test(line.trim()));
  return lines.slice(start, length === -1 ? undefined : start + 1 + length);
}

export function findChecklist(text) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== '');
  const all = listedItems(lines);
  return all.length > 10 ? listedItems(submissionSection(lines)) : all;
}

function listedItems(lines) {
  const items = [];

  const add = (raw) => {
    const item = raw.replace(/\*\*/g, '').trim().slice(0, 500);
    // Lines ending in a score are marking criteria, not things to send.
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
      const entry = line.trim();
      inPlainList = /[.;]$/.test(entry) && entry.length <= 150 && !NOT_AN_ITEM.test(entry);
      if (inPlainList) add(entry);
    }
  });

  return items.slice(0, 100);
}

export function findDeadline(text, receivedAt) {
  // "Please confirm within 2 days" is about replying, not about the work.
  const relevant = text
    .split(/(?<=[.!?])\s+|\n\s*\n/)
    .map((sentence) => sentence.replace(POSTED_ON, ''))
    .filter((sentence) => !ABOUT_REPLYING.test(sentence) || ABOUT_THE_WORK.test(sentence))
    .join('\n');

  // A written date is more exact than "within N hours", so it is tried first.
  for (const pattern of DATE_PATTERNS) {
    const match = relevant.match(pattern);
    const date = match && readDate(relevant, match, receivedAt);
    if (date) return date;
  }

  const days = relevant.match(DAYS);
  const lastDay = days && readDate(relevant, days, receivedAt);
  if (lastDay) return lastDay;

  // Business days are counted as calendar days, which errs on the early side.
  const within = relevant.match(/within\s+(\d{1,3})\s*(?:(?:business|working)\s+)?(hour|hr|day|week)s?\b/i);
  if (!within) return null;
  const hours = Number(within[1]) * { hour: 1, hr: 1, day: 24, week: 168 }[within[2].toLowerCase()];
  return new Date(receivedAt.getTime() + hours * 3_600_000).toISOString();
}

/** Without a stated time, a date means the end of that day. */
function readDate(text, match, receivedAt) {
  const { day, month, day2, month2, year, year2, iso, first, second, year3 } = match.groups;
  let y = Number(year ?? year2) || null;
  let m;
  let d;
  if (iso) {
    [y, m, d] = iso.split('-').map(Number);
    m -= 1;
  } else if (first) {
    // Day comes first, as written in India, unless only the other order is possible.
    [d, m] = Number(second) > 12 ? [Number(second), Number(first)] : [Number(first), Number(second)];
    m -= 1;
    y = Number(year3);
  } else {
    const name = (month ?? month2).toLowerCase();
    m = MONTHS.findIndex((candidate) => candidate.startsWith(name));
    d = Number(day ?? day2);
  }

  const { hours, minutes } = findTime(match.groups.before ?? text.slice(match.index + match[0].length));
  const date = new Date(y ?? receivedAt.getFullYear(), m, d, hours, minutes);
  if (date.getDate() !== d || date.getMonth() !== m) return null; // e.g. 31 February

  // "by 3 January" written in December means next year. A date only a little way back
  // is simply past: "December 3" in a mail of 15 December is not a year ahead.
  if (!y && receivedAt - date > HALF_YEAR) date.setFullYear(date.getFullYear() + 1);
  return date.toISOString();
}

/** Turns "5" with "pm" into 17. Without am or pm, the hour is left as written. */
function to24Hours(hour, half) {
  if (!half) return Number(hour);
  return (Number(hour) % 12) + (half.toLowerCase().startsWith('p') ? 12 : 0);
}

/** Reads "at 5pm", "5:30 PM" or "17:00" written straight after a date. */
function findTime(after) {
  const time = after.match(/^[\s,]*(?:at\s+|by\s+)?(\d{1,2})(?::(\d{2}))?\s*([ap]\.?m\.?)?/i);
  if (!time || (!time[2] && !time[3])) return { hours: 23, minutes: 59 };
  return { hours: to24Hours(time[1], time[3]), minutes: Number(time[2] ?? 0) };
}

const MEETING_HOST = /meet\.google\.com|zoom\.us\/|teams\.(?:microsoft|live)\.com|webex\.com|gotomeet/i;
const CLOCK_WITH_AM_PM = /\b(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\b/i;
const CLOCK_24_HOUR = /\b([01]?\d|2[0-3]):([0-5]\d)\b/i;

// A time slot such as "6:30 PM to 7:30 PM" or "between 6:30 and 8:30".
// Each end has an hour, optional minutes and an optional am or pm.
const SLOT_END = String.raw`(\d{1,2})(?::(\d{2}))?\s*`;
const SLOT = new RegExp(
  String.raw`\b${SLOT_END}([ap]\.?m\.?)?\s*(?:to|and|till|-|–|—)\s*${SLOT_END}([ap]\.?m\b\.?)?`,
  'gi',
);

/** A meeting to join: its link and, if the mail says, when it starts and ends. Null for other mail. */
export function findMeeting(text, receivedAt = new Date()) {
  const link = [...text.matchAll(/https?:\/\/[^\s<>()"']+/g)]
    .map((match) => match[0].replace(/[.,;:]+$/, ''))
    .find((url) => url.length <= 1000 && MEETING_HOST.test(url));
  return link ? { link, ...findMeetingTime(text, receivedAt) } : null;
}

/** "6:30 to 8:30" as [hour, minute] pairs for the start and the end, or null. */
function findSlot(text) {
  // A plain "10-12" is not a time: one side needs minutes or am/pm.
  const slot = [...text.matchAll(SLOT)].find((match) => match[2] || match[3] || match[5] || match[6]);
  if (!slot) return null;

  // Only a "morning" beside the times counts, and never the greeting "Good morning".
  const withoutGreeting = text.replace(/good morning/gi, (greeting) => ' '.repeat(greeting.length));
  const nearby = withoutGreeting.slice(Math.max(0, slot.index - 40), slot.index + slot[0].length + 20);
  const morning = /\bmorning\b/i.test(nearby);

  const [, fromHour, fromMinute, fromHalf, toHour, toMinute, toHalf] = slot;
  const clock = (hour, minute, half) => {
    let hours = to24Hours(hour, half);
    if (!half && hours < 8 && !morning) hours += 12; // with no am or pm, a low hour means the evening
    return [hours, Number(minute ?? 0)];
  };
  // One "pm" at either end applies to both.
  const start = clock(fromHour, fromMinute, fromHalf ?? toHalf);
  const end = clock(toHour, toMinute, toHalf ?? fromHalf);
  // "6:30 to 8:30": the end is in the same half of the day as the start.
  if (!toHalf && !fromHalf && end[0] < start[0] && end[0] + 12 < 24) end[0] += 12;
  return { start, end };
}

/** The first clock time in the text. "6 PM" says more than a bare "8:00", so it comes first. */
function findClock(text) {
  const withAmPm = text.match(CLOCK_WITH_AM_PM);
  if (withAmPm) return [to24Hours(withAmPm[1], withAmPm[3]), Number(withAmPm[2] ?? 0)];
  const plain = text.match(CLOCK_24_HOUR);
  return plain ? [Number(plain[1]), Number(plain[2])] : null;
}

/**
 * The day of a session. A daily invite may quote the day the course began, or mention an earlier
 * class, so the session is on the first date that has not passed, otherwise the day of the mail.
 */
function sessionDay(text, dates, relative, receivedAt) {
  const day = new Date(receivedAt);
  const startOfToday = new Date(receivedAt).setHours(0, 0, 0, 0);
  const coming = dates
    .map((match) => readDate(text, match, receivedAt))
    .find((date) => date && new Date(date) >= startOfToday);

  if (coming) return new Date(coming);
  if (dates.length === 0 && relative === 'tomorrow') day.setDate(day.getDate() + 1);
  return day;
}

function findMeetingTime(text, receivedAt) {
  const plain = text.replace(/https?:\S+/g, '').replace(/\*/g, '');
  const dates = [...plain.matchAll(new RegExp(DATE, 'gi'))];
  const slot = findSlot(plain);
  const clock = findClock(plain);
  const relative = plain.match(/\b(today|tonight|tomorrow)\b/i)?.[1].toLowerCase();
  if (dates.length === 0 && !slot && !clock && !relative) return { at: null, end: null };

  const day = sessionDay(plain, dates, relative, receivedAt);
  const onThatDay = ([hours, minutes]) => new Date(new Date(day).setHours(hours, minutes, 0, 0));

  if (slot) {
    const start = onThatDay(slot.start);
    const end = onThatDay(slot.end);
    if (end <= start) end.setDate(end.getDate() + 1); // it runs past midnight
    return { at: start.toISOString(), end: end.toISOString() };
  }
  return { at: onThatDay(clock ?? [23, 59]).toISOString(), end: null };
}
