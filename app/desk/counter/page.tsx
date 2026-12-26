import { redeemCounterCode } from "@/app/actions/desk";
import { ActionForm } from "@/components/action-form";
import { Page } from "@/components/bits";
import { requireOfficial } from "@/lib/auth";

export default async function CounterPage({ searchParams }: PageProps<"/desk/counter">) {
  await requireOfficial("documents");
  const { done } = await searchParams;
  return <Page title="Counter check" intro="For a citizen standing at your counter with the original document. You can open their copy only with the code they show you, for 10 minutes.">
    {done && <p className={`mb-6 font-semibold ${done === "match" ? "text-done" : "text-alarm"}`}>{done === "match" ? "Recorded: the copy matches the original." : "Recorded: the copy does not match."}</p>}
    <div className="max-w-md"><ActionForm action={redeemCounterCode} submit="Open the copy"><label className="block"><span className="label">Citizen&apos;s code</span><input className="field text-center text-3xl! font-bold tracking-wider uppercase" name="code" autoComplete="off" autoCapitalize="characters" required maxLength={10} placeholder="ABCD-2345" /></label></ActionForm></div>
  </Page>;
}
