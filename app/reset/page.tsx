import type { Metadata } from "next";
import { resetPassword } from "@/app/actions/auth";
import { ActionForm } from "@/components/action-form";
import { Page, PublicHeader } from "@/components/bits";

export const metadata: Metadata = { title: "Reset password" };

export default function Reset() {
  return <><PublicHeader />
    <Page title="Get back in" intro="Use one of the codes you wrote on paper. We never send codes by SMS, because a thief would get them.">
      <div className="max-w-md">
        <ActionForm action={resetPassword} submit="Change password" busy="Changing…">
          <label className="block"><span className="label">Email</span><input className="field" name="email" type="email" autoComplete="username" required /></label>
          <label className="block"><span className="label">Rescue code</span><input className="field font-mono uppercase" name="code" autoComplete="off" required maxLength={20} placeholder="ABCDE-23456" /></label>
          <label className="block"><span className="label">New password</span><input className="field" name="password" type="password" autoComplete="new-password" required minLength={12} /><span className="hint">At least 12 characters.</span></label>
        </ActionForm>
      </div>
    </Page></>;
}
