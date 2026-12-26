"use client";
import { useActionState } from "react";
import { finishTwoStep, startTwoStep } from "@/app/actions/auth";
import { ActionForm } from "./action-form";

export function TwoStep() {
  const [state, run, pending] = useActionState(startTwoStep, null);
  if (state?.secret) return (
    <div className="space-y-4">
      <p>Scan this with an authenticator app such as Google Authenticator or Aegis, then type the code it shows.</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
      <img src={state.qr} alt="QR code for your authenticator app" width={220} height={220} className="rounded-2xl" />
      <p className="hint">Can&apos;t scan? Type this key: <span className="font-mono break-all text-ink">{state.secret}</span></p>
      <ActionForm action={finishTwoStep} submit="Turn on">
        <label className="block max-w-xs"><span className="label">6-digit code</span><input className="field" name="code" inputMode="numeric" autoComplete="one-time-code" required maxLength={7} /></label>
      </ActionForm>
    </div>
  );
  return (
    <form action={run} className="space-y-4">
      <label className="block max-w-md"><span className="label">Your password</span><input className="field" name="password" type="password" autoComplete="current-password" required /></label>
      <button className="btn" disabled={pending}>{pending ? "Working…" : "Set up two-step sign-in"}</button>
      {state?.error && <p role="alert" className="font-semibold text-alarm">{state.error}</p>}
    </form>
  );
}
