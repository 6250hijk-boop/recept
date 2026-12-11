"use client";

import Link from "next/link";
import { useState } from "react";
import { Feedback, Heading, History } from "@/components/JournalUI";
import { DeleteRecord } from "@/components/DeleteRecord";
import { EditRecord, editNumber } from "@/components/EditRecord";
import { amounts, bowelFlags, bowelObservations, bristolLabels } from "@/lib/bowel";
import { dayStart, record, time, updateRecord, useClock, useJournal, type BowelDetails } from "@/lib/journal";

const flagKeys = Object.keys(bowelFlags) as (keyof typeof bowelFlags)[];

export default function BowelPage() {
  const { states, bowels } = useJournal();
  const now = useClock();
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [overrides, setOverrides] = useState<BowelDetails>({});
  const entries = bowelObservations(states, bowels).filter((entry) => entry.isEvent);
  const today = entries.filter((entry) => Date.parse(entry.at) >= dayStart(now));
  const latest = entries.find((entry) => entry.bristol !== undefined);
  const fields = { ...entries[0], ...overrides };
  function selectField<K extends keyof BowelDetails>(key: K, value: BowelDetails[K]) {
    setOverrides((previous) => ({ ...previous, [key]: value }));
  }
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
      const { bristol, amount, urgency, pain, blood } = fields;
      if (bristol === undefined || !Number.isInteger(bristol) || bristol < 1 || bristol > 7) return;
      setSaving(true);
      try {
        await record("bowels", { bristol, amount, urgency, pain, blood });
        setOverrides({});
        setMessage("대변 상태를 기록했어요.");
      } catch { setMessage("대변 상태를 저장하지 못했어요."); }
      finally { setSaving(false); }
    }}>
      {entries.length > 0 && <p>최근 기록을 기본값으로 불러왔어요. 달라진 항목만 바꿔 주세요.</p>}
      <fieldset className="field-grid" disabled={saving}>
        <label>브리스톨 대변 척도<select name="bristol" value={fields.bristol ?? ""} required onChange={(event) => selectField("bristol", Number(event.target.value) || undefined)}>
          <option value="">대변 형태 선택</option>
          {bristolLabels.map((label, i) => <option key={label} value={i + 1}>{i + 1}단계 · {label}</option>)}
        </select></label>
        <label>배변 양<select name="amount" value={fields.amount ?? ""} onChange={(event) => selectField("amount", Number(event.target.value) || undefined)}>
          <option value="">선택 안 함</option>
          {amounts.map((label, i) => <option key={label} value={i + 1}>{label}</option>)}
        </select></label>
        {flagKeys.map((key) => <label key={key}>{bowelFlags[key]}
          <select name={key} value={fields[key] === undefined ? "" : fields[key] ? "yes" : "no"} onChange={(event) =>
            selectField(key, event.target.value ? event.target.value === "yes" : undefined)}>
            <option value="">선택 안 함</option><option value="yes">있음</option><option value="no">없음</option>
          </select>
        </label>)}
      </fieldset>
      <button className="primary" disabled={saving}>대변 상태 기록</button>
      <Feedback message={message} />
    </form>
    <History empty={!entries.length}>{entries.map((entry) => <li key={entry.id}>
      <span>{entry.bristol ? `브리스톨 ${entry.bristol}단계 · ${bristolLabels[entry.bristol - 1]}` : "배변"}{entry.amount && <> · 양 {amounts[entry.amount - 1]}</>}
        {entry.urgency && " · 긴박감"}{entry.pain && " · 복통"}{entry.blood && " · 혈변"}</span>
      <time dateTime={entry.at}>{time(entry.at)}</time>
      <EditRecord at={entry.at} label="대변 상태 기록" onSave={(at, data) => {
        const bristol = editNumber(data, "bristol");
        const amount = editNumber(data, "amount");
        const flag = (key: string) => data.get(key) ? data.get(key) === "yes" : undefined;
        const details = { amount, urgency: flag("urgency"), pain: flag("pain"), blood: flag("blood") };
        if (entry.legacy) return updateRecord("states", entry.id, at, { ...details, bristol }, true);
        return updateRecord("bowels", entry.id, at, { ...details, bristol });
      }}>
        <div className="field-grid">
          <label>브리스톨 대변 척도<select name="bristol" defaultValue={entry.bristol ?? ""} required={!entry.legacy || entry.bristol !== undefined}>
            <option value="">대변 형태 선택</option>
            {bristolLabels.map((label, i) => <option key={label} value={i + 1}>{i + 1}단계 · {label}</option>)}
          </select></label>
          <label>배변 양<select name="amount" defaultValue={entry.amount ?? ""} required={entry.legacy && entry.bristol === undefined}>
            <option value="">선택 안 함</option>
            {amounts.map((label, i) => <option key={label} value={i + 1}>{label}</option>)}
          </select></label>
          {flagKeys.map((key) => <label key={key}>{bowelFlags[key]}
            <select name={key} defaultValue={entry[key] === undefined ? "" : entry[key] ? "yes" : "no"}>
              <option value="">선택 안 함</option><option value="yes">있음</option><option value="no">없음</option>
            </select>
          </label>)}
        </div>
      </EditRecord>
      <DeleteRecord kind={entry.legacy ? "legacy-bowel" : "bowels"} id={entry.id} label="대변 상태 기록" />
    </li>)}</History>
  </>;
}
