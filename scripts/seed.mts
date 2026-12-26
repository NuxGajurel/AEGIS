// Fills a demo database with fictional people. Refuses to run outside demo mode.
import mongoose, { Types } from "mongoose";
import { hashPassword, mac, newToken, seal, sealFile } from "../lib/crypto";
import { db } from "../lib/db";
import { env } from "../lib/env";
import { readPhoto } from "../lib/images";
import { sealMember } from "../lib/ask";
import { Alert, Doc, Member, User } from "../lib/models";
import { sealPlan } from "../lib/plan";
import { sampleDocument } from "./sample.mts";

if (!env.demo) throw new Error("The seed only runs with DEMO_MODE=true.");
const password = process.env.DEMO_PASSWORD;
if (!password || password.length < 12) throw new Error("Set DEMO_PASSWORD to at least 12 characters.");
await db();
if (process.argv.includes("--reset")) await mongoose.connection.dropDatabase();
const passwordHash = await hashPassword(password);

async function person(email: string, name: string, extra: object = {}) {
  const emailMac = mac("email", email);
  const old = await User.findOne({ emailMac });
  if (old) { await User.updateOne({ _id: old._id }, { $set: { passwordHash } }); return null; }
  const _id = new Types.ObjectId();
  return User.create({ _id, emailMac, emailEnc: seal(email, `user:${_id}:email`), nameEnc: seal(name, `user:${_id}:name`), passwordHash, ...extra });
}

const planFor = (_id: unknown) => sealPlan({ _id }, { name: "Sita", phone: "9800000002", email: "", token: newToken(), consent: true });
const simId = new Types.ObjectId();
const citizen = await person("citizen@demo.test", "Asha Demo", {
  sims: [{ _id: simId, operator: "ntc", numberEnc: seal("9800000000", `sim:${simId}:number`), codeEnc: seal("DEMO-0000", `sim:${simId}:code`), registeredWith: "Citizenship, own name" }],
  // No IMEI on purpose: the home page then has something left to add.
  rescueCodes: Array.from({ length: 8 }, () => mac("unused", newToken())),
  accounts: [{ kind: "email", name: "Demo Mail" }, { kind: "wallet", name: "Demo Wallet" }, { kind: "bank", name: "Demo Bank" }],
});
const asha = await User.findOne({ emailMac: mac("email", "citizen@demo.test") });
if (asha && !asha.sos) await User.updateOne({ _id: asha._id }, { $set: { sos: planFor(asha._id) } });
if (citizen) {
  // Asha works abroad. Her sister reads English, her mother reads Nepali.
  const { image, check } = await readPhoto(await sampleDocument("Asha Demo"));
  const _id = new Types.ObjectId();
  await Doc.create({ _id, userId: citizen._id, kind: "citizenship", titleEnc: seal("Front side", `doc:${_id}:title`), ...sealFile(image, `doc:${_id}`), contentMac: mac("content", image), readable: check.readable, problems: check.problems });
  await Alert.create({ title: "Never read an SMS code to a caller", body: "Your bank, wallet, mobile operator and AEGIS will not phone you to ask for a code. If someone does, hang up and call the number on your card.", office: "Incident coordination desk" });
}
const demo = await User.findOne({ emailMac: mac("email", "citizen@demo.test") });
if (demo && !(await Member.exists({ userId: demo._id }))) for (const [name, lang] of [["Sita (sister)", "en"], ["Aama (mother)", "ne"], ["Ram (brother)", "en"]] as const) { const _id = new Types.ObjectId(); await Member.create({ _id, userId: demo._id, lang, ...sealMember(_id, name, newToken()) }); }
await person("triage@demo.test", "Bikash Demo", { role: "official", department: "triage" });
await person("documents@demo.test", "Chandra Demo", { role: "official", department: "documents" });
await person("telecom@demo.test", "Deepa Demo", { role: "official", department: "telecom" });
await person("bank@demo.test", "Farid Demo", { role: "official", department: "bank" });
await person("police@demo.test", "Eshan Demo", { role: "official", department: "police" });
console.log("Demo people are ready. Sign in with one tap at /sign-in.");
await mongoose.disconnect();
