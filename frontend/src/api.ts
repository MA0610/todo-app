export interface Task {
  id: number;
  text: string;
  completed: boolean;
  created_at: string;
  due_date: string | null;
  position: number;
}

const BASE = '/api/tasks';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed: ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  list: () => request<Task[]>(BASE),

  create: (text: string, due_date?: string) =>
    request<Task>(BASE, { method: 'POST', body: JSON.stringify({ text, due_date: due_date ?? null }) }),

  update: (id: number, patch: Partial<Pick<Task, 'text' | 'completed' | 'due_date'>>) =>
    request<Task>(`${BASE}/${id}`, { method: 'PUT', body: JSON.stringify(patch) }),

  remove: (id: number) => request<void>(`${BASE}/${id}`, { method: 'DELETE' }),

  clearCompleted: () =>
    request<{ deleted: number }>(`${BASE}/completed`, { method: 'DELETE' }),

  reorder: (ids: number[]) =>
    request<{ ok: boolean }>(`${BASE}/order`, { method: 'PUT', body: JSON.stringify({ ids }) }),
};
