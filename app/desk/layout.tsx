import type { Metadata } from "next";
import { signOut } from "@/app/actions/auth";
import { Wordmark } from "@/components/bits";
import { NavLinks } from "@/components/nav";
import { nameOf, requireOfficial } from "@/lib/auth";
import { DEPARTMENTS } from "@/lib/labels";

export const metadata: Metadata = { title: "Desk" };

export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const { user, department } = await requireOfficial();
  const items = [{ href: "/desk", label: "Reports" },
    ...(department === "documents" ? [{ href: "/desk/counter", label: "Counter check" }] : []),
    ...(department === "triage" || department === "police" ? [{ href: "/desk/alerts", label: "Alerts" }] : []),
    ...(department === "triage" ? [{ href: "/desk/log", label: "Access log" }] : [])];
  return <>
    <header className="border-b border-line"><div className="wrap flex flex-wrap items-center justify-between gap-x-4 py-2">
      <Wordmark href="/desk" />
      <div className="flex items-center gap-3 text-right text-[0.9375rem] leading-tight"><span><span className="block font-semibold">{nameOf(user)}</span>{DEPARTMENTS[department]}</span><form action={signOut}><button className="btn btn-text">Sign out</button></form></div>
      <nav aria-label="Desk" className="-mx-3 flex w-full overflow-x-auto whitespace-nowrap"><NavLinks items={items} /></nav>
    </div></header>
    {children}
  </>;
}
