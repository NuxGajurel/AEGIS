import Link from "next/link";
import { Page } from "@/components/bits";
import { Live } from "@/components/live";
import { requireOfficial } from "@/lib/auth";
import { scope } from "@/lib/desk";
import { CATEGORIES, DEPARTMENTS, STATUS, when } from "@/lib/labels";
import { Incident } from "@/lib/models";

const FILTERS = { open: "Open", submitted: "New", in_review: "In review", action_taken: "Action taken", closed: "Closed" } as const;

export default async function Desk({ searchParams }: PageProps<"/desk">) {
  const { department } = await requireOfficial();
  const { show } = await searchParams;
  const filter = typeof show === "string" && Object.hasOwn(FILTERS, show) ? (show as keyof typeof FILTERS) : "open";
  const mine = scope(department);
  const status = filter === "open" ? { status: { $ne: "closed" as const } } : { status: filter };
  const [reports, counts, oldest] = await Promise.all([
    Incident.find({ $and: [mine, status] }).sort({ submittedAt: filter === "closed" ? -1 : 1 }).limit(100).select("-nameEnc -contactEnc -detailEnc -money.listEnc"),
    Incident.aggregate<{ _id: string; n: number }>([{ $match: { $and: [mine, { status: { $ne: "closed" } }] } }, { $group: { _id: "$category", n: { $sum: 1 } } }, { $sort: { n: -1 } }]),
    Incident.findOne({ $and: [mine, { status: "submitted" }] }).sort({ submittedAt: 1 }).select("submittedAt"),
  ]);
  const most = Math.max(1, ...counts.map((c) => c.n));
  return (
    <><Live /><Page title="Reports" intro={oldest ? `Oldest unanswered report arrived ${when(oldest.submittedAt)}.` : "No report is waiting for a first answer."}>
      <div className="grid gap-10 lg:grid-cols-[1fr_17rem]">
        <div>
          <nav aria-label="Filter" className="tabs">{Object.entries(FILTERS).map(([k, v]) => <Link key={k} href={k === "open" ? "/desk" : `/desk?show=${k}`} aria-current={k === filter ? "true" : undefined} className="tab">{v}</Link>)}</nav>
          {reports.length === 0 ? <p className="mt-6">No reports here. Citizens&apos; reports appear only after they choose to send them.</p> :
            <ul className="rows mt-4">{reports.map((r) => <li key={r.ref}><Link href={`/desk/incidents/${r.ref}`} className="grid gap-x-4 py-3.5 hover:bg-wash sm:grid-cols-[8.500rem_1fr_auto]">
              <span className="font-semibold">{r.ref}</span><span>{CATEGORIES[r.category]}{r.sim?.requestedAt && !r.sim.confirmedAt && <span className="block font-semibold text-alarm">SIM block requested</span>}{r.money?.requestedAt && !r.money.confirmedAt && <span className="block font-semibold text-alarm">Bank freeze requested</span>}<span className="hint mt-0">{DEPARTMENTS[r.department]}, sent {when(r.submittedAt)}</span></span><span className="font-semibold">{STATUS[r.status]}</span></Link></li>)}</ul>}
        </div>
        {counts.length > 0 && <aside><h2>Open by type</h2><ul className="mt-3 space-y-3">{counts.map((c) => <li key={c._id}><span className="flex justify-between gap-3 leading-snug"><span>{CATEGORIES[c._id]}</span><span className="font-bold">{c.n}</span></span><span className="mt-1 block h-2 bg-stamp" style={{ width: `${(c.n / most) * 100}%` }} /></li>)}</ul></aside>}
      </div>
    </Page></>
  );
}
