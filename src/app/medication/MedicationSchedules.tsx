"use client";

import { useState } from "react";
import { DeleteRecord } from "@/components/DeleteRecord";
import { EditRecord } from "@/components/EditRecord";
import { Feedback } from "@/components/JournalUI";
import { AndroidReminderControls } from "@/components/AndroidReminders";
import { record, updateRecord, useJournal } from "@/lib/journal";
import { localDateInput, medicationRepeat, parseRepeat, repeatLabels, type MedicationRepeat } from "@/lib/medication-repeat";

function RepeatFields({ initial = "daily", startDate }: { initial?: MedicationRepeat; startDate?: string }) {
  const [repeat, setRepeat] = useState(initial);
  return <>
    <label>복용 주기<select name="repeat" value={repeat} onChange={(event) => setRepeat(event.target.value as MedicationRepeat)}>
      {Object.entries(repeatLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>
    {repeat !== "daily" && <label>첫 복용일<input name="startDate" type="date" defaultValue={startDate ?? localDateInput()} min="1900-01-01" max="9999-12-31" required /></label>}
  </>;
}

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
    <p>약마다 복용 시간과 주기를 설정하세요. 매주와 2주마다 예약은 첫 복용일을 기준으로 반복돼요.</p>
    {selected ? <form onSubmit={async (event) => {
      event.preventDefault();
      if (saving || !localTime) return;
      const repeat = parseRepeat(new FormData(event.currentTarget));
      setSaving(true);
      setMessage("");
      try {
        await record("medicationSchedules", { medicineId: selected.id, localTime, ...repeat });
        setLocalTime("");
        setMessage("복약 예약을 저장했어요.");
      } catch (error) {
        setMessage(error instanceof Error && error.message === "이 약에 같은 복약 예약이 이미 있어요."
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
        <RepeatFields />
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
          <span>{repeatLabels[medicationRepeat(schedule)]} <time dateTime={schedule.localTime}>{schedule.localTime}</time>
            {schedule.startDate && <small> · 첫 복용일 {schedule.startDate}</small>}
          </span>
          <EditRecord at={schedule.at} label="복약 예약" showDate={false} onSave={(at, data) => updateRecord("medicationSchedules", schedule.id, at, {
            medicineId: String(data.get("medicineId")), localTime: String(data.get("localTime")), ...parseRepeat(data),
          })}>
            <div className="field-grid">
              <label>약<select name="medicineId" defaultValue={schedule.medicineId} required>
                {!medicines.some((item) => item.id === schedule.medicineId) && <option value={schedule.medicineId}>등록 정보가 없는 약</option>}
                {medicines.map((medicine) => <option key={medicine.id} value={medicine.id}>{medicine.name}</option>)}
              </select></label>
              <label>복용 시간<input name="localTime" type="time" defaultValue={schedule.localTime} required /></label>
              <RepeatFields initial={medicationRepeat(schedule)} startDate={schedule.startDate} />
            </div>
          </EditRecord>
          <DeleteRecord kind="medicationSchedules" id={schedule.id} label={name + " " + schedule.localTime + " 복약 예약"} />
        </li>;
      })}
    </ul>}
  </section>;
}
