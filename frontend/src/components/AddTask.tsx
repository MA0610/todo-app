import { useState, type FormEvent } from 'react';

interface Props {
  onAdd: (text: string, dueDate?: string) => Promise<void>;
}

export default function AddTask({ onAdd }: Props) {
  const [text, setText] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      setError('Task cannot be empty');
      return;
    }
    setError('');
    try {
      await onAdd(trimmed, dueDate || undefined);
      setText('');
      setDueDate('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add task');
    }
  }

  return (
    <form className="add-task" onSubmit={handleSubmit}>
      <input
        type="text"
        placeholder="What needs to be done?"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (error) setError('');
        }}
        aria-label="New task"
      />
      <input
        type="date"
        value={dueDate}
        onChange={(e) => setDueDate(e.target.value)}
        aria-label="Due date"
        title="Due date (optional)"
      />
      <button type="submit">Add</button>
      {error && <p className="field-error" role="alert">{error}</p>}
    </form>
  );
}
