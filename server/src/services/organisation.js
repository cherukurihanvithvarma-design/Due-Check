// Mail from a company or college itself, not from a job board writing about one.
const JOB_BOARDS = /linkedin|naukri|glassdoor|unstop|internshala|indeed|foundit/i;
const COMPANIES = /\b(?:tcs|tcsion|accenture|infosys|wipro|cognizant|capgemini|deloitte|springboard)/i;
const COLLEGE = /\.(?:edu|edu\.in|ac\.in)$/i;
const PLACEMENT = /offer letter|post offer|campus (?:drive|recruitment)|placement|interview|shortlist|onboarding/i;

export function isOrganisation({ from = '', address = '', title = '' }) {
  if (JOB_BOARDS.test(`${from} ${address}`)) return false;
  return COMPANIES.test(`${from} ${address} ${title}`) || COLLEGE.test(address) || PLACEMENT.test(title);
}
