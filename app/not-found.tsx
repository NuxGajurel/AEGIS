import Link from "next/link";
import { Page, PublicHeader } from "@/components/bits";
export default function NotFound() {
  return <><PublicHeader /><Page title="That page isn't here" intro="It may have been deleted, or it belongs to another account."><Link className="btn" href="/">Go to the start</Link></Page></>;
}
