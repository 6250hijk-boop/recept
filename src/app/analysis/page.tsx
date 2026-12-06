"use client";
import { useMemo, useState } from "react";
import { Heading } from "@/components/JournalUI";
import { useClock, useJournal } from "@/lib/journal";
import { forestShap, matchedOdds } from "./model";
import { analyze, label, outcomes, type Outcome } from "./series";
import { FoodPatterns } from "./FoodPatternSummary";

type Correlation = ReturnType<typeof analyze>["correlations"][number];
type BowelOutcome = Exclude<Outcome, "score">;
type ComparisonRow = { feature: string; status?: Correlation; bowel?: Correlation };

function CorrelationCell({ result }: { result?: Correlation }) {
  if (!result) return <td>—</td>;
  const { r, n, lag } = result;
  return <td><strong>{r.toFixed(2)}</strong> · {n}건
    {lag && <small className="correlation-lag">{Math.max(2, lag.lag - 6)}–{lag.lag}시간 · {lag.r.toFixed(2)} ({lag.n}건)</small>}
  </td>;
}

export default function AnalysisPage() {
  const { states, bowels, meals, doses } = useJournal();
  const now = useClock();
  const [bowelOutcome, setBowelOutcome] = useState<BowelOutcome>("bristol");
  const [modelTarget, setModelTarget] = useState<"status" | "bowel">("status");
  const [center, setCenter] = useState(12);
  const [spread, setSpread] = useState(8);
  const frequencyTime = bowelOutcome === "frequency" ? now : 0;
  const status = useMemo(() => analyze(states, bowels, meals, doses, "score", center, spread, 0), [states, bowels, meals, doses, center, spread]);
  const bowel = useMemo(() => analyze(states, bowels, meals, doses, bowelOutcome, center, spread, frequencyTime), [states, bowels, meals, doses, bowelOutcome, center, spread, frequencyTime]);
  const loose = useMemo(() => bowelOutcome === "loose" ? bowel : analyze(states, bowels, meals, doses, "loose", center, spread, 0),
    [bowel, bowelOutcome, states, bowels, meals, doses, center, spread]);
  const comparison = useMemo(() => {
    const rows = new Map<string, ComparisonRow>();
    for (const result of status.correlations) rows.set(result.feature, { feature: result.feature, status: result });
    for (const result of bowel.correlations) rows.set(result.feature, { ...rows.get(result.feature), feature: result.feature, bowel: result });
    const strength = (row: ComparisonRow) => Math.max(Math.abs(row.status?.r ?? 0), Math.abs(row.bowel?.r ?? 0));
    return [...rows.values()].sort((a, b) => strength(b) - strength(a)).slice(0, 20);
  }, [status, bowel]);
  const model = modelTarget === "status" ? status : bowel;
  const { binary, features, correlations } = model;
  const forest = useMemo(() => forestShap(binary, ["복약 횟수", "수면", "스트레스", "수분", ...features]), [binary, features]);
  const matched = useMemo(() => correlations.slice(0, 10).flatMap(({ feature }) => {
    const estimate = matchedOdds(binary, feature);
    return estimate ? [{ feature, ...estimate }] : [];
  }), [binary, correlations]);

  return <>
    <Heading title="음식과 증상 분석">개인 일지의 탐색 결과예요. 상관관계만으로 원인을 판단할 수 없어요.</Heading>
    <section className="card"><h2>분석 설정</h2>
      <div className="field-grid">
        <label>대변 상태 지표<select value={bowelOutcome} onChange={(event) => setBowelOutcome(event.target.value as BowelOutcome)}>
          {Object.entries(outcomes).filter(([key]) => key !== "score").map(([key, text]) => <option key={key} value={key}>{text}</option>)}
        </select></label>
        <label>가중치 중심 {center}시간<input type="range" min="2" max="48" value={center} onChange={(event) => setCenter(Number(event.target.value))} /></label>
        <label>가중치 표준편차 {spread}시간<input type="range" min="2" max="24" value={spread} onChange={(event) => setSpread(Number(event.target.value))} /></label>
      </div>
      <p>현재 상태와 대변 상태 각각의 기록 시각을 기준으로 2~48시간 앞선 식사를 비교합니다.</p>
      {bowelOutcome === "frequency" && <p>빈도는 완료된 6시간 구간 안에 기록한 배변 횟수예요. 상태 기록만 있으면 기록된 배변은 0회로 집계합니다.</p>}
      <div className="metrics comparison-metrics"><div>현재 상태와 연결된 관측<strong>{status.weighted.length}건</strong></div><div>대변 상태와 연결된 관측<strong>{bowel.weighted.length}건</strong></div></div>
    </section>
    <section className="card"><h2>음식별 시차 상관관계</h2>
      <p>같은 음식이나 성분의 상관계수를 두 결과에서 나란히 볼 수 있어요. 현재 상태 점수는 값이 높을수록 상태가 나쁜 방향으로 환산합니다.</p>
      <p>관측이 12건 이상이고 값에 변화가 있을 때 표시합니다. 식약처에서 연결한 성분은 실제 섭취량으로 환산하며, 누락값이 있는 성분은 해당 관측에서 제외합니다.</p>
      {comparison.length ? <div className="table-wrap" tabIndex={0} role="region" aria-label="현재 상태와 대변 상태의 시차별 상관관계">
        <table><thead><tr><th scope="col">음식·성분</th><th scope="col">현재 상태 악화</th><th scope="col">대변 상태 · {outcomes[bowelOutcome]}</th></tr></thead>
          <tbody>{comparison.map((row) => <tr key={row.feature}><th scope="row">{label(row.feature)}</th><CorrelationCell result={row.status} /><CorrelationCell result={row.bowel} /></tr>)}</tbody>
        </table>
      </div> : <p>아직 비교할 기록이 충분하지 않아요.</p>}
    </section>
    <FoodPatterns rows={loose.weighted} features={loose.features} />
    <section className="card"><h2>상세 분석</h2>
      <label>상세 분석 대상<select value={modelTarget} onChange={(event) => setModelTarget(event.target.value === "bowel" ? "bowel" : "status")}>
        <option value="status">현재 상태 악화</option><option value="bowel">대변 상태 · {outcomes[bowelOutcome]}</option>
      </select></label>
    </section>
    <section className="card"><h2>같은 주의 악화·비악화 비교</h2><p>한 주 안의 서로 다른 기록을 짝지어 비교합니다. 현재 상태 1~2점과 브리스톨 6~7단계, 또는 선택한 증상 있음이 악화 사건입니다.</p>
      {matched.length ? <ul className="history">{matched.map((item) => <li key={item.feature}><strong>{label(item.feature)}</strong><span>오즈비 {item.odds.toFixed(2)} · 차이가 있는 {item.pairs}쌍</span></li>)}</ul> : <p>비교 가능한 악화·비악화 기록 쌍이 부족하거나 선택한 항목이 이 분석에 해당하지 않아요.</p>}
    </section>
    <section className="card"><h2>랜덤 포레스트 · SHAP</h2><p>시간순 검증에서 평균 발생률보다 예측 오차가 작을 때, 최신 사건의 모델 예측에 각 변수가 기여한 정도를 표시해요.</p>
      {forest ? <ul className="history">{forest.contributions.map((item) => <li key={item.feature}><strong>{label(item.feature)}</strong><span>{(item.value * 100).toFixed(1)}%p</span></li>)}</ul> : <p>검증 기준을 충족한 모델 결과가 아직 없어요.</p>}
    </section>
  </>;
}
