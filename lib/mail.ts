import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "./env";

let transport: Transporter | undefined;

/** Sends plain text only: no tracking, and nothing personal beyond the address itself. */
export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  if (!env.smtpUrl) return false;
  transport ??= nodemailer.createTransport(env.smtpUrl, { connectionTimeout: 8000, greetingTimeout: 8000 } as object);
  try {
    await transport.sendMail({ from: env.mailFrom, to, subject, text });
    return true;
  } catch (e) {
    console.error("Mail failed:", (e as Error).message);
    return false;
  }
}
