"use client";
import { useState } from "react";
import Link from "next/link";
import { Feedback, Heading, History } from "@/components/JournalUI";
import { DeleteRecord } from "@/components/DeleteRecord";
import { EditRecord, editNumber } from "@/components/EditRecord";
import { dayStart, record, scores, time, updateRecord, useClock, useJournal } from "@/lib/journal";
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
    <Heading title="현재 상태">기분과 생활 요인을 기록하세요.</Heading>
    <section className="card"><div className="section-title"><h2>기분 요약</h2><Link href="/bowel">대변 상태 기록 →</Link></div><div className="metrics">
      <div>오늘 기록<strong>{today.length}회</strong></div><div>1일 평균<strong>{average(today)}</strong></div><div>3일 평균<strong>{average(threeDays)}</strong></div>
    </div><div className="chips">{scores.map((label, i) => <span key={label}>{i + 1}점 · {today.filter((item) => item.score === i + 1).length}회</span>)}</div></section>
    <form className="card" onSubmit={async (event) => {
      event.preventDefault();
      if (!score || saving) return;
      const form = event.currentTarget;
      const data = new FormData(form);
      const number = (key: string) => data.get(key) ? Number(data.get(key)) : undefined;
      setSaving(true);
      try {
        await record("states", { score, sleep: number("sleep"), stress: number("stress"), water: number("water") });
        form.reset();
        setScore(0);
        setMessage("현재 상태를 기록했어요.");
      } catch { setMessage("현재 상태를 저장하지 못했어요."); }
      finally { setSaving(false); }
    }}>
      <fieldset><legend>지금 기분은 어떤가요?</legend><div className="score-grid">{scores.map((label, i) => <button type="button" aria-pressed={score === i + 1} key={label} onClick={() => setScore(i + 1)}><strong>{i + 1}</strong>{label}</button>)}</div></fieldset>
      <details><summary>생활 요인 추가 (선택)</summary><div className="field-grid">
        <label>수면 시간<input name="sleep" type="number" min="0" max="24" step="0.1" /></label>
        <label>스트레스 (0–10)<input name="stress" type="number" min="0" max="10" /></label>
        <label>수분 섭취량 (mL)<input name="water" type="number" min="0" /></label>
      </div></details>
      <button className="primary" disabled={!score || saving}>상태 기록</button><Feedback message={message} />
    </form>
    <History empty={!states.length}>{states.map((item) => <li key={item.id}>
      <span>{item.score} · {scores[item.score - 1]}</span><time dateTime={item.at}>{time(item.at)}</time>
      <EditRecord at={item.at} label="현재 상태 기록" onSave={(at, data) => updateRecord("states", item.id, at, {
        score: Number(data.get("score")), sleep: editNumber(data, "sleep"), stress: editNumber(data, "stress"), water: editNumber(data, "water"),
      })}>
        <label>기분 점수<select name="score" defaultValue={item.score}>{scores.map((label, index) => <option key={label} value={index + 1}>{index + 1}점 · {label}</option>)}</select></label>
        <div className="field-grid">
          <label>수면 시간<input name="sleep" type="number" min="0" max="24" step="0.1" defaultValue={item.sleep} /></label>
          <label>스트레스 (0–10)<input name="stress" type="number" min="0" max="10" defaultValue={item.stress} /></label>
          <label>수분 섭취량 (mL)<input name="water" type="number" min="0" defaultValue={item.water} /></label>
        </div>
      </EditRecord>
      <DeleteRecord kind="states" id={item.id} label="현재 상태 기록" />
    </li>)}</History>
  </>;
}
