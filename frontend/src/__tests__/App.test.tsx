import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import App from '../App';
import { api } from '../api';

vi.mock('../api', () => ({
  api: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    clearCompleted: vi.fn(),
    reorder: vi.fn(),
  },
}));

const mockApi = api as {
  list: ReturnType<typeof vi.fn>;
  create: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  remove: ReturnType<typeof vi.fn>;
  clearCompleted: ReturnType<typeof vi.fn>;
  reorder: ReturnType<typeof vi.fn>;
};

const TASKS = [
  { id: 1, text: 'Buy milk', completed: false, created_at: '2024-01-01', due_date: null, position: 0 },
  { id: 2, text: 'Walk dog', completed: true,  created_at: '2024-01-02', due_date: null, position: 1 },
];

beforeEach(() => {
  vi.clearAllMocks();
  mockApi.list.mockResolvedValue([...TASKS]);
  mockApi.reorder.mockResolvedValue({ ok: true });
});

describe('App — task display', () => {
  it('renders tasks from the API', async () => {
    render(<App />);
    expect(await screen.findByText('Buy milk')).toBeInTheDocument();
    expect(screen.getByText('Walk dog')).toBeInTheDocument();
  });

  it('shows a global error when the API fails', async () => {
    mockApi.list.mockRejectedValue(new Error('Network error'));
    render(<App />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('shows task count', async () => {
    render(<App />);
    expect(await screen.findByText(/1 task remaining/i)).toBeInTheDocument();
  });
});

describe('App — adding tasks', () => {
  it('adds a task and displays it', async () => {
    const newTask = { id: 3, text: 'New task', completed: false, created_at: '2024-01-03', due_date: null, position: 2 };
    mockApi.create.mockResolvedValue(newTask);
    const user = userEvent.setup();

    render(<App />);
    await screen.findByText('Buy milk');

    await user.type(screen.getByRole('textbox', { name: /new task/i }), 'New task');
    await user.click(screen.getByRole('button', { name: /add/i }));

    expect(mockApi.create).toHaveBeenCalledWith('New task', undefined);
    expect(await screen.findByText('New task')).toBeInTheDocument();
  });

  it('shows validation error for empty input', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('Buy milk');

    await user.click(screen.getByRole('button', { name: /add/i }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(mockApi.create).not.toHaveBeenCalled();
  });

  it('clears the input after a successful add', async () => {
    mockApi.create.mockResolvedValue({ id: 3, text: 'Read', completed: false, created_at: '', due_date: null, position: 2 });
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('Buy milk');

    const input = screen.getByRole('textbox', { name: /new task/i });
    await user.type(input, 'Read');
    await user.click(screen.getByRole('button', { name: /add/i }));
    await waitFor(() => expect(input).toHaveValue(''));
  });
});

describe('App — toggling tasks', () => {
  it('calls update when checkbox is clicked', async () => {
    mockApi.update.mockResolvedValue({ ...TASKS[0], completed: true });
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('Buy milk');

    const checkbox = screen.getByRole('checkbox', { name: /mark "Buy milk"/i });
    await user.click(checkbox);
    expect(mockApi.update).toHaveBeenCalledWith(1, { completed: true });
  });
});

describe('App — deleting tasks', () => {
  it('removes a task from the list', async () => {
    mockApi.remove.mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('Buy milk');

    await user.click(screen.getByRole('button', { name: /delete "Buy milk"/i }));
    expect(mockApi.remove).toHaveBeenCalledWith(1);
    await waitFor(() => expect(screen.queryByText('Buy milk')).not.toBeInTheDocument());
  });
});

describe('App — filtering', () => {
  it('shows only active tasks when "Active" filter is selected', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('Buy milk');

    await user.click(screen.getByRole('button', { name: /^active$/i }));
    expect(screen.getByText('Buy milk')).toBeInTheDocument();
    expect(screen.queryByText('Walk dog')).not.toBeInTheDocument();
  });

  it('shows only completed tasks when "Completed" filter is selected', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('Walk dog');

    await user.click(screen.getByRole('button', { name: /^completed$/i }));
    expect(screen.queryByText('Buy milk')).not.toBeInTheDocument();
    expect(screen.getByText('Walk dog')).toBeInTheDocument();
  });
});

describe('App — clear completed', () => {
  it('clears completed tasks', async () => {
    mockApi.clearCompleted.mockResolvedValue({ deleted: 1 });
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('Walk dog');

    const list = screen.getByRole('list', { name: /task list/i });
    const clearBtn = within(list.closest('.card')!).getByRole('button', { name: /clear completed/i });
    await user.click(clearBtn);

    expect(mockApi.clearCompleted).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByText('Walk dog')).not.toBeInTheDocument());
    expect(screen.getByText('Buy milk')).toBeInTheDocument();
  });
});

describe('App — editing tasks', () => {
  it('updates a task inline on double-click', async () => {
    mockApi.update.mockResolvedValue({ ...TASKS[0], text: 'Buy oat milk' });
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('Buy milk');

    await user.dblClick(screen.getByText('Buy milk'));
    const editInput = screen.getByRole('textbox', { name: /edit task/i });
    await user.clear(editInput);
    await user.type(editInput, 'Buy oat milk');
    await user.keyboard('{Enter}');

    expect(mockApi.update).toHaveBeenCalledWith(1, { text: 'Buy oat milk' });
    expect(await screen.findByText('Buy oat milk')).toBeInTheDocument();
  });
});

describe('App — due dates', () => {
  it('displays the due date on a task', async () => {
    mockApi.list.mockResolvedValue([
      { ...TASKS[0], due_date: '2030-06-15' },
    ]);
    render(<App />);
    expect(await screen.findByText(/Jun 15, 2030/i)).toBeInTheDocument();
  });

  it('shows an "Overdue" badge for past due dates on incomplete tasks', async () => {
    mockApi.list.mockResolvedValue([
      { ...TASKS[0], due_date: '2000-01-01' },
    ]);
    render(<App />);
    expect(await screen.findByText('Overdue')).toBeInTheDocument();
  });

  it('does not show overdue badge for completed tasks', async () => {
    mockApi.list.mockResolvedValue([
      { ...TASKS[1], due_date: '2000-01-01' }, // completed = true
    ]);
    render(<App />);
    await screen.findByText('Walk dog');
    expect(screen.queryByText('Overdue')).not.toBeInTheDocument();
  });
});
