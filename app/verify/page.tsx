import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { resendCode, verifyEmail } from "@/app/actions/auth";
import { ActionForm } from "@/components/action-form";
import { Page, PublicHeader } from "@/components/bits";
import { current, emailOf } from "@/lib/auth";

export const metadata: Metadata = { title: "Check your email" };

export default async function Verify() {
  const me = await current();
  if (!me) redirect("/sign-in");
  if (!me.user.emailPending) redirect("/home");
  return <><PublicHeader />
    <Page title="Check your email" narrow intro={`We sent a 6-digit code to ${emailOf(me.user)}.`}>
      <ActionForm action={verifyEmail} submit="Confirm" busy="Checking…">
        <label className="block"><span className="label">Code</span><input className="field text-center text-3xl! font-bold tracking-[0.3em]" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={7} required autoFocus /></label>
      </ActionForm>
      <div className="mt-2"><ActionForm action={resendCode} submit="Send a new code" look="btn-text" /></div>
    </Page></>;
}
