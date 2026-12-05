"use client";

import Link from "next/link";
import { useEffect } from "react";
import { startJournalSync, useSyncInfo } from "@/lib/cloud-journal";

export function SyncHeader() {
  const { mode, pending, error } = useSyncInfo();
  useEffect(() => { startJournalSync(); }, []);
  const label = mode === "account" && (pending || error) ? "동기화 확인" : "기기 동기화";
  return <Link className="sync-link" href="/sync">{label}</Link>;
}

export function SyncFooter() {
  const { mode, pending, syncing, error } = useSyncInfo();
  if (mode === "starting") return <>로그인 상태를 확인하고 있어요.</>;
  if (mode !== "account") return <>기록은 이 브라우저에 저장됩니다.</>;
  if (pending) return <>이 기기에 저장됨 · 동기화 대기 {pending}건</>;
  if (syncing) return <>계정 기록을 동기화하고 있어요.</>;
  if (error) return <>계정에 연결하지 못했어요. 기기 동기화에서 다시 시도할 수 있어요.</>;
  return <>같은 계정으로 로그인한 기기에서 기록을 볼 수 있어요.</>;
}
