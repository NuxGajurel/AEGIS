"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLinks({ items, bar }: { items: { href: string; label: string; alarm?: boolean }[]; bar?: boolean }) {
  const path = usePathname();
  return items.map((i) => {
    const on = i.href === "/desk" ? path === "/desk" || path.startsWith("/desk/incidents") : path.startsWith(i.href);
    if (i.alarm) return <Link key={i.href} href={i.href} className={`btn btn-alarm ${bar ? "min-h-12 flex-[1.4] px-2!" : "ml-3"}`}>{i.label}</Link>;
    return <Link key={i.href} href={i.href} aria-current={on ? "page" : undefined} className={`flex min-h-12 items-center justify-center pt-1 font-semibold transition-colors ${bar ? "flex-1 text-[clamp(0.8rem,3.9vw,1rem)]" : "px-3"} ${on ? "text-ink" : "text-mute hover:text-ink"}`}>{i.label}</Link>;
  });
}
