import { nutrientKeys, type Nutrient } from "../../lib/food-nutrition";
import { correlation, type Sample } from "./model";

const minimum = 16;
const groupMinimum = 6;
const minimumRateDifference = 0.2;
const minimumCorrelation = 0.3;

function hasRepeatedObservations(rows: Sample[]) {
  return rows.length >= minimum && new Set(rows.map((row) => row.week)).size >= 2;
}

const rate = (rows: Sample[]) => rows.reduce((total, row) => total + row.y, 0) / rows.length;

export function foodPatterns(rows: Sample[], features: string[]) {
  const foods = features.filter((feature) => feature.startsWith("food:")).flatMap((feature) => {
    const exposed = rows.filter((row) => row.x[feature] > 0);
    const unexposed = rows.filter((row) => row.x[feature] === 0);
    if (exposed.length < groupMinimum || unexposed.length < groupMinimum || !hasRepeatedObservations([...exposed, ...unexposed])) return [];
    const exposedRate = rate(exposed);
    const unexposedRate = rate(unexposed);
    const difference = exposedRate - unexposedRate;
    if (Math.abs(difference) < minimumRateDifference - 1e-9) return [];
    return [{ feature, exposedRate, unexposedRate, difference, exposed: exposed.length, unexposed: unexposed.length }];
  }).sort((a, b) => Math.abs(b.difference) - Math.abs(a.difference));

  const nutrients = nutrientKeys.flatMap((feature: Nutrient) => {
    const observed = rows.filter((row) => feature in row.x);
    const loose = observed.filter((row) => row.y === 1).length;
    if (loose < groupMinimum || observed.length - loose < groupMinimum || !hasRepeatedObservations(observed)) return [];
    const r = correlation(observed.map((row) => [row.x[feature], row.y]));
    if (r === undefined || Math.abs(r) < minimumCorrelation) return [];
    return [{ feature, r, n: observed.length }];
  }).sort((a, b) => Math.abs(b.r) - Math.abs(a.r));

  return { preferred: foods.filter((item) => item.difference < 0), cautious: foods.filter((item) => item.difference > 0), nutrients };
}
