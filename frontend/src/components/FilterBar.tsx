export type Filter = 'all' | 'active' | 'completed';

interface Props {
  current: Filter;
  onChange: (f: Filter) => void;
  activeCount: number;
  completedCount: number;
  onClearCompleted: () => Promise<void>;
}

export default function FilterBar({
  current,
  onChange,
  activeCount,
  completedCount,
  onClearCompleted,
}: Props) {
  const filters: Filter[] = ['all', 'active', 'completed'];

  return (
    <div className="filter-bar">
      <span className="task-count">
        {activeCount} {activeCount === 1 ? 'task' : 'tasks'} remaining
      </span>

      <div className="filter-buttons" role="group" aria-label="Filter tasks">
        {filters.map((f) => (
          <button
            key={f}
            className={`filter-btn${current === f ? ' active' : ''}`}
            onClick={() => onChange(f)}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {completedCount > 0 && (
        <button className="clear-btn" onClick={onClearCompleted}>
          Clear completed ({completedCount})
        </button>
      )}
    </div>
  );
}
