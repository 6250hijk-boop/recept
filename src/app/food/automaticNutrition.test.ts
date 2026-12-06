import { expect, it } from "vitest";
import type { MfdsFood } from "../../lib/nutrition";
import { foodSearchTerm, nutritionPortion, rankedFoods } from "./automaticNutrition";

const food: MfdsFood = {
  code: "A", name: "카레라이스", category: "품목대표", basis: { amount: 100, unit: "g" },
  reference: { amount: 200, unit: "g" }, values: { fat: 6 },
};
const product = { ...food, code: "P", name: "도넛_카레도넛", category: "상용제품", manufacturer: "테스트" };
const page = { results: [product, food], hasNext: true };

it("관련 대표 식품을 먼저 고르고 다른 후보도 유지한다", () => {
  expect(rankedFoods("카레", page, "1인분")).toEqual({ preferred: food, options: [food, product] });
  expect(rankedFoods("카레 라이스", page, "150g").preferred).toEqual(food);
  expect(foodSearchTerm("도너츠")).toBe("도넛");
  expect(foodSearchTerm("아이스크림")).toBe("바닐라아이스크림");
  const vanilla: MfdsFood = { ...food, code: "V", name: "바닐라아이스크림", basis: { amount: 100, unit: "mL" }, reference: { amount: 100, unit: "mL" } };
  const waffle = { ...product, name: "와플_바닐라 아이스크림 와플" };
  expect(rankedFoods("아이스크림", { ...page, results: [waffle, vanilla] }, "1인분").preferred).toEqual(vanilla);
  expect(nutritionPortion(vanilla, "1인분")?.consumed).toEqual({ amount: 100, unit: "mL" });
  expect(rankedFoods("물", { ...page, results: [{ ...product, name: "콩나물국" }] }, "1인분").preferred).toBeUndefined();
});

it("1회 참고량과 DB 기준량을 구분하며 수정한 양을 우선한다", () => {
  expect(nutritionPortion(food, "1인분")).toMatchObject({ consumed: { amount: 200 }, amountSource: "serving-reference" });
  expect(nutritionPortion(food, "2인분")).toMatchObject({ consumed: { amount: 400 }, amountSource: "serving-reference" });
  expect(nutritionPortion({ ...food, reference: undefined }, "1인분")).toMatchObject({ consumed: { amount: 100 }, amountSource: "database-basis" });
  expect(nutritionPortion(food, "1인분", "130")).toMatchObject({ consumed: { amount: 130 }, amountSource: undefined });
  expect(nutritionPortion(food, "150g")).toMatchObject({ consumed: { amount: 150 }, amountSource: undefined });
});

it("단위가 맞지 않거나 사용자가 지운 양으로 영양성분을 계산하지 않는다", () => {
  expect(nutritionPortion(food, "200mL")).toBeUndefined();
  expect(nutritionPortion(food, "2개")).toBeUndefined();
  expect(nutritionPortion(food, "1인분", "")).toBeUndefined();
});
