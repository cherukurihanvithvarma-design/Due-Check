import { useState } from 'react';
import { getKeywords, saveKeywords } from '../api/mail.js';
import { useLoad } from '../hooks/useLoad.js';
import { ErrorMessage, Loading } from './States.jsx';

const toList = (text) => text.split(',').map((entry) => entry.trim()).filter(Boolean);

/** The pinned words and senders the extension looks for. */
export default function KeywordEditor() {
  const { data, error, loading, reload } = useLoad(getKeywords);

  if (loading) return <Loading />;
  if (error) return <ErrorMessage message={error} onRetry={reload} />;
  return <KeywordForm initial={data} />;
}

function KeywordForm({ initial }) {
  const [words, setWords] = useState(initial.words.join(', '));
  const [senders, setSenders] = useState(initial.senders.join(', '));
  const [result, setResult] = useState({});

  async function submit(event) {
    event.preventDefault();
    try {
      const saved = await saveKeywords({ words: toList(words), senders: toList(senders) });
      setWords(saved.words.join(', '));
      setSenders(saved.senders.join(', '));
      setResult({ message: 'Saved' });
    } catch (failure) {
      setResult({ error: failure.message });
    }
  }

  return (
    <form className="sheet" onSubmit={submit}>
      <h2>What to flag</h2>
      <label className="field">
        Words, separated by commas
        <input value={words} onChange={(event) => setWords(event.target.value)} />
      </label>
      <label className="field">
        Senders or domains, separated by commas
        <input value={senders} placeholder="hr@company.com, company.com" onChange={(event) => setSenders(event.target.value)} />
      </label>
      <button type="submit">Save list</button>
      {result.message && <p className="success" role="status">{result.message}</p>}
      <ErrorMessage message={result.error} />
    </form>
  );
}
