import { expect, it } from "vitest";
import type { MfdsFood } from "../../lib/nutrition";
import { matchNutrition } from "./automaticNutrition";

const food: MfdsFood = {
  code: "A", name: "카레라이스", category: "품목대표", basis: { amount: 100, unit: "g" },
  reference: { amount: 200, unit: "g" }, values: { fat: 6 },
};
const page = { results: [food], hasNext: true };

it("동일 이름의 대표 음식과 확인 가능한 분량을 자동 연결한다", () => {
  expect(matchNutrition("카레 라이스", "1인분", page)).toEqual({
    kind: "matched", selection: { food, consumed: { amount: 200, unit: "g" } },
  });
  expect(matchNutrition("카레라이스", "150g", page)).toMatchObject({ selection: { consumed: { amount: 150 } } });
});

it("다른 음식, 불확실한 후보, 기준량이 없는 인분 값은 자동 적용하지 않는다", () => {
  expect(matchNutrition("카레", "1인분", page)).toEqual({ kind: "needs-food" });
  expect(matchNutrition("카레라이스", "1인분", { ...page, results: [food, { ...food, code: "B" }] })).toEqual({ kind: "needs-food" });
  expect(matchNutrition("카레라이스", "1인분", { ...page, results: [{ ...food, reference: undefined }] })).toEqual({ kind: "needs-portion" });
  expect(matchNutrition("카레라이스", "200mL", page)).toEqual({ kind: "needs-portion" });
});
