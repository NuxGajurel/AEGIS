import type { MetadataRoute } from "next";

/** Installed on Android, AEGIS appears in the Share menu, so a message can be checked without copying it. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AEGIS", short_name: "AEGIS", description: "Check a message for scams, and lock a thief out of a stolen phone.",
    start_url: "/home", scope: "/", display: "standalone", background_color: "#ffffff", theme_color: "#111111",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
    // POST, never GET: the message must not end up in an address or a server log. public/sw.js keeps it on the phone.
    share_target: { action: "/check", method: "post", enctype: "multipart/form-data", params: { title: "title", text: "text", url: "url" } },
  };
}
