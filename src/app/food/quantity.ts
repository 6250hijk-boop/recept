import { readMeasure, type MfdsFood } from "../../lib/nutrition";

export const defaultFoodQuantity = "1인분";

export function foodQuantity(value: string) {
  return value.trim() || defaultFoodQuantity;
}

export function lookupPortion(quantity: string, { basis, reference }: MfdsFood): number | undefined {
  const explicit = readMeasure(quantity);
  if (explicit?.unit === basis.unit) return explicit.amount;
  if (reference?.unit !== basis.unit) return;

  const count = foodQuantity(quantity).match(/^(\d+(?:\.\d+)?)\s*인분$/);
  if (!count) return;
  const amount = Number(count[1]) * reference.amount;
  if (Number.isFinite(amount) && amount > 0) return amount;
}
