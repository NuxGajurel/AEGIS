import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import sharp from "sharp";
process.env.DATA_KEY = randomBytes(32).toString("base64");
process.env.INDEX_KEY = randomBytes(32).toString("base64");
const c = await import("../lib/crypto");
const t = await import("../lib/totp");
const { readPhoto, stampCopy } = await import("../lib/images");
const { CONTACTS } = await import("../lib/contacts");
const { sampleDocument } = await import("../scripts/sample.mts");

test("sealed text opens only in its own context, and tampering is caught", () => {
  const s = c.seal("9800000000", "sim:1:number");
  assert.equal(c.unseal(s, "sim:1:number"), "9800000000");
  assert.throws(() => c.unseal(s, "sim:2:number"));
  const b = Buffer.from(s, "base64"); b[b.length - 1] ^= 1;
  assert.throws(() => c.unseal(b.toString("base64"), "sim:1:number"));
});
test("files round-trip and can't be swapped between records", () => {
  const f = randomBytes(5000), s = c.sealFile(f, "doc:1");
  assert.deepEqual(c.unsealFile(s.cipher, s.wrappedKey, "doc:1"), f);
  assert.throws(() => c.unsealFile(s.cipher, s.wrappedKey, "doc:2"));
});
test("passwords", async () => {
  const h = await c.hashPassword("four unrelated words");
  assert.equal(await c.checkPassword("four unrelated words", h), true);
  assert.equal(await c.checkPassword("wrong", h), false);
  assert.equal(await c.checkPassword("anything", undefined), false);
});
test("one-time codes match RFC 6238 and can't be replayed", () => {
  const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  assert.equal(t.totpAt(secret, Math.floor(59 / 30)), "287082");
  assert.equal(t.totpAt(secret, Math.floor(1111111109 / 30)), "081804");
  const step = t.checkTotp(secret, "287082", 0, 59_000);
  assert.equal(step, 1);
  assert.equal(t.checkTotp(secret, "287082", step!, 59_000), null);
});
test("photo check separates readable from unreadable", async () => {
  const good = await sampleDocument();
  const problems = async (b: Buffer) => (await readPhoto(b)).check.problems;
  assert.deepEqual(await problems(good), []);
  assert.deepEqual(await problems(await sharp(good).blur(0.7).jpeg().toBuffer()), [], "slight softness is fine");
  assert.ok((await problems(await sharp(good).blur(4).jpeg().toBuffer())).includes("blurred"));
  assert.ok((await problems(await sharp(good).linear(0.15, 0).jpeg().toBuffer())).includes("dark"));
  assert.ok((await problems(await sharp(good).resize(500).jpeg().toBuffer())).includes("small"));
  const spot = Buffer.from('<svg width="1600" height="1130"><ellipse cx="900" cy="500" rx="420" ry="260" fill="#fff"/></svg>');
  assert.ok((await problems(await sharp(good).composite([{ input: spot }]).jpeg().toBuffer())).includes("glare"));
  assert.ok((await problems(await sharp({ create: { width: 1600, height: 1100, channels: 3, background: "#ccd" } }).jpeg().toBuffer())).includes("empty"));
});
test("dim or grainy photos are judged on their writing", async () => {
  const good = await sampleDocument();
  const grain = await sharp({ create: { width: 1600, height: 1130, channels: 3, background: "#808080", noise: { type: "gaussian", mean: 128, sigma: 14 } } }).png().toBuffer();
  const grainy = async (b: Buffer) => (await readPhoto(await sharp(b).composite([{ input: grain, blend: "soft-light" }]).jpeg({ quality: 95 }).toBuffer())).check.problems.includes("blurred");
  assert.equal(await grainy(good), false);
  assert.equal(await grainy(await sharp(good).blur(4).png().toBuffer()), true, "grain must not hide blur");
  assert.ok(!(await readPhoto(await sharp(good).linear(0.45, 0).jpeg().toBuffer())).check.problems.includes("blurred"));
});
test("uploads are re-encoded, and non-photos are refused", async () => {
  const withGps = await sharp(await sampleDocument()).withExif({ IFD0: { Copyright: "SECRET" }, IFD3: { GPSLatitude: "27/1 42/1 0/1" } }).jpeg().toBuffer();
  assert.ok(withGps.includes("SECRET"));
  const { image } = await readPhoto(withGps);
  assert.ok(!image.includes("SECRET"));
  assert.equal((await sharp(image).metadata()).exif, undefined);
  await assert.rejects(readPhoto(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>')));
  await assert.rejects(readPhoto(Buffer.from("<script>alert(1)</script>")));
});
test("shared copies are stamped, with hostile names treated as text", async () => {
  const doc = await sampleDocument();
  const out = await stampCopy(doc, ["For <b>नमूना बैंक</b> & Co only", "Opening an account", "26 Dec 2026"]);
  const [a, b] = await Promise.all([doc, out].map((x) => sharp(x).greyscale().stats()));
  assert.notEqual(Math.round(a.channels[0].mean), Math.round(b.channels[0].mean));
  if (process.env.SAVE_STAMP) await sharp(out).toFile(process.env.SAVE_STAMP);
});
test("every contact has a dialable number and a source", () => {
  for (const x of Object.values(CONTACTS).flat()) { assert.match(x.number, /^\+?\d{3,14}$/); assert.match(x.source, /^https:\/\//); }
});
