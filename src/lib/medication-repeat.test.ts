import { expect, it } from "vitest";
import { medicationRepeat, parseRepeat, reminderKey } from "./medication-repeat";

it("treats older medication schedules as daily and sends weekly anchors to Android", () => {
  const original = { localTime: "08:30" };
  expect(medicationRepeat(original)).toBe("daily");
  expect(reminderKey(original)).toBe("08:30");

  const fields = new FormData();
  fields.set("repeat", "weekly");
  fields.set("startDate", "2026-12-11");
  expect(reminderKey({ ...original, ...parseRepeat(fields) })).toBe("08:30|7|2026-12-11");
  fields.set("repeat", "biweekly");
  expect(reminderKey({ ...original, ...parseRepeat(fields) })).toBe("08:30|14|2026-12-11");
  fields.set("repeat", "daily");
  expect(parseRepeat(fields)).toEqual({ repeat: "daily", startDate: undefined });
});
