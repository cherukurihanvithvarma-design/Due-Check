import { useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { listMails } from '../api/mails.js';
import MailList from '../components/MailList.jsx';
import PreCheck from '../components/PreCheck.jsx';
import { ErrorMessage, Loading } from '../components/States.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { useTitle } from '../hooks/useTitle.js';
import { toRange } from '../utils/date.js';

const HEADINGS = { mattered: '⭐ Important in these dates', high: '🔥 Do these first', medium: '⏳ On the horizon', company: '🏢 From companies and college', low: '📬 Everything else', missed: '🫠 Slipped past' };
// Important first. In the ordinary mail, companies and college come before the rest.
const ORDER = ['mattered', 'high', 'medium', 'company', 'low', 'missed'];

function groupOf({ severity: { level }, organisation, mattered }, filtered) {
  // Looking back over chosen dates, what mattered then stays on top, expired or not.
  if (filtered) return mattered || level === 'high' || level === 'medium' ? 'mattered' : 'low';
  return organisation && (level === 'low' || level === 'missed') ? 'company' : level;
}

const newestFirst = (a, b) => new Date(b.receivedAt) - new Date(a.receivedAt);

/** The months in the chosen dates that have no saved mail at all, so they were never scanned. */
function unscannedMonths(from, to, mails) {
  const key = (date) => `${date.getFullYear()}-${date.getMonth()}`;
  // A mail pasted by hand is dated the day it was pasted, so it says nothing about a scan.
  const have = new Set(mails.filter((mail) => mail.source !== 'taught').map((mail) => key(new Date(mail.receivedAt))));
  const now = new Date();
  const end = to ? new Date(`${to}T00:00`) : now;
  const names = [];
  for (let month = new Date(`${from || to}T00:00`); month <= end && month <= now; month = new Date(month.getFullYear(), month.getMonth() + 1, 1)) {
    if (!have.has(key(month))) names.push(month.toLocaleString('en', { month: 'long', year: 'numeric' }));
  }
  return names.length > 6 ? [`${names.length} months`] : names;
}

export default function Flagged() {
  // The dates live in the address, so the extension can open this page already filtered.
  const [params, setParams] = useSearchParams();
  // A date typed into the address that is not a real date is ignored.
  const real = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value ?? '') && !Number.isNaN(Date.parse(value)) ? value : '');
  const from = real(params.get('from'));
  // A last day before the first day cannot be meant, so it is ignored.
  const lastDay = real(params.get('to'));
  const to = from && lastDay && lastDay < from ? '' : lastDay;
  const load = useCallback(() => listMails(toRange(from, to)), [from, to]);
  const { data, error, loading, reload } = useLoad(load);
  const filtered = from !== '' || to !== '';
  const choose = (name) => (event) =>
    setParams({ ...(from && { from }), ...(to && { to }), [name]: event.target.value }, { replace: true });
  const mails = (data ?? []).filter((mail) => mail.severity.level !== 'done');
  // At 1,000 the list is cut, so a month that looks empty may only be older than the cut.
  const cutOff = Boolean(filtered && data && data.length >= 1000);
  const missing = filtered && data && !cutOff ? unscannedMonths(from, to, data) : [];
  const urgent = mails.filter((mail) => mail.severity.level === 'high').length;
  useTitle('Flagged');

  return (
    <>
      {/* A scan opens this page in a new tab, which has no history, so the way back is here. */}
      {filtered && <button type="button" className="back" onClick={() => setParams({})}>← Back to all flagged</button>}
      <h1>{urgent === 0 ? 'All calm for now ☕' : `${urgent} ${urgent === 1 ? 'thing wants' : 'things want'} you 👀`}</h1>
      <p className="muted">Important mail is on top. The rest can wait its turn.</p>

      <PreCheck onChange={reload} />

      <div className="between">
        <label>From <input type="date" value={from} max={to || undefined} onChange={choose('from')} /></label>
        <label>To <input type="date" value={to} min={from || undefined} onChange={choose('to')} /></label>
      </div>
      {filtered && data && <p className="muted">{mails.length} mails received in these dates, {mails.filter((mail) => groupOf(mail, true) === 'mattered').length} important.</p>}

      {loading && <Loading />}
      <ErrorMessage message={error} onRetry={reload} />
      {cutOff && <p className="muted">Showing the newest 1,000 mails of these dates. Pick a shorter range to see the rest.</p>}
      {missing.length > 0 && (
        <p className="state">Nothing saved for {missing.join(', ')}. Scan {missing.length === 1 && !missing[0].endsWith('months') ? 'it' : 'them'} from the extension: pick "One month" and press Scan Gmail.</p>
      )}
      {data && mails.length === 0 && filtered && missing.length === 0 && (
        <p className="state">Nothing saved from these dates. Scan them from the extension.</p>
      )}
      {data && mails.length === 0 && !filtered && (
        <p className="state">
          Nothing needs you right now. <Link to="/teach">Teach me a mail</Link> and I will watch for others like it.
        </p>
      )}

      {ORDER.map((level) => {
        // Looking back over dates, the newest mail comes first: December, then November.
        const group = mails.filter((mail) => groupOf(mail, filtered) === level);
        if (filtered) group.sort(newestFirst);
        return (
          group.length > 0 && (
            <section key={level} className={`group ${level}`}>
              <h2>{HEADINGS[level]}</h2>
              <MailList mails={group} onChange={reload} />
            </section>
          )
        );
      })}
    </>
  );
}
