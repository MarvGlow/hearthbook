import { db } from '../core/db/database';

/** Empties every table between tests (fake-indexeddb keeps data per test file). */
export async function resetDatabase(): Promise<void> {
  await Promise.all(db.tables.map((t) => t.clear()));
}
