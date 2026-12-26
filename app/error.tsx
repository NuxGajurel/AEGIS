"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <main id="main" className="wrap flex-1 py-12"><h1>Something went wrong on our side</h1><p className="mt-3 max-w-xl">Your saved data hasn&apos;t changed. If your phone was just stolen, don&apos;t wait for us: call your operator and block the SIM. From any phone, NTC is 015901498.</p><button className="btn mt-6" onClick={reset}>Try again</button></main>;
}
