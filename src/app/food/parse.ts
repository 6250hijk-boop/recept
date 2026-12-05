import type { Food } from "@/lib/journal";

const quantity = /"[^"]*"|(?:([0-9]+(?:\.[0-9]+)?|한|두|세|네|다섯|여섯|하나|둘|셋|넷|반)\s*(인분|잔|개|그릇|공기|조각|스푼|컵|병|접시|봉지|킬로그램|밀리리터|그램|kg|mg|ml|g|L|쪽|장|알|모금|입)|(하나|둘|셋|넷))(?=\s|$)/giu;
const separator = /\s*(?:[,，;、\n]|\s+(?:그리고|하고|랑)\s+)\s*(?=(?:[^"]*"[^"]*")*[^"]*$)/u;
const numbers: Record<string, string> = { 한: "1", 두: "2", 세: "3", 네: "4", 다섯: "5", 여섯: "6", 하나: "1", 둘: "2", 셋: "3", 넷: "4", 반: "0.5" };

function addFoods(items: Food[], phrase: string, serving: string, grouped: boolean) {
  const cleaned = phrase.trim().replace(/(?:을|를)\s*$/, "");
  const names = (grouped ? [cleaned] : (cleaned.match(/"[^"]*"|[^\s"]+/gu) ?? []))
    .map((name) => name.replace(/^"|"$/g, "").trim())
    .filter(Boolean);
  names.forEach((name, index) => items.push({ name, quantity: index === names.length - 1 ? serving : "" }));
}

export function parseMeal(text: string): Food[] {
  const items: Food[] = [];
  const cleaned = text.trim().replace(/[“”]/g, '"').replace(/[.!?。]+$/, "").replace(/\s*(?:먹었어요|먹었어|먹었습니다|마셨어요|마셨어|마셨습니다)$/, "");
  const parts = cleaned.split(separator);

  for (const part of parts) {
    let start = 0;
    for (const match of part.matchAll(quantity)) {
      const amount = match[1] ?? match[3];
      if (!amount) continue;
      const name = part.slice(start, match.index);
      if (!name.trim()) continue;
      addFoods(items, name, (numbers[amount] ?? amount) + (match[2] ?? "개"), parts.length > 1);
      start = match.index + match[0].length;
    }
    addFoods(items, part.slice(start), "", parts.length > 1);
  }
  return items;
}

export function command(text: string) {
  const normalized = text.replace(/[\s,.!?。]/g, "");
  if (/^(맞아|맞아요|맞습니다|응|네|예|저장해|저장해주세요)$/.test(normalized)) return "confirm";
  if (/^(아니|아니야|아니요|다시|다시말할게|틀렸어|틀렸어요)$/.test(normalized)) return "retry";
  return "meal";
}
