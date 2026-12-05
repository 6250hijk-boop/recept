import { nutrients, type Food, type Status, type Timed } from "../../lib/journal";
import { correlation, type Sample } from "./model";
import { mfdsLabels, scaleNutrition } from "../../lib/nutrition";
const hour = 3_600_000;
export const outcomes = { score: "현재 상태 악화", bristol: "브리스톨 단계", frequency: "6시간 내 기록한 배변 횟수", amount: "배변 양", urgency: "긴박감", pain: "복통", blood: "혈변" };
export type Outcome = keyof typeof outcomes;
type Meal = Timed & { items: Food[] };
const nutrientLabels = { ...nutrients, ...mfdsLabels };
const nutrientKeys = Object.keys(nutrientLabels) as (keyof typeof nutrientLabels)[];

function exposure(items: { lag: number; items: Food[] }[], weight: (lag: number) => number, names: string[]) {
  const values: Sample["x"] = Object.fromEntries(names.map((name) => [name, 0]));
  const unknown = new Set<string>();
  let total = 0;
  for (const meal of items) {
    const w = weight(meal.lag);
    for (const item of meal.items) {
      const food = "food:" + item.name.toLowerCase();
      if (food in values) values[food] += w;
      if (item.preparation) {
        const method = "prep:" + item.preparation;
        values[method] = (values[method] ?? 0) + w;
      }
      const amounts = {
        ...(item.nutritionSource ? scaleNutrition(item.nutritionSource) : {}),
        ...Object.fromEntries(Object.entries(item.nutrition ?? {}).filter(([, value]) => value !== undefined)),
      };
      for (const key of nutrientKeys) {
        const value = amounts[key as keyof typeof amounts];
        if (value === undefined) unknown.add(key);
        else values[key] = (values[key] ?? 0) + w * value;
      }
      total++;
    }
  }
  for (const key of unknown) delete values[key];
  if (total === 0) return {};
  return values;
}

function weekOf(at: number) {
  const day = new Date(at);
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() - (day.getDay() + 6) % 7);
  return +day;
}

export function analyze(states: Status[], meals: Meal[], doses: Timed[], outcome: Outcome, center: number, spread: number, now: number) {
  const foodNames = [...new Set(meals.flatMap((meal) => meal.items.map((item) => "food:" + item.name.toLowerCase())))];
  const preparation = [...new Set(meals.flatMap((meal) => meal.items.flatMap((item) => item.preparation ? ["prep:" + item.preparation] : [])))];
  const categories = [...foodNames, ...preparation];
  const features = [...nutrientKeys, ...categories];
  const lags = [6, 12, 18, 24, 30, 36, 42, 48];
  const weighted: Sample[] = [];
  const binary: Sample[] = [];
  const byLag = lags.map((lag) => ({ lag, rows: [] as Sample[] }));
  const mealTimes = meals.map((meal) => ({ at: Date.parse(meal.at), items: meal.items }));
  const bowelTimes = states.filter((entry) => entry.bristol !== undefined).map((entry) => Date.parse(entry.at));
  const seenBins = new Set<number>();
  for (const state of [...states].reverse()) {
    let at = Date.parse(state.at);
    let y: number | undefined;
    if (outcome === "frequency") {
      const bin = Math.floor(at / (6 * hour)) * (6 * hour);
      if (seenBins.has(bin) || bin + 6 * hour > now) continue;
      seenBins.add(bin);
      at = bin;
      y = bowelTimes.filter((t) => t >= bin && t < bin + 6 * hour).length;
    } else if (outcome === "score") y = 7 - state.score;
    else if (outcome === "amount" || outcome === "bristol") y = state[outcome];
    else if (state[outcome] !== undefined) y = Number(state[outcome]);
    if (y === undefined) continue;
    const nearby = mealTimes.map((meal) => ({ lag: (at - meal.at) / hour, items: meal.items })).filter((meal) => meal.lag >= 2 && meal.lag <= 48);
    if (!nearby.length) continue;
    const x = exposure(nearby, (lag) => Math.exp(-((lag - center) ** 2) / (2 * spread ** 2)), categories);
    for (const [key, value] of Object.entries({ 수면: state.sleep, 스트레스: state.stress, 수분: state.water })) {
      if (value !== undefined && outcome !== "frequency") x[key] = value;
    }
    x["복약 횟수"] = doses.filter((dose) => {
      const lag = (at - Date.parse(dose.at)) / hour;
      return lag >= 0 && lag <= 48;
    }).length;
    const week = weekOf(at);
    weighted.push({ week, x, y });
    if (outcome === "score" || outcome === "bristol") binary.push({ week, x, y: Number(y >= (outcome === "score" ? 5 : 6)) });
    if (outcome === "urgency" || outcome === "pain" || outcome === "blood") binary.push({ week, x, y });
    for (const group of byLag) {
      const window = nearby.filter((meal) => meal.lag > group.lag - 6 && meal.lag <= group.lag);
      if (!window.length) continue;
      group.rows.push({ week, x: exposure(window, () => 1, categories), y });
    }
  }
  function pairs(rows: Sample[], feature: string): [number, number][] {
    return rows.flatMap(({ x, y }) => feature in x ? [[x[feature], y]] : []);
  }
  const correlations = features.flatMap((feature) => {
    const observations = pairs(weighted, feature);
    const r = correlation(observations);
    if (r === undefined) return [];
    const shifted = byLag.flatMap(({ lag, rows }) => {
      const observations = pairs(rows, feature);
      const r = correlation(observations);
      return r === undefined ? [] : [{ lag, r, n: observations.length }];
    }).sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
    return [{ feature, r, n: observations.length, lag: shifted[0] }];
  }).sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
  return { weighted, binary, correlations, features };
}

export function label(feature: string) {
  return nutrientLabels[feature as keyof typeof nutrientLabels] ?? feature.replace(/^(food|prep):/, "");
}
