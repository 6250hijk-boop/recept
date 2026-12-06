export const mfdsLabels = {
  energy: "열량 (kcal)", protein: "단백질 (g)", fat: "지방 (g)", carbs: "탄수화물 (g)",
  sugar: "당류 (g)", fiber: "총 식이섬유 (g)", sodium: "나트륨 (mg)",
  saturatedFat: "포화지방 (g)", transFat: "트랜스지방 (g)", fructose: "과당 (g)",
  sugarAlcohol: "당알코올 (g)", lactoseGrams: "유당 (g)",
  soluble: "수용성 식이섬유 (g)", insoluble: "불용성 식이섬유 (g)",
};

export type MfdsValues = Partial<Record<keyof typeof mfdsLabels, number>>;
export type FoodMeasure = { amount: number; unit: "g" | "mL" };
export type MfdsFood = {
  code: string;
  name: string;
  manufacturer?: string;
  category?: string;
  origin?: string;
  source?: string;
  basis: FoodMeasure;
  reference?: FoodMeasure;
  values: MfdsValues;
};
export type MfdsSelection = {
  food: MfdsFood;
  consumed: FoodMeasure;
  amountSource?: "serving-reference" | "database-basis";
};

export function readMeasure(value: unknown): FoodMeasure | undefined {
  if (typeof value !== "string") return;
  const normalized = value.normalize("NFKC").trim().replace(/\s/g, "").replace(/,/g, "");
  const match = normalized.match(/^(\d+(?:\.\d+)?)(kg|g|ml|l|킬로그램|그램|밀리리터|리터)$/i);
  if (!match) return;
  const unit = match[2].toLowerCase();
  const amount = Number(match[1]) * (["kg", "l", "킬로그램", "리터"].includes(unit) ? 1000 : 1);
  if (!Number.isFinite(amount) || amount <= 0) return;
  return { amount, unit: ["kg", "g", "킬로그램", "그램"].includes(unit) ? "g" : "mL" };
}

export function scaleNutrition(selection: MfdsSelection): MfdsValues {
  const { food, consumed } = selection;
  if (consumed.unit !== food.basis.unit || !Number.isFinite(consumed.amount) || consumed.amount <= 0 || !Number.isFinite(food.basis.amount) || food.basis.amount <= 0) return {};
  const factor = consumed.amount / food.basis.amount;
  const values: MfdsValues = {};
  for (const key of Object.keys(mfdsLabels) as (keyof MfdsValues)[]) {
    const basisValue = food.values[key];
    if (basisValue !== undefined && Number.isFinite(basisValue * factor)) values[key] = basisValue * factor;
  }
  return values;
}

const formatter = new Intl.NumberFormat("ko-KR", { maximumSignificantDigits: 5 });
export const formatNutrient = (value: number) => formatter.format(value);
