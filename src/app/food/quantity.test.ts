import { describe, expect, it } from "vitest";
import type { MfdsFood } from "../../lib/nutrition";
import { foodQuantity, lookupPortion } from "./quantity";

const candidate: MfdsFood = {
  code: "F01", name: "카레", basis: { amount: 100, unit: "g" },
  reference: { amount: 175, unit: "g" }, values: { fat: 4 },
};

describe("음식 수량", () => {
  it("공백만 있는 수량은 1인분으로 저장하고 입력한 수량은 유지한다", () => {
    expect(foodQuantity(" ")).toBe("1인분");
    expect(foodQuantity(" 2개 ")).toBe("2개");
  });

  it("인분 단위는 1회 참고량으로 환산하고 명시한 무게는 우선한다", () => {
    expect(lookupPortion("", candidate)).toBe(175);
    expect(lookupPortion("1인분", candidate)).toBe(175);
    expect(lookupPortion("1.5인분", candidate)).toBe(262.5);
    expect(lookupPortion("120g", candidate)).toBe(120);
  });

  it("단위가 다르거나 1회 참고량이 없으면 섭취량을 추정하지 않는다", () => {
    expect(lookupPortion("1개", candidate)).toBeUndefined();
    expect(lookupPortion("120mL", candidate)).toBeUndefined();
    expect(lookupPortion("1인분", { ...candidate, reference: undefined })).toBeUndefined();
    expect(lookupPortion("1인분", { ...candidate, reference: { amount: 150, unit: "mL" } })).toBeUndefined();
  });
});
