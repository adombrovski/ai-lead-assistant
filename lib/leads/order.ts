type Timestamps = { created_at: string; updated_at: string | null };

/** When the request last changed: a later call or message updates the same request. */
export function lastActivity(row: Timestamps): string {
  return row.updated_at ?? row.created_at;
}

/** Most recently changed first, so an updated request rises to the top of the dashboard. */
export function sortByLastActivity<T extends Timestamps>(rows: T[]): T[] {
  return [...rows].sort((a, b) => Date.parse(lastActivity(b)) - Date.parse(lastActivity(a)));
}
