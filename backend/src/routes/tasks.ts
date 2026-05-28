import { Router, Request, Response } from 'express';
import db from '../db';

const router = Router();

interface TaskRow {
  id: number;
  text: string;
  completed: number;
  created_at: string;
  due_date: string | null;
  position: number;
}

function toTask(row: TaskRow) {
  return { ...row, completed: row.completed === 1 };
}

// GET /api/tasks
router.get('/', (_req: Request, res: Response) => {
  const tasks = db
    .prepare('SELECT * FROM tasks ORDER BY position ASC, created_at ASC')
    .all() as unknown as TaskRow[];
  res.json(tasks.map(toTask));
});

// POST /api/tasks
router.post('/', (req: Request, res: Response) => {
  const text = (req.body?.text ?? '').trim();
  if (!text) {
    res.status(400).json({ error: 'Task text is required' });
    return;
  }

  const due_date = req.body?.due_date ?? null;
  if (due_date !== null && !/^\d{4}-\d{2}-\d{2}$/.test(due_date)) {
    res.status(400).json({ error: 'due_date must be YYYY-MM-DD' });
    return;
  }

  const maxPos = (db.prepare('SELECT COALESCE(MAX(position), -1) + 1 AS next FROM tasks').get() as { next: number }).next;
  const result = db
    .prepare('INSERT INTO tasks (text, due_date, position) VALUES (?, ?, ?)')
    .run(text, due_date, maxPos);

  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(result.lastInsertRowid) as unknown as TaskRow;
  res.status(201).json(toTask(task));
});

// PUT /api/tasks/order  — must come before /:id
router.put('/order', (req: Request, res: Response) => {
  const { ids } = req.body ?? {};
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'number')) {
    res.status(400).json({ error: 'ids must be an array of numbers' });
    return;
  }
  const update = db.prepare('UPDATE tasks SET position = ? WHERE id = ?');
  ids.forEach((id: number, index: number) => update.run(index, id));
  res.json({ ok: true });
});

// PUT /api/tasks/:id
router.put('/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id) as unknown as TaskRow | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Task not found' });
    return;
  }

  const { text, completed, due_date } = req.body ?? {};

  if (text !== undefined) {
    const trimmed = String(text).trim();
    if (!trimmed) {
      res.status(400).json({ error: 'Task text cannot be empty' });
      return;
    }
    db.prepare('UPDATE tasks SET text = ? WHERE id = ?').run(trimmed, id);
  }

  if (completed !== undefined) {
    db.prepare('UPDATE tasks SET completed = ? WHERE id = ?').run(completed ? 1 : 0, id);
  }

  if (due_date !== undefined) {
    if (due_date !== null && !/^\d{4}-\d{2}-\d{2}$/.test(due_date)) {
      res.status(400).json({ error: 'due_date must be YYYY-MM-DD or null' });
      return;
    }
    db.prepare('UPDATE tasks SET due_date = ? WHERE id = ?').run(due_date, id);
  }

  const updated = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id) as unknown as TaskRow;
  res.json(toTask(updated));
});

// DELETE /api/tasks/completed  — must come before /:id
router.delete('/completed', (_req: Request, res: Response) => {
  const result = db.prepare('DELETE FROM tasks WHERE completed = 1').run();
  res.json({ deleted: result.changes });
});

// DELETE /api/tasks/:id
router.delete('/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Task not found' });
    return;
  }
  res.status(204).send();
});

export default router;
