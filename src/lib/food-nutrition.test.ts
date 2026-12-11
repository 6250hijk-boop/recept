import { expect, it } from "vitest";
import { dailyNutrition, foodNutrients } from "./food-nutrition";
import type { Food } from "./journal";

const item: Food = {
  name: "카레", quantity: "50g",
  nutritionSource: {
    food: { code: "F01", name: "카레", basis: { amount: 100, unit: "g" }, values: { energy: 100, fat: 5, sodium: 100 } },
    consumed: { amount: 50, unit: "g" },
  },
  nutrition: { fat: 0, spice: 3 },
};

it("실제 섭취량을 환산하며 직접 입력한 0g을 우선한다", () => {
  expect(foodNutrients(item)).toEqual({ energy: 50, fat: 0, sodium: 50, spice: 3 });
});

it("저장된 식사를 수정하면 DB 성분을 덮어쓰거나 비울 수 있다", () => {
  const edited: Food = { ...item, nutritionOverrides: { energy: 80, sodium: null, spice: 0 } };
  expect(foodNutrients(edited)).toEqual({ energy: 80, fat: 0, spice: 0 });
  expect(foodNutrients(item)).toEqual({ energy: 50, fat: 0, sodium: 50, spice: 3 });
});

it("오늘 모든 음식에서 확인된 성분만 합산하고 반영 음식 수를 따로 센다", () => {
  const start = Date.UTC(2026, 11, 6);
  const end = start + 86_400_000;
  const meal = (milliseconds: number, items: Food[]) =>
    ({ id: String(milliseconds), at: new Date(milliseconds).toISOString(), original: "", items });
  const result = dailyNutrition([
    meal(start - 1, [item]),
    meal(start, [item, { name: "물", quantity: "1잔" }]),
    meal(end - 1, [{ name: "도너츠", quantity: "1개", nutrition: { fat: 4, fodmap: 2 } }]),
    meal(end, [item]),
  ], start, end);
  expect(result).toEqual({ foodCount: 3, totals: {
    energy: { value: 50, count: 1 }, fat: { value: 4, count: 2 }, sodium: { value: 50, count: 1 },
  } });
});
