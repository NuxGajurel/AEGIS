import type { Metadata } from "next";
import { Page } from "@/components/bits";
import { requireCitizen } from "@/lib/auth";
import { when } from "@/lib/labels";
import { Alert } from "@/lib/models";

export const metadata: Metadata = { title: "Alerts" };

export default async function Alerts() {
  await requireCitizen();
  const alerts = await Alert.find({ withdrawnAt: null }).sort({ createdAt: -1 }).limit(30);
  return <Page title="Alerts" intro="We never ask for a password, PIN or code in an alert.">
    {alerts.length === 0 ? <p>No alerts right now.</p> : <ul className="rows max-w-2xl">{alerts.map((a) => <li key={String(a._id)} className="py-5"><h2>{a.title}</h2><p className="hint">{a.office}, {when(a.get("createdAt"))}</p><p className="mt-2 whitespace-pre-line">{a.body}</p></li>)}</ul>}
  </Page>;
}
