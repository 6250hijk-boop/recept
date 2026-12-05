"use client";
import { useMemo, useState } from "react";
import { Heading } from "@/components/JournalUI";
import { useClock, useJournal } from "@/lib/journal";
import { forestShap, matchedOdds } from "./model";
import { analyze, label, outcomes, type Outcome } from "./series";

export default function AnalysisPage() {
  const { states, meals, doses } = useJournal();
  const now = useClock();
  const [outcome, setOutcome] = useState<Outcome>("score");
  const [center, setCenter] = useState(12);
  const [spread, setSpread] = useState(8);
  const frequencyTime = outcome === "frequency" ? now : 0;
  const { weighted, binary, correlations, features } = useMemo(() => analyze(states, meals, doses, outcome, center, spread, frequencyTime), [states, meals, doses, outcome, center, spread, frequencyTime]);
  const candidates = useMemo(() => correlations.map((item) => item.feature), [correlations]);
  const forest = useMemo(() => forestShap(binary, ["복약 횟수", "수면", "스트레스", "수분", ...features]), [binary, features]);
  const matched = useMemo(() => candidates.slice(0, 10).flatMap((feature) => {
    const estimate = matchedOdds(binary, feature);
    return estimate ? [{ feature, ...estimate }] : [];
  }), [binary, candidates]);
  return <>
    <Heading title="음식과 증상 분석">개인 일지의 탐색 결과예요. 상관관계만으로 원인을 판단할 수 없어요.</Heading>
    <section className="card"><h2>분석 설정</h2>
      <div className="field-grid">
        <label>비교할 증상<select value={outcome} onChange={(event) => setOutcome(event.target.value as Outcome)}>{Object.entries(outcomes).map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></label>
        <label>가중치 중심 {center}시간<input type="range" min="2" max="48" value={center} onChange={(event) => setCenter(Number(event.target.value))} /></label>
        <label>가중치 표준편차 {spread}시간<input type="range" min="2" max="24" value={spread} onChange={(event) => setSpread(Number(event.target.value))} /></label>
      </div><p>각 증상 기록보다 2~48시간 앞선 식사를 비교해요. 현재 설정으로 연결된 관측 {weighted.length}건입니다.</p>
    </section>
    <section className="card"><h2>시차별 상관관계</h2><p>성분이나 음식별로 관측이 12건 이상이고 값에 변화가 있을 때 표시합니다. 식약처에서 연결한 성분은 실제 섭취량으로 환산하며, 조회값이 없는 성분은 해당 관측에서 제외합니다.</p>
      {correlations.length ? <div className="table-wrap" tabIndex={0} role="region" aria-label="시차별 상관관계 표"><table><thead><tr><th>음식·성분</th><th>가중 상관계수</th><th>관측</th><th>가장 큰 시차별 상관</th></tr></thead><tbody>{correlations.slice(0, 20).map(({ feature, r, n, lag }) => <tr key={feature}><th>{label(feature)}</th><td>{r.toFixed(2)}</td><td>{n}건</td><td>{lag ? Math.max(2, lag.lag - 6) + "–" + lag.lag + "시간 · " + lag.r.toFixed(2) + " (" + lag.n + "건)" : "—"}</td></tr>)}</tbody></table></div> : <p>아직 비교할 기록이 충분하지 않아요.</p>}
    </section>
    <section className="card"><h2>같은 주의 악화·비악화 비교</h2><p>한 주 안의 서로 다른 기록을 짝지어 비교합니다. 현재 상태 1~2점과 브리스톨 6~7단계, 또는 선택한 증상 있음이 악화 사건입니다.</p>
      {matched.length ? <ul className="history">{matched.map((item) => <li key={item.feature}><strong>{label(item.feature)}</strong><span>오즈비 {item.odds.toFixed(2)} · 차이가 있는 {item.pairs}쌍</span></li>)}</ul> : <p>비교 가능한 악화·비악화 기록 쌍이 부족하거나 선택한 항목이 이 분석에 해당하지 않아요.</p>}
    </section>
    <section className="card"><h2>랜덤 포레스트 · SHAP</h2><p>시간순 검증에서 평균 발생률보다 예측 오차가 작을 때, 최신 사건의 모델 예측에 각 변수가 기여한 정도를 표시해요.</p>
      {forest ? <ul className="history">{forest.contributions.map((item) => <li key={item.feature}><strong>{label(item.feature)}</strong><span>{(item.value * 100).toFixed(1)}%p</span></li>)}</ul> : <p>검증 기준을 충족한 모델 결과가 아직 없어요.</p>}
    </section>
  </>;
}
