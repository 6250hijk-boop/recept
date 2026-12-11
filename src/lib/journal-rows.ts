import type { Journal, Timed } from "./journal";

export const emptyJournal: Journal = {
  states: [], bowels: [], weights: [], medicines: [], doses: [], medicationSchedules: [], injections: [], meals: [],
};
export type JournalKind = keyof Journal;
export type JournalRow = { id: string; kind: JournalKind; recorded_at: string; payload: Record<string, unknown>; edit?: "record" | "bowel" };
const kinds = Object.keys(emptyJournal) as JournalKind[];

export function toRow(kind: JournalKind, { id, at, ...payload }: Timed): JournalRow {
  return { id, kind, recorded_at: at, payload };
}

export function removedRow(kind: JournalKind, entry: Timed, onlyBowel = false): JournalRow {
  if (!onlyBowel) return { id: entry.id, kind, recorded_at: new Date(0).toISOString(), payload: { _deleted: true } };
  const row = toRow(kind, entry);
  for (const field of ["bristol", "amount", "urgency", "pain", "blood"]) delete row.payload[field];
  row.payload._bowelDeleted = true;
  return row;
}

export function rowChange(row: JournalRow) {
  if (row.payload._deleted === true) return 2;
  if (row.payload._bowelDeleted === true) return 1;
  return 0;
}

export function journalRows(journal: Journal): JournalRow[] {
  return kinds.flatMap((kind) => journal[kind].map((entry) => toRow(kind, entry)));
}

export function mergeRows(first: JournalRow[], second: JournalRow[]) {
  const rows = new Map(first.map((row) => [row.id, row]));
  for (const row of second) {
    const previous = rows.get(row.id);
    if (!previous || rowChange(row) > rowChange(previous)) {
      rows.set(row.id, previous?.edit && rowChange(row) === 1 && rowChange(previous) === 0
        ? { ...row, edit: "record" }
        : row);
    } else if (row.edit && rowChange(previous) !== 2) {
      if (rowChange(previous) === 0) rows.set(row.id, row);
      else if (row.edit === "record") rows.set(row.id, {
        ...removedRow(row.kind, { ...row.payload, id: row.id, at: row.recorded_at }, true), edit: row.edit,
      });
    }
  }
  return [...rows.values()];
}

export function journalFromRows(rows: JournalRow[]): Journal {
  const journal = Object.fromEntries(kinds.map((kind) => [kind, [] as Timed[]])) as Record<JournalKind, Timed[]>;
  for (const row of rows) {
    if (!Object.hasOwn(journal, row.kind) || rowChange(row) === 2) continue;
    const payload = { ...row.payload };
    delete payload._bowelDeleted;
    journal[row.kind].push({ ...payload, id: row.id, at: row.recorded_at });
  }
  for (const kind of kinds) {
    journal[kind].sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.id.localeCompare(a.id));
  }
  return journal as Journal;
}

export function withStorageLock<T>(key: string, action: () => T) {
  return navigator.locks ? navigator.locks.request(key, action) : Promise.resolve(action());
}
