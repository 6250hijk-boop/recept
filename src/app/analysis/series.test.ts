import { expect, it } from "vitest";
import type { Food } from "../../lib/journal";
import { analyze } from "./series";

const hour = 3_600_000;
const at = Date.UTC(2026, 8, 3, 12);
const status = { id: "status", at: new Date(at).toISOString(), score: 4 };
const selected: Food = {
  name: "시험 식품", quantity: "50g",
  nutritionSource: {
    food: { code: "F01", name: "시험 식품", basis: { amount: 100, unit: "g" }, values: { fat: 4, fiber: 6, sodium: 0 } },
    consumed: { amount: 50, unit: "g" },
  },
};

function observe(items: Food[]) {
  const meals = [{ id: "meal", at: new Date(at - 12 * hour).toISOString(), items }];
  return analyze([status], meals, [], "score", 12, 8, at).weighted[0].x;
}

it("실제 섭취량으로 환산한 식약처 성분을 분석에 사용한다", () => {
  expect(observe([selected])).toMatchObject({ fat: 2, fiber: 3, sodium: 0 });
  expect(observe([{ ...selected, nutrition: { fat: 0 } }]).fat).toBe(0);
});

it("기존 기록이나 누락 성분을 0으로 가정하지 않는다", () => {
  const result = observe([selected, { name: "기존 음식", quantity: "1개", nutrition: { fat: 1 } }]);
  expect(result.fat).toBe(3);
  expect(result).not.toHaveProperty("fiber");
  expect(result).not.toHaveProperty("sodium");
});
