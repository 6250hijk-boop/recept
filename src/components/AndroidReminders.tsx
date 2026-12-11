"use client";

import { useEffect, useState } from "react";
import { sendAndroid, useAndroidApp } from "@/lib/android-bridge";
import { useSyncInfo } from "@/lib/cloud-journal";
import { useJournal } from "@/lib/journal";

export function AndroidReminderSync() {
  const { mode, loaded } = useSyncInfo();
  const { medicationSchedules, medicines } = useJournal();

  useEffect(() => {
    if (!window.JournalAndroid || mode === "starting" || (mode === "account" && !loaded)) return;
    const times = medicationSchedules
      .filter((schedule) => medicines.some((medicine) => medicine.id === schedule.medicineId))
      .map((schedule) => schedule.localTime);
    sendAndroid({ type: "schedules", times: [...new Set(times)] });
  }, [mode, loaded, medicationSchedules, medicines]);

  return null;
}

export function AndroidReminderControls() {
  const android = useAndroidApp();
  const [status, setStatus] = useState<{ enabled: boolean; allowed: boolean }>();

  useEffect(() => {
    const bridge = window.JournalAndroid;
    if (!bridge) return;
    const refresh = () => sendAndroid({ type: "status" });
    bridge.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (message.type === "status") setStatus({ enabled: message.enabled, allowed: message.allowed });
    };
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      bridge.onmessage = null;
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  if (!android) return null;
  return <div className="actions">
    <button type="button" disabled={!status} onClick={() => sendAndroid({ type: status?.enabled ? "disable" : "enable" })}>
      {status?.enabled ? "휴대폰 복약 알림 끄기" : "휴대폰 복약 알림 켜기"}
    </button>
    {status && !status.allowed && <button type="button" onClick={() => sendAndroid({ type: "settings" })}>
      Android 알림 설정
    </button>}
  </div>;
}
