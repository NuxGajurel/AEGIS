import type { Metadata } from "next";
import Link from "next/link";
import { register } from "@/app/actions/auth";
import { ActionForm } from "@/components/action-form";
import { Page, PublicHeader } from "@/components/bits";

export const metadata: Metadata = { title: "Create account" };

export default function Join() {
  return <><PublicHeader />
    <Page title="Create account" intro="No phone number or ID number needed.">
      <div className="max-w-xl"><div className="max-w-md print:max-w-none">
        <ActionForm action={register} submit="Create account" busy="Creating…">
          <label className="block"><span className="label">Your name</span><input className="field" name="name" autoComplete="name" required maxLength={80} /></label>
          <label className="block"><span className="label">Email</span><input className="field" name="email" type="email" autoComplete="username" required /></label>
          <label className="block"><span className="label">Password</span><input className="field" name="password" type="password" autoComplete="new-password" required minLength={12} />
            <span className="hint">12 characters or more. One you can remember without your phone.</span></label>
        </ActionForm></div>
        <p className="mt-6 print:hidden"><Link className="link" href="/privacy">What we store and who can see it</Link></p>
      </div>
    </Page></>;
}
