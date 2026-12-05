"use client";
import { useState } from "react";
import { dayStart, time, useClock, useJournal } from "@/lib/journal";

const dateLabel = (date: number) => new Date(date).toLocaleDateString("ko-KR", { month: "numeric", day: "numeric" });
const kg = (value: number) => (value / 10).toFixed(1);

export function WeightChart() {
  const { weights } = useJournal();
  const [days, setDays] = useState(7);
  const now = useClock();
  const start = dayStart(now, days - 1);
  const end = dayStart(now, -1);
  const visible = weights.filter((item) => Date.parse(item.at) >= start && Date.parse(item.at) < end).reverse();
  const values = visible.map((item) => item.tenths);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const low = min === max ? min - 5 : min;
  const high = min === max ? max + 5 : max;
  const axis = [0, .5, 1].map((fraction) => ({
    y: 8 + fraction * 84,
    value: kg(high - fraction * (high - low)),
  }));
  const points = visible.map((item) => ({
    x: 2 + (Date.parse(item.at) - start) / (end - start) * 96,
    y: 8 + (high - item.tenths) / (high - low) * 84,
    item,
  }));

  function change(days: number) {
    const entries = weights.filter((item) => Date.parse(item.at) >= dayStart(now, days - 1));
    if (entries.length < 2) return "—";
    const delta = entries[0].tenths - entries[entries.length - 1].tenths;
    return (delta > 0 ? "+" : "") + kg(delta) + " kg";
  }

  return <section className="card">
    <div className="section-title">
      <h2>체중 변화</h2>
      <div className="actions" role="group" aria-label="그래프 기간">
        {[7, 30].map((period) => <button key={period} aria-pressed={days === period} onClick={() => setDays(period)}>{period}일</button>)}
      </div>
    </div>
    <div className="metrics">
      <div>최근 체중<strong>{weights.length ? kg(weights[0].tenths) + " kg" : "—"}</strong></div>
      <div>주간 변화<strong>{change(7)}</strong></div>
      <div>월간 변화<strong>{change(30)}</strong></div>
    </div>
    {points.length ? <div className="chart" role="img" aria-label={`최근 ${days}일 체중 변화, ${visible.length}건, ${kg(min)}~${kg(max)}kg`}>
      <div className="chart-axis" aria-hidden="true">
        {axis.map(({ y, value }) => <span key={y} style={{ top: y + "%" }}>{value}</span>)}
      </div>
      <svg className="chart-plot" aria-hidden="true">
        {axis.map(({ y }) => <line key={y} x1="0" x2="100%" y1={y + "%"} y2={y + "%"} />)}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%">
          <polyline fill="none" vectorEffect="non-scaling-stroke" points={points.map(({ x, y }) => x + "," + y).join(" ")} />
        </svg>
        {points.map(({ x, y, item }) => <circle key={item.id} cx={x + "%"} cy={y + "%"} r="4">
          <title>{time(item.at)} · {kg(item.tenths)} kg</title>
        </circle>)}
      </svg>
      <div className="chart-dates" aria-hidden="true"><span>{dateLabel(start)}</span><span>{dateLabel(end - 1)}</span></div>
    </div> : <p>선택한 기간에 기록된 체중이 없어요.</p>}
  </section>;
}
