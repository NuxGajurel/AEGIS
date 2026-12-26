// npm run create-official -- name@office.example "Full Name" triage|documents|telecom|bank|police
import { randomBytes } from "node:crypto";
import mongoose, { Types } from "mongoose";
import { hashPassword, mac, seal } from "../lib/crypto";
import { db } from "../lib/db";
import { DEPARTMENTS, type Department } from "../lib/labels";
import { User } from "../lib/models";

const [email, name, department] = process.argv.slice(2);
if (!email?.includes("@") || !name || !Object.hasOwn(DEPARTMENTS, department ?? "")) {
  console.error(`Use: npm run create-official -- name@office.example "Full Name" ${Object.keys(DEPARTMENTS).join("|")}`);
  process.exit(1);
}
await db();
const _id = new Types.ObjectId(), password = randomBytes(15).toString("base64url"), clean = email.trim().toLowerCase();
await User.create({ _id, emailMac: mac("email", clean), emailEnc: seal(clean, `user:${_id}:email`), nameEnc: seal(name, `user:${_id}:name`), passwordHash: await hashPassword(password), role: "official", department: department as Department });
console.log(`Created. One-time view of the password: ${password}\nThey must set up two-step sign-in before the desk opens.`);
await mongoose.disconnect();
