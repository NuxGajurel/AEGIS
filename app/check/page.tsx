import type { Metadata } from "next";
import Link from "next/link";
import { Calls, Page, PublicHeader } from "@/components/bits";
import { PasswordCheck } from "@/components/password-check";
import { ScamCheck } from "@/components/scam-check";
import { current } from "@/lib/auth";
import { CHECKED_ON, CONTACTS } from "@/lib/contacts";

export const metadata: Metadata = { title: "Check a message", description: "Paste a message or link and see at once whether it looks like a scam. No account needed." };

export default async function Check() {
  const me = await current().catch(() => null), citizen = me?.user.role === "citizen";
  return <><PublicHeader signedIn={me ? (citizen ? "/home" : "/desk") : undefined} />
    <Page title="Is this message a scam?" intro="Paste it and see why. English, नेपाली and Nepali typed in English all work.">
      <ScamCheck report={citizen ? "/report?category=fraud" : "#act"} />
      <div className="mt-16 grid gap-14 border-t-2 border-ink pt-8 lg:grid-cols-2">
        <section id="act" className="scroll-mt-4"><h2>Already clicked or paid?</h2>
          <ol className="mt-4 list-inside list-decimal space-y-1.5 text-lg"><li>Call your bank or wallet. Ask them to hold the payment.</li><li>Turn off the internet, then remove any app they made you install.</li><li>Change your PIN and password from another device.</li><li>Keep screenshots and tell the police.</li></ol>
          <Calls contacts={[...CONTACTS.wallets, ...CONTACTS.police.slice(0, 2)]} checked={CHECKED_ON} />
          {!citizen && <p className="mt-4"><Link className="link" href="/join">Create an account</Link> and AEGIS writes the police complaint for you.</p>}</section>
        <section><h2>Has your password leaked?</h2><p className="mt-2 mb-5 text-mute">Thieves try leaked passwords on every account you have.</p><PasswordCheck /></section>
      </div>
    </Page></>;
}
