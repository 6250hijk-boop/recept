import { describe, expect, it } from "vitest";
import { readMeasure, scaleNutrition } from "../../../lib/nutrition";
import { readResponse, searchUrl } from "./mfds";

const row = {
  FOOD_CD: "F01", FOOD_NM_KR: "시험 식품", SERVING_SIZE: "100g",
  NUTRI_AMOUNT_SERVING: "150g", AMT_NUM4: "4.5", AMT_NUM8: "0",
  AMT_NUM13: "1,000", AMT_NUM146: "-", AMT_NUM147: null, AMT_NUM57: "0.02",
};

describe("식약처 영양성분", () => {
  it("기준량과 실제 섭취량을 구분하고 누락값을 유지한다", () => {
    const { items: [food], total } = readResponse({ response: {
      header: { resultCode: "00" }, body: { items: [row], totalCount: "1" },
    } });
    expect(total).toBe(1);
    expect(food.reference).toEqual({ amount: 150, unit: "g" });
    expect(scaleNutrition({ food, consumed: { amount: 50, unit: "g" } })).toEqual({ fat: 2.25, fiber: 0, sodium: 500, lactoseGrams: 0.01 });
    expect(scaleNutrition({ food, consumed: { amount: 50, unit: "mL" } })).toEqual({});
  });

  it("단일 항목과 조회 결과 없음, 공급처 오류를 처리한다", () => {
    expect(readResponse({ header: { resultCode: "00" }, body: { items: { item: row } } }).items).toHaveLength(1);
    expect(readResponse({ header: { resultCode: "03" } }).items).toEqual([]);
    expect(() => readResponse({ header: { resultCode: "30" } })).toThrow();
  });

  it("단위 없는 기준량이나 수량을 임의로 환산하지 않는다", () => {
    expect(readMeasure("1잔")).toBeUndefined();
    expect(readMeasure("100")).toBeUndefined();
    expect(readMeasure("0.2ℓ")).toEqual({ amount: 200, unit: "mL" });
    expect(readMeasure("1㎏")).toEqual({ amount: 1000, unit: "g" });
  });

  it("인코딩된 키로 이중 인코딩 없이 검색한다", () => {
    const url = searchUrl("카레", 2, "test%2Bkey%3D");
    expect(url.searchParams.get("serviceKey")).toBe("test+key=");
    expect(url.searchParams.get("FOOD_NM_KR")).toBe("카레");
    expect(url.searchParams.get("pageNo")).toBe("2");
  });
});
