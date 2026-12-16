import { useCallback, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { createAssignment, getAssignment, updateAssignment } from '../api/assignments.js';
import ChecklistEditor from '../components/ChecklistEditor.jsx';
import EmailImport from '../components/EmailImport.jsx';
import { ErrorMessage, Loading } from '../components/States.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { useTitle } from '../hooks/useTitle.js';
import { toInputValue } from '../utils/date.js';

const BLANK = { company: '', role: '', deadline: '', link: '', notes: '', checklist: [] };

export default function AssignmentForm() {
  const { id } = useParams();
  const load = useCallback(() => (id ? getAssignment(id) : Promise.resolve(BLANK)), [id]);
  const { data, error, loading, reload } = useLoad(load);

  if (loading) return <Loading />;
  if (error) return <ErrorMessage message={error} onRetry={reload} />;

  return <Fields id={id} initial={{ ...data, deadline: toInputValue(data.deadline) }} />;
}

function Fields({ id, initial }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  useTitle(id ? 'Edit assignment' : 'New assignment');

  // Email text can arrive from the flagged mail page or from the extension (after the #).
  const sharedText =
    location.state?.emailText ?? new URLSearchParams(location.hash.slice(1)).get('email') ?? '';

  const set = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  /** Copy what the parser found, keeping anything it could not find. */
  function applyDraft(draft) {
    setForm((current) => ({
      ...current,
      company: draft.company || current.company,
      role: draft.role || current.role,
      link: draft.link || current.link,
      deadline: toInputValue(draft.deadline) || current.deadline,
      checklist: draft.checklist.length
        ? draft.checklist.map((item) => ({ ...item, key: crypto.randomUUID() }))
        : current.checklist,
    }));
  }

  async function submit(event) {
    event.preventDefault();
    setError(null);
    setErrors({});
    setSaving(true);

    const body = {
      updatedAt: form.updatedAt,
      company: form.company,
      role: form.role,
      deadline: form.deadline ? new Date(form.deadline).toISOString() : '',
      link: form.link,
      notes: form.notes,
      checklist: form.checklist
        .filter((item) => item.text.trim())
        .map(({ _id, text, done }) => ({ _id, text, done })),
    };

    try {
      const saved = id ? await updateAssignment(id, body) : await createAssignment(body);
      navigate(`/assignments/${saved._id}`);
    } catch (failure) {
      setError(failure.message);
      setErrors(failure.details ?? {});
      setSaving(false);
    }
  }

  const input = (field, label, props) => (
    <label className="field">
      {label}
      <input value={form[field]} onChange={(event) => set(field, event.target.value)} {...props} />
      {errors[field] && <span className="field-error">{errors[field]}</span>}
    </label>
  );

  return (
    <>
      <h1>{id ? 'Edit assignment' : 'New assignment'}</h1>
      {!id && <EmailImport initialText={sharedText} initialReceivedAt={location.state?.receivedAt} onDraft={applyDraft} />}

      <form className="sheet" onSubmit={submit}>
        {input('company', 'Company', { required: true, maxLength: 100 })}
        {input('role', 'Role', { required: true, maxLength: 100 })}
        {input('deadline', 'Deadline', { type: 'datetime-local', required: true })}
        {input('link', 'Link (optional)', { type: 'url', maxLength: 500, placeholder: 'https://' })}
        <label className="field">
          Notes (optional)
          <textarea rows="3" maxLength={5000} value={form.notes} onChange={(event) => set('notes', event.target.value)} />
        </label>
        <ChecklistEditor items={form.checklist} onChange={(items) => set('checklist', items)} />
        <ErrorMessage message={error} />
        <div className="actions">
          <button type="submit" className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          <button type="button" onClick={() => navigate(-1)}>Cancel</button>
        </div>
      </form>
    </>
  );
}
