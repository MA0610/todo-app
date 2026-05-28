import { useState, useEffect, useCallback } from 'react';
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { api, type Task } from './api';
import AddTask from './components/AddTask';
import TaskItem from './components/TaskItem';
import FilterBar, { type Filter } from './components/FilterBar';
import './App.css';

export default function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [globalError, setGlobalError] = useState('');

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const loadTasks = useCallback(async () => {
    try {
      setTasks(await api.list());
    } catch {
      setGlobalError('Could not load tasks. Is the server running?');
    }
  }, []);

  useEffect(() => { loadTasks(); }, [loadTasks]);

  async function handleAdd(text: string, dueDate?: string) {
    const task = await api.create(text, dueDate);
    setTasks((prev) => [...prev, task]);
  }

  async function handleToggle(id: number, completed: boolean) {
    const updated = await api.update(id, { completed });
    setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
  }

  async function handleDelete(id: number) {
    await api.remove(id);
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }

  async function handleEdit(id: number, text: string) {
    const updated = await api.update(id, { text });
    setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
  }

  async function handleClearCompleted() {
    await api.clearCompleted();
    setTasks((prev) => prev.filter((t) => !t.completed));
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    setTasks((prev) => {
      const oldIndex = prev.findIndex((t) => t.id === active.id);
      const newIndex = prev.findIndex((t) => t.id === over.id);
      const reordered = arrayMove(prev, oldIndex, newIndex);
      api.reorder(reordered.map((t) => t.id)).catch(() => {
        // Revert optimistic update on failure
        setTasks(prev);
      });
      return reordered;
    });
  }

  const visible = tasks.filter((t) => {
    if (filter === 'active') return !t.completed;
    if (filter === 'completed') return t.completed;
    return true;
  });

  const activeCount = tasks.filter((t) => !t.completed).length;
  const completedCount = tasks.filter((t) => t.completed).length;

  // Only allow drag-and-drop on the unfiltered view — reordering a subset is confusing
  const dragEnabled = filter === 'all';

  return (
    <main className="app">
      <h1>todos</h1>

      {globalError && (
        <p className="global-error" role="alert">{globalError}</p>
      )}

      <div className="card">
        <AddTask onAdd={handleAdd} />

        {tasks.length > 0 && (
          <>
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={dragEnabled ? handleDragEnd : undefined}
            >
              <SortableContext items={visible.map((t) => t.id)} strategy={verticalListSortingStrategy}>
                <ul className="task-list" aria-label="Task list">
                  {visible.length === 0 ? (
                    <li className="empty-state">No {filter} tasks.</li>
                  ) : (
                    visible.map((task) => (
                      <TaskItem
                        key={task.id}
                        task={task}
                        onToggle={handleToggle}
                        onDelete={handleDelete}
                        onEdit={handleEdit}
                      />
                    ))
                  )}
                </ul>
              </SortableContext>
            </DndContext>

            <FilterBar
              current={filter}
              onChange={setFilter}
              activeCount={activeCount}
              completedCount={completedCount}
              onClearCompleted={handleClearCompleted}
            />
          </>
        )}
      </div>
    </main>
  );
}
