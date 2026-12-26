import { signOut } from "@/app/actions/auth";
import { Wordmark } from "@/components/bits";
import { NavLinks } from "@/components/nav";
import { requireCitizen } from "@/lib/auth";

const items = [{ href: "/home", label: "Home" }, { href: "/check", label: "Check" }, { href: "/ready", label: "Stolen phone" }, { href: "/settings", label: "Security" }, { href: "/emergency", label: "SOS", alarm: true }];

export default async function CitizenLayout({ children }: { children: React.ReactNode }) {
  const { session } = await requireCitizen();
  return <>
    <header className="wrap flex items-center justify-between pt-4">
      <Wordmark href="/home" />
      <nav aria-label="Main" className="hidden items-center md:flex"><NavLinks items={items} /></nav>
      {session.borrowed && <form action={signOut} className="md:ml-3"><button className="btn btn-plain">Sign out of this device</button></form>}
    </header>
    {children}
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 flex items-center gap-1 bg-white px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-1px_0_var(--color-line)] md:hidden"><NavLinks bar items={items.filter((i) => !["/settings", "/ready"].includes(i.href))} /></nav>
  </>;
}
