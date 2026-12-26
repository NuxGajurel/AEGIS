import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { askNew, askThem, setLang } from "@/app/actions/family";
import { ActionForm } from "@/components/action-form";
import { Bell } from "@/components/bell";
import { Wordmark } from "@/components/bits";
import { AmountField, Remember } from "@/components/family-memory";
import { Live } from "@/components/live";
import { askTo, memberOf, OPEN_MS, rupees, YES_MS } from "@/lib/ask";
import { nameOf } from "@/lib/auth";
import { env } from "@/lib/env";
import { when } from "@/lib/labels";
import { Ask, Member } from "@/lib/models";
import { openSos } from "@/lib/sos";
import { WORDS } from "@/lib/words";

export const metadata: Metadata = { title: "Is it really them?", robots: { index: false }, referrer: "no-referrer" };

// Opened by a family member with no account, often in a hurry. One question, one answer.
export default async function Family({ params }: PageProps<"/f/[token]">) {
  const { token } = await params;
  await headers();
  const me = await memberOf(token);
  if (!me) return <><header className="wrap pt-4"><Wordmark /></header><main id="main" className="wrap flex-1 pt-10 pb-20"><h1>{WORDS.en.dead}</h1><p className="mt-3 max-w-md text-lg text-mute">{WORDS.en.deadText}</p><p className="mt-8 text-2xl font-semibold" lang="ne">{WORDS.ne.dead}</p><p className="mt-1 max-w-md text-lg text-mute" lang="ne">{WORDS.ne.deadText}</p></main></>;
  const { member, user } = me, w = WORDS[member.lang], name = nameOf(user).split(" ")[0];
  const [last, sos] = await Promise.all([Ask.findOne({ memberId: member._id }).sort({ at: -1 }), openSos(user._id).select("_id"), member.seenAt ? null : Member.updateOne({ _id: member._id }, { $set: { seenAt: new Date() } })]);
  // eslint-disable-next-line react-hooks/purity -- rendered per request on the server
  const now = Date.now(), age = (d?: Date | null) => (d ? now - d.getTime() : Infinity);
  const hidden = <input type="hidden" name="token" value={token} />;
  const waiting = last && !last.answer && age(last.at) < OPEN_MS;
  const yes = last?.answer === "yes" && age(last.answeredAt) < YES_MS;
  // A yes signed after the warning began still counts: the owner answered on their own phone.
  const danger = sos ? "stolen" : last?.answer === "no" && age(last.answeredAt) < OPEN_MS ? "no" : user.warnAt && !(yes && last.answeredAt! > user.warnAt) && !waiting ? "warn" : null;
  const form = <ActionForm action={askThem} submit={w.ask(name)} busy={w.busy} look={danger ? "btn-plain" : ""} className="space-y-5">{hidden}<AmountField label={w.amount} />
    <label className="block"><span className="label">{w.to}</span><input className="field" name="to" autoComplete="off" maxLength={40} placeholder={w.skip} /></label></ActionForm>;
  const again = <ActionForm action={askNew} submit={w.again} look="btn-plain">{hidden}</ActionForm>;
  const what = last && [last.amount ? rupees(last.amount) : w.any, askTo(last)].filter(Boolean).join(" → ");
  const big = "text-[2.75rem]! leading-[1.05]! sm:text-7xl!", wrap = "wrap flex flex-1 flex-col justify-center gap-6 py-10";

  return <div lang={member.lang} className={`flex flex-1 flex-col ${danger ? "bg-alarm text-white" : waiting ? "bg-ink text-white" : ""}`}>
    <Live every={waiting ? 1500 : 5000} /><Remember name={name} path={`/f/${token}`} />
    <header className="wrap flex items-center justify-between pt-4"><span className="flex min-h-11 items-center pt-1 text-xl font-bold">AEGIS</span>
      <form action={async (f: FormData) => { "use server"; await setLang(null, f); }}>{hidden}<input type="hidden" name="lang" value={member.lang === "ne" ? "en" : "ne"} /><button lang={member.lang === "ne" ? "en" : "ne"} className="min-h-11 pt-1 font-semibold underline decoration-1 underline-offset-4">{w.other}</button></form></header>
    <main id="main" className="flex flex-1 flex-col" aria-live="polite">
      {danger ? <div key="no" className={`step-in ${wrap}`}>
          <h1 className={big}>{danger === "stolen" ? w.stolen(name) : danger === "no" ? w.no(name) : w.warn(name)}</h1>
          <p className="max-w-lg text-xl">{danger === "stolen" ? w.stolenText : w.noText} {danger === "no" && w.noAll}</p>
          {danger === "warn" ? <div className="max-w-md bg-white p-5 text-ink">{form}</div> : danger === "no" && <div>{again}</div>}</div>
        : waiting ? <div key="wait" className={`step-in ${wrap}`}>
          <h1 className={big}>{w.wait}</h1><p className="max-w-lg text-xl">{w.waitText(name)}</p>
          <span aria-hidden className="waiting" /><p className="text-lg font-semibold">{what}</p><p className="max-w-lg text-white/80">{w.waitCall(name)}</p></div>
        : yes ? <div key="yes" className={`step-in ${wrap}`}>
          <h1 className={big}>{w.yes(name)}</h1><p className="max-w-lg text-2xl font-semibold">{w.yesText(what!)}</p>
          <p className="max-w-lg text-lg text-mute">{when(last.answeredAt)}, {w.how[last.how ?? "password"]}.</p>
          {last.fresh && <p className="max-w-lg border-2 border-alarm px-4 pt-3 pb-2 text-lg font-semibold text-alarm">{w.fresh}</p>}
          <p className="max-w-lg text-lg">{w.yesOnly}</p><div>{again}</div></div>
        : <div key="ask" className="wrap flex-1 pt-8 pb-16"><h1 className="max-w-lg">{w.title(name)}</h1><p className="mt-3 mb-7 max-w-md text-lg text-mute">{w.intro(name)}</p>
          <div className="max-w-md">{form}</div></div>}
      {!waiting && !yes && <div className={`wrap space-y-4 pb-12 ${danger ? "" : "[&_.btn]:mt-0"}`}>
        {env.vapid && !danger && <Bell vapid={env.vapid.publicKey} token={token} words={{ ask: w.bell, on: w.bellOn, no: w.bellNo }} />}
        {!danger && <p className="max-w-md text-mute">{w.keep}</p>}
        <Link className="inline-flex min-h-11 items-center font-semibold underline decoration-1 underline-offset-4" href="/check">{w.check}</Link></div>}
    </main></div>;
}
