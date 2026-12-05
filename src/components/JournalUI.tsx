import Link from "next/link";
import type { ReactNode } from "react";
export function Heading({ title, children }: { title: string; children?: ReactNode }) {
  return <header className="heading"><Link href="/">← 홈으로</Link><h1>{title}</h1>{children && <p>{children}</p>}</header>;
}
export function History({ children, empty }: { children: ReactNode; empty: boolean }) {
  return <section className="card"><h2>최근 기록</h2>{empty ? <p>아직 기록이 없어요.</p> : <ul className="history">{children}</ul>}</section>;
}
export function Feedback({ message }: { message: string }) {
  return <p className="feedback" role="status">{message}</p>;
}
