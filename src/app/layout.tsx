import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { SyncHeader, SyncFooter } from "@/components/SyncIndicator";
import { AndroidReminderSync } from "@/components/AndroidReminders";

export const metadata: Metadata = { title: "나의 장 일지", description: "크론병과 궤양성대장염을 위한 개인 증상 일지" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="ko"><body>
    <AndroidReminderSync />
    <header className="site-header"><div className="shell">
      <Link href="/"><span aria-hidden="true">✚</span> 나의 장 일지</Link>
      <SyncHeader />
    </div></header>
    <main className="shell">{children}</main>
    <footer className="shell"><SyncFooter /></footer>
  </body></html>;
}
