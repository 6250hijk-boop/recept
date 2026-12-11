"use client";
import Link from "next/link";
import { scores, time, useJournal } from "@/lib/journal";
import { WeightChart } from "./dashboard/WeightChart";

const tabs = [
  ["/status", "♥", "현재 상태", "기분과 생활 요인"],
  ["/bowel", "≋", "대변 상태", "배변 형태와 증상"],
  ["/food", "◒", "음식", "음성·텍스트 기록"],
  ["/weight", "↗", "체중", "kg 단위 기록"],
  ["/medication", "✚", "복약", "약별 복용 기록"],
  ["/injection", "◉", "주사", "부위 순서와 최근 기록"],
];

export default function Home() {
  const { states, medicines, doses } = useJournal();
  const latest = states[0];

  return <>
    <header className="hero">
      <p>크론병 · 궤양성대장염</p>
      <h1>오늘의 건강 기록</h1>
    </header>
    <nav className="tabs" aria-label="기록 메뉴">
      {tabs.map(([path, icon, label, description]) => <Link href={path} key={path}>
        <span className="tab-icon" aria-hidden="true">{icon}</span>
        <span className="tab-copy"><strong>{label}</strong><small>{description}</small></span>
        <span className="tab-arrow" aria-hidden="true">›</span>
      </Link>)}
    </nav>
    <div className="dashboard">
      <section className="card">
        <div className="section-title"><h2>나의 상태</h2><Link href="/status">기분 기록 보기 →</Link></div>
        {latest ? <>
          <div className="latest-score">{latest.score}<span>/ 6</span></div>
          <strong>{scores[latest.score - 1]}</strong>
          <p><time dateTime={latest.at}>{time(latest.at)}</time></p>
        </> : <p>아직 상태 기록이 없어요.</p>}
      </section>
      <section className="card">
        <div className="section-title"><h2>마지막 복용</h2><Link href="/medication">복약 기록 →</Link></div>
        {medicines.length ? <ul className="history">{medicines.map((medicine) => {
          const latestDose = doses.find((dose) => dose.medicineId === medicine.id);
          return <li key={medicine.id}>
            <strong>{medicine.name}</strong>
            {latestDose ? <time dateTime={latestDose.at}>{time(latestDose.at)}</time> : <small>복용 기록 없음</small>}
          </li>;
        })}</ul> : <p>아직 등록한 약이 없어요.</p>}
      </section>
    </div>
    <WeightChart />
    <section className="card section-title">
      <div><h2>음식과 증상 분석</h2><p>식사 후 시간 차이를 고려해 반복되는 패턴을 살펴보세요.</p></div>
      <Link className="button" href="/analysis">분석 보기 →</Link>
    </section>
  </>;
}
