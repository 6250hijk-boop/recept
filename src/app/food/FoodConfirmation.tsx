"use client";

import { useRef, useState } from "react";
import { nutrients, type Food } from "@/lib/journal";
import { NutritionLookup } from "./NutritionLookup";
import { defaultFoodQuantity, foodQuantity } from "./quantity";

import { AutoNutritionNote } from "./AutoNutritionNote";
import type { LookupNutrition } from "./automaticNutrition";

export type FoodDraft = Food & { draftId: string; skipAuto?: boolean };
export const makeDraft = (item: Food): FoodDraft => ({ ...item, quantity: foodQuantity(item.quantity), draftId: crypto.randomUUID() });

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
      <tbody>{items.map((item, index) => <tr key={item.draftId}>
        <td><input aria-label={`음식 ${index + 1} 이름`} value={item.name} onChange={(event) =>
          onUpdate(item.draftId, { name: event.target.value, nutritionSource: undefined, skipAuto: false })} />
          {item.nutritionSource ? <small className="automatic-nutrition">영양성분 연결됨</small> :
            item.skipAuto ? <small className="automatic-nutrition">자동 연결 제외</small> :
            <AutoNutritionNote name={item.name} quantity={item.quantity} lookup={lookup} onReview={() => review(item.draftId)} />}
        </td>
        <td><input aria-label={`음식 ${index + 1} 수량`} value={item.quantity} placeholder={defaultFoodQuantity} onChange={(event) => onUpdate(item.draftId, { quantity: event.target.value, nutritionSource: undefined, skipAuto: false })} /></td>
        <td><button type="button" className="remove-food" aria-label={`음식 ${index + 1} 삭제`} onClick={() => onRemove(item.draftId)}><span aria-hidden="true">×</span></button></td>
      </tr>)}</tbody>
    </table>
    <div className="actions food-actions">
      <button type="button" onClick={onAdd}>음식 추가</button>
      <button type="button" onClick={onRetry}>다시 말하기</button>
      <button type="button" className="primary" disabled={items.some((item) => !item.name.trim())} onClick={onConfirm}>맞아요 · 저장</button>
    </div>
    <details ref={options} className="food-options">
      <summary>영양성분 추가 (선택)</summary>
      <label>영양성분을 추가할 음식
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
        onChange={(nutritionSource) => onUpdate(selected.draftId, { nutritionSource, skipAuto: !nutritionSource })} />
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
