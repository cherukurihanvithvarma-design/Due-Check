export default function ChecklistEditor({ items, onChange }) {
  const update = (index, text) =>
    onChange(items.map((item, i) => (i === index ? { ...item, text } : item)));
  const remove = (index) => onChange(items.filter((_, i) => i !== index));
  const add = () => onChange([...items, { key: crypto.randomUUID(), text: '', done: false }]);

  return (
    <fieldset>
      <legend>Checklist: what you have to submit</legend>
      {items.map((item, index) => (
        <div className="row" key={item._id ?? item.key}>
          <input
            aria-label={`Checklist item ${index + 1}`}
            value={item.text}
            maxLength={500}
            onChange={(event) => update(index, event.target.value)}
          />
          <button type="button" aria-label={`Remove item ${index + 1}`} onClick={() => remove(index)}>×</button>
        </div>
      ))}
      <button type="button" onClick={add}>Add item</button>
    </fieldset>
  );
}
