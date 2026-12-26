import type { Metadata } from "next";
import { Page, PublicHeader } from "@/components/bits";

export const metadata: Metadata = { title: "What we store" };

const rows = [
  ["Your name and email", "To sign you in", "You. A desk sees your name if you send it a report."],
  ["Your family", "So they can ask if it's really you", "You. Each person sees your first name and your answers, through their own private link."],
  ["Questions about money", "To get you the question and them the answer", "You and whoever asked. The amount, the account and your answer are deleted after 30 days."],
  ["Your fingerprint or face", "Not stored", "Nobody. It stays on your device. We keep a public key that can only check your answers."],
  ["Where to send notifications", "To warn your family at once, if they allow it", "Google, Apple, Mozilla or Microsoft deliver them. They carry no name or amount."],
  ["Document photos", "So you still have a copy", "You, people you give a link to, and one official for 10 minutes if you give them a counter code."],
  ["SIM number and security code", "To read to your operator", "You. The operator desk sees the number, not the code, if you ask for a block."],
  ["Phone name and IMEI", "For a police report", "You"],
  ["Phones with the test Android app", "Only if you use it: to ring when your family asks, and to lock if stolen", "You. We store the phone's model, whether it has a screen lock, and when it was last online. Never its location, messages or other apps. Your trusted person sees the model and whether it locked."],
  ["List of accounts", "So you don't forget one", "You. The bank desk sees your name, bank and wallet names and usernames, if you ask for a freeze."],
  ["Your trusted person", "So someone can press SOS for you", "You. After SOS, the coordination desk sees their name and number. They see your first name, the stolen number and which steps are done."],
  ["Messages you check for scams", "Not stored", "Nobody. They are read in your browser and never sent to us."],
  ["Passwords you check for leaks", "Not stored", "Nobody. Five characters of a scrambled form go to Have I Been Pwned. The same check runs when you choose a password here."],
  ["Reports", "To track recovery", "You, until you send one to a desk. Your private step notes are never sent."],
  ["Access history", "So you can see who opened what", "You. The coordination desk sees what officials did."],
];

export default function Privacy() {
  return <><PublicHeader /><Page title="What we store and who can see it" intro="There are no ads, trackers or analytics on this site.">
    <div className="rows">{rows.map(([a, b, c]) => <div key={a} className="grid gap-x-6 py-4 md:grid-cols-3"><p className="font-semibold">{a}</p><p>{b}</p><p className="text-mute">{c}</p></div>)}</div>
    <div className="mt-10 max-w-2xl space-y-4"><h2>How it&apos;s protected</h2>
      <p>Names, numbers, notes and photos are encrypted before they are stored. Each photo has its own key. We remove location data from photos.</p>
      <p>The service holds the keys, because that is what lets you get back in from a borrowed phone. That means whoever runs the server could technically decrypt data. Officials using the desk can&apos;t.</p>
      <h2>Deleting</h2><p>You can delete a document or your whole account at any time, and it is removed straight away. Backups kept by the hosting provider expire on their own schedule.</p></div>
  </Page></>;
}
