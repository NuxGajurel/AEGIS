import type { Metadata } from "next";
import Link from "next/link";
import { Page, Stamp } from "@/components/bits";
import { requireCitizen } from "@/lib/auth";
import { DOC_KINDS, when } from "@/lib/labels";
import { Doc } from "@/lib/models";

export const metadata: Metadata = { title: "Documents" };

export default async function Documents() {
  const { user } = await requireCitizen();
  const docs = await Doc.find({ userId: user._id }).sort({ createdAt: -1 });
  return (
    <Page title="Documents">
      <ul className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
        {docs.map((d) => { const seen = d.seen?.contentMac === d.contentMac ? d.seen : null; return (
          <li key={String(d._id)}><Link href={`/documents/${d._id}`} className="group block">
            <span className="relative block"><span className="block aspect-[10/7] overflow-hidden border border-line bg-wash group-hover:border-ink">
              {/* eslint-disable-next-line @next/next/no-img-element -- decrypted per request, must never be cached or optimised */}
              <img src={`/api/documents/${d._id}/image`} alt="" loading="lazy" className="size-full object-cover " /></span>
              {seen && <Stamp office={seen.office!} date={when(seen.at).split(",")[0]} className="absolute -right-2 -bottom-4 size-24 rounded-full bg-white/90" />}</span>
            <span className="mt-3 block text-lg leading-tight font-semibold">{DOC_KINDS[d.kind].en}</span>{!d.readable && <span className="font-semibold text-alarm">Not clear enough</span>}</Link></li>); })}
        <li><Link href="/documents/new" className="flex aspect-[10/7] flex-col items-center justify-center border border-dashed border-ink hover:bg-wash font-semibold transition hover:border-ink"><svg viewBox="0 0 24 24" className="size-10" aria-hidden><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>Add a document</Link></li>
      </ul>
    </Page>
  );
}
