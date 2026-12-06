"use client";

import { useRef, useState } from "react";
import { nutrients, type Food } from "@/lib/journal";
import { NutritionLookup } from "./NutritionLookup";
import { foodQuantity } from "./quantity";

import { FoodReviewRow } from "./FoodReviewRow";
import type { MfdsFood } from "@/lib/nutrition";
import type { LookupNutrition } from "./automaticNutrition";
import { recentFoodDefaults } from "./recentFoods";

export type FoodDraft = Food & { draftId: string; skipAuto?: boolean; foodChoice?: MfdsFood; portionInput?: string; recent?: boolean };
export function makeDraft(item: Food, previous?: Food): FoodDraft {
  const defaults = recentFoodDefaults(item, previous);
  return { ...defaults, quantity: foodQuantity(defaults.quantity), draftId: crypto.randomUUID() };
}

type Props = {
  items: FoodDraft[];
  disabled: boolean;
  lookup: LookupNutrition;
  onUpdate: (id: string, changes: Partial<FoodDraft>) => void;
  onRemove: (id: string) => void;
  onAdd: () => void;
  onRetry: () => void;
  onConfirm: () => void;
};

export function FoodConfirmation({ items, disabled, lookup, onUpdate, onRemove, onAdd, onRetry, onConfirm }: Props) {
  const [selectedId, setSelectedId] = useState("");
  const [reviewId, setReviewId] = useState("");
  const options = useRef<HTMLDetailsElement>(null);
  const selected = items.find((item) => item.draftId === selectedId) ?? items[0];

  function review(id: string) {
    setSelectedId(id);
    setReviewId(id);
    if (options.current) options.current.open = true;
  }

  return <fieldset disabled={disabled} className="draft">
    <legend>음식과 수량 확인</legend>
    <table className="food-table">
      <thead><tr><th scope="col">음식</th><th scope="col">수량</th><th scope="col" aria-label="삭제" /></tr></thead>
      <tbody>{items.map((item, index) => <FoodReviewRow key={item.draftId} item={item} index={index} lookup={lookup}
        update={(changes) => onUpdate(item.draftId, changes)} remove={() => onRemove(item.draftId)} review={() => review(item.draftId)} />)}</tbody>
    </table>
    <div className="actions food-actions">
      <button type="button" onClick={onAdd}>음식 추가</button>
      <button type="button" onClick={onRetry}>다시 말하기</button>
      <button type="button" className="primary" disabled={items.some((item) => !item.name.trim())} onClick={onConfirm}>맞아요 · 저장</button>
    </div>
    <details ref={options} className="food-options">
      <summary>고급 영양성분 설정</summary>
      <label>수정할 음식
        <select value={selected.draftId} onChange={(event) => setSelectedId(event.target.value)}>
          {items.map((item, index) => <option key={item.draftId} value={item.draftId}>
            {index + 1}. {item.name.trim() || "이름 미입력"}{item.nutritionSource ? " · 연결됨" : ""}
          </option>)}
        </select>
      </label>
      {!selected.nutritionSource && <button type="button" className="nutrition-review" onClick={() => onUpdate(selected.draftId, { skipAuto: !selected.skipAuto })}>
        {selected.skipAuto ? "자동 연결 사용" : "자동 연결 제외"}
      </button>}
      <NutritionLookup key={JSON.stringify([selected.draftId, selected.name, selected.quantity])} name={selected.name} quantity={selected.quantity}
        selection={selected.nutritionSource} lookup={lookup} autoOpen={reviewId === selected.draftId}
        onChange={(nutritionSource) => onUpdate(selected.draftId, { nutritionSource, skipAuto: !nutritionSource, portionInput: undefined, foodChoice: nutritionSource?.food })} />
      <details><summary>영양성분 직접 입력 · 조리 형태</summary><div className="field-grid">
        {Object.entries(nutrients).map(([rawKey, label]) => {
          const key = rawKey as keyof typeof nutrients;
          const max = key === "lactose" || key === "sweetener" ? 1 : key === "fodmap" || key === "spice" ? 3 : undefined;
          return <label key={key}>{label}<input type="number" min="0" max={max} step={max === undefined ? "any" : "1"} value={selected.nutrition?.[key] ?? ""} onChange={(event) => {
            const value = event.target.valueAsNumber;
            onUpdate(selected.draftId, { nutrition: { ...selected.nutrition, [key]: event.target.validity.valid && Number.isFinite(value) ? value : undefined } });
          }} /></label>;
        })}
        <label>조리 형태<select value={selected.preparation ?? ""} onChange={(event) => onUpdate(selected.draftId, { preparation: event.target.value || undefined })}>
          <option value="">선택 안 함</option>
          {["생식", "튀김", "삶음·찜", "구이", "가공식품", "기타"].map((label) => <option key={label}>{label}</option>)}
        </select></label>
      </div></details>
    </details>
  </fieldset>;
}
