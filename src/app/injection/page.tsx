"use client";

import { useState } from "react";
import { DeleteRecord } from "@/components/DeleteRecord";
import { EditRecord } from "@/components/EditRecord";
import { Feedback, Heading } from "@/components/JournalUI";
import { record, time, updateRecord, useJournal } from "@/lib/journal";
import { injectionSites, nextInjectionSite, type InjectionSite } from "./sites";

export default function InjectionPage() {
  const { injections } = useJournal();
  const latest = injections[0];
  const nextSite = nextInjectionSite(latest?.site);
  const [selection, setSelection] = useState<{ latestId?: string; site: InjectionSite }>();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const site = selection && selection.latestId === latest?.id ? selection.site : "";

  return <>
    <Heading title="휴미라 주사 기록">실제로 주사한 부위를 선택해 기록하세요.</Heading>
    <form className="card" onSubmit={async (event) => {
      event.preventDefault();
      if (saving || !site) return;
      setSaving(true);
      setMessage("");
      try {
        await record("injections", { site });
        setSelection(undefined);
        setMessage(site + " 주사 기록을 저장했어요.");
      } catch {
        setMessage("주사 기록을 저장하지 못했어요. 다시 시도해 주세요.");
      } finally {
        setSaving(false);
      }
    }}>
      <h2>다음 순서 <strong>{nextSite}</strong></h2>
      <p>{injectionSites.join(" → ")}</p>
      <label>실제 주사 부위
        <select value={site} disabled={saving} required onChange={(event) => {
          const selected = injectionSites.find((item) => item === event.target.value);
          setSelection(selected ? { latestId: latest?.id, site: selected } : undefined);
        }}>
          <option value="">주사 부위 선택</option>
          {injectionSites.map((item) => <option key={item}>{item}</option>)}
        </select>
      </label>
      <button className="primary" disabled={saving || !site}>현재 시각으로 기록</button>
      <Feedback message={message} />
    </form>
    <section className="card">
      <h2>최근 주사 기록 2건</h2>
      {injections.length ? <ul className="history">
        {injections.slice(0, 2).map((entry) => <li key={entry.id}>
          <strong>{entry.site}</strong>
          <time dateTime={entry.at}>{time(entry.at)}</time>
          <EditRecord at={entry.at} label="주사 기록" onSave={(at, data) =>
            updateRecord("injections", entry.id, at, { site: injectionSites.find((site) => site === data.get("site")) ?? entry.site })}>
            <label>주사 부위<select name="site" defaultValue={entry.site}>
              {injectionSites.map((site) => <option key={site}>{site}</option>)}
            </select></label>
          </EditRecord>
          <DeleteRecord kind="injections" id={entry.id} label={entry.site + " 주사 기록"} />
        </li>)}
      </ul> : <p>아직 주사 기록이 없어요.</p>}
    </section>
  </>;
}
