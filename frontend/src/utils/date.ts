/**
 * Returns today's date as YYYY-MM-DD using the *local* clock.
 * We deliberately avoid toISOString() which returns UTC — in timezones behind
 * UTC the UTC date can already be tomorrow while the local date is still today.
 */
export function localToday(): string {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}

/** Format a YYYY-MM-DD string for display without timezone drift. */
export function formatDueDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(year, month - 1, day));
}
