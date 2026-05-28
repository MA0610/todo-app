import { DatabaseSync } from 'node:sqlite';
import path from 'path';

const DB_PATH = process.env.DB_PATH ?? path.join(__dirname, '..', 'tasks.db');

const db = new DatabaseSync(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    text TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    due_date TEXT,
    position INTEGER
  )
`);

// Migrate existing tables that predate due_date / position columns
const columns = db.prepare("PRAGMA table_info(tasks)").all() as { name: string }[];
const names = new Set(columns.map((c) => c.name));

if (!names.has('due_date')) {
  db.exec('ALTER TABLE tasks ADD COLUMN due_date TEXT');
}
if (!names.has('position')) {
  db.exec('ALTER TABLE tasks ADD COLUMN position INTEGER');
  db.exec('UPDATE tasks SET position = id WHERE position IS NULL');
}

export default db;
