import Link from "next/link";
import type { ReactNode } from "react";
import type { Contact } from "@/lib/contacts";

export const Wordmark = ({ href = "/" }: { href?: string }) => <Link href={href} className="flex min-h-11 items-center pt-1 text-xl font-bold">AEGIS</Link>;

/** The mark an in-person check leaves, drawn like the round office stamp on a Nepali photocopy. */
export function Stamp({ office, date, className = "" }: { office: string; date: string; className?: string }) {
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label={`Original seen at ${office}, ${date}`} className={`-rotate-8 text-stamp ${className}`}>
      <circle cx="100" cy="100" r="94" fill="none" stroke="currentColor" strokeWidth="5" />
      <circle cx="100" cy="100" r="68" fill="none" stroke="currentColor" strokeWidth="2" />
      <defs><path id="stamp-ring" d="M100 100m-76 0a76 76 0 1 1 152 0a76 76 0 1 1-152 0" /></defs>
      <text fill="currentColor" fontSize="16" fontWeight="700" letterSpacing="1.5"><textPath href="#stamp-ring" startOffset="25%" textAnchor="middle">{office.toUpperCase()}</textPath></text>
      <text x="100" y="94" fill="currentColor" fontSize="25" fontWeight="700" textAnchor="middle">सक्कल हेरियो</text>
      <text x="100" y="118" fill="currentColor" fontSize="15" fontWeight="700" textAnchor="middle">ORIGINAL SEEN</text>
      <text x="100" y="138" fill="currentColor" fontSize="13" textAnchor="middle">{date}</text>
    </svg>
  );
}

export function Calls({ contacts, checked }: { contacts: Contact[]; checked: string }) {
  return (
    <div className="mt-5 max-w-xl">
      <ul className="ledger">{contacts.map((c) => (
        <li key={c.label}><a href={`tel:${c.number}`} className="flex min-h-16 items-center justify-between gap-4 py-2 text-ink hover:bg-wash">
          <span className="pt-1 leading-tight">{c.label}{!c.official && <span className="block text-sm text-mute">Not confirmed on their own site</span>}{c.note && <span className="block text-sm text-mute">{c.note}</span>}</span>
          <span className="shrink-0 pt-1 text-2xl font-semibold text-stamp underline decoration-1 underline-offset-4">{c.number}</span></a></li>))}</ul>
      <p className="hint">Numbers checked {checked}.</p>
    </div>
  );
}

export function Page({ title, intro, children, back, narrow }: { title: string; intro?: ReactNode; children: ReactNode; back?: { href: string; label: string }; narrow?: boolean }) {
  return (
    <main id="main" className="wrap flex-1 pt-8 pb-32 sm:pt-14 md:pb-20">
      <div className={narrow ? "mx-auto max-w-sm" : ""}>
        {back && <Link href={back.href} aria-label={`Back to ${back.label}`} className="no-print -ml-2 mb-3 inline-flex size-12 items-center justify-center hover:bg-wash"><svg viewBox="0 0 24 24" className="size-6" aria-hidden><path d="M19 12H5m6-6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg></Link>}
        <h1>{title}</h1>
        {intro && <div className="mt-3 max-w-xl text-lg text-mute">{intro}</div>}
        <div className="mt-8">{children}</div>
      </div>
    </main>
  );
}

export function PublicHeader({ signedIn }: { signedIn?: string }) {
  return <header className="wrap flex items-center justify-between pt-4"><Wordmark />{signedIn ? <Link className="link flex min-h-11 items-center pt-1" href={signedIn}>Open my account</Link> : <Link className="link flex min-h-11 items-center pt-1" href="/sign-in">Sign in</Link>}</header>;
}
