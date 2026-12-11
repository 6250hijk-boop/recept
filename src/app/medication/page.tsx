"use client";
import { useState } from "react";
import { Feedback, Heading, History } from "@/components/JournalUI";
import { DeleteRecord } from "@/components/DeleteRecord";
import { record, time, useJournal } from "@/lib/journal";
import { MedicationSchedules } from "./MedicationSchedules";
export default function MedicationPage() {
  const { medicines, doses } = useJournal();
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  return <>
    <Heading title="복용하는 약">약을 추가하고, 복용할 때 해당 약 버튼을 누르세요.</Heading>
    <form className="card" onSubmit={async (event) => {
      event.preventDefault();
      const trimmed = name.trim();
      if (!trimmed || saving) return;
      setSaving(true);
      try {
        await record("medicines", { name: trimmed });
        setName("");
        setMessage(trimmed + " 버튼을 추가했어요.");
      } catch (error) { setMessage(error instanceof Error && error.message === "이미 추가한 약이에요." ? error.message : "약을 추가하지 못했어요."); }
      finally { setSaving(false); }
    }}>
      <label>약 이름<input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required /></label>
      <button className="primary" disabled={saving || !name.trim()}>약 추가</button>
    </form>
    <section className="card"><h2>복용 기록하기</h2>
      {medicines.length ? <div className="medicines">{medicines.map((medicine) => {
        const dose = doses.find((item) => item.medicineId === medicine.id);
        return <button key={medicine.id} disabled={saving} onClick={async () => {
          setSaving(true);
          try {
            await record("doses", { medicineId: medicine.id });
            setMessage(medicine.name + " 복용 시간을 기록했어요.");
          } catch { setMessage("복용 시간을 저장하지 못했어요."); }
          finally { setSaving(false); }
        }}><strong>{medicine.name}</strong><small>{dose ? time(dose.at) : "복용 기록 없음"}</small></button>;
      })}</div> : <p>위에서 약을 추가하면 여기에 버튼이 생겨요.</p>}
      {medicines.length > 0 && <details><summary>등록한 약 관리</summary>
        <p>약을 삭제하려면 해당 복용 기록과 복약 예약을 먼저 삭제해 주세요.</p>
        <ul className="history">{medicines.map((medicine) => <li key={medicine.id}>
          <span>{medicine.name}</span><DeleteRecord kind="medicines" id={medicine.id} label={medicine.name + " 등록"} />
        </li>)}</ul>
      </details>}
      <Feedback message={message} />
    </section>
    <MedicationSchedules />
    <History empty={!doses.length}>{doses.map((dose) => <li key={dose.id}><span>{medicines.find((item) => item.id === dose.medicineId)?.name}</span><time dateTime={dose.at}>{time(dose.at)}</time><DeleteRecord kind="doses" id={dose.id} label="복용 기록" /></li>)}</History>
  </>;
}
