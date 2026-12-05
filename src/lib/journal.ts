"use client";
import { useSyncExternalStore } from "react";
import type { MfdsSelection } from "./nutrition";

export type Timed = { id: string; at: string };
export type BowelDetails = { bristol?: number; amount?: number; urgency?: boolean; pain?: boolean; blood?: boolean };
export type Bowel = Timed & BowelDetails & { bristol: number };
export type Status = Timed & BowelDetails & { score: number; sleep?: number; stress?: number; water?: number };
export const nutrients = { insoluble: "불용성 식이섬유 (g)", soluble: "수용성 식이섬유 (g)", fat: "지방 (g)", lactose: "유당 (0/1)", fodmap: "FODMAP (0–3)", spice: "매운맛 (0–3)", caffeine: "카페인 (mg)", alcohol: "알코올 (g)", sweetener: "당알코올·인공감미료 (0/1)" };
export type Food = { name: string; quantity: string; nutrition?: Partial<Record<keyof typeof nutrients, number>>; preparation?: string; nutritionSource?: MfdsSelection };
type Journal = {
  states: Status[];
  bowels: Bowel[];
  weights: (Timed & { tenths: number })[];
  medicines: (Timed & { name: string })[];
  doses: (Timed & { medicineId: string })[];
  meals: (Timed & { items: Food[]; original: string })[];
};
const key = "ibd-journal-v1";
const change = "ibd-journal-change";
const empty: Journal = { states: [], bowels: [], weights: [], medicines: [], doses: [], meals: [] };
let cachedRaw: string | null = null;
let cached = empty;
function snapshot() {
  const raw = localStorage.getItem(key);
  if (raw !== cachedRaw) {
    cached = raw ? { ...empty, ...JSON.parse(raw) } : empty;
    cachedRaw = raw;
  }
  return cached;
}
function subscribe(update: () => void) {
  window.addEventListener(change, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(change, update);
    window.removeEventListener("storage", update);
  };
}
export const useJournal = () => useSyncExternalStore(subscribe, () => {
  try { return snapshot(); } catch { return empty; }
}, () => empty);
export async function record<K extends keyof Journal>(list: K, data: Omit<Journal[K][number], keyof Timed>) {
  function save() {
    const journal = snapshot();
    if (list === "medicines" && "name" in data && journal.medicines.some((item) => item.name.toLowerCase() === String(data.name).toLowerCase())) {
      throw new Error("이미 추가한 약이에요.");
    }
    const entry = { ...data, id: crypto.randomUUID(), at: new Date().toISOString() };
    localStorage.setItem(key, JSON.stringify({ ...journal, [list]: [entry, ...journal[list]] }));
    window.dispatchEvent(new Event(change));
  }
  if (navigator.locks) await navigator.locks.request(key, save);
  else save();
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
