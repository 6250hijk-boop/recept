"use client";
import Link from "next/link";
import { scores, time, useJournal } from "@/lib/journal";
import { WeightChart } from "./dashboard/WeightChart";

const tabs = [
  ["/status", "♥", "현재 상태", "기분과 배변"],
  ["/food", "◒", "음식", "음성으로 식사 기록"],
  ["/weight", "↗", "체중", "kg 단위 기록"],
  ["/medication", "✚", "복약", "약별 복용 기록"],
];

export default function Home() {
  const { states, medicines, doses } = useJournal();
  const latest = states[0];
  return <>
    <header className="hero"><p>크론병 · 궤양성대장염</p><h1>오늘의 건강 기록</h1><p>기분과 식사, 체중, 복약을 한곳에서 살펴보세요.</p></header>
    <nav className="tabs" aria-label="기록 메뉴">{tabs.map(([path, icon, label, description]) => <Link href={path} key={path}><span className="tab-icon" aria-hidden="true">{icon}</span><strong>{label}</strong><small>{description}</small></Link>)}</nav>
    <div className="dashboard">
      <section className="card"><div className="section-title"><h2>나의 상태</h2><Link href="/status">기분 기록 보기 →</Link></div>
        {latest ? <><div className="latest-score">{latest.score}<span> / 6</span></div><strong>{scores[latest.score - 1]}</strong><p><time dateTime={latest.at}>{time(latest.at)}</time></p></> : <p>상태를 기록하면 최근 점수가 여기에 표시돼요.</p>}
      </section>
      <section className="card"><div className="section-title"><h2>마지막 복용</h2><Link href="/medication">복약 기록 →</Link></div>
        {medicines.length ? <ul className="history">{medicines.map((medicine) => {
          const latestDose = doses.find((dose) => dose.medicineId === medicine.id);
          return <li key={medicine.id}><strong>{medicine.name}</strong>{latestDose ? <time dateTime={latestDose.at}>{time(latestDose.at)}</time> : <small>복용 기록 없음</small>}</li>;
        })}</ul> : <p>약을 추가하면 약마다 마지막 복용 시간을 볼 수 있어요.</p>}
      </section>
    </div>
    <WeightChart />
    <section className="card section-title"><div><h2>음식과 증상 분석</h2><p>식사 후 시간 차이를 고려해 기록에서 반복되는 패턴을 살펴보세요.</p></div><Link className="button" href="/analysis">분석 보기 →</Link></section>
  </>;
}
