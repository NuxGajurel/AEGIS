import { redirect } from "next/navigation";
import { finishCounter } from "@/app/actions/desk";
import { ActionForm } from "@/components/action-form";
import { Page } from "@/components/bits";
import { isId, requireOfficial } from "@/lib/auth";
import { DOC_KINDS, when } from "@/lib/labels";
import { Counter, Doc } from "@/lib/models";

export default async function Visit({ params }: PageProps<"/desk/counter/[id]">) {
  const { id } = await params;
  const { user } = await requireOfficial("documents");
  const visit = isId(id) ? await Counter.findOne({ _id: id, officialId: user._id, outcome: null, viewUntil: { $gt: new Date() } }) : null;
  const doc = visit && (await Doc.findById(visit.documentId).select("kind"));
  if (!visit || !doc) redirect("/desk/counter");
  const check = (name: string, label: string) => <label className="flex min-h-14 items-center gap-3"><input type="checkbox" name={name} className="size-6 shrink-0 accent-stamp" /><span className="leading-snug">{label}</span></label>;
  const hidden = <input type="hidden" name="id" value={id} />;
  return <Page title={`Compare: ${DOC_KINDS[doc.kind].en}`} intro={`This copy closes at ${when(visit.viewUntil)}.`} back={{ href: "/desk/counter", label: "counter check" }}>
    <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
      {/* eslint-disable-next-line @next/next/no-img-element -- decrypted per request, must never be cached or optimised */}
      <img src={`/api/counter/${id}/image`} alt="The citizen's copy" className="w-full" />
      <div><ActionForm action={finishCounter} submit="Record a match" className="space-y-5">{hidden}<input type="hidden" name="outcome" value="match" />
        <div className="rows">{check("original", "I'm holding the original document")}{check("person", "The person here is the person in its photo")}{check("copy", "This copy shows the same details as the original")}</div></ActionForm>
        <div className="mt-6"><ActionForm action={finishCounter} submit="It doesn't match" look="btn-plain" confirm="Record a mismatch? The citizen will see it.">{hidden}<input type="hidden" name="outcome" value="mismatch" /></ActionForm></div>
        <p className="hint mt-6">This records what you saw. It doesn&apos;t issue or certify a document.</p></div>
    </div></Page>;
}
