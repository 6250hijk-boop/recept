import type { Food } from "@/lib/journal";

const quantity = /(?:([0-9]+(?:\.[0-9]+)?|한|두|세|네|다섯|여섯|하나|둘|셋|넷|반)\s*(인분|잔|개|그릇|공기|조각|스푼|컵|병|접시|봉지|킬로그램|밀리리터|그램|kg|mg|ml|g|L|쪽|장|알|모금|입)|(하나|둘|셋|넷))(?=\s|$)/giu;
const numbers: Record<string, string> = { 한: "1", 두: "2", 세: "3", 네: "4", 다섯: "5", 여섯: "6", 하나: "1", 둘: "2", 셋: "3", 넷: "4", 반: "0.5" };

export function parseMeal(text: string): Food[] {
  const items: Food[] = [];
  const cleaned = text.trim().replace(/[.!?。]+$/, "").replace(/\s*(?:먹었어요|먹었어|먹었습니다|마셨어요|마셨어|마셨습니다)$/, "").replace(/(?:을|를)\s*$/, "");
  for (const part of cleaned.split(/\s*(?:[,，;\n]|그리고\s+|\s+하고\s+|\s+랑\s+)\s*/)) {
    let start = 0;
    for (const match of part.matchAll(quantity)) {
      const name = part.slice(start, match.index).trim().replace(/(?:을|를)\s*$/, "");
      if (!name) continue;
      const amount = match[1] ?? match[3];
      items.push({ name, quantity: (numbers[amount] ?? amount) + (match[2] ?? "개") });
      start = match.index + match[0].length;
    }
    const rest = part.slice(start).trim();
    if (rest) items.push({ name: rest, quantity: "" });
  }
  return items;
}

export function command(text: string) {
  const normalized = text.replace(/[\s,.!?。]/g, "");
  if (/^(맞아|맞아요|맞습니다|응|네|예|저장해|저장해주세요)$/.test(normalized)) return "confirm";
  if (/^(아니|아니야|아니요|다시|다시말할게|틀렸어|틀렸어요)$/.test(normalized)) return "retry";
  return "meal";
}
