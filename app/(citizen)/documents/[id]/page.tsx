import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { deleteDocument, endShare, makeCounterCode, shareDocument } from "@/app/actions/citizen";
import { ActionForm } from "@/components/action-form";
import { Page, Stamp } from "@/components/bits";
import { Sheet } from "@/components/sheet";
import { isId, requireCitizen } from "@/lib/auth";
import { unseal } from "@/lib/crypto";
import { DOC_KINDS, PROBLEMS, when } from "@/lib/labels";
import { Doc, Event, Share } from "@/lib/models";

export const metadata: Metadata = { title: "Document" };

export default async function Document({ params }: PageProps<"/documents/[id]">) {
  const { id } = await params;
  const { user } = await requireCitizen();
  if (!isId(id)) notFound();
  const doc = await Doc.findOne({ _id: id, userId: user._id });
  if (!doc) notFound();
  const [shares, events] = await Promise.all([
    Share.find({ documentId: doc._id, userId: user._id }).sort({ createdAt: -1 }).limit(20),
    Event.find({ documentId: doc._id, subjectId: user._id }).sort({ at: -1 }).limit(50),
  ]);
  const seen = doc.seen?.contentMac === doc.contentMac ? doc.seen : null;
  const now = new Date();
  const live = shares.filter((s) => !s.revokedAt && s.expiresAt > now && s.views < s.maxViews);
  const hidden = <input type="hidden" name="id" value={id} />;
  const chips = (name: string, options: [string, string][], start: string) => <div className="flex flex-wrap gap-2">{options.map(([v, t]) => <label key={v} className="chip"><input type="radio" name={name} value={v} defaultChecked={v === start} className="sr-only" />{t}</label>)}</div>;
  return (
    <Page title={DOC_KINDS[doc.kind].en} back={{ href: "/documents", label: "documents" }}>
      <div className="mx-auto max-w-2xl">
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element -- decrypted per request, must never be cached or optimised */}
          <img src={`/api/documents/${id}/image`} alt={`Your ${DOC_KINDS[doc.kind].en}`} className="w-full" />
          {seen && <Stamp office={seen.office!} date={when(seen.at).split(",")[0]} className="stamp-in absolute -right-2 -bottom-8 size-36 rounded-full bg-white/90 sm:size-44" />}
        </div>
        <div className={`flex flex-wrap gap-2 ${seen ? "mt-14" : "mt-6"}`}>
          <Sheet label="Share" title="Share a copy" look="btn">
            <p className="mb-5 text-mute">Who it&apos;s for and why are written across the picture. They can still screenshot it.</p>
            <ActionForm action={shareDocument} submit="Make a link" clear>{hidden}
              <label className="block"><span className="label">For</span><input className="field" name="recipient" required maxLength={50} placeholder="Name of the bank or college" /></label>
              <label className="block"><span className="label">To</span><input className="field" name="purpose" required maxLength={60} placeholder="Open an account" /></label>
              <fieldset><legend className="label">Ends after</legend>{chips("hours", [["1", "1 hour"], ["24", "1 day"], ["168", "7 days"]], "24")}</fieldset>
              <fieldset><legend className="label">Can be opened</legend>{chips("views", [["1", "Once"], ["3", "3 times"], ["10", "10 times"]], "3")}</fieldset>
            </ActionForm></Sheet>
          <Sheet label={seen ? "Check again" : "Counter code"} title="At the counter">
            {doc.readable ? <><p className="mb-5 text-lg">Bring the original. The official types this code, then compares you, the paper and this photo.</p><ActionForm action={makeCounterCode} submit="Get a counter code">{hidden}</ActionForm><p className="hint mt-5">No real office takes part yet.</p></>
              : <div className="space-y-2"><p className="text-lg font-semibold text-alarm">This photo isn&apos;t clear enough to compare.</p>{doc.problems.map((p) => <p key={p}>{PROBLEMS[p]}</p>)}</div>}</Sheet>
          <Sheet label="History" title="Who opened this"><ul className="rows">{events.map((e) => <li key={String(e._id)} className="py-3 leading-snug"><span className="font-semibold">{e.actor}</span>: {e.text}<span className="hint mt-0">{when(e.at)}</span></li>)}</ul></Sheet>
          <Sheet label="Delete" title="Delete this copy?"><p className="mb-5 text-lg">This also ends every link to it. It can&apos;t be brought back.</p><ActionForm action={deleteDocument} submit="Delete this copy" look="btn-alarm">{hidden}</ActionForm></Sheet>
        </div>
        {seen && <p className="mt-6 text-mute">{seen.officialName} compared this photo with your original at {seen.office} on {when(seen.at)}.</p>}
        {live.length > 0 && <section className="mt-10"><h2>Open links</h2><ul className="rows mt-2">{live.map((s) => <li key={String(s._id)} className="flex items-center justify-between gap-4 py-3"><span className="leading-snug"><span className="font-semibold">{unseal(s.recipientEnc, `share:${s._id}:recipient`)}</span><span className="hint mt-0">Opened {s.views} of {s.maxViews}. Ends {when(s.expiresAt)}</span></span><ActionForm action={endShare} submit="End" look="btn-plain"><input type="hidden" name="id" value={String(s._id)} /></ActionForm></li>)}</ul></section>}
      </div>
    </Page>
  );
}
