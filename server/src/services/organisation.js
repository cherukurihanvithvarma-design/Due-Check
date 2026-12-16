// Mail from a company or college itself, not from a job board writing about one.
const JOB_BOARDS = /linkedin|naukri|glassdoor|unstop|internshala|indeed|foundit/i;
const COMPANIES = /\b(?:tcs|tcsion|accenture|infosys|wipro|cognizant|capgemini|deloitte|springboard)/i;
const COLLEGE = /\.(?:edu|edu\.in|ac\.in)$/i;
const PLACEMENT = /offer letter|post offer|campus (?:drive|recruitment)|placement|interview|shortlist|onboarding/i;

// What a company sends about your own candidature, whether or not you have heard of it.
const RECRUITING =
  /recruit|placement drive|campus (?:drive|placement)|hiring process|your (?:job )?(?:application|candidature|profile)|application (?:received|submitted)|interview|shortlist|you (?:have been|are) selected|offer letter|post[- ]offer|onboarding|hall ticket|admit card|online (?:test|assessment)|(?:assessment|exam|test|registration) (?:link|credentials?|schedule|slot)|complete your registration/i;

export const isJobBoard = ({ from = '', address = '' }) => JOB_BOARDS.test(`${from} ${address}`);

/** Is this about a job you are in the running for? Mailing lists must say so in the subject. */
export function isRecruiting({ title = '', text = '', ...sender }) {
  if (isJobBoard(sender)) return false;
  return RECRUITING.test(/unsubscribe/i.test(text) ? title : `${title} ${text.slice(0, 600)}`);
}

export function isOrganisation({ from = '', address = '', title = '' }) {
  if (JOB_BOARDS.test(`${from} ${address}`)) return false;
  return COMPANIES.test(`${from} ${address} ${title}`) || COLLEGE.test(address) || PLACEMENT.test(title);
}
