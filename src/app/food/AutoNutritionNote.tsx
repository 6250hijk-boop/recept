"use client";

import { useEffect, useState } from "react";
import { matchNutrition, type LookupNutrition } from "./automaticNutrition";

export function AutoNutritionNote({ name, quantity, lookup, onReview }: {
  name: string;
  quantity: string;
  lookup: LookupNutrition;
  onReview: () => void;
}) {
  const term = name.trim();
  const [found, setFound] = useState<{ term: string; data: Awaited<ReturnType<LookupNutrition>> }>();

  useEffect(() => {
    if (!term) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void lookup(term).then((data) => { if (active) setFound({ term, data }); });
    }, 300);
    return () => { active = false; window.clearTimeout(timer); };
  }, [term, lookup]);

  if (!term) return null;
  if (found?.term !== term) return <small className="automatic-nutrition" role="status">영양성분 조회 중</small>;
  const result = matchNutrition(term, quantity, found.data);
  if (result.kind === "matched") {
    const { food, consumed } = result.selection;
    return <small className="automatic-nutrition">
      자동 연결 · {food.name} {consumed.amount}{consumed.unit}{" "}
      <button type="button" className="nutrition-review" onClick={onReview}>확인</button>
    </small>;
  }
  const hint = {
    "unavailable": "조회 불가",
    "no-match": "검색 결과 없음",
    "needs-food": "식품 확인 필요",
    "needs-portion": "섭취량 확인 필요",
  }[result.kind];
  return <small className="automatic-nutrition">
    <button type="button" className="nutrition-review" onClick={onReview}>{hint}</button>
  </small>;
}
