import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Page, PublicHeader } from "@/components/bits";
import { TwoStep } from "@/components/two-step";
import { current } from "@/lib/auth";

export const metadata: Metadata = { title: "Two-step sign-in" };

export default async function TwoStepPage() {
  const me = await current();
  if (!me) redirect("/sign-in");
  if (me.user.totpEnc) redirect(me.user.role === "official" ? "/desk" : "/settings");
  return <><PublicHeader /><Page title="Set up two-step sign-in" intro={me.user.role === "official" ? "Officials need this before opening the desk." : undefined}><TwoStep /></Page></>;
}
