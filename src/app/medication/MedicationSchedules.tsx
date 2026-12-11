"use client";

import { useState } from "react";
import { DeleteRecord } from "@/components/DeleteRecord";
import { Feedback } from "@/components/JournalUI";
import { AndroidReminderControls } from "@/components/AndroidReminders";
import { record, useJournal } from "@/lib/journal";

export function MedicationSchedules() {
  const { medicines, medicationSchedules } = useJournal();
  const [medicineId, setMedicineId] = useState("");
  const [localTime, setLocalTime] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const selected = medicines.find((medicine) => medicine.id === medicineId) ?? medicines[0];
  const schedules = [...medicationSchedules].sort((a, b) => a.localTime.localeCompare(b.localTime));

  return <section className="card">
    <h2>복약 예약 설정</h2>
    <p>약마다 매일 복용할 시간을 추가할 수 있어요.</p>
    {selected ? <form onSubmit={async (event) => {
      event.preventDefault();
      if (saving || !localTime) return;
      setSaving(true);
      setMessage("");
      try {
        await record("medicationSchedules", { medicineId: selected.id, localTime });
        setLocalTime("");
        setMessage("복약 예약을 저장했어요.");
      } catch (error) {
        setMessage(error instanceof Error && error.message === "이 약에 같은 시간이 이미 예약되어 있어요."
          ? error.message : "복약 예약을 저장하지 못했어요. 다시 시도해 주세요.");
      } finally {
        setSaving(false);
      }
    }}>
      <div className="field-grid">
        <label>약
          <select value={selected.id} disabled={saving} onChange={(event) => setMedicineId(event.target.value)}>
            {medicines.map((medicine) => <option key={medicine.id} value={medicine.id}>{medicine.name}</option>)}
          </select>
        </label>
        <label>복용 시간
          <input type="time" required value={localTime} disabled={saving} onChange={(event) => setLocalTime(event.target.value)} />
        </label>
      </div>
      <button className="primary" disabled={saving || !localTime}>예약 추가</button>
    </form> : <p>복약 예약을 추가하려면 먼저 약을 등록해 주세요.</p>}
    <Feedback message={message} />
    <AndroidReminderControls />
    {schedules.length > 0 && <ul className="history">
      {schedules.map((schedule) => {
        const name = medicines.find((medicine) => medicine.id === schedule.medicineId)?.name ?? "삭제된 약";
        return <li key={schedule.id}>
          <strong>{name}</strong>
          <span>매일 <time dateTime={schedule.localTime}>{schedule.localTime}</time></span>
          <DeleteRecord kind="medicationSchedules" id={schedule.id} label={name + " " + schedule.localTime + " 복약 예약"} />
        </li>;
      })}
    </ul>}
  </section>;
}
