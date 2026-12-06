"use client";

import Link from "next/link";
import { Children, useState, type ReactNode } from "react";
export function Heading({ title, children }: { title: string; children?: ReactNode }) {
  return <header className="heading"><Link href="/">← 홈으로</Link><h1>{title}</h1>{children && <p>{children}</p>}</header>;
}
export function History({ children, empty }: { children: ReactNode; empty: boolean }) {
  const [limit, setLimit] = useState(20);
  const records = Children.toArray(children);
  return <section className="card"><h2>최근 기록</h2>{empty ? <p>아직 기록이 없어요.</p> : <ul className="history">{records.slice(0, limit)}</ul>}
    {records.length > limit && <button type="button" onClick={() => setLimit(limit + 20)}>이전 기록 더 보기</button>}
  </section>;
}
export function Feedback({ message }: { message: string }) {
  return <p className="feedback" role="status">{message}</p>;
}
