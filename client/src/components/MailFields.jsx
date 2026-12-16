import { KINDS } from '../utils/categories.js';
import { toInputValue } from '../utils/date.js';

/** The facts read from a mail, all correctable. Used for new drafts and saved mail. */
export default function MailFields({ mail, onChange }) {
  const set = (field) => (event) => onChange({ ...mail, [field]: event.target.value });

  return (
    <div className="fields">
      <label className="field wide">
        What it is about
        <input value={mail.title} maxLength={200} required onChange={set('title')} />
      </label>
      <label className="field">
        Kind of mail
        <input value={mail.category} list="kinds" maxLength={40} placeholder="Pick one or type a new kind" onChange={set('category')} />
        <datalist id="kinds">
          {KINDS.map((kind) => <option key={kind} value={kind} />)}
        </datalist>
      </label>
      <label className="field">
        Deadline
        <input
          type="datetime-local"
          value={toInputValue(mail.deadline)}
          onChange={(event) =>
            onChange({ ...mail, deadline: event.target.value ? new Date(event.target.value).toISOString() : null })
          }
        />
      </label>
      <label className="field">
        From
        <input value={mail.from} maxLength={200} onChange={set('from')} />
      </label>
      <label className="field">
        Link
        <input type="url" value={mail.link} maxLength={1000} placeholder="No link found" onChange={set('link')} />
      </label>
    </div>
  );
}
