"use client";

import { useState, type ReactNode } from "react";

export function editNumber(data: FormData, name: string) {
  const value = data.get(name);
  return value ? Number(value) : undefined;
}

export function EditRecord({ at, label, children, onSave, showDate = true }: {
  at: string;
  label: string;
  children: ReactNode;
  onSave: (at: string, data: FormData) => Promise<void>;
  showDate?: boolean;
}) {
  const [initial, setInitial] = useState<{ at: string; local: string }>();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  if (!initial) return <button type="button" aria-label={label + " 수정"} onClick={() => {
    const date = new Date(at);
    const local = new Date(+date - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
    setMessage("");
    setInitial({ at, local });
  }}>수정</button>;

  return <form className="record-editor" aria-label={label + " 수정"} onSubmit={async (event) => {
    event.preventDefault();
    if (saving) return;
    const data = new FormData(event.currentTarget);
    const local = data.get("recordedAt");
    setSaving(true);
    setMessage("");
    try {
      const date = typeof local === "string" && local !== initial.local ? new Date(local).toISOString() : initial.at;
      await onSave(date, data);
      setInitial(undefined);
    } catch (error) {
      const messages = ["수정할 기록을 찾을 수 없어요.", "이미 추가한 약이에요.", "이 약에 같은 복약 예약이 이미 있어요.", "등록된 약을 선택해 주세요.", "로그인 상태가 바뀌었어요."];
      setMessage(error instanceof Error && messages.includes(error.message) ? error.message : "수정한 기록을 저장하지 못했어요. 다시 시도해 주세요.");
    } finally { setSaving(false); }
  }}>
    <fieldset disabled={saving}>
      {showDate && <label>기록 날짜와 시간<input name="recordedAt" type="datetime-local" defaultValue={initial.local} max="9999-12-31T23:59" required /></label>}
      {children}
      <div className="actions">
        <button className="primary">{saving ? "저장 중" : "변경 저장"}</button>
        <button type="button" onClick={() => setInitial(undefined)}>취소</button>
      </div>
      {message && <small role="alert">{message}</small>}
    </fieldset>
  </form>;
}
