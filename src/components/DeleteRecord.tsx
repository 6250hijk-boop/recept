"use client";

import { useState } from "react";
import { removeRecord, type Journal } from "@/lib/journal";

export function DeleteRecord({ kind, id, label }: {
  kind: keyof Journal | "legacy-bowel";
  id: string;
  label: string;
}) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  return <div className="record-delete">
    <button type="button" disabled={deleting} aria-label={label + " 삭제"} onClick={async () => {
      if (deleting || !window.confirm(label + "을(를) 삭제하시겠습니까?")) return;
      setDeleting(true);
      setError("");
      try { await removeRecord(kind, id); }
      catch (cause) {
        setError(cause instanceof Error && ["이 약의 복용 기록을 먼저 삭제해 주세요.", "이 약의 복약 예약을 먼저 삭제해 주세요."].includes(cause.message)
          ? cause.message : "기록을 삭제하지 못했어요. 다시 시도해 주세요.");
      } finally { setDeleting(false); }
    }}>{deleting ? "삭제 중" : "삭제"}</button>
    {error && <small role="alert">{error}</small>}
  </div>;
}
