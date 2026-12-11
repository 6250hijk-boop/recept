"use client";
import { useState } from "react";
import { Feedback, Heading, History } from "@/components/JournalUI";
import { DeleteRecord } from "@/components/DeleteRecord";
import { EditRecord } from "@/components/EditRecord";
import { record, time, updateRecord, useJournal } from "@/lib/journal";
export default function WeightPage() {
  const { weights } = useJournal();
  const [draft, setDraft] = useState<string>();
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const value = draft ?? (weights.length ? (weights[0].tenths / 10).toFixed(1) : "");
  return <>
    <Heading title="체중">소수점 한 자리까지 kg 단위로 기록하세요.</Heading>
    <form className="card" onSubmit={async (event) => {
      event.preventDefault();
      if (saving || !/^\d+(?:\.\d)?$/.test(value)) return;
      setSaving(true);
      try {
        await record("weights", { tenths: Math.round(Number(value) * 10) });
        setDraft(undefined);
        setMessage("체중을 기록했어요.");
      } catch { setMessage("체중을 저장하지 못했어요."); }
      finally { setSaving(false); }
    }}>
      <label>체중 (kg)<input className="weight-input" value={value} onChange={(event) => setDraft(event.target.value)} type="number" inputMode="decimal" min="0.1" max="999.9" step="0.1" required /></label>
      <div className="adjustments">{[-5, -1, 1, 5].map((delta) => <button type="button" key={delta} disabled={!value || !Number.isFinite(Number(value))} onClick={() => setDraft((Math.min(9999, Math.max(1, Math.round(Number(value) * 10) + delta)) / 10).toFixed(1))}>{delta > 0 ? "+" : ""}{(delta / 10).toFixed(1)}</button>)}</div>
      <button className="primary" disabled={saving}>체중 기록</button><Feedback message={message} />
    </form>
    <History empty={!weights.length}>{weights.map((item) => <li key={item.id}>
      <span>{(item.tenths / 10).toFixed(1)} kg</span><time dateTime={item.at}>{time(item.at)}</time>
      <EditRecord at={item.at} label="체중 기록" onSave={(at, data) => updateRecord("weights", item.id, at, { tenths: Math.round(Number(data.get("weight")) * 10) })}>
        <label>체중 (kg)<input name="weight" type="number" inputMode="decimal" min="0.1" max="999.9" step="0.1" defaultValue={item.tenths / 10} required /></label>
      </EditRecord>
      <DeleteRecord kind="weights" id={item.id} label="체중 기록" />
    </li>)}</History>
  </>;
}
