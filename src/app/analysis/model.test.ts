import { expect, it } from "vitest";
import { correlation, matchedOdds } from "./model";

it("상관계수는 최소 관측과 변화량을 요구한다", () => {
  expect(correlation([[1, 2], [2, 4]])).toBeUndefined();
  expect(correlation(Array.from({ length: 12 }, (_, i) => [i, 12 - i]))).toBe(-1);
  expect(correlation(Array.from({ length: 12 }, (_, i) => [1, i]))).toBeUndefined();
});

it("같은 주에 발생한 악화와 비악화만 비교한다", () => {
  const samples = Array.from({ length: 8 }, (_, week) => [
    { week, y: 1, x: { fat: week < 6 ? 3 : 1 } },
    { week, y: 0, x: { fat: 2 } },
  ]).flat();
  const result = matchedOdds(samples, "fat");
  expect(result?.pairs).toBe(8);
  expect(result?.odds).toBeGreaterThan(1);
  expect(matchedOdds(samples.map((row, week) => ({ ...row, week })), "fat")).toBeUndefined();
});
