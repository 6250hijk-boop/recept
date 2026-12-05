import { readMeasure, type MfdsFood, type MfdsValues } from "../../../lib/nutrition";

const fields = {
  energy: "AMT_NUM1", protein: "AMT_NUM3", fat: "AMT_NUM4", carbs: "AMT_NUM6",
  sugar: "AMT_NUM7", fiber: "AMT_NUM8", sodium: "AMT_NUM13", saturatedFat: "AMT_NUM24",
  transFat: "AMT_NUM25", fructose: "AMT_NUM52", sugarAlcohol: "AMT_NUM53", lactoseGrams: "AMT_NUM57",
  soluble: "AMT_NUM146", insoluble: "AMT_NUM147",
} satisfies Record<keyof MfdsValues, string>;

function object(value: unknown): Record<string, unknown> | undefined {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
}

function array(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  return object(value) ? [value] : [];
}

function text(value: unknown) {
  if (typeof value !== "string") return;
  const result = value.trim();
  return result && !/^(?:-|null|N\/A)$/i.test(result) ? result : undefined;
}

function amount(value: unknown) {
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? value : undefined;
  if (typeof value !== "string") return;
  const cleaned = value.trim().replace(/,/g, "");
  if (!/^\d+(?:\.\d+)?$/.test(cleaned)) return;
  const result = Number(cleaned);
  if (Number.isFinite(result)) return result;
}

function food(value: unknown): MfdsFood | undefined {
  const item = object(value);
  if (!item) return;
  const code = text(item.FOOD_CD);
  const name = text(item.FOOD_NM_KR);
  const basis = readMeasure(item.SERVING_SIZE);
  if (!code || !name || !basis) return;
  const values: MfdsValues = {};
  for (const [name, field] of Object.entries(fields) as [keyof MfdsValues, string][]) {
    const value = amount(item[field]);
    if (value !== undefined) values[name] = value;
  }
  if (!Object.keys(values).length) return;
  return {
    code, name, basis, values,
    manufacturer: text(item.MAKER_NM),
    category: text(item.DB_CLASS_NM),
    origin: text(item.FOOD_OR_NM),
    source: text(item.SUB_REF_NAME),
    reference: readMeasure(item.NUTRI_AMOUNT_SERVING) ?? readMeasure(item.DISH_ONE_SERVING),
  };
}

export function readResponse(payload: unknown) {
  const root = object(payload);
  const response = object(root?.response) ?? root;
  const header = object(response?.header);
  const code = String(header?.resultCode ?? "");
  if (code === "03" || code === "3") return { items: [], total: 0 };
  if (code !== "00" && code !== "0") throw new Error("MFDS response was unsuccessful");
  const body = object(response?.body);
  if (!body) throw new Error("MFDS response is missing its body");
  const rows = array(object(body.items)?.item ?? body.items);
  const items = rows.map(food).filter((item) => item !== undefined);
  return { items, total: amount(body.totalCount) ?? rows.length };
}

export function searchUrl(query: string, page: number, key: string) {
  const url = new URL("https://apis.data.go.kr/1471000/FoodNtrCpntDbInfo03/getFoodNtrCpntDbInq03");
  // data.go.kr supplies both plain and URL-encoded versions of the same key.
  const decodedKey = key.includes("%") ? decodeURIComponent(key) : key;
  url.search = new URLSearchParams({
    serviceKey: decodedKey,
    FOOD_NM_KR: query,
    pageNo: String(page),
    numOfRows: "12",
    type: "json",
  }).toString();
  return url;
}
