import { anyOf } from './phrases.js';

// Mail from a company or college itself, not from a job board writing about one.
const JOB_BOARDS = anyOf(['linkedin', 'naukri', 'glassdoor', 'unstop', 'internshala', 'indeed(?:e?mail)?', 'foundit'], 'both');
// Only the start must match, so "springboard" also finds "Springboard Mentor".
const COMPANIES = anyOf(['tcs', 'tcsion', 'accenture', 'infosys', 'wipro', 'cognizant', 'capgemini', 'deloitte', 'springboard'], 'start');
const COLLEGE = /\.(?:edu|edu\.in|ac\.in)$/i; // an address ending in .edu, .edu.in or .ac.in
const PLACEMENT = anyOf([
  'offer letter',
  'post offer',
  'campus (?:drive|recruitment)',
  'placement',
  'interview',
  'shortlist',
  'onboarding',
]);

// What a company sends about your own candidature, whether or not you have heard of it.
const RECRUITING = anyOf([
  'recruit',
  'placement drive',
  'campus (?:drive|placement)',
  'hiring process',
  'your (?:job )?(?:application|candidature|profile)',
  'application (?:received|submitted)',
  '(?:technical|coding|cognitive|aptitude|communication) assessment',
  'you(?: have|.ve) cleared',
  'interview',
  'shortlist',
  'you (?:have been|are) selected',
  'offer letter',
  'post[- ]offer',
  'onboarding',
  'hall ticket',
  'admit card',
  'online (?:test|assessment)',
  '(?:assessment|exam|test|registration) (?:link|credentials?|schedule|slot)',
  'complete your registration',
]);

// "Do it now" with no date: the words for hurry, next to something you would lose by missing.
const HURRY = anyOf([
  'immediately',
  'right away',
  'right now',
  'as soon as possible',
  'asap',
  'within (?:the next )?\\d{1,3} ?(?:minutes?|mins?|hours?|hrs?)',
  '(?:expires|closes|ends) (?:today|tonight|soon)',
  'disqualif\\w*',
], 'start');
const AT_STAKE = anyOf(['assessment', 'exam', 'online test', 'coding test', 'interview', 'registration', 'round \\d'], 'both');

export const isJobBoard = ({ from = '', address = '' }) => JOB_BOARDS.test(`${from} ${address}`);

/** Is this about a job you are in the running for? Mailing lists must say so in the subject. */
export function isRecruiting({ title = '', text = '', ...sender }) {
  if (isJobBoard(sender)) return false;
  return RECRUITING.test(/unsubscribe/i.test(text) ? title : `${title} ${text.slice(0, 600)}`);
}

export function isUrgent({ title = '', text = '', ...sender }) {
  if (isJobBoard(sender)) return false;
  const words = /unsubscribe/i.test(text) ? title : `${title} ${text.slice(0, 1000)}`;
  return HURRY.test(words) && AT_STAKE.test(words);
}

export function isOrganisation({ from = '', address = '', title = '' }) {
  if (JOB_BOARDS.test(`${from} ${address}`)) return false;
  return COMPANIES.test(`${from} ${address} ${title}`) || COLLEGE.test(address) || PLACEMENT.test(title);
}
