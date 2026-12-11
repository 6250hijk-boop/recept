import { useSyncExternalStore } from "react";
import type { Session } from "@supabase/supabase-js";
import type { Journal } from "./journal";
import { emptyJournal, journalFromRows, mergeRows, removedRow, rowChange, withStorageLock, type JournalRow } from "./journal-rows";
import { supabase, syncConfigured } from "./supabase";

export const journalChange = "ibd-journal-change";
type Mode = "unconfigured" | "starting" | "guest" | "account" | "unavailable";
type SyncInfo = { mode: Mode; email?: string; pending: number; syncing: boolean; error: boolean; loaded: boolean };
const initial: SyncInfo = { mode: syncConfigured ? "starting" : "unconfigured", pending: 0, syncing: false, error: false, loaded: false };
let info = initial;
let account: string | undefined;
let started = false;
const running = new Map<string, Promise<boolean>>();
let remoteRows: JournalRow[] = [];
let journal: Journal = emptyJournal;

const outboxKey = (id: string) => "ibd-journal-outbox-v1:" + id;
const notify = () => window.dispatchEvent(new Event(journalChange));
function pendingFor(id: string): JournalRow[] {
  const data = localStorage.getItem(outboxKey(id));
  return data ? JSON.parse(data) : [];
}

function refresh() {
  let pending: JournalRow[] = [];
  try {
    if (account) pending = pendingFor(account);
  } catch {
    info = { ...info, error: true };
  }
  journal = account ? journalFromRows(mergeRows(remoteRows, pending)) : emptyJournal;
  info = { ...info, pending: pending.length };
  notify();
}

export function getAccountJournal() {
  return info.mode === "account" || info.mode === "starting" ? journal : undefined;
}

export function subscribeJournal(update: () => void) {
  window.addEventListener(journalChange, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(journalChange, update);
    window.removeEventListener("storage", update);
  };
}

export const useSyncInfo = () => useSyncExternalStore(subscribeJournal, () => info, () => initial);

function authChanged(session: Session | null, deferSync: (id: string) => void) {
  const id = session?.user.id;
  if (account === id && (info.mode === "account" || info.mode === "guest")) return;
  account = id;
  remoteRows = [];
  info = { mode: id ? "account" : "guest", email: session?.user.email, pending: 0, syncing: false, error: false, loaded: false };
  refresh();
  if (id) deferSync(id);
}

export function startJournalSync() {
  if (started || !syncConfigured) return;
  started = true;
  try {
    supabase().auth.onAuthStateChange((_event, session) => {
      authChanged(session, (id) => window.setTimeout(() => void syncJournal(id), 0));
    });
  } catch {
    info = { ...info, mode: "unavailable", error: true };
    notify();
    return;
  }
  const check = () => {
    if (account && document.visibilityState === "visible") void syncJournal(account);
  };
  window.addEventListener("focus", check);
  window.addEventListener("online", check);
  document.addEventListener("visibilitychange", check);
  window.addEventListener("storage", (event) => {
    if (account && (event.key === outboxKey(account) || event.key === null)) {
      refresh();
      check();
    }
  });
  window.setInterval(check, 30_000);
}

async function pull(id: string) {
  const result: JournalRow[] = [];
  let after: string | undefined;
  const size = 200;
  while (account === id) {
    let query = supabase().from("ibd_journal_entries")
      .select("id,kind,recorded_at,payload").eq("user_id", id)
      .order("id", { ascending: true }).limit(size).abortSignal(AbortSignal.timeout(12_000));
    if (after) query = query.gt("id", after);
    const { data, error } = await query;
    if (error) throw error;
    const page = data as JournalRow[];
    result.push(...page);
    if (page.length < size) return result;
    after = page.at(-1)?.id;
  }
  return result;
}

async function acknowledge(id: string, batch: JournalRow[]) {
  const uploaded = new Map(batch.map((row) => [row.id, JSON.stringify(row)]));
  const key = outboxKey(id);
  await withStorageLock(key, () => {
    if (account === id) remoteRows = mergeRows(remoteRows, batch);
    const left = pendingFor(id).filter((row) => uploaded.get(row.id) !== JSON.stringify(row));
    if (left.length) localStorage.setItem(key, JSON.stringify(left));
    else localStorage.removeItem(key);
  });
}

async function syncEdit(id: string, { edit, ...row }: JournalRow) {
  const table = () => supabase().from("ibd_journal_entries");
  // An edit can replace an offline creation before its first upload.
  const { error: insertError } = await table().upsert({ ...row, user_id: id }, {
    onConflict: "user_id,id", ignoreDuplicates: true,
  }).abortSignal(AbortSignal.timeout(12_000));
  if (insertError) throw insertError;

  const bowelDeleted = '{"_bowelDeleted":true}';
  const update = (payload: JournalRow["payload"]) => table()
    .update({ recorded_at: row.recorded_at, payload }).eq("user_id", id).eq("id", row.id)
    .eq("kind", row.kind).not("payload", "cs", '{"_deleted":true}');
  const { error } = await update(row.payload).not("payload", "cs", bowelDeleted).abortSignal(AbortSignal.timeout(12_000));
  if (error) throw error;
  if (row.kind === "states" && edit === "record") {
    const kept = removedRow(row.kind, { ...row.payload, id: row.id, at: row.recorded_at }, true);
    const { error } = await update(kept.payload).contains("payload", { _bowelDeleted: true }).abortSignal(AbortSignal.timeout(12_000));
    if (error) throw error;
  }
}

async function runSync(id: string): Promise<boolean> {
  info = { ...info, syncing: true, error: false };
  refresh();
  try {
    const pending = pendingFor(id);
    const additions = pending.filter((row) => rowChange(row) === 0 && !row.edit);
    for (let index = 0; index < additions.length; index += 100) {
      if (account !== id) return false;
      const batch = additions.slice(index, index + 100);
      const { error } = await supabase().from("ibd_journal_entries")
        .upsert(batch.map((row) => ({ ...row, user_id: id })), { onConflict: "user_id,id", ignoreDuplicates: true }).abortSignal(AbortSignal.timeout(12_000));
      if (error) throw error;
      await acknowledge(id, batch);
    }
    let deletionFailed = false;
    for (const row of pending.filter((item) => rowChange(item) !== 0)) {
      if (account !== id) return false;
      const { error } = await supabase().rpc("remove_ibd_journal_entry", {
        owner_id: id, entry_id: row.id, entry_kind: row.kind, entry_at: row.recorded_at,
        kept_state: rowChange(row) === 1 ? row.payload : null,
      }).abortSignal(AbortSignal.timeout(12_000));
      if (error) { deletionFailed = true; continue; }
      if (row.edit) continue;
      await acknowledge(id, [row]);
    }
    for (const row of pending.filter((item) => item.edit)) {
      if (account !== id || deletionFailed) break;
      await syncEdit(id, row);
      await acknowledge(id, [row]);
    }
    if (account !== id) return false;
    const rows = await pull(id);
    if (account !== id) return false;
    remoteRows = rows;
    info = { ...info, loaded: true };
    if (deletionFailed) info = { ...info, error: true };
    return !deletionFailed;
  } catch {
    if (account === id) info = { ...info, error: true };
    return false;
  } finally {
    if (account === id) {
      info = { ...info, syncing: false };
      refresh();
    }
  }
}

function syncJournal(id: string): Promise<boolean> {
  const active = running.get(id);
  if (active) return active;
  if (account !== id) return Promise.resolve(false);
  const operation = runSync(id).finally(() => {
    running.delete(id);
    if (account === id && info.pending && !info.error) void syncJournal(id);
  });
  running.set(id, operation);
  return operation;
}

export async function syncNow() {
  const id = account;
  if (!id || !(await syncJournal(id)) || account !== id) return false;
  return info.pending === 0 || ((await syncJournal(id)) && account === id && info.pending === 0);
}

export async function queueRows(rows: JournalRow[], expectedId = account) {
  if (!expectedId || account !== expectedId) throw new Error("Journal account changed");
  const key = outboxKey(expectedId);
  await withStorageLock(key, () => {
    if (account !== expectedId) throw new Error("Journal account changed");
    const remaining = mergeRows(pendingFor(expectedId), rows);
    localStorage.setItem(key, JSON.stringify(remaining));
  });
  if (account === expectedId) {
    refresh();
    void syncJournal(expectedId);
  }
}

export function accountForRecord() {
  if (info.mode === "starting") throw new Error("Journal account is loading");
  return account;
}
