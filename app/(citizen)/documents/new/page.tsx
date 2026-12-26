import type { Metadata } from "next";
import { Page } from "@/components/bits";
import { PhotoGuide } from "@/components/photo-guide";
import { PhotoPicker } from "@/components/photo-picker";
import { requireCitizen } from "@/lib/auth";

export const metadata: Metadata = { title: "Add a document" };

export default async function NewDocument() {
  await requireCitizen();
  return <Page title="Photograph it" intro="The frame turns green when the writing can be read." back={{ href: "/documents", label: "documents" }}><PhotoPicker /><div className="mt-14 max-w-xl"><PhotoGuide /></div></Page>;
}
