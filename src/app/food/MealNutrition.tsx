import { dailyNutrition, foodNutrients, nutrientKeys, nutrientLabels, type Nutrient } from "@/lib/food-nutrition";
import { dayStart, time, updateRecord, useClock, type Food, type Journal } from "@/lib/journal";
import { formatNutrient } from "@/lib/nutrition";
import { History } from "@/components/JournalUI";
import { DeleteRecord } from "@/components/DeleteRecord";
import { EditRecord, editNumber } from "@/components/EditRecord";

function editedFood(data: FormData, item: Food, index: number): Food {
  const values = foodNutrients(item);
  const overrides = { ...item.nutritionOverrides };
  for (const key of nutrientKeys) {
    const value = editNumber(data, `${index}-${key}`);
    if (value !== values[key]) overrides[key] = value ?? null;
  }
  return {
    ...item,
    name: String(data.get(`${index}-name`)).trim(),
    quantity: String(data.get(`${index}-quantity`)).trim(),
    preparation: String(data.get(`${index}-preparation`)).trim() || undefined,
    nutritionOverrides: Object.keys(overrides).length ? overrides : undefined,
  };
}

function nutrientDisplay(key: Nutrient, value: number) {
  const [name, unit] = nutrientLabels[key].slice(0, -1).split(" (");
  if (key === "lactose" || key === "sweetener") return { name, amount: value ? "있음" : "없음" };
  if (key === "fodmap" || key === "spice") return { name, amount: formatNutrient(value) + "/3" };
  return { name, amount: formatNutrient(value) + " " + unit };
}

export function TodayNutrition({ meals }: { meals: Journal["meals"] }) {
  const now = useClock();
  const { foodCount, totals } = dailyNutrition(meals, dayStart(now), dayStart(now, -1));
  return <section className="card today-nutrition">
    <h2>오늘 영양성분 누적합</h2>
    {Object.keys(totals).length ? <>
      <p>오늘 기록한 음식 {foodCount}개 중 확인된 성분값을 합산했어요.</p>
      <dl className="nutrition-values">
        {nutrientKeys.flatMap((key) => {
          const total = totals[key];
          if (!total) return [];
          const { name, amount } = nutrientDisplay(key, total.value);
          return [<div key={key}>
            <dt>{name}</dt><dd>{amount}</dd>
            {total.count < foodCount && <small>{total.count}/{foodCount}개 음식 반영</small>}
          </div>];
        })}
      </dl>
    </> : <p>{foodCount ? "오늘 기록한 음식에 합산할 영양성분 값이 없어요." : "오늘 기록한 음식이 없어요."}</p>}
  </section>;
}

function SavedFood({ item }: { item: Food }) {
  const values = foodNutrients(item);
  const details = nutrientKeys.flatMap((key) => {
    const value = values[key];
    return value === undefined ? [] : [nutrientDisplay(key, value)];
  });
  return <div className="saved-food">
    <div><strong>{item.name}</strong>{item.quantity && <small className="saved-food-quantity">{item.quantity}</small>}</div>
    {details.length ? <dl className="saved-food-nutrients">{details.map(({ name, amount }) =>
      <div key={name + amount}><dt>{name}</dt><dd>{amount}</dd></div>)}</dl>
      : <small>영양성분 기록 없음</small>}
    {item.nutritionSource && <details className="saved-nutrition-source">
      <summary>{item.nutritionSource.food.name} · {item.nutritionSource.consumed.amount}{item.nutritionSource.consumed.unit}{item.nutritionSource.amountSource === "database-basis" && " · DB 기준량"}</summary>
      <small>{item.nutritionSource.food.source || "식약처 식품영양성분DB"}{item.nutritionSource.amountSource === "serving-reference" && " · 1회 참고량 기준"}</small>
    </details>}
  </div>;
}

export function MealHistory({ meals }: { meals: Journal["meals"] }) {
  return <History empty={!meals.length}>
    {meals.map((meal) => <li className="saved-meal" key={meal.id}>
      <div className="meal-record-header">
        <time dateTime={meal.at}>{time(meal.at)}</time>
        <EditRecord at={meal.at} label="식사 기록" onSave={(at, data) =>
          updateRecord("meals", meal.id, at, { items: meal.items.map((item, index) => editedFood(data, item, index)) })}>
          {meal.items.map((item, index) => {
            const values = foodNutrients(item);
            return <fieldset className="food-row" key={index}>
              <legend>음식 {index + 1}</legend>
              <div className="field-grid">
                <label>음식 이름<input name={`${index}-name`} defaultValue={item.name} pattern={String.raw`.*\S.*`} required /></label>
                <label>수량<input name={`${index}-quantity`} defaultValue={item.quantity} /></label>
                <label>조리 형태<input name={`${index}-preparation`} defaultValue={item.preparation} /></label>
              </div>
              <details open><summary>영양성분</summary><div className="field-grid">
                {nutrientKeys.map((key) => {
                  const max = key === "lactose" || key === "sweetener" ? 1 : key === "fodmap" || key === "spice" ? 3 : undefined;
                  return <label key={key}>{nutrientLabels[key]}
                    <input name={`${index}-${key}`} type="number" min="0" max={max} step={max === undefined ? "any" : 1} defaultValue={values[key]} />
                  </label>;
                })}
              </div></details>
            </fieldset>;
          })}
        </EditRecord>
        <DeleteRecord kind="meals" id={meal.id} label="이 식사 기록 전체" />
      </div>
      <div className="saved-foods">{meal.items.map((item, index) => <SavedFood item={item} key={index} />)}</div>
    </li>)}
  </History>;
}
