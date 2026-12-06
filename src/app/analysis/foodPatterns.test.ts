import { expect, it } from "vitest";
import { foodPatterns } from "./foodPatterns";
import type { Sample } from "./model";

const rows: Sample[] = Array.from({ length: 20 }, (_, index) => {
  const loose = index % 2;
  return { week: index < 10 ? 1 : 2, y: loose, x: {
    "food:추천": 1 - loose, "food:주의": loose, "food:항상": 1, fat: loose ? 8 : 2, fiber: 0,
  } };
});
const features = ["food:추천", "food:주의", "food:항상", "fat", "fiber"];

it("묽은 변 비율이 낮거나 높은 음식과 영양성분 경향을 각각 계산한다", () => {
  const result = foodPatterns(rows, features);
  expect(result.preferred).toMatchObject([{ feature: "food:추천", exposedRate: 0, unexposedRate: 1 }]);
  expect(result.cautious).toMatchObject([{ feature: "food:주의", exposedRate: 1, unexposedRate: 0 }]);
  expect(result.nutrients).toEqual([{ feature: "fat", r: 1, n: 20 }]);
});

it("비교군이나 여러 주의 기록이 없으면 후보를 내지 않는다", () => {
  for (const series of [rows.slice(0, 10), rows.map((row) => ({ ...row, week: 1 }))]) {
    expect(foodPatterns(series, features)).toEqual({ preferred: [], cautious: [], nutrients: [] });
  }
});
