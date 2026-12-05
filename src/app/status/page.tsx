"use client";
import { useState } from "react";
import { Feedback, Heading, History } from "@/components/JournalUI";
import { dayStart, record, scores, time, useClock, useJournal } from "@/lib/journal";
export default function StatusPage() {
  const { states } = useJournal();
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const now = useClock();
  const today = states.filter((item) => Date.parse(item.at) >= dayStart(now));
  const threeDays = states.filter((item) => Date.parse(item.at) >= dayStart(now, 2));
  const average = (entries: typeof today) => entries.length ? (entries.reduce((sum, item) => sum + item.score, 0) / entries.length).toFixed(1) : "—";
  return <>
    <Heading title="현재 상태">오늘 기분과 배변 상태를 기록하세요.</Heading>
    <section className="card"><div className="metrics">
      <div>오늘 기록<strong>{today.length}회</strong></div><div>1일 평균<strong>{average(today)}</strong></div><div>3일 평균<strong>{average(threeDays)}</strong></div>
    </div><div className="chips">{scores.map((label, i) => <span key={label}>{i + 1}점 · {today.filter((item) => item.score === i + 1).length}회</span>)}</div></section>
    <form className="card" onSubmit={async (event) => {
      event.preventDefault();
      if (!score || saving) return;
      const form = event.currentTarget;
      const data = new FormData(form);
      const number = (key: string) => data.get(key) ? Number(data.get(key)) : undefined;
      const flag = (key: string) => data.get(key) ? data.get(key) === "yes" : undefined;
      setSaving(true);
      try {
        await record("states", { score, bristol: number("bristol"), amount: number("amount"), urgency: flag("urgency"), pain: flag("pain"), blood: flag("blood"), sleep: number("sleep"), stress: number("stress"), water: number("water") });
        form.reset();
        setScore(0);
        setMessage("현재 상태를 기록했어요.");
      } catch { setMessage("현재 상태를 저장하지 못했어요."); }
      finally { setSaving(false); }
    }}>
      <fieldset><legend>지금 기분은 어떤가요?</legend><div className="score-grid">{scores.map((label, i) => <button type="button" aria-pressed={score === i + 1} key={label} onClick={() => setScore(i + 1)}><strong>{i + 1}</strong>{label}</button>)}</div></fieldset>
      <details><summary>배변·생활 요인 추가 (선택)</summary><div className="field-grid">
        <label>브리스톨 대변 척도<select name="bristol"><option value="">선택 안 함</option>{["단단한 알갱이", "울퉁불퉁한 덩어리", "표면에 갈라짐", "매끄럽고 부드러움", "부드러운 조각", "풀어진 묽은 조각", "물 같은 변"].map((label, i) => <option key={label} value={i + 1}>{i + 1}단계 · {label}</option>)}</select></label>
        <label>배변 양<select name="amount"><option value="">선택 안 함</option><option value="1">적음</option><option value="2">보통</option><option value="3">많음</option></select></label>
        {[["urgency", "긴박감"], ["pain", "복통"], ["blood", "혈변"]].map(([key, label]) => <label key={key}>{label}<select name={key}><option value="">선택 안 함</option><option value="yes">있음</option><option value="no">없음</option></select></label>)}
        <label>수면 시간<input name="sleep" type="number" min="0" max="24" step="0.1" /></label>
        <label>스트레스 (0–10)<input name="stress" type="number" min="0" max="10" /></label>
        <label>수분 섭취량 (mL)<input name="water" type="number" min="0" /></label>
      </div></details>
      <button className="primary" disabled={!score || saving}>상태 기록</button><Feedback message={message} />
    </form>
    <History empty={!states.length}>{states.slice(0, 20).map((item) => <li key={item.id}><span>{item.score} · {scores[item.score - 1]}{item.bristol && <> · 브리스톨 {item.bristol}</>}</span><time dateTime={item.at}>{time(item.at)}</time></li>)}</History>
  </>;
}
