import type { Food, Journal } from "../../lib/journal";
import { normalizeFoodName } from "./automaticNutrition";
import { parseMeal } from "./parse";

export function recentFoods(meals: Journal["meals"]) {
  const latest = new Map<string, { food: Food; at: number }>();
  for (const meal of meals) {
    const at = Date.parse(meal.at);
    // Older records only have a transcript. Recover a renamed item only if the
    // transcript and saved meal each contain one food, so their pairing is clear.
    const spoken = meal.items.length === 1 && !meal.items[0].enteredName ? parseMeal(meal.original) : [];
    for (const item of meal.items) {
      const names = [item.name, item.enteredName, spoken.length === 1 ? spoken[0].name : undefined];
      for (const name of names) {
        if (!name?.trim()) continue;
        const key = normalizeFoodName(name);
        const previous = latest.get(key);
        if (!previous || at >= previous.at) latest.set(key, { food: item, at });
      }
    }
  }
  return latest;
}

export function recentFoodDefaults(input: Food, previous?: Food) {
  const reusePortion = !input.quantity.trim();
  return {
    ...input,
    enteredName: input.name.trim() || undefined,
    name: previous?.name ?? input.name,
    quantity: reusePortion ? previous?.quantity || input.quantity : input.quantity,
    foodChoice: previous?.nutritionSource?.food,
    nutritionSource: reusePortion ? previous?.nutritionSource : undefined,
    recent: previous !== undefined,
  };
}
