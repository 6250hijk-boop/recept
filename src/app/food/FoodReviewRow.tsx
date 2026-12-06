"use client";

import { useEffect, useState } from "react";
import type { FoodDraft } from "./FoodConfirmation";
import { foodSearchTerm, nutritionPortion, rankedFoods, type LookupNutrition, type NutritionPage } from "./automaticNutrition";
import { defaultFoodQuantity } from "./quantity";

export function FoodReviewRow({ item, index, lookup, update, remove, review }: {
  item: FoodDraft;
  index: number;
  lookup: LookupNutrition;
  update: (changes: Partial<FoodDraft>) => void;
  remove: () => void;
  review: () => void;
}) {
  const query = foodSearchTerm(item.name);
  const [found, setFound] = useState<{ query: string; page: NutritionPage }>();

  useEffect(() => {
    if (!query || item.skipAuto) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void lookup(query).then((page) => { if (active) setFound({ query, page }); });
    }, 300);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query, item.skipAuto, lookup]);

  const page = found?.query === query ? found.page : undefined;
  const ranked = page && rankedFoods(item.name, page, item.quantity);
  const automatic = ranked ? ranked.preferred : undefined;
  const food = item.nutritionSource?.food ?? item.foodChoice ?? automatic;
  const available = ranked?.options ?? [];
  const options = food && !available.some((option) => option.code === food.code) ? [food, ...available] : available;
  const preview = item.nutritionSource ?? (food ? nutritionPortion(food, item.quantity, item.portionInput) : undefined);
  const number = item.portionInput ?? preview?.consumed.amount ?? "";
  const source = preview?.amountSource;

  return <tr>
    <td>
      <input aria-label={`음식 ${index + 1} 이름`} value={item.name} onChange={(event) => update({
        name: event.target.value, foodChoice: undefined, portionInput: undefined, nutritionSource: undefined, skipAuto: false, recent: false,
      })} />
      {item.recent && <small className="automatic-nutrition">최근 저장한 음식 사용</small>}
      {item.skipAuto ? <small className="automatic-nutrition">
        <button type="button" className="nutrition-review" onClick={() => update({ skipAuto: false })}>영양성분 다시 연결</button>
      </small> : query && <div className="automatic-nutrition">
        {options.length > 0 ? <label>식약처 식품
          <select value={food?.code ?? ""} onChange={(event) => {
            const choice = options.find((option) => option.code === event.target.value);
            update({ foodChoice: choice, portionInput: undefined, nutritionSource: undefined, skipAuto: !choice });
          }}>
            <option value="">연결 안 함</option>
            {options.map((option) => <option key={option.code} value={option.code}>
              {option.name}{option.manufacturer ? " · " + option.manufacturer : ""}{option.category === "품목대표" ? " · 대표" : ""}
            </option>)}
          </select>
        </label> : <small role="status">{!page ? "영양성분 조회 중" : page.error ? "조회하지 못했어요" : "일치하는 식품이 없어요"}</small>}
        {page && <button type="button" className="nutrition-review" onClick={review}>
          {page.error ? "다시 조회" : "다른 식품 검색"}
        </button>}
      </div>}
    </td>
    <td>
      <input aria-label={`음식 ${index + 1} 수량`} value={item.quantity} placeholder={defaultFoodQuantity} onChange={(event) =>
        update({ quantity: event.target.value, portionInput: undefined, nutritionSource: undefined })} />
      {!item.skipAuto && food && <div className="automatic-nutrition">
        <label>섭취량 ({food.basis.unit})
          <input aria-label={`음식 ${index + 1} 섭취량 (${food.basis.unit})`} type="number" inputMode="decimal"
            min="0" max="100000" step="any" value={number} onChange={(event) => update({
              foodChoice: food, portionInput: event.target.value, nutritionSource: undefined,
            })} />
        </label>
        {source === "serving-reference" && <small>식약처 1회 참고량 기준</small>}
        {source === "database-basis" && <small>참고량 없음 · DB 기준량</small>}
      </div>}
    </td>
    <td><button type="button" className="remove-food" aria-label={`음식 ${index + 1} 삭제`} onClick={remove}><span aria-hidden="true">×</span></button></td>
  </tr>;
}
