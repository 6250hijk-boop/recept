import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
export const metadata: Metadata = { title: "나의 장 일지", description: "크론병과 궤양성대장염을 위한 개인 증상 일지" };
export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="ko"><body>
    <header className="site-header"><div className="shell"><Link href="/"><span aria-hidden="true">✚</span> 나의 장 일지</Link></div></header>
    <main className="shell">{children}</main><footer className="shell">기록은 이 브라우저에 저장됩니다.</footer>
  </body></html>;
}
