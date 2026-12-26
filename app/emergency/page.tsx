import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { pressSos } from "@/app/actions/sos";
import { HoldForm } from "@/components/hold-form";
import { StepBody } from "@/components/step-body";
import { StepRunner } from "@/components/steps";
import { current } from "@/lib/auth";
import { unseal } from "@/lib/crypto";
import { OPERATORS } from "@/lib/labels";
import { PHONE_STEPS } from "@/lib/playbook";
import { planOf } from "@/lib/plan";
import { openSos } from "@/lib/sos";

export const metadata: Metadata = { title: "SOS: phone stolen" };

// Works signed out, and loads no 3D or pictures: it may be opened on a slow borrowed phone.
export default async function Emergency() {
  const me = await current().catch(() => null);
  const user = me?.user.role === "citizen" && !me.user.emailPending ? me.user : null;
  if (user) {
    const open = await openSos(user._id).select("ref");
    if (open) redirect(`/incidents/${open.ref}`);
    const plan = planOf(user), auto = plan?.consent, bank = user.accounts.some((a) => a.kind === "bank" || a.kind === "wallet");
    const does = ["Signs the thief out", "Ends every shared document", ...(auto ? ["Reports it to the desk", ...(user.sims.length ? ["Asks for the SIM to be blocked"] : []), ...(bank ? ["Asks for your bank and wallets to be frozen"] : [])] : [])];
    return (
      <main id="main" className="flex flex-1 flex-col bg-alarm text-white"><div className="wrap flex flex-1 flex-col justify-between gap-8 pt-4 pb-12">
        <Link href="/home" className="flex min-h-11 items-center self-start pt-1 font-semibold underline decoration-1 underline-offset-4">Not now</Link>
        <div><h1 className="sm:text-6xl!">Phone stolen?</h1>
          <ul className="mt-4 space-y-1 text-lg">{does.map((d) => <li key={d}>{d}</li>)}</ul>
          {!auto && <p className="mt-4 max-w-md">You&apos;ll choose what to send to the desks afterwards. <Link href="/ready" className="font-semibold underline underline-offset-4">Set up a trusted person</Link> to make it automatic.</p>}</div>
        <HoldForm action={pressSos} label="Hold for SOS: my phone was stolen">
          {user.sims.length > 1 && <fieldset><legend className="mb-2 font-semibold">Which SIM was in it?</legend><div className="flex flex-wrap gap-2">{user.sims.map((s, i) => <label key={String(s._id)} className="flex min-h-11 cursor-pointer items-center rounded-[4px] border border-white/70 px-4 pt-1 font-semibold has-checked:bg-white has-checked:text-ink has-focus-visible:outline-3"><input type="radio" name="sim" value={String(s._id)} defaultChecked={i === 0} className="sr-only" />{unseal(s.numberEnc, `sim:${s._id}:number`)}, {OPERATORS[s.operator].replace(/^.*\((.+)\)$/, "$1")}</label>)}</div></fieldset>}
        </HoldForm>
      </div></main>
    );
  }
  return <>
    <Link href="/sign-in?next=emergency" className="flex min-h-14 items-center justify-center bg-alarm px-4 pt-3 pb-2 text-center font-semibold text-white hover:bg-alarm-deep">Have an account? Sign in and press SOS →</Link>
    <main id="main" className="wrap flex-1 pt-4 pb-16"><h1 className="sr-only">Phone stolen</h1>
      <StepRunner steps={PHONE_STEPS.map((s) => ({ key: s.key, en: s.en, ne: s.ne, body: <StepBody step={s} /> }))} /></main></>;
}
