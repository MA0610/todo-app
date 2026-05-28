import { useState, useRef, useEffect, type KeyboardEvent } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Task } from '../api';
import { localToday, formatDueDate } from '../utils/date';

interface Props {
  task: Task;
  onToggle: (id: number, completed: boolean) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  onEdit: (id: number, text: string) => Promise<void>;
}

export default function TaskItem({ task, onToggle, onDelete, onEdit }: Props) {
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(task.text);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
  });

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  async function commitEdit() {
    const trimmed = editText.trim();
    if (!trimmed) {
      setError('Task cannot be empty');
      return;
    }
    try {
      await onEdit(task.id, trimmed);
      setEditing(false);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    }
  }

  function cancelEdit() {
    setEditText(task.text);
    setError('');
    setEditing(false);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') commitEdit();
    if (e.key === 'Escape') cancelEdit();
  }

  const today = localToday();
  const isOverdue = !task.completed && task.due_date !== null && task.due_date < today;
  const isDueToday = !task.completed && task.due_date === today;

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  let className = 'task-item';
  if (task.completed) className += ' completed';
  if (isOverdue) className += ' overdue';
  if (isDueToday) className += ' due-today';

  return (
    <li ref={setNodeRef} style={style} className={className}>
      <button
        className="drag-handle"
        {...attributes}
        {...listeners}
        aria-label="Drag to reorder"
        tabIndex={0}
      >
        ⠿
      </button>

      <input
        type="checkbox"
        checked={task.completed}
        onChange={() => onToggle(task.id, !task.completed)}
        aria-label={`Mark "${task.text}" as ${task.completed ? 'incomplete' : 'complete'}`}
      />

      <span className="task-body">
        {editing ? (
          <span className="edit-wrapper">
            <input
              ref={inputRef}
              className="edit-input"
              value={editText}
              onChange={(e) => {
                setEditText(e.target.value);
                if (error) setError('');
              }}
              onKeyDown={handleKeyDown}
              onBlur={commitEdit}
              aria-label="Edit task"
            />
            {error && <span className="field-error" role="alert">{error}</span>}
          </span>
        ) : (
          <span
            className="task-text"
            onDoubleClick={() => setEditing(true)}
            title="Double-click to edit"
          >
            {task.text}
          </span>
        )}

        {task.due_date && (
          <span className="due-date" aria-label={`Due ${formatDueDate(task.due_date)}`}>
            {isOverdue && <span className="due-badge overdue-badge">Overdue</span>}
            {isDueToday && <span className="due-badge today-badge">Today</span>}
            {formatDueDate(task.due_date)}
          </span>
        )}
      </span>

      <span className="task-actions">
        {!editing && (
          <button
            className="btn-icon"
            onClick={() => setEditing(true)}
            aria-label={`Edit "${task.text}"`}
          >
            ✏️
          </button>
        )}
        <button
          className="btn-icon btn-delete"
          onClick={() => onDelete(task.id)}
          aria-label={`Delete "${task.text}"`}
        >
          ✕
        </button>
      </span>
    </li>
  );
}
