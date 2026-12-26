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
// Notifications carry no name and no amount, because they can show on a lock screen.
self.addEventListener("push", (e) => {
  let n = {};
  try { n = e.data.json(); } catch { /* shows the plain text below */ }
  e.waitUntil(self.registration.showNotification(n.title || "AEGIS", { body: n.body || "Open AEGIS.", tag: "aegis", renotify: true, requireInteraction: true, icon: "/icon.svg", data: { url: n.url } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const to = new URL(e.notification.data?.url || "/", location.origin);
  e.waitUntil(self.clients.openWindow(to.origin === location.origin ? to.href : "/"));
});
