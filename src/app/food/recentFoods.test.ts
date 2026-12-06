import { expect, it } from "vitest";
import type { Food } from "../../lib/journal";
import { recentFoodDefaults, recentFoods } from "./recentFoods";
import { nutritionPortion } from "./automaticNutrition";

const previous: Food = {
  name: "카레라이스", enteredName: "카레", quantity: "1인분",
  nutritionSource: {
    food: { code: "R", name: "카레라이스", basis: { amount: 100, unit: "g" }, values: { fat: 4 } },
    consumed: { amount: 180, unit: "g" },
  },
};
const meal = (id: string, day: number, items: Food[], original: string) => ({
  id, at: new Date(Date.UTC(2026, 11, day)).toISOString(), items, original,
});

it("원래 입력한 이름과 수정한 이름으로 가장 최근에 저장한 식품과 양을 불러온다", () => {
  const older = { ...previous, quantity: "100g" };
  const index = recentFoods([meal("older", 2, [older], "카레"), meal("recent", 4, [previous], "카레")]);
  const item = recentFoodDefaults({ name: "카레", quantity: "" }, index.get("카레")?.food);
  expect(item).toMatchObject({ name: "카레라이스", enteredName: "카레", recent: true, nutritionSource: { consumed: { amount: 180 } } });
  expect(index.get("카레라이스")?.food).toEqual(previous);
});

it("이전에는 기록하지 않은 이름은 그대로 조회하고 이번에 입력한 양을 우선한다", () => {
  const item = recentFoodDefaults({ name: "카레", quantity: "220g" }, previous);
  expect(item.nutritionSource).toBeUndefined();
  expect(item.foodChoice && nutritionPortion(item.foodChoice, item.quantity)?.consumed.amount).toBe(220);
  expect(recentFoodDefaults({ name: "도너츠", quantity: "" })).toMatchObject({ name: "도너츠", recent: false });
});

it("예전 기록은 하나의 음식이 명확히 짝지어지는 경우 원래 입력으로도 찾는다", () => {
  const legacy = { ...previous, enteredName: undefined };
  const remembered = recentFoods([meal("single", 3, [legacy], "카레")]);
  expect(remembered.get("카레")?.food).toEqual(legacy);
  const uncertain = recentFoods([meal("ambiguous", 3, [legacy, { name: "물", quantity: "200mL" }], "카레 물")]);
  expect(uncertain.get("카레")).toBeUndefined();
});
