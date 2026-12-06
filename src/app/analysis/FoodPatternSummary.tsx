import { foodPatterns } from "./foodPatterns";
import { label } from "./series";
import type { Sample } from "./model";

const percent = new Intl.NumberFormat("ko-KR", { style: "percent", maximumFractionDigits: 0 });
type FoodResult = ReturnType<typeof foodPatterns>["preferred"][number];

function FoodList({ title, items }: { title: string; items: FoodResult[] }) {
  return <div>
    <h3>{title}</h3>
    {items.length ? <ul className="pattern-results">{items.slice(0, 8).map((item) => <li key={item.feature}>
      <strong>{label(item.feature)}</strong>
      <small>묽은 변 · 먹은 기록 {percent.format(item.exposedRate)} ({item.exposed}건) / 섭취 기록 없음 {percent.format(item.unexposedRate)} ({item.unexposed}건)</small>
    </li>)}</ul> : <p>현재 기준을 충족하는 음식이 없어요.</p>}
  </div>;
}

export function FoodPatterns({ rows, features }: { rows: Sample[]; features: string[] }) {
  const { preferred, cautious, nutrients } = foodPatterns(rows, features);
  return <section className="card">
    <h2>대변 기록으로 본 음식과 영양성분</h2>
    <p>식사 후 2~48시간 안에 기록한 브리스톨 6~7단계(묽은 변)를 3~5단계와 비교해요. 음식마다 먹은 기록과 먹지 않은 기록에서 묽은 변이 얼마나 자주 나타났는지 봅니다.</p>
    <p>비교에 연결된 배변 {rows.length}건 · 전체 16건 이상, 2주 이상에 걸친 기록, 음식별 섭취 여부 각 6건 이상이 필요해요. 두 비율이 20%p 이상 다른 음식을 표시합니다.</p>
    <div className="field-grid food-patterns">
      <FoodList title="추천 후보 · 묽은 변이 덜 기록됨" items={preferred} />
      <FoodList title="주의 후보 · 묽은 변이 더 기록됨" items={cautious} />
    </div>
    <h3>영양성분별 경향</h3>
    {nutrients.length ? <ul className="pattern-results">{nutrients.slice(0, 12).map(({ feature, r, n }) => <li key={feature}>
      <strong>{label(feature)}</strong>
      <small>{r > 0 ? "기록값이 높을수록 묽은 변이 더 기록됨" : "기록값이 높을수록 묽은 변이 덜 기록됨"} · 상관계수 {r.toFixed(2)} · {n}건</small>
    </li>)}</ul> : <p>아직 비교 기준을 충족하는 영양성분이 없어요.</p>}
    <p><small>개인 기록에서 확인된 경향이에요. 함께 먹은 음식이나 복약 등 다른 요인도 영향을 줄 수 있어요.</small></p>
  </section>;
}
