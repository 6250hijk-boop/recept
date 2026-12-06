import type { MfdsFood, MfdsSelection } from "../../lib/nutrition";
import { lookupPortion } from "./quantity";

type NutritionPage = { results: MfdsFood[]; hasNext: boolean; error?: string };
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

const normalize = (name: string) => name.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
type AutomaticResult = { kind: "matched"; selection: MfdsSelection } |
  { kind: "unavailable" | "no-match" | "needs-food" | "needs-portion" };

export function matchNutrition(name: string, quantity: string, search: NutritionPage): AutomaticResult {
  if (search.error) return { kind: "unavailable" };
  const exact = [...new Map(search.results.filter((food) => normalize(food.name) === normalize(name)).map((food) => [food.code, food])).values()];
  if (!exact.length) return { kind: search.results.length || search.hasNext ? "needs-food" : "no-match" };
  const generic = exact.filter((food) => food.category === "품목대표" && !food.manufacturer);
  const food = generic.length === 1 ? generic[0] :
    generic.length === 0 && exact.length === 1 && !search.hasNext ? exact[0] : undefined;
  if (!food) return { kind: "needs-food" };
  const amount = lookupPortion(quantity, food);
  if (amount === undefined || amount > 100_000) return { kind: "needs-portion" };
  return { kind: "matched", selection: { food, consumed: { amount, unit: food.basis.unit } } };
}
