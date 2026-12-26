import "server-only";
import { mac, seal, unseal } from "./crypto";
import type { UserDoc } from "./models";

const at = (u: UserDoc) => `user:${u._id}:sos`;

/** The plan as the citizen wrote it, or null if they haven't made one. */
export function planOf(user: UserDoc) {
  const p = user.sos;
  if (!p?.tokenHash) return null;
  return { name: unseal(p.nameEnc, `${at(user)}:name`), phone: unseal(p.phoneEnc, `${at(user)}:phone`), email: unseal(p.emailEnc, `${at(user)}:email`), link: `/c/${unseal(p.tokenEnc, `${at(user)}:token`)}`, consent: Boolean(p.consentAt) };
}

export function sealPlan(user: { _id: unknown }, p: { name: string; phone: string; email: string; token: string; consent: boolean }) {
  const c = `user:${user._id}:sos`;
  return { nameEnc: seal(p.name, `${c}:name`), phoneEnc: seal(p.phone, `${c}:phone`), emailEnc: p.email ? seal(p.email, `${c}:email`) : undefined, tokenHash: mac("helper", p.token), tokenEnc: seal(p.token, `${c}:token`), consentAt: p.consent ? new Date() : undefined };
}
