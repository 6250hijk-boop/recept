"use client";
import { useSyncExternalStore } from "react";
import type { MfdsSelection } from "./nutrition";
import type { Nutrient } from "./food-nutrition";
import { reminderKey, type MedicationRepeat } from "./medication-repeat";
import type { InjectionSite } from "@/app/injection/sites";
import { accountForRecord, getAccountJournal, journalChange, queueRows, subscribeJournal, syncNow } from "./cloud-journal";
import { emptyJournal, journalFromRows, journalRows, removedRow, toRow, withStorageLock } from "./journal-rows";

export type Timed = { id: string; at: string };
export type BowelDetails = { bristol?: number; amount?: number; urgency?: boolean; pain?: boolean; blood?: boolean };
export type Bowel = Timed & BowelDetails & { bristol: number };
export type Status = Timed & BowelDetails & { score: number; sleep?: number; stress?: number; water?: number };
export const nutrients = { insoluble: "불용성 식이섬유 (g)", soluble: "수용성 식이섬유 (g)", fat: "지방 (g)", lactose: "유당 (0/1)", fodmap: "FODMAP (0–3)", spice: "매운맛 (0–3)", caffeine: "카페인 (mg)", alcohol: "알코올 (g)", sweetener: "당알코올·인공감미료 (0/1)" };
export type Food = { name: string; enteredName?: string; quantity: string; nutrition?: Partial<Record<keyof typeof nutrients, number>>; preparation?: string; nutritionSource?: MfdsSelection; nutritionOverrides?: Partial<Record<Nutrient, number | null>> };
export type Journal = {
  states: Status[];
  bowels: Bowel[];
  weights: (Timed & { tenths: number })[];
  medicines: (Timed & { name: string })[];
  doses: (Timed & { medicineId: string })[];
  medicationSchedules: (Timed & { medicineId: string; localTime: string; repeat?: MedicationRepeat; startDate?: string })[];
  injections: (Timed & { site: InjectionSite })[];
  meals: (Timed & { items: Food[]; original: string })[];
};

const key = "ibd-journal-v1";
let cachedRaw: string | null = null;
let cached = emptyJournal;

function localSnapshot() {
  const raw = localStorage.getItem(key);
  if (raw !== cachedRaw) {
    cached = raw ? { ...emptyJournal, ...JSON.parse(raw) } : emptyJournal;
    cachedRaw = raw;
  }
  return cached;
}

function snapshot() {
  return getAccountJournal() ?? localSnapshot();
}

export const useJournal = () => useSyncExternalStore(subscribeJournal, () => {
  try { return snapshot(); } catch { return emptyJournal; }
}, () => emptyJournal);

export const useLocalRecordCount = () => useSyncExternalStore(subscribeJournal, () => {
  try { return Object.values(localSnapshot()).reduce((sum, list) => sum + list.length, 0); }
  catch { return 0; }
}, () => 0);

export async function importLocalRecords() {
  const account = accountForRecord();
  if (!account) throw new Error("계정에 로그인해 주세요.");
  const rows = journalRows(localSnapshot());
  if (!rows.length) return true;
  await queueRows(rows, account);
  if (account !== accountForRecord()) return false;
  return syncNow();
}

export async function record<K extends keyof Journal>(list: K, data: Omit<Journal[K][number], keyof Timed>) {
  const account = accountForRecord();
  await withStorageLock(key, async () => {
    if (account !== accountForRecord()) throw new Error("Journal account changed");
    const journal = snapshot();
    if (list === "medicines" && "name" in data && journal.medicines.some((item) => item.name.toLowerCase() === String(data.name).toLowerCase())) {
      throw new Error("이미 추가한 약이에요.");
    }
    if (list === "medicationSchedules") {
      const schedule = data as Omit<Journal["medicationSchedules"][number], keyof Timed>;
      if (!journal.medicines.some((medicine) => medicine.id === schedule.medicineId)) {
        throw new Error("등록된 약을 선택해 주세요.");
      }
      if (journal.medicationSchedules.some((item) => item.medicineId === schedule.medicineId && reminderKey(item) === reminderKey(schedule))) {
        throw new Error("이 약에 같은 복약 예약이 이미 있어요.");
      }
    }
    const entry = { ...data, id: crypto.randomUUID(), at: new Date().toISOString() };
    if (account) {
      await queueRows([toRow(list, entry)], account);
      return;
    }
    localStorage.setItem(key, JSON.stringify(journalFromRows([toRow(list, entry), ...journalRows(journal)])));
    window.dispatchEvent(new Event(journalChange));
  });
}

export async function updateRecord<K extends keyof Journal>(
  list: K,
  id: string,
  at: string,
  data: Partial<Omit<Journal[K][number], keyof Timed>>,
  legacyBowel = false,
) {
  const account = accountForRecord();
  await withStorageLock(key, async () => {
    if (account !== accountForRecord()) throw new Error("로그인 상태가 바뀌었어요.");
    const journal = snapshot();
    const entry = journal[list].find((item) => item.id === id);
    if (!entry || (legacyBowel && "score" in entry && entry.bristol === undefined && entry.amount === undefined)) {
      throw new Error("수정할 기록을 찾을 수 없어요.");
    }
    if (list === "medicines" && "name" in data && journal.medicines.some((item) => item.id !== id && item.name.toLowerCase() === String(data.name).toLowerCase())) {
      throw new Error("이미 추가한 약이에요.");
    }
    if (list === "medicationSchedules") {
      const previous = entry as Journal["medicationSchedules"][number];
      const schedule = { ...previous, ...data };
      if (schedule.medicineId !== previous.medicineId && !journal.medicines.some((medicine) => medicine.id === schedule.medicineId)) {
        throw new Error("등록된 약을 선택해 주세요.");
      }
      if (journal.medicationSchedules.some((item) => item.id !== id && item.medicineId === schedule.medicineId && reminderKey(item) === reminderKey(schedule))) {
        throw new Error("이 약에 같은 복약 예약이 이미 있어요.");
      }
    }
    const row = toRow(list, { ...entry, ...data, at });
    if (account) {
      await queueRows([{ ...row, edit: legacyBowel ? "bowel" : "record" }], account);
      return;
    }
    const rows = journalRows(journal).map((existing) => existing.id === id ? row : existing);
    localStorage.setItem(key, JSON.stringify(journalFromRows(rows)));
    window.dispatchEvent(new Event(journalChange));
  });
}

export async function removeRecord(list: keyof Journal | "legacy-bowel", id: string) {
  const account = accountForRecord();
  await withStorageLock(key, async () => {
    if (account !== accountForRecord()) throw new Error("로그인 상태가 바뀌었어요. 다시 시도해 주세요.");
    const journal = snapshot();
    const kind = list === "legacy-bowel" ? "states" : list;
    const entry = journal[kind].find((item) => item.id === id);
    if (!entry) return;
    if (list === "medicines" && journal.doses.some((dose) => dose.medicineId === id)) {
      throw new Error("이 약의 복용 기록을 먼저 삭제해 주세요.");
    }
    if (list === "medicines" && journal.medicationSchedules.some((schedule) => schedule.medicineId === id)) {
      throw new Error("이 약의 복약 예약을 먼저 삭제해 주세요.");
    }
    const removal = removedRow(kind, entry, list === "legacy-bowel");
    if (account) {
      await queueRows([removal], account);
      return;
    }
    const remaining = journalRows(journal).filter((row) => row.id !== id);
    const updated = journalFromRows([...remaining, removal]);
    localStorage.setItem(key, JSON.stringify(updated));
    window.dispatchEvent(new Event(journalChange));
  });
}

export const time = (at: string) => new Date(at).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" });
function subscribeClock(update: () => void) {
  const timer = window.setInterval(update, 15_000);
  window.addEventListener("focus", update);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("focus", update);
  };
}

export const useClock = () => useSyncExternalStore(subscribeClock, () => Math.floor(Date.now() / 15_000) * 15_000, () => 0);

export function dayStart(now: number, daysAgo = 0) {
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() - daysAgo);
  return +day;
}
export const scores = ["매우 나쁨", "나쁨", "조금 나쁨", "보통", "좋음", "매우 좋음"];
