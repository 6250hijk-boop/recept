import { nutrients, type Food, type Journal } from "./journal";
import { mfdsLabels, scaleNutrition } from "./nutrition";

export const nutrientLabels = { ...mfdsLabels, ...nutrients };
export type Nutrient = keyof typeof nutrientLabels;
export const nutrientKeys = Object.keys(nutrientLabels) as Nutrient[];
export type NutrientValues = Partial<Record<Nutrient, number>>;
const nonAdditive: ReadonlySet<Nutrient> = new Set(["lactose", "sweetener", "fodmap", "spice"]);

export function foodNutrients(item: Food): NutrientValues {
  const values: NutrientValues = item.nutritionSource ? scaleNutrition(item.nutritionSource) : {};
  for (const key of Object.keys(nutrients) as (keyof typeof nutrients)[]) {
    const value = item.nutrition?.[key];
    if (value !== undefined && Number.isFinite(value)) values[key] = value;
  }
  for (const key of nutrientKeys) {
    const value = item.nutritionOverrides?.[key];
    if (value === null) delete values[key];
    else if (value !== undefined && Number.isFinite(value)) values[key] = value;
  }
  return values;
}

export function dailyNutrition(meals: Journal["meals"], from: number, until: number) {
  const totals: Partial<Record<Nutrient, { value: number; count: number }>> = {};
  let foodCount = 0;

  for (const meal of meals) {
    const at = Date.parse(meal.at);
    if (!(at >= from && at < until)) continue;
    for (const item of meal.items) {
      foodCount++;
      const values = foodNutrients(item);
      for (const key of nutrientKeys) {
        const value = values[key];
        if (value === undefined || nonAdditive.has(key)) continue;
        const current = totals[key] ?? { value: 0, count: 0 };
        totals[key] = { value: current.value + value, count: current.count + 1 };
      }
    }
  }
  return { foodCount, totals };
}
