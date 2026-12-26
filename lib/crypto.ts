import "server-only";
import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { env } from "./env";

// AES-256-GCM. The context string is authenticated, so a ciphertext copied into
// another record or field fails to decrypt.
function encryptWith(key: Buffer, plain: Buffer, context: string): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  c.setAAD(Buffer.from(context));
  const body = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]);
}

function decryptWith(key: Buffer, data: Buffer, context: string): Buffer {
  const d = createDecipheriv("aes-256-gcm", key, data.subarray(0, 12), { authTagLength: 16 });
  d.setAAD(Buffer.from(context));
  d.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([d.update(data.subarray(28)), d.final()]);
}

export const seal = (text: string, context: string) =>
  encryptWith(env.dataKey, Buffer.from(text, "utf8"), context).toString("base64");

export const unseal = (sealed: string | null | undefined, context: string) =>
  sealed ? decryptWith(env.dataKey, Buffer.from(sealed, "base64"), context).toString("utf8") : "";

/** Each file gets its own key, itself encrypted by DATA_KEY. */
export function sealFile(file: Buffer, context: string) {
  const fileKey = randomBytes(32);
  return {
    cipher: encryptWith(fileKey, file, context),
    wrappedKey: encryptWith(env.dataKey, fileKey, `${context}:key`).toString("base64"),
  };
}

export function unsealFile(cipher: Buffer, wrappedKey: string, context: string) {
  const fileKey = decryptWith(env.dataKey, Buffer.from(wrappedKey, "base64"), `${context}:key`);
  return decryptWith(fileKey, cipher, context);
}

/** Keyed hash for lookups. A leaked database can't be searched for a known email or code. */
export const mac = (purpose: string, value: string | Buffer) =>
  createHmac("sha256", env.indexKey).update(`${purpose}\0`).update(value).digest("hex");

export const newToken = () => randomBytes(32).toString("base64url");

// No 0/O, 1/I/L: these codes get copied from paper and read out loud.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const newCode = (length: number) =>
  Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
export const cleanCode = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, "");

const SCRYPT = { N: 2 ** 16, r: 8, p: 2, maxmem: 128 * 1024 * 1024 };
const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, 32, SCRYPT, (e, k) => (e ? reject(e) : resolve(k))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("base64")}.${(await derive(password, salt)).toString("base64")}`;
}

// Verified when no account exists, so response time doesn't reveal who is registered.
const DUMMY = `${Buffer.alloc(16).toString("base64")}.${Buffer.alloc(32).toString("base64")}`;

export async function checkPassword(password: string, stored: string | undefined) {
  const [salt, hash] = (stored ?? DUMMY).split(".").map((s) => Buffer.from(s, "base64"));
  const same = timingSafeEqual(await derive(password, salt), hash);
  return same && stored !== undefined;
}
