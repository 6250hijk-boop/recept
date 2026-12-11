export const repeatLabels = { daily: "매일", weekly: "매주", biweekly: "2주마다" } as const;
export type MedicationRepeat = keyof typeof repeatLabels;
type RepeatSchedule = { localTime: string; repeat?: MedicationRepeat; startDate?: string };

export function medicationRepeat(schedule: RepeatSchedule) {
  return schedule.repeat ?? "daily";
}

export function parseRepeat(data: FormData): { repeat: MedicationRepeat; startDate?: string } {
  const repeat = data.get("repeat");
  if (repeat !== "weekly" && repeat !== "biweekly") return { repeat: "daily", startDate: undefined };
  return { repeat, startDate: String(data.get("startDate")) };
}

export function localDateInput(date = new Date()) {
  return new Date(+date - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export function reminderKey(schedule: RepeatSchedule) {
  const repeat = medicationRepeat(schedule);
  if (repeat === "daily") return schedule.localTime;
  return `${schedule.localTime}|${repeat === "weekly" ? 7 : 14}|${schedule.startDate}`;
}
