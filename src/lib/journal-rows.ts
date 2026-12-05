import type { Journal, Timed } from "./journal";

export const emptyJournal: Journal = { states: [], bowels: [], weights: [], medicines: [], doses: [], meals: [] };
export type JournalKind = keyof Journal;
export type JournalRow = { id: string; kind: JournalKind; recorded_at: string; payload: Record<string, unknown> };
const kinds = Object.keys(emptyJournal) as JournalKind[];

export function toRow(kind: JournalKind, { id, at, ...payload }: Timed): JournalRow {
  return { id, kind, recorded_at: at, payload };
}

export function journalRows(journal: Journal): JournalRow[] {
  return kinds.flatMap((kind) => journal[kind].map((entry) => toRow(kind, entry)));
}

export function mergeRows(first: JournalRow[], second: JournalRow[]) {
  const rows = new Map(first.map((row) => [row.id, row]));
  for (const row of second) if (!rows.has(row.id)) rows.set(row.id, row);
  return [...rows.values()];
}

export function journalFromRows(rows: JournalRow[]): Journal {
  const journal = Object.fromEntries(kinds.map((kind) => [kind, [] as Timed[]])) as Record<JournalKind, Timed[]>;
  for (const row of rows) {
    if (!Object.hasOwn(journal, row.kind)) continue;
    journal[row.kind].push({ ...row.payload, id: row.id, at: row.recorded_at });
  }
  for (const kind of kinds) {
    journal[kind].sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.id.localeCompare(a.id));
  }
  return journal as Journal;
}

export function withStorageLock<T>(key: string, action: () => T) {
  return navigator.locks ? navigator.locks.request(key, action) : Promise.resolve(action());
}
