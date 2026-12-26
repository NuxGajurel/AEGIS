import { publishAlert, withdrawAlert } from "@/app/actions/desk";
import { ActionForm } from "@/components/action-form";
import { Page } from "@/components/bits";
import { requireOfficial } from "@/lib/auth";
import { DEPARTMENTS, when } from "@/lib/labels";
import { Alert } from "@/lib/models";

export default async function DeskAlerts() {
  const { department } = await requireOfficial("triage", "police");
  const alerts = await Alert.find().sort({ createdAt: -1 }).limit(30);
  return <Page title="Public alerts" intro={`Published as ${DEPARTMENTS[department]}. Every citizen sees them.`}><div className="grid gap-10 lg:grid-cols-2">
    <ActionForm action={publishAlert} submit="Publish" clear confirm="Every citizen will see this. Publish it?"><label className="block"><span className="label">Headline</span><input className="field" name="title" required maxLength={90} /></label><label className="block"><span className="label">Message</span><textarea className="field" name="body" rows={6} required maxLength={800} /><span className="hint">Never ask people to reply with a code, PIN or password.</span></label></ActionForm>
    <ul className="rows self-start">{alerts.map((a) => <li key={String(a._id)} className="py-4"><h3>{a.title}</h3><p className="hint mt-0">{a.office}, {when(a.get("createdAt"))}{a.withdrawnAt && `. Withdrawn ${when(a.withdrawnAt)}`}</p>{!a.withdrawnAt && a.office === DEPARTMENTS[department] && <ActionForm action={withdrawAlert} submit="Withdraw" look="btn-text" confirm="Withdraw it?"><input type="hidden" name="id" value={String(a._id)} /></ActionForm>}</li>)}</ul></div></Page>;
}
