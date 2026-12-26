import type { Metadata } from "next";
import Link from "next/link";
import { addAccount, addDevice, addSim, removeItem, showSimCode } from "@/app/actions/citizen";
import { answerAsk, removeSosPlan, saveSosPlan } from "@/app/actions/sos";
import { ActionForm, ShareLink } from "@/components/action-form";
import { Kit, type KitItem } from "@/components/kit";
import { Live } from "@/components/live";
import { requireCitizen } from "@/lib/auth";
import { unseal } from "@/lib/crypto";
import { ACCOUNT_KINDS, OPERATORS, when } from "@/lib/labels";
import { Alert, Doc, Incident } from "@/lib/models";
import { planOf } from "@/lib/plan";

export const metadata: Metadata = { title: "Home" };

const Remove = ({ list, id }: { list: string; id: unknown }) => <ActionForm action={removeItem} submit="Remove" look="btn-text" confirm="Remove it?"><input type="hidden" name="list" value={list} /><input type="hidden" name="id" value={String(id)} /></ActionForm>;
const Saved = ({ children }: { children: React.ReactNode }) => <ul className="rows mb-6 empty:hidden">{children}</ul>;

export default async function Home() {
  const { user } = await requireCitizen();
  const userId = user._id;
  const [docs, open, alert] = await Promise.all([
    Doc.countDocuments({ userId }),
    Incident.findOne({ userId, status: { $ne: "closed" } }).sort({ createdAt: -1 }).select("ref steps"),
    Alert.findOne({ withdrawnAt: null }).sort({ createdAt: -1 }).select("title"),
  ]);
  const accounts = (kinds: string[]) => user.accounts.filter((a) => kinds.includes(a.kind));
  const accountSheet = (kinds: string[], hint: string, example: string) => <>
    <Saved>{accounts(kinds).map((a) => <li key={String(a._id)} className="flex items-center justify-between gap-3 py-1"><span className="pt-1"><span className="font-semibold">{a.name}</span>{a.loginEnc && <span className="hint mt-0">{unseal(a.loginEnc, `account:${a._id}:login`)}</span>}</span><Remove list="accounts" id={a._id} /></li>)}</Saved>
    <p className="mb-5 text-mute">{hint}</p>
    <ActionForm action={addAccount} submit="Save" clear closes>
      {kinds.length === 1 ? <input type="hidden" name="kind" value={kinds[0]} /> : <fieldset><legend className="sr-only">Type</legend><div className="flex flex-wrap gap-2">{kinds.map((k, i) => <label key={k} className="chip"><input type="radio" name="kind" value={k} defaultChecked={i === 0} className="sr-only" />{ACCOUNT_KINDS[k]}</label>)}</div></fieldset>}
      <label className="block"><span className="label">Service</span><input className="field" name="name" required maxLength={60} placeholder={example} /></label>
      <label className="block"><span className="label">Username</span><input className="field" name="login" autoComplete="off" maxLength={100} placeholder="Optional. Never a password" /></label>
    </ActionForm></>;

  const plan = planOf(user);
  const items: KitItem[] = [
    { key: "person", name: "Trusted person", why: "Presses SOS when you can’t", title: plan ? `${plan.name} can press SOS for you` : "Your trusted person", done: Boolean(plan), body: plan ? <>
      <p className="text-mute">Their private link. It never shows your documents.</p><ShareLink path={plan.link} />
      <p className="mt-5">{plan.phone}{plan.email && `, ${plan.email}`}. {plan.consent ? "SOS sends your report, SIM and bank requests to the desks by itself." : "SOS locks AEGIS only. You send the report yourself."}</p>
      <ActionForm action={removeSosPlan} submit="Remove or change" look="btn-text" confirm="Their link will stop working." /></> : <>
      <p className="mb-5 text-lg">Your phone is gone, so someone else needs a button too. They get a link that can press SOS for you.</p>
      <ActionForm action={saveSosPlan} submit="Save">
        <label className="block"><span className="label">Their name</span><input className="field" name="name" required maxLength={40} /></label>
        <label className="block"><span className="label">Their phone</span><input className="field" name="phone" type="tel" autoComplete="off" required maxLength={20} /></label>
        <label className="block"><span className="label">Their email</span><input className="field" name="email" type="email" autoComplete="off" maxLength={200} placeholder="Optional" /></label>
        <label className="flex items-start gap-3"><input type="checkbox" name="consent" defaultChecked className="mt-0.5 size-6 shrink-0 accent-stamp" /><span>When SOS is pressed, act without asking me again<span className="hint mt-0">The coordination desk gets your name, report and this person&apos;s number. The operator desk gets your SIM number. The bank desk gets your name and saved bank and wallet usernames. Your trusted person sees the stolen number.</span></span></label>
      </ActionForm></> },
    { key: "sim", name: "SIM", why: "What the operator will ask you", title: "Your SIM", done: user.sims.some((s) => s.codeEnc || s.registeredWith), body: <>
      <Saved>{user.sims.map((s) => <li key={String(s._id)} className="py-3"><p className="text-lg font-semibold">{unseal(s.numberEnc, `sim:${s._id}:number`)}</p><p className="text-mute">{OPERATORS[s.operator]}{s.registeredWith && `, ${s.registeredWith}`}</p><div className="flex flex-wrap items-start gap-x-6">{s.codeEnc && <ActionForm action={showSimCode} submit="Show security code" look="btn-text"><input type="hidden" name="id" value={String(s._id)} /></ActionForm>}<Remove list="sims" id={s._id} /></div></li>)}</Saved>
      <p className="mb-5 text-mute">To block it, NTC may ask for the code on the paper the SIM came with. Ncell may ask which ID it&apos;s registered under.</p>
      <ActionForm action={addSim} submit="Save" clear closes>
        <fieldset><legend className="label">Operator</legend><div className="flex flex-wrap gap-2">{[["ntc", "NTC"], ["ncell", "Ncell"], ["other", "Other"]].map(([k, v]) => <label key={k} className="chip"><input type="radio" name="operator" value={k} required className="sr-only" />{v}</label>)}</div></fieldset>
        <label className="block"><span className="label">Mobile number</span><input className="field" name="number" inputMode="tel" autoComplete="off" required maxLength={18} /></label>
        <label className="block"><span className="label">Security code</span><input className="field" name="code" autoComplete="off" maxLength={20} placeholder="Optional" /></label>
        <label className="block"><span className="label">Registered under</span><input className="field" name="registeredWith" maxLength={40} placeholder="Citizenship, in my father's name" /><span className="hint">Describe the ID. Don&apos;t type its number.</span></label>
      </ActionForm></> },
    { key: "phone", name: "Phone", why: "The IMEI police search by", title: "Your phone", done: user.devices.some((d) => d.imeiEnc), body: <>
      <Saved>{user.devices.map((d) => <li key={String(d._id)} className="flex items-center justify-between gap-3 py-2"><span className="pt-1"><span className="font-semibold">{d.label}</span><span className="hint mt-0">{d.imeiEnc ? unseal(d.imeiEnc, `device:${d._id}:imei`) : "No IMEI saved"}</span></span><Remove list="devices" id={d._id} /></li>)}</Saved>
      <p className="mb-5 text-lg">Dial <strong>*#06#</strong> on it. Police use the number that appears.</p>
      <ActionForm action={addDevice} submit="Save" clear closes>
        <label className="block"><span className="label">Phone</span><input className="field" name="label" required maxLength={60} placeholder="Samsung A15, black" /></label>
        <label className="block"><span className="label">IMEI number</span><input className="field" name="imei" inputMode="numeric" autoComplete="off" maxLength={20} placeholder="15 digits" /></label>
      </ActionForm></> },
    { key: "money", name: "Bank and wallets", why: "What to freeze first", title: "Banks and wallets", done: accounts(["bank", "wallet"]).length > 0, body: accountSheet(["bank", "wallet"], "The ones to freeze first.", "Your bank, eSewa, Khalti") },
    { key: "email", name: "Email", why: "It resets your other passwords", title: "Your main email", done: accounts(["email"]).length > 0, body: accountSheet(["email"], "The one that resets your other passwords.", "Gmail") },
    { key: "documents", name: "ID copy", why: "A photo that can be read", title: "A copy of your ID", done: docs > 0, body: <><p className="mb-5 text-lg">{docs ? `You have ${docs} saved.` : "Your citizenship certificate is the one to start with."}</p><div className="flex gap-2"><Link className="btn" href="/documents/new">Add a photo</Link>{docs > 0 && <Link className="btn btn-plain" href="/documents">See them</Link>}</div></> },
    { key: "codes", name: "Rescue codes", why: "Get in without phone or SIM", title: "Rescue codes", done: user.rescueCodes.length >= 3, body: <><p className="mb-5 text-lg">{user.rescueCodes.length} left. They get you in without your phone or SIM, so keep them on paper.</p><Link className="btn" href="/settings#codes">Make new ones</Link></> },
  ];
  // eslint-disable-next-line react-hooks/purity -- rendered per request on the server
  const asked = plan && user.ask?.at && !user.ask.answeredAt && Date.now() - user.ask.at.getTime() < 86_400_000 ? user.ask.at : null;
  // eslint-disable-next-line react-hooks/purity -- as above
  const copied = user.ask?.answer === "no" && Date.now() - user.ask.at!.getTime() < 86_400_000 && !open;
  const missing = items.filter((i) => !i.done);

  return (
    <main id="main" className="wrap flex-1 pt-6 pb-32 sm:pt-10 md:pb-20">
      <Live />
      {asked && <section className="mb-8 bg-alarm px-5 pt-5 pb-5 text-white"><h2>Did you ask {plan!.name} for money?</h2><p className="mt-1 max-w-xl">They got a message in your name and asked us to check, {when(asked)}.</p>
        <div className="mt-4 grid gap-5 bg-white p-5 text-ink sm:grid-cols-2"><div><p className="mb-3 font-semibold">No, that wasn&apos;t me</p><ActionForm action={answerAsk} submit="It wasn’t me" look="btn-alarm"><input type="hidden" name="answer" value="no" /></ActionForm></div>
          <ActionForm action={answerAsk} submit="Yes, it was me" look="btn-plain" className="space-y-3"><input type="hidden" name="answer" value="yes" /><label className="block"><span className="label">Yes. Prove it with your password</span><input className="field" type="password" name="password" autoComplete="off" required maxLength={200} /></label></ActionForm></div></section>}
      {copied && <p className="mb-8 border-2 border-alarm px-5 pt-4 pb-3 text-lg">Someone used your name to ask for money. <Link className="link" href="/report?category=account_access">Secure your accounts now</Link></p>}
      {open && <Link href={`/incidents/${open.ref}`} className="mb-8 flex items-center justify-between gap-4 bg-ink px-5 pt-4 pb-3 text-white transition-colors hover:bg-stamp-deep"><span className="text-lg leading-tight font-semibold">Continue your recovery<span className="block text-base font-normal">{open.steps.filter((s) => s.doneAt).length} of {open.steps.length} steps done</span></span><span aria-hidden className="text-2xl">→</span></Link>}
      <h1>{missing.length === 0 ? "You’re ready." : missing.length === 1 ? "One thing missing." : `${missing.length} things missing.`}</h1>
      <p className="mt-2 mb-6 text-mute">{missing.length === 0 ? "If this phone is stolen, you have what you need." : "Fill the empty places before you need them."}</p>
      <Kit items={items} />
      <Link href="/check" className="group mt-10 flex min-h-20 items-center justify-between gap-4 border border-ink px-5 pt-1 transition-colors hover:bg-wash"><span className="leading-tight"><span className="text-lg font-semibold">Got a strange message or link?</span><span className="block text-mute">Paste it and see at once if it’s a scam.</span></span><span aria-hidden className="text-2xl transition-transform group-hover:translate-x-1">→</span></Link>
      <div className="mt-8 flex flex-wrap gap-x-8 gap-y-1">
        <Link className="link flex min-h-11 items-center" href="/guide">How to use AEGIS</Link>
        <Link className="link flex min-h-11 items-center md:hidden" href="/settings">Security</Link>
        <Link className="link flex min-h-11 items-center" href="/report">Report something else</Link>
        <Link className="link flex min-h-11 items-center" href="/alerts">{alert ? `Alert: ${alert.title}` : "Alerts"}</Link>
        <Link className="link flex min-h-11 items-center" href="/settings#activity">Activity</Link>
      </div>
    </main>
  );
}
