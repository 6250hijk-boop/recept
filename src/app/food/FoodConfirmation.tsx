"use client";

import { useState } from "react";
import { nutrients, type Food } from "@/lib/journal";
import { NutritionLookup } from "./NutritionLookup";
import { defaultFoodQuantity, foodQuantity } from "./quantity";

export type FoodDraft = Food & { draftId: string };
export const makeDraft = (item: Food): FoodDraft => ({ ...item, quantity: foodQuantity(item.quantity), draftId: crypto.randomUUID() });

type Props = {
  items: FoodDraft[];
  disabled: boolean;
  onUpdate: (id: string, changes: Partial<Food>) => void;
  onRemove: (id: string) => void;
  onAdd: () => void;
  onRetry: () => void;
  onConfirm: () => void;
};

export function FoodConfirmation({ items, disabled, onUpdate, onRemove, onAdd, onRetry, onConfirm }: Props) {
  const [selectedId, setSelectedId] = useState("");
  const selected = items.find((item) => item.draftId === selectedId) ?? items[0];

  return <fieldset disabled={disabled} className="draft">
    <legend>음식과 수량 확인</legend>
    <table className="food-table">
      <thead><tr><th scope="col">음식</th><th scope="col">수량</th><th scope="col" aria-label="삭제" /></tr></thead>
      <tbody>{items.map((item, index) => <tr key={item.draftId}>
        <td><input aria-label={`음식 ${index + 1} 이름`} value={item.name} onChange={(event) => onUpdate(item.draftId, { name: event.target.value, nutritionSource: undefined })} /></td>
        <td><input aria-label={`음식 ${index + 1} 수량`} value={item.quantity} placeholder={defaultFoodQuantity} onChange={(event) => onUpdate(item.draftId, { quantity: event.target.value, nutritionSource: undefined })} /></td>
        <td><button type="button" className="remove-food" aria-label={`음식 ${index + 1} 삭제`} onClick={() => onRemove(item.draftId)}><span aria-hidden="true">×</span></button></td>
      </tr>)}</tbody>
    </table>
    <div className="actions food-actions">
      <button type="button" onClick={onAdd}>음식 추가</button>
      <button type="button" onClick={onRetry}>다시 말하기</button>
      <button type="button" className="primary" disabled={items.some((item) => !item.name.trim())} onClick={onConfirm}>맞아요 · 저장</button>
    </div>
    <details className="food-options">
      <summary>영양성분 추가 (선택)</summary>
      <label>영양성분을 추가할 음식
        <select value={selected.draftId} onChange={(event) => setSelectedId(event.target.value)}>
          {items.map((item, index) => <option key={item.draftId} value={item.draftId}>
            {index + 1}. {item.name.trim() || "이름 미입력"}{item.nutritionSource ? " · 연결됨" : ""}
          </option>)}
        </select>
      </label>
      <NutritionLookup key={JSON.stringify([selected.draftId, selected.name, selected.quantity])} name={selected.name} quantity={selected.quantity}
        selection={selected.nutritionSource} onChange={(nutritionSource) => onUpdate(selected.draftId, { nutritionSource })} />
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
