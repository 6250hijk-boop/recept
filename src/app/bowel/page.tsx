"use client";

import Link from "next/link";
import { useState } from "react";
import { Feedback, Heading, History } from "@/components/JournalUI";
import { amounts, bowelFlags, bowelObservations, bristolLabels } from "@/lib/bowel";
import { dayStart, record, time, useClock, useJournal } from "@/lib/journal";

export default function BowelPage() {
  const { states, bowels } = useJournal();
  const now = useClock();
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const entries = bowelObservations(states, bowels).filter((entry) => entry.isEvent);
  const today = entries.filter((entry) => Date.parse(entry.at) >= dayStart(now));
  const latest = entries.find((entry) => entry.bristol !== undefined);
  return <>
    <Heading title="대변 상태">배변할 때마다 한 번씩 기록하세요.</Heading>
    <section className="card">
      <div className="section-title"><h2>배변 기록 요약</h2><Link href="/analysis">음식과 비교 →</Link></div>
      <div className="metrics">
        <div>오늘 배변<strong>{today.length}회</strong></div>
        <div>최근 대변 형태<strong>{latest ? latest.bristol + "단계" : "—"}</strong></div>
        <div>오늘 6~7단계<strong>{today.filter((entry) => (entry.bristol ?? 0) >= 6).length}회</strong></div>
      </div>
    </section>
    <form className="card" onSubmit={async (event) => {
      event.preventDefault();
      if (saving) return;
      const form = event.currentTarget;
      const data = new FormData(form);
      const bristol = Number(data.get("bristol"));
      const amount = Number(data.get("amount")) || undefined;
      const flag = (key: string) => data.get(key) ? data.get(key) === "yes" : undefined;
      if (!Number.isInteger(bristol) || bristol < 1 || bristol > 7) return;
      setSaving(true);
      try {
        await record("bowels", { bristol, amount, urgency: flag("urgency"), pain: flag("pain"), blood: flag("blood") });
        form.reset();
        setMessage("대변 상태를 기록했어요.");
      } catch { setMessage("대변 상태를 저장하지 못했어요."); }
      finally { setSaving(false); }
    }}>
      <div className="field-grid">
        <label>브리스톨 대변 척도<select name="bristol" required>
          <option value="">대변 형태 선택</option>
          {bristolLabels.map((label, i) => <option key={label} value={i + 1}>{i + 1}단계 · {label}</option>)}
        </select></label>
        <label>배변 양<select name="amount">
          <option value="">선택 안 함</option>
          {amounts.map((label, i) => <option key={label} value={i + 1}>{label}</option>)}
        </select></label>
        {Object.entries(bowelFlags).map(([key, label]) => <label key={key}>{label}<select name={key}>
          <option value="">선택 안 함</option><option value="yes">있음</option><option value="no">없음</option>
        </select></label>)}
      </div>
      <button className="primary" disabled={saving}>대변 상태 기록</button>
      <Feedback message={message} />
    </form>
    <History empty={!entries.length}>{entries.slice(0, 20).map((entry) => <li key={entry.id}>
      <span>{entry.bristol ? `브리스톨 ${entry.bristol}단계 · ${bristolLabels[entry.bristol - 1]}` : "배변"}{entry.amount && <> · 양 {amounts[entry.amount - 1]}</>}
        {entry.urgency && " · 긴박감"}{entry.pain && " · 복통"}{entry.blood && " · 혈변"}</span>
      <time dateTime={entry.at}>{time(entry.at)}</time>
    </li>)}</History>
  </>;
}
