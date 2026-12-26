import type { Metadata } from "next";
import { openShare } from "@/app/actions/citizen";
import { ActionForm } from "@/components/action-form";
import { Page, Wordmark } from "@/components/bits";

export const metadata: Metadata = { title: "Shared document" };

export default async function Shared({ params }: PageProps<"/s/[token]">) {
  const { token } = await params;
  return <><header className="wrap py-3"><Wordmark /></header>
    <Page title="A document for you" intro="The owner will see that you opened it.">
      <div className="max-w-2xl"><ActionForm action={openShare} submit="Open the document" busy="Decrypting…"><input type="hidden" name="token" value={token} /></ActionForm></div>
    </Page></>;
}
