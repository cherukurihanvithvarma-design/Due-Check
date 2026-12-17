// A pre-intimation check: "I will get a mail from Accenture in the next 10 days".
// Plain rules read who is expected and until when, and the app shows both so you can check.
import { findDeadline } from './emailParser.js';
import { isJobBoard } from './organisation.js';

const DAY = 24 * 3_600_000;
const EARLIER = 30 * DAY; // the mail may already be sitting in your inbox or spam
const UNITS = { day: 1, week: 7, month: 31 };
const NUMBERS = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10, couple: 2, few: 5 };

// The name follows "from", "by" or "of" and ends where the rest of the sentence begins.
const NAME_ENDS = [
  'company', 'in', 'within', 'by', 'before', 'till', 'until', 'this', 'next', 'the coming', 'the following',
  'on', 'for', 'about', 'regarding', 'so', 'kindly', 'please', 'and (?:flag|notify|tell|remind)',
];
const NAMED = new RegExp(
  String.raw`\b(?:from|by|of)\s+(.+?)(?=\s+(?:${NAME_ENDS.join('|')})\b|\s*[,.;!?]|\s*$)`,
  'gi',
);
const NOT_A_NAME = /^(?:the\b|a |an |next\b|end\b|this\b|tomorrow|today|tonight|\d|them$|me$)/i;

export function findNames(sentence) {
  const quoted = [...sentence.matchAll(/["“]([^"”]{2,60})["”]/g)].map((match) => match[1]);
  const found = quoted.length > 0 ? quoted : [...sentence.matchAll(NAMED)].map((match) => match[1]);
  const names = found
    .flatMap((name) => name.split(/\s+(?:or|and)\s+|\s*&\s*/i))
    .map((name) => name.replace(/^(?:a|an|the)\s+/i, '').trim())
    .filter((name) => name.length > 1 && name.length <= 60 && !NOT_A_NAME.test(name));
  return [...new Set(names)].slice(0, 5);
}

// "next 10 days", "within a week", "in the coming two months".
const NUMBER_WORDS = 'a|one|two|three|four|five|six|seven|ten|couple of|few';
const SPAN = new RegExp(
  String.raw`\b(?:next|coming|following|within|in)\s+(?:the\s+)?(?:next\s+)?(\d{1,3}|${NUMBER_WORDS})\s+(day|week|month)s?\b`,
);

const endOfDay = (date) => new Date(date.setHours(23, 59, 59, 999));

export function findUntil(sentence, now = new Date()) {
  const text = sentence.toLowerCase();
  const later = (days) => endOfDay(new Date(now.getTime() + days * DAY));

  const month = text.match(/end of (?:the |this )?(next )?month/);
  if (month) return endOfDay(new Date(now.getFullYear(), now.getMonth() + (month[1] ? 2 : 1), 0));

  const span = text.match(SPAN);
  if (span) return later((Number(span[1]) || NUMBERS[span[1].split(' ')[0]]) * UNITS[span[2]]);

  if (/\btomorrow\b/.test(text)) return later(1);
  if (/\btoday\b|\btonight\b/.test(text)) return later(0);
  if (/this week/.test(text)) return later(7);
  if (/(?:next|coming|following) week/.test(text)) return later(14);
  if (/(?:next|coming|following) month/.test(text)) return later(62);

  const written = findDeadline(sentence, now);
  return written ? endOfDay(new Date(written)) : later(30);
}

const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Is this the mail a check is waiting for? The name may be anywhere: sender, subject, text or link. */
export function matches(watch, mail) {
  const received = new Date(mail.receivedAt ?? mail.createdAt ?? Date.now());
  if (received < new Date(watch.createdAt) - EARLIER || received > watch.until) return false;

  return watch.names.some((name) => {
    // A job board mentioning the company is not the company writing to you.
    if (isJobBoard(mail) && !isJobBoard({ from: name })) return false;
    const anywhere = new RegExp(`\\b${escape(name)}\\b`, 'i');
    const joined = name.replace(/\s+/g, '').toLowerCase(); // as written in a web address
    return (
      anywhere.test(`${mail.from} ${mail.address} ${mail.title} ${mail.text} ${mail.link}`) ||
      `${mail.address} ${mail.link}`.toLowerCase().includes(joined)
    );
  });
}

/** The first name that a mail answers to, or null. */
export const expectedName = (watches, mail) => watches.find((watch) => matches(watch, mail))?.names.join(', ') ?? null;
