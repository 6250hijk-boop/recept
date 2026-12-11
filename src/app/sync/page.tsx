"use client";

import { useState } from "react";
import { Feedback, Heading } from "@/components/JournalUI";
import { syncNow, useSyncInfo } from "@/lib/cloud-journal";
import { importLocalRecords, useLocalRecordCount } from "@/lib/journal";
import { supabase } from "@/lib/supabase";
import { sendAndroid, useAndroidApp } from "@/lib/android-bridge";

export default function SyncPage() {
  const { mode, email, pending, syncing, error } = useSyncInfo();
  const localCount = useLocalRecordCount();
  const android = useAndroidApp();
  const [address, setAddress] = useState("");
  const [message, setMessage] = useState("");
  const [working, setWorking] = useState(false);
  const [confirmImport, setConfirmImport] = useState(false);

  async function run(work: () => Promise<string>) {
    setWorking(true);
    setMessage("");
    try { setMessage(await work()); }
    catch { setMessage("요청을 완료하지 못했어요. 잠시 후 다시 시도해 주세요."); }
    finally { setWorking(false); }
  }

  return <>
    <Heading title="기기 동기화">같은 이메일로 로그인하면 여러 기기에서 같은 기록을 볼 수 있어요.</Heading>
    {mode === "unconfigured" || mode === "unavailable" ? <section className="card">
      <h2>동기화 설정 준비 중</h2><p>지금은 이 브라우저에서 기록을 계속 사용할 수 있어요.</p>
    </section> : mode === "starting" ? <section className="card"><p role="status">로그인 상태를 확인하고 있어요.</p></section>
    : mode === "guest" ? <form className="card" onSubmit={(event) => {
      event.preventDefault();
      void run(async () => {
        const { error } = await supabase().auth.signInWithOtp({
          email: address.trim(),
          options: { emailRedirectTo: window.location.origin + "/sync" },
        });
        if (error) throw error;
        if (android) return "이메일에서 로그인 링크 주소를 복사하고 아래 ‘로그인 링크 붙여넣기’를 눌러 주세요.";
        return "로그인 링크를 보냈어요. 이메일을 확인하고 이 요청을 보낸 브라우저에서 링크를 여세요.";
      });
    }}>
      <label>이메일<input type="email" value={address} onChange={(event) => setAddress(event.target.value)} autoComplete="email" required /></label>
      <button className="primary" disabled={working}>로그인 링크 보내기</button>
      <Feedback message={message} />
      {android && <button type="button" onClick={() => sendAndroid({ type: "loginLink" })}>로그인 링크 붙여넣기</button>}
    </form> : <>
      <section className="card">
        <h2>로그인 계정</h2><p>{email}</p>
        <p role="status">{syncing ? "동기화 중" : error ? "연결을 확인해 주세요." : "동기화가 완료됐어요."}
          {pending > 0 && ` · 보내기 대기 ${pending}건`}
        </p>
        <div className="actions sync-actions">
          <button type="button" disabled={working || syncing} onClick={() => void run(async () =>
            await syncNow() ? "최신 기록을 불러왔어요." : "동기화하지 못했어요. 연결을 확인해 주세요.")}>지금 동기화</button>
          <button type="button" disabled={working} onClick={() => void run(async () => {
            if (pending && !window.confirm("동기화 대기 중인 변경은 이 브라우저에 남아요. 로그아웃하시겠습니까?")) return "";
            const { error } = await supabase().auth.signOut({ scope: "local" });
            if (error) throw error;
            setConfirmImport(false);
            return "이 브라우저에서 로그아웃했어요.";
          })}>로그아웃</button>
        </div>
        <Feedback message={message} />
      </section>
      {localCount > 0 && <section className="card">
        <h2>기존 브라우저 기록</h2><p>로그인 전에 저장한 기록 {localCount}건을 현재 계정에 복사할 수 있어요. 원본은 이 브라우저에 남습니다.</p>
        <div className="actions sync-actions">
          {confirmImport ? <>
            <button type="button" className="primary" disabled={working} onClick={() => void run(async () => {
              const saved = await importLocalRecords();
              setConfirmImport(false);
              return saved ? "기존 기록을 계정으로 가져왔어요." : "가져온 기록을 이 기기의 동기화 대기열에 저장했어요.";
            })}>이 계정에 복사</button>
            <button type="button" disabled={working} onClick={() => setConfirmImport(false)}>취소</button>
          </> : <button type="button" onClick={() => setConfirmImport(true)}>기존 기록 가져오기</button>}
        </div>
      </section>}
    </>}
  </>;
}
