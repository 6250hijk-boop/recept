import { expect, it } from "vitest";
import { nextInjectionSite } from "../app/injection/sites";
import type { Journal } from "./journal";
import { emptyJournal, journalFromRows, journalRows, mergeRows, removedRow, toRow } from "./journal-rows";

const early = "2026-09-03T08:00:00.000Z";
const late = "2026-09-03T12:00:00.000Z";

it("복약 예약과 주사 부위를 동기화하고 최신 주사 부위 기준으로 순환한다", () => {
  const journal: Journal = {
    ...emptyJournal,
    medicationSchedules: [{ id: "schedule", at: early, medicineId: "medicine", localTime: "08:30" }],
    injections: [
      { id: "first", at: early, site: "우상복" },
      { id: "latest", at: late, site: "좌허앞" },
    ],
  };
  const synced = journalFromRows(journalRows(journal));
  expect(synced.medicationSchedules).toEqual(journal.medicationSchedules);
  expect(synced.injections).toEqual([...journal.injections].reverse());
  expect(nextInjectionSite(synced.injections[0].site)).toBe("우상복");
  expect(nextInjectionSite("우상복")).toBe("좌상복");
  expect(nextInjectionSite()).toBe("우상복");
});

it("기존 기록의 ID, 시각과 약·복용 기록의 연결을 보존한다", () => {
  const source = {
    ...emptyJournal,
    states: [{ id: "status", at: early, score: 4, bristol: 3 }],
    medicines: [{ id: "medicine", at: early, name: "약" }],
    doses: [{ id: "dose", at: late, medicineId: "medicine" }],
    meals: [{ id: "meal", at: late, items: [{ name: "카레", quantity: "1인분" }], original: "카레" }],
  };
  const rows = journalRows(source);
  expect(journalFromRows(mergeRows(rows, rows))).toEqual(source);
  expect(rows.find((row) => row.kind === "doses")?.payload).toEqual({ medicineId: "medicine" });
});

it("뒤늦은 업로드가 삭제 기록을 되살리지 않고 예전 배변만 삭제하면 기분은 남는다", () => {
  const status = { id: "old", at: early, score: 5, bristol: 6, blood: false };
  const row = toRow("states", status);
  const cleared = removedRow("states", status, true);
  const deleted = removedRow("states", status);
  expect(journalFromRows(mergeRows([cleared], [row])).states).toEqual([{ id: "old", at: early, score: 5 }]);
  expect(journalFromRows(mergeRows([row], [deleted])).states).toEqual([]);
  expect(journalFromRows(mergeRows([deleted], [cleared])).states).toEqual([]);
});

it("원격 기록과 대기 기록을 합칠 때 같은 ID를 중복하지 않고 최신순으로 표시한다", () => {
  const first = toRow("weights", { id: "first", at: early });
  const second = toRow("weights", { id: "second", at: late });
  const rows = mergeRows([first], [second, { ...first, recorded_at: late }]);
  expect(journalFromRows(rows).weights.map(({ id, at }) => [id, at])).toEqual([["second", late], ["first", early]]);
});

it("대기 중인 수정은 같은 기록을 갱신하고 삭제된 기록을 되살리지 않는다", () => {
  const status = { id: "old", at: early, score: 5, bristol: 6 };
  const original = toRow("states", status);
  const updated = { ...status, at: late, score: 3 };
  const edit = { ...toRow("states", updated), edit: "record" as const };
  const cleared = removedRow("states", status, true);
  const deleted = removedRow("states", status);
  expect(journalFromRows(mergeRows([original], [edit])).states).toEqual([{ ...status, at: late, score: 3 }]);
  expect(journalFromRows(mergeRows([deleted], [edit])).states).toEqual([]);
  expect(journalFromRows(mergeRows([cleared], [edit])).states).toEqual([{ id: "old", at: late, score: 3 }]);
  expect(mergeRows([edit], [cleared])[0].edit).toBe("record");
  expect(mergeRows([cleared], [{ ...edit, edit: "bowel" }])).toEqual([cleared]);
});
