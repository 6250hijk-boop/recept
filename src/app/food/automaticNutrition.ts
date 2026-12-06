import { readMeasure, type MfdsFood, type MfdsSelection } from "../../lib/nutrition";
import { foodQuantity, lookupPortion } from "./quantity";

export type NutritionPage = { results: MfdsFood[]; hasNext: boolean; error?: string };
export type LookupNutrition = (term: string, page?: number) => Promise<NutritionPage>;

export function createNutritionLookup(): LookupNutrition {
  const cache = new Map<string, Promise<NutritionPage>>();
  return (term, page = 1) => {
    const query = term.trim();
    const key = JSON.stringify([query, page]);
    const existing = cache.get(key);
    if (existing) return existing;
    const request = (async () => {
      try {
        const params = new URLSearchParams({ q: query, page: String(page) });
        const response = await fetch("/api/nutrition?" + params, { signal: AbortSignal.timeout(10_000) });
        const data = await response.json();
        if (response.ok && Array.isArray(data.results)) return { results: data.results, hasNext: Boolean(data.hasNext) };
        return { results: [], hasNext: false, error: data.error || "영양성분을 조회하지 못했어요." };
      } catch {
        return { results: [], hasNext: false, error: "영양성분을 조회하지 못했어요." };
      }
    })();
    cache.set(key, request);
    if (cache.size > 64) cache.delete(cache.keys().next().value!);
    void request.then((result) => {
      if (result.error && cache.get(key) === request) cache.delete(key);
    });
    return request;
  };
}

export const normalizeFoodName = (name: string) => name.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
const aliases: Record<string, { query: string; representative: string }> = {
  아이스크림: { query: "바닐라아이스크림", representative: "바닐라아이스크림" },
  카레: { query: "카레", representative: "카레라이스" },
  도너츠: { query: "도넛", representative: "도넛_링도넛" },
  도넛: { query: "도넛", representative: "도넛_링도넛" },
  밥: { query: "쌀밥", representative: "쌀밥" },
  김치: { query: "배추김치", representative: "배추김치" },
};

export function foodSearchTerm(name: string) {
  const key = normalizeFoodName(name);
  return Object.hasOwn(aliases, key) ? aliases[key].query : name.trim();
}

export function rankedFoods(name: string, search: NutritionPage, quantity: string) {
  const term = normalizeFoodName(name);
  if (!term) return { options: [], preferred: undefined };
  const alias = Object.hasOwn(aliases, term) ? aliases[term] : undefined;
  const canonical = normalizeFoodName(alias?.query ?? name);
  const representative = normalizeFoodName(alias?.representative ?? name);
  const explicit = readMeasure(quantity);

  const ranked = [...new Map(search.results.map((food) => [food.code, food])).values()].map((food) => {
    const name = normalizeFoodName(food.name);
    const generic = food.category === "품목대표" && !food.manufacturer;
    let score = 0;
    if (generic && name === representative) score = 100;
    else if (name === term || name === canonical) score = 80;
    else if (generic && canonical.length > 1 && name.startsWith(canonical)) score = 50;
    if (score && explicit?.unit === food.basis.unit) score += 5;
    return { food, score };
  }).sort((a, b) => b.score - a.score);
  return { options: ranked.map(({ food }) => food), preferred: ranked[0]?.score ? ranked[0].food : undefined };
}

export function nutritionPortion(food: MfdsFood, quantity: string, edited?: string) {
  const unit = food.basis.unit;
  let amount: number | undefined;
  let amountSource: MfdsSelection["amountSource"];
  if (edited !== undefined) {
    amount = Number(edited);
  } else {
    amount = lookupPortion(quantity, food);
    if (amount !== undefined && !readMeasure(quantity)) amountSource = "serving-reference";
    if (amount === undefined && foodQuantity(quantity) === "1인분") {
      amount = food.basis.amount;
      amountSource = "database-basis";
    }
  }
  if (!amount || !Number.isFinite(amount) || amount < 0 || amount > 100_000) return;
  return { food, consumed: { unit, amount }, amountSource } satisfies MfdsSelection;
}