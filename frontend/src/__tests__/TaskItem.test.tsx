import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, afterEach } from 'vitest';
import TaskItem from '../components/TaskItem';
import type { Task } from '../api';

afterEach(() => vi.useRealTimers());

const base: Task = {
  id: 1,
  text: 'Test task',
  completed: false,
  created_at: '2024-01-01',
  due_date: null,
  position: 0,
};

const noop = async () => {};

// Helper: local YYYY-MM-DD for a given Date
function toLocal(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}

describe('TaskItem — no due date', () => {
  it('renders without any due date element', () => {
    render(<TaskItem task={base} onToggle={noop} onDelete={noop} onEdit={noop} />);
    expect(screen.queryByLabelText(/due/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Overdue')).not.toBeInTheDocument();
    expect(screen.queryByText('Today')).not.toBeInTheDocument();
  });
});

describe('TaskItem — future due date', () => {
  it('displays the formatted date', () => {
    const task = { ...base, due_date: '2099-06-15' };
    render(<TaskItem task={task} onToggle={noop} onDelete={noop} onEdit={noop} />);
    expect(screen.getByLabelText(/Due Jun 15, 2099/i)).toBeInTheDocument();
  });

  it('shows no Overdue or Today badge', () => {
    const task = { ...base, due_date: '2099-12-31' };
    render(<TaskItem task={task} onToggle={noop} onDelete={noop} onEdit={noop} />);
    expect(screen.queryByText('Overdue')).not.toBeInTheDocument();
    expect(screen.queryByText('Today')).not.toBeInTheDocument();
  });
});

describe('TaskItem — overdue', () => {
  it('shows Overdue badge for a past date on an incomplete task', () => {
    const task = { ...base, due_date: '2000-01-01' };
    render(<TaskItem task={task} onToggle={noop} onDelete={noop} onEdit={noop} />);
    expect(screen.getByText('Overdue')).toBeInTheDocument();
  });

  it('applies .overdue class to the list item', () => {
    const task = { ...base, due_date: '2000-01-01' };
    const { container } = render(<TaskItem task={task} onToggle={noop} onDelete={noop} onEdit={noop} />);
    expect(container.querySelector('li.overdue')).toBeInTheDocument();
  });

  it('does NOT show Overdue badge when task is completed', () => {
    const task = { ...base, completed: true, due_date: '2000-01-01' };
    render(<TaskItem task={task} onToggle={noop} onDelete={noop} onEdit={noop} />);
    expect(screen.queryByText('Overdue')).not.toBeInTheDocument();
  });
});

describe('TaskItem — due today', () => {
  it('shows Today badge and no Overdue badge', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 4, 27, 10, 0, 0)); // May 27 2026 10am local
    const today = toLocal(new Date());

    const task = { ...base, due_date: today };
    render(<TaskItem task={task} onToggle={noop} onDelete={noop} onEdit={noop} />);

    expect(screen.getByText('Today')).toBeInTheDocument();
    expect(screen.queryByText('Overdue')).not.toBeInTheDocument();
  });

  it('does NOT show Today badge when task is completed', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 4, 27, 10, 0, 0));
    const today = toLocal(new Date());

    const task = { ...base, completed: true, due_date: today };
    render(<TaskItem task={task} onToggle={noop} onDelete={noop} onEdit={noop} />);

    expect(screen.queryByText('Today')).not.toBeInTheDocument();
  });

  it('is not marked overdue even when UTC date is already tomorrow', () => {
    vi.useFakeTimers();
    // 11:30pm local time on May 27 in a UTC-5 zone = 04:30 UTC May 28
    // toISOString() would give "2026-05-28" — the old bug
    // We simulate by setting local time late at night; localToday() must still return today
    vi.setSystemTime(new Date(2026, 4, 27, 23, 30, 0)); // May 27 11:30pm local
    const today = toLocal(new Date());

    const task = { ...base, due_date: today };
    render(<TaskItem task={task} onToggle={noop} onDelete={noop} onEdit={noop} />);

    expect(screen.queryByText('Overdue')).not.toBeInTheDocument();
    expect(screen.getByText('Today')).toBeInTheDocument();
  });
});

describe('TaskItem — interactions', () => {
  it('calls onToggle when checkbox is clicked', async () => {
    const onToggle = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<TaskItem task={base} onToggle={onToggle} onDelete={noop} onEdit={noop} />);

    await user.click(screen.getByRole('checkbox'));
    expect(onToggle).toHaveBeenCalledWith(1, true);
  });

  it('calls onDelete when delete button is clicked', async () => {
    const onDelete = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<TaskItem task={base} onToggle={noop} onDelete={onDelete} onEdit={noop} />);

    await user.click(screen.getByRole('button', { name: /delete/i }));
    expect(onDelete).toHaveBeenCalledWith(1);
  });

  it('enters edit mode on double-click and calls onEdit on Enter', async () => {
    const onEdit = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<TaskItem task={base} onToggle={noop} onDelete={noop} onEdit={onEdit} />);

    await user.dblClick(screen.getByText('Test task'));
    const input = screen.getByRole('textbox', { name: /edit task/i });
    await user.clear(input);
    await user.type(input, 'Updated');
    await user.keyboard('{Enter}');

    expect(onEdit).toHaveBeenCalledWith(1, 'Updated');
  });

  it('cancels edit on Escape and restores original text', async () => {
    const onEdit = vi.fn();
    const user = userEvent.setup();
    render(<TaskItem task={base} onToggle={noop} onDelete={noop} onEdit={onEdit} />);

    await user.dblClick(screen.getByText('Test task'));
    await user.keyboard('{Escape}');

    expect(screen.getByText('Test task')).toBeInTheDocument();
    expect(onEdit).not.toHaveBeenCalled();
  });

  it('shows validation error when edit is saved with empty text', async () => {
    const user = userEvent.setup();
    render(<TaskItem task={base} onToggle={noop} onDelete={noop} onEdit={noop} />);

    await user.dblClick(screen.getByText('Test task'));
    const input = screen.getByRole('textbox', { name: /edit task/i });
    await user.clear(input);
    await user.keyboard('{Enter}');

    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});
