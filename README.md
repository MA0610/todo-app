# Todo App

A full-stack todo list application built with React + Express + SQLite.

## Stack

| Layer    | Tech                                      | Why                                                                                           |
| -------- | ----------------------------------------- | --------------------------------------------------------------------------------------------- |
| Frontend | React 18 + TypeScript + Vite              | Vite's dev server is fast; React hooks keep state management simple without a heavyweight lib |
| Backend  | Express + TypeScript                      | Minimal and explicit — easy to trace request → handler → DB                                  |
| Database | SQLite via `node:sqlite` (built-in)       | Zero dependencies, zero build step, file-based persistence, synchronous API keeps routes clean |
| Testing  | Jest + Supertest (BE) / Vitest + RTL (FE) | Supertest tests the full HTTP layer; RTL tests behaviour, not implementation details          |

---

## Getting started

```bash
# Install dependencies
npm run install:all

# Start backend (port 3001) in one terminal
npm run dev:backend

# Start frontend (port 5173) in another terminal
npm run dev:frontend
```

Open http://localhost:5173.

---

## Running tests

```bash
# All tests (53 total)
npm test

# Backend only (18 tests)
npm run test:backend

# Frontend only (35 tests)
npm run test:frontend
```

---

## Features

### Task management
- **Add tasks** — type a task and press Add or Enter. Empty input is rejected with a validation error.
- **Complete tasks** — click the checkbox to toggle a task between complete and incomplete. Completed tasks are shown with a strikethrough.
- **Edit tasks** — double-click any task text, or press the pencil button. Press Enter to save or Escape to cancel. Saving an empty string is rejected.
- **Delete tasks** — press the ✕ button on any task to remove it.
- **Clear completed** — a single button removes all completed tasks at once. Only shown when there are completed tasks.

### Organization
- **Drag to reorder** — grab the ⠿ handle on any task and drag it to a new position. Order is persisted to the database. Reordering is only available in the All view.
- **Filter** — switch between All, Active, and Completed views.
- **Task count** — displays how many incomplete tasks remain (e.g. "3 tasks remaining").

### Due dates
- **Set a due date** — optionally pick a date when adding a task using the date picker next to the text input.
- **Due today** — tasks due on the current date show an amber "Today" badge.
- **Overdue** — incomplete tasks past their due date show a red "Overdue" badge and a red row background.
- **Completed tasks** — never show overdue or today badges regardless of their due date.
- **Timezone safe** — due dates are compared against the local calendar date, not UTC, so tasks due today are never incorrectly shown as overdue.

### Resilience
- If the backend is unreachable on load, a clear error message is shown.
- Drag-and-drop reorder is optimistic — the UI updates immediately and reverts if the API call fails.

---

## API

| Method | Path                  | Body                                   | Description               |
| ------ | --------------------- | -------------------------------------- | ------------------------- |
| GET    | /api/tasks            | —                                      | List all tasks, ordered by position |
| POST   | /api/tasks            | `{ text, due_date? }`                  | Create a task             |
| PUT    | /api/tasks/order      | `{ ids: number[] }`                    | Persist a new sort order  |
| PUT    | /api/tasks/:id        | `{ text?, completed?, due_date? }`     | Update text, status, or due date |
| DELETE | /api/tasks/:id        | —                                      | Delete a task             |
| DELETE | /api/tasks/completed  | —                                      | Clear all completed tasks |

---

## Tests

### Backend — 18 tests (`backend/tests/tasks.test.ts`)

Each test suite runs against a temporary SQLite file that is deleted after the suite finishes, so tests never touch the production database.

**GET /api/tasks**
- Returns an empty array on a fresh database

**POST /api/tasks**
- Creates a task and returns it with `completed: false`
- Creates a task with a due date
- Rejects a due date in the wrong format (e.g. `"tomorrow"` instead of `"YYYY-MM-DD"`)
- Rejects blank or whitespace-only text
- Rejects a request with no text field

**PUT /api/tasks/:id**
- Marks a task complete
- Marks a task incomplete again
- Updates the text of a task
- Sets a due date on an existing task
- Clears a due date by passing `null`
- Rejects an empty string as new text
- Returns 404 for an ID that does not exist

**PUT /api/tasks/order**
- Creates three tasks, reorders them to be reversed, and verifies the list comes back in the new order
- Rejects a non-array `ids` field

**DELETE /api/tasks/:id**
- Deletes an existing task and returns 204
- Returns 404 for an unknown ID

**DELETE /api/tasks/completed**
- Deletes only completed tasks and leaves active ones untouched

---

### Frontend — 35 tests

Frontend tests mock `api.ts` so no running server is needed. Fake timers (`vi.useFakeTimers`) are used where tests depend on the current date.

#### `src/utils/date.test.ts` — 6 tests

Pure unit tests for the date utility functions with no React involved.

- `localToday()` returns a string in `YYYY-MM-DD` format
- `localToday()` returns the **local** date, not the UTC date — tested by setting the fake clock to 4am UTC (which is "yesterday" in UTC-behind timezones) and verifying the local date is returned
- `localToday()` pads single-digit months and days with a leading zero (e.g. `2026-01-05` not `2026-1-5`)
- `localToday()` handles the Dec 31 year boundary correctly
- `formatDueDate()` renders the correct month, day, and year
- `formatDueDate()` does not shift Jan 1 back to Dec 31 due to a UTC offset

#### `src/__tests__/TaskItem.test.tsx` — 14 tests

Tests the task row component in isolation, covering due date display and user interactions.

**No due date**
- Renders with no date label, no Overdue badge, no Today badge

**Future due date**
- Displays the formatted date label
- Shows no Overdue or Today badge

**Overdue**
- Shows the Overdue badge for a past due date on an incomplete task
- Applies the `.overdue` CSS class to the row
- Does not show the Overdue badge when the task is completed

**Due today**
- Shows the Today badge and no Overdue badge
- Does not show the Today badge when the task is completed
- At 11:30pm local time, a task due today is still shown as "Today" not "Overdue" — this is the specific timezone bug that was fixed

**Interactions**
- Clicking the checkbox calls `onToggle` with the correct ID and new completed state
- Clicking the delete button calls `onDelete` with the correct ID
- Double-clicking text enters edit mode; pressing Enter saves and calls `onEdit`
- Pressing Escape cancels the edit and restores the original text
- Saving with empty text shows a validation error and does not call `onEdit`

#### `src/__tests__/App.test.tsx` — 15 tests

Tests the full application component wired to a mocked API, covering all user-facing flows.

**Task display**
- Renders tasks returned by the API
- Shows a global error message when the API call fails
- Shows the correct "N tasks remaining" count

**Adding tasks**
- Calls `api.create` with the typed text and shows the new task in the list
- Shows a validation error for empty input and does not call the API
- Clears the text input after a successful add

**Toggling tasks**
- Clicking a checkbox calls `api.update` with the toggled completed state

**Deleting tasks**
- Clicking delete calls `api.remove` and removes the task from the list

**Filtering**
- Active filter shows only incomplete tasks and hides completed ones
- Completed filter shows only completed tasks and hides active ones

**Clear completed**
- Calls `api.clearCompleted` and removes all completed tasks from the list while leaving active tasks

**Editing**
- Double-clicking a task and pressing Enter calls `api.update` with the new text

**Due dates**
- A future due date is displayed on the task row
- A past due date on an incomplete task shows the Overdue badge
- A past due date on a completed task shows no badge

---

## Design decisions

**`node:sqlite` over third-party SQLite libs** — Node 22+ ships SQLite as a built-in, so no native compilation or prebuilt binaries are needed. The synchronous API keeps route handlers clean.

**No state-management library** — `useState` + `useEffect` at the App level is sufficient for this scope. Adding Redux or Zustand would be over-engineering.

**`/api/tasks/order` and `/api/tasks/completed` registered before `/:id`** — Express matches routes top-to-bottom. Literal path segments must be registered before wildcard parameters, otherwise `"completed"` and `"order"` would be treated as task IDs.

**Frontend tests mock `api.ts`** — components are tested against a controlled API contract, not a live server. This makes tests fast, deterministic, and free of network dependencies.

**Drag-and-drop disabled on filtered views** — reordering a subset of tasks (e.g. only active ones) would produce an ambiguous result for where the hidden tasks land. Drag-and-drop is only enabled on the All view.

**Optimistic reorder** — the task list updates immediately on drag, and the API call to persist the order happens in the background. If the call fails, the list reverts to its previous order.

**`localToday()` called at render time, not module load** — computing the date once at import time means tests using `vi.setSystemTime()` would not affect the value. Calling it during render ensures fake timers work correctly in tests.
