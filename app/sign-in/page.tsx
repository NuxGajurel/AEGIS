import type { Metadata } from "next";
import Link from "next/link";
import { signIn } from "@/app/actions/auth";
import { ActionForm } from "@/components/action-form";
import { Page, Wordmark } from "@/components/bits";
import { DemoSignIn } from "@/components/demo-sign-in";
import { DEMO_PEOPLE } from "@/lib/demo";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignIn({ searchParams }: PageProps<"/sign-in">) {
  const { next, reset } = await searchParams;
  const emergency = next === "emergency", demo = env.demo && process.env.DEMO_PASSWORD;
  return <><header className="wrap pt-4"><Wordmark /></header>
    <Page title="Sign in" intro={reset ? "Password changed. Every device is signed out." : undefined}>
      <div className={demo ? "grid items-start gap-12 lg:grid-cols-2" : "max-w-sm"}>
        <div>
          <ActionForm action={signIn} submit="Sign in" busy="Signing in…">
            <input type="hidden" name="next" value={emergency ? "emergency" : ""} />
            <label className="block"><span className="label">Email</span><input className="field" name="email" type="email" autoComplete="username" required /></label>
            <label className="block"><span className="label">Password</span><input className="field" name="password" type="password" autoComplete="current-password" required /></label>
            <label className="flex items-start gap-3 py-1"><input type="checkbox" name="borrowed" defaultChecked={emergency} className="mt-0.5 size-6 shrink-0 accent-stamp" /><span>This isn&apos;t my device<span className="hint mt-0">Signs out after an hour.</span></span></label>
          </ActionForm>
          <p className="mt-6 flex flex-wrap gap-x-6"><Link className="link flex min-h-11 items-center" href="/reset">Use a rescue code</Link><Link className="link flex min-h-11 items-center" href="/join">Create account</Link></p>
        </div>
        {demo && <div className="order-first lg:order-none"><DemoSignIn people={DEMO_PEOPLE.slice(0, 1)} password={demo} next={emergency ? "emergency" : ""} /><details className="mt-4"><summary className="link inline-flex min-h-11 items-center">Simulated desks</summary><div className="mt-2"><DemoSignIn people={DEMO_PEOPLE.slice(1)} password={demo} next="" /></div></details></div>}
      </div>
    </Page></>;
}
