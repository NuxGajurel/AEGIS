// Catches messages shared from other apps and hands them to the page without sending them anywhere.
// It stores no pages and touches no other request.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "POST" || url.origin !== location.origin || url.pathname !== "/check" || e.request.headers.has("next-action")) return;
  e.respondWith((async () => {
    const form = await e.request.formData();
    const text = ["title", "text", "url"].map((k) => form.get(k)).filter((v) => typeof v === "string" && v).join("\n").slice(0, 4000);
    await (await caches.open("shared")).put("/shared-message", new Response(text));
    return Response.redirect("/check", 303);
  })());
});
