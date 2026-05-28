import request from 'supertest';
import path from 'path';
import fs from 'fs';

const TEST_DB = path.join(__dirname, 'test.db');
process.env.DB_PATH = TEST_DB;

import app from '../src/index';

afterAll(() => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
});

describe('GET /api/tasks', () => {
  it('returns an empty array initially', async () => {
    const res = await request(app).get('/api/tasks');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});

describe('POST /api/tasks', () => {
  it('creates a task and returns it', async () => {
    const res = await request(app).post('/api/tasks').send({ text: 'Buy milk' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ text: 'Buy milk', completed: false });
    expect(res.body.id).toBeDefined();
  });

  it('creates a task with a due date', async () => {
    const res = await request(app).post('/api/tasks').send({ text: 'File taxes', due_date: '2026-04-15' });
    expect(res.status).toBe(201);
    expect(res.body.due_date).toBe('2026-04-15');
  });

  it('rejects an invalid due_date format', async () => {
    const res = await request(app).post('/api/tasks').send({ text: 'Bad date', due_date: 'tomorrow' });
    expect(res.status).toBe(400);
  });

  it('rejects an empty text', async () => {
    const res = await request(app).post('/api/tasks').send({ text: '   ' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  it('rejects missing text field', async () => {
    const res = await request(app).post('/api/tasks').send({});
    expect(res.status).toBe(400);
  });
});

describe('PUT /api/tasks/:id', () => {
  let taskId: number;

  beforeEach(async () => {
    const res = await request(app).post('/api/tasks').send({ text: 'Test task' });
    taskId = res.body.id;
  });

  it('toggles completed to true', async () => {
    const res = await request(app).put(`/api/tasks/${taskId}`).send({ completed: true });
    expect(res.status).toBe(200);
    expect(res.body.completed).toBe(true);
  });

  it('toggles completed back to false', async () => {
    await request(app).put(`/api/tasks/${taskId}`).send({ completed: true });
    const res = await request(app).put(`/api/tasks/${taskId}`).send({ completed: false });
    expect(res.body.completed).toBe(false);
  });

  it('updates text', async () => {
    const res = await request(app).put(`/api/tasks/${taskId}`).send({ text: 'Updated text' });
    expect(res.status).toBe(200);
    expect(res.body.text).toBe('Updated text');
  });

  it('sets a due date', async () => {
    const res = await request(app).put(`/api/tasks/${taskId}`).send({ due_date: '2026-12-31' });
    expect(res.status).toBe(200);
    expect(res.body.due_date).toBe('2026-12-31');
  });

  it('clears a due date with null', async () => {
    await request(app).put(`/api/tasks/${taskId}`).send({ due_date: '2026-12-31' });
    const res = await request(app).put(`/api/tasks/${taskId}`).send({ due_date: null });
    expect(res.body.due_date).toBeNull();
  });

  it('rejects empty text update', async () => {
    const res = await request(app).put(`/api/tasks/${taskId}`).send({ text: '' });
    expect(res.status).toBe(400);
  });

  it('returns 404 for unknown id', async () => {
    const res = await request(app).put('/api/tasks/99999').send({ completed: true });
    expect(res.status).toBe(404);
  });
});

describe('PUT /api/tasks/order', () => {
  it('reorders tasks and persists the new order', async () => {
    const a = await request(app).post('/api/tasks').send({ text: 'A' });
    const b = await request(app).post('/api/tasks').send({ text: 'B' });
    const c = await request(app).post('/api/tasks').send({ text: 'C' });

    // Reverse the order: C, B, A
    const ids = [c.body.id, b.body.id, a.body.id];
    const reorder = await request(app).put('/api/tasks/order').send({ ids });
    expect(reorder.status).toBe(200);

    const list = await request(app).get('/api/tasks');
    const texts = list.body.map((t: { text: string }) => t.text);
    expect(texts.indexOf('C')).toBeLessThan(texts.indexOf('B'));
    expect(texts.indexOf('B')).toBeLessThan(texts.indexOf('A'));
  });

  it('rejects a non-array ids field', async () => {
    const res = await request(app).put('/api/tasks/order').send({ ids: 'bad' });
    expect(res.status).toBe(400);
  });
});

describe('DELETE /api/tasks/:id', () => {
  it('deletes an existing task', async () => {
    const create = await request(app).post('/api/tasks').send({ text: 'To delete' });
    const res = await request(app).delete(`/api/tasks/${create.body.id}`);
    expect(res.status).toBe(204);
  });

  it('returns 404 for unknown id', async () => {
    const res = await request(app).delete('/api/tasks/99999');
    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/tasks/completed', () => {
  it('clears only completed tasks', async () => {
    await request(app).post('/api/tasks').send({ text: 'Active task' });
    const created = await request(app).post('/api/tasks').send({ text: 'Done task' });
    await request(app).put(`/api/tasks/${created.body.id}`).send({ completed: true });

    const del = await request(app).delete('/api/tasks/completed');
    expect(del.status).toBe(200);
    expect(del.body.deleted).toBeGreaterThanOrEqual(1);

    const list = await request(app).get('/api/tasks');
    const texts = list.body.map((t: { text: string }) => t.text);
    expect(texts).toContain('Active task');
    expect(texts).not.toContain('Done task');
  });
});
