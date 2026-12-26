import "server-only";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Run "npm run setup" locally, or see README.md for deployment.`);
  return value;
}

function key(name: string): Buffer {
  const buf = Buffer.from(required(name), "base64");
  if (buf.length !== 32) throw new Error(`${name} must be 32 random bytes in base64.`);
  return buf;
}

export const env = {
  get mongoUri() { return required("MONGODB_URI"); },
  /** Encrypts everything sensitive. Losing it loses the data. */
  get dataKey() { return key("DATA_KEY"); },
  /** Keys the lookups (email index, codes, tokens). */
  get indexKey() { return key("INDEX_KEY"); },
  /** Demo mode shows the fictional-data banner and lets officials in without two-step sign-in. */
  get demo() { return process.env.DEMO_MODE === "true"; },
  /** Mail server, like smtps://user:password@smtp.example.com. With it set, new accounts must confirm their email. */
  get smtpUrl() { return process.env.SMTP_URL ?? ""; },
  /** Public address, like https://aegis.example.com. Used for links in emails. */
  get appUrl() { return (process.env.APP_URL ?? "").replace(/\/+$/, ""); },
  get mailFrom() { return process.env.MAIL_FROM || "AEGIS <no-reply@localhost>"; },
  /** Keys for browser notifications. Without them the pages still update, but nothing pops up. */
  get vapid() { const publicKey = process.env.VAPID_PUBLIC_KEY, privateKey = process.env.VAPID_PRIVATE_KEY; return publicKey && privateKey ? { subject: process.env.VAPID_SUBJECT || env.appUrl || "https://example.com", publicKey, privateKey } : null; },
  /** Leaked-password lookup. Gets five characters of a hash, never a password. */
  get leakedUrl() { return process.env.LEAKED_PASSWORDS_URL || "https://api.pwnedpasswords.com/range/"; },
  /** Header holding the visitor's address, set by a proxy you trust. */
  get ipHeader() { return process.env.TRUSTED_IP_HEADER || (process.env.VERCEL ? "x-real-ip" : ""); },
};
