// Attacks a production build over HTTP. Needs "npm run db" and "npm run build" first.
// Uses its own database, which it empties.
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { createHash, generateKeyPairSync, randomBytes, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer as createHttp } from "node:http";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import mongoose, { Types } from "mongoose";

const uri = new URL(process.env.MONGODB_URI!);
uri.pathname = "/aegis_e2e";
process.env.MONGODB_URI = uri.href;
const { hashPassword, mac, newToken, seal, sealFile } = await import("../lib/crypto");
const { db } = await import("../lib/db");
const { readPhoto } = await import("../lib/images");
const { sealMember } = await import("../lib/ask");
const { sealPlan } = await import("../lib/plan");
const { totpAt } = await import("../lib/totp");
const m = await import("../lib/models");
const { sampleDocument } = await import("../scripts/sample.mts");

const DEMO = "http://localhost:3100", STRICT = "http://localhost:3101", MAIL = "http://localhost:3102";
const servers: ChildProcess[] = [];
const PASSWORD = "copper lantern river 42";
const photo = await sampleDocument();
let passwordHash = "";

// A mail server that just remembers what it is sent.
const mails: { to: string; text: string }[] = [];
const smtp = createServer((s) => {
  let to = "", text = "", body = false, rest = "";
  s.on("error", () => {}); s.write("220 test\r\n");
  s.on("data", (d) => {
    const lines = (rest + d).split("\r\n"); rest = lines.pop()!;
    for (const l of lines) {
      if (body) { if (l === ".") { mails.push({ to, text }); text = ""; body = false; s.write("250 ok\r\n"); } else text += l + "\n"; continue; }
      if (/^RCPT/i.test(l)) to = l.match(/<(.+)>/)![1];
      if (/^DATA/i.test(l)) { body = true; s.write("354 go\r\n"); } else if (/^QUIT/i.test(l)) s.end("221 bye\r\n"); else s.write("250 ok\r\n");
    }
  });
});
// Stands in for the leaked-password service, and remembers what it was asked.
const LEAKED = "correct horse battery staple", asked: string[] = [];
const leaks = createHttp((q, r) => { asked.push(q.url!); const h = createHash("sha1").update(LEAKED).digest("hex").toUpperCase(); r.end(`${"0".repeat(35)}:0\r\n${q.url === `/${h.slice(0, 5)}` ? `${h.slice(5)}:42` : `${"A".repeat(35)}:3`}`); });
async function mailTo(to: string, n = 1) {
  for (let i = 0; i < 50; i++) { const got = mails.filter((x) => x.to === to); if (got.length >= n) return got[n - 1].text; await new Promise((r) => setTimeout(r, 100)); }
  throw new Error(`no mail ${n} for ${to}`);
}
function serve(port: number, demo: string, extra: Record<string, string> = {}) {
  servers.push(spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], { env: { ...process.env, SMTP_URL: "", LEAKED_PASSWORDS_URL: "http://127.0.0.1:3126/", ...extra, DEMO_MODE: demo, TRUSTED_IP_HEADER: "x-test-ip", NODE_OPTIONS: "" }, stdio: "ignore" }));
}
async function up(base: string) {
  for (let i = 0; i < 60; i++) { if (await fetch(`${base}/api/health`).then((r) => r.ok, () => false)) return; await new Promise((r) => setTimeout(r, 500)); }
  throw new Error(`${base} did not start`);
}
before(async () => {
  await db();
  assert.equal(mongoose.connection.db!.databaseName, "aegis_e2e");
  await mongoose.connection.dropDatabase();
  for (const x of [m.User, m.Session, m.Share, m.Counter, m.Incident, m.Phone, m.Member, m.Ask, m.Passkey, m.Push]) await x.init().then(() => x.ensureIndexes());
  passwordHash = await hashPassword(PASSWORD);
  await new Promise<void>((ok) => smtp.listen(3125, "127.0.0.1", ok));
  await new Promise<void>((ok) => leaks.listen(3126, "127.0.0.1", ok));
  serve(3100, "true"); serve(3101, "false"); serve(3102, "false", { SMTP_URL: "smtp://127.0.0.1:3125" });
  await Promise.all([up(DEMO), up(STRICT), up(MAIL)]);
});
after(async () => { servers.forEach((s) => s.kill()); smtp.close(); leaks.close(); await mongoose.disconnect(); });

let ipCount = 0;
class Browser {
  cookie = ""; ip = `10.0.0.${++ipCount}`;
  constructor(public base = DEMO) {}
  async get(path: string) { return this.keep(await fetch(this.base + path, { redirect: "manual", headers: { cookie: this.cookie, "x-test-ip": this.ip } })); }
  keep(r: Response) { const c = r.headers.getSetCookie().find((x) => x.startsWith("__Host-aegis=")); if (c) this.cookie = c.split(";")[0]; return r; }
  /** Fills in the form containing `marker` the way a browser without JavaScript would. */
  async submit(path: string, marker: string, values: Record<string, string | Blob>, headers: Record<string, string> = {}) {
    const html = await (await this.get(path)).text();
    const form = [...html.matchAll(/<form[\s\S]*?<\/form>/g)].map((x) => x[0]).find((f) => f.includes(marker));
    assert.ok(form, `no form "${marker}" on ${path}`);
    const data = new FormData();
    for (const [tag] of form.matchAll(/<input[^>]*type="hidden"[^>]*>/g)) {
      const at = (n: string) => (tag.match(new RegExp(` ${n}="([^"]*)"`))?.[1] ?? "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#x27;/g, "'");
      data.set(at("name"), at("value"));
    }
    for (const [k, v] of Object.entries(values)) data.set(k, v);
    const r = this.keep(await fetch(this.base + path, { method: "POST", body: data, redirect: "manual", headers: { cookie: this.cookie, "x-test-ip": this.ip, origin: this.base, ...headers } }));
    return { status: r.status, to: r.headers.get("location") ?? "", html: await r.text() };
  }
}

async function person(extra: Record<string, unknown> = {}, base = DEMO) {
  const _id = new Types.ObjectId(), email = `${_id}@example.test`, token = newToken();
  const user = await m.User.create({ _id, emailMac: mac("email", email), emailEnc: seal(email, `user:${_id}:email`), nameEnc: seal(`Person ${_id}`, `user:${_id}:name`), passwordHash, ...extra });
  await m.Session.create({ tokenHash: mac("session", token), userId: _id, device: "Test", lastSeen: new Date(), expiresAt: new Date(Date.now() + 3.6e6) });
  const b = new Browser(base); b.cookie = `__Host-aegis=${token}`;
  return Object.assign(b, { user, email });
}
const official = (department: string, base = DEMO) => person({ role: "official", department }, base);
async function addDoc(userId: Types.ObjectId) {
  const { image } = await readPhoto(photo), _id = new Types.ObjectId();
  return m.Doc.create({ _id, userId, kind: "passport", titleEnc: seal("Mine", `doc:${_id}:title`), ...sealFile(image, `doc:${_id}`), contentMac: mac("content", image), readable: true });
}
async function addShare(doc: { _id: Types.ObjectId; userId: Types.ObjectId }, maxViews = 3) {
  const _id = new Types.ObjectId(), token = newToken();
  await m.Share.create({ _id, tokenHash: mac("share", token), userId: doc.userId, documentId: doc._id, maxViews, expiresAt: new Date(Date.now() + 3.6e6), recipientEnc: seal("Bank", `share:${_id}:recipient`), purposeEnc: seal("Loan", `share:${_id}:purpose`) });
  return { _id, token };
}

test("security headers and a fresh nonce on every page", async () => {
  const [a, b] = await Promise.all([new Browser().get("/"), new Browser().get("/")]);
  const csp = a.headers.get("content-security-policy")!;
  assert.match(csp, /script-src 'self' 'nonce-[^']+' 'strict-dynamic'(;|$)/);
  assert.notEqual(csp, b.headers.get("content-security-policy"));
  assert.equal(a.headers.get("x-powered-by"), null);
  assert.equal(a.headers.get("x-frame-options"), "DENY");
  assert.match(a.headers.get("cache-control")!, /no-store/);
  const nonce = csp.match(/nonce-([^']+)/)![1], html = await a.text();
  for (const [tag] of html.matchAll(/<script[^>]*>/g)) assert.ok(tag.includes(nonce), tag);
});

test("signed-out visitors reach only public pages", async () => {
  const b = new Browser();
  for (const p of ["/home", "/documents", "/documents/new", "/settings", "/report", "/alerts", "/ready", "/desk", "/desk/counter", "/desk/log", "/two-step"]) {
    const r = await b.get(p); const html = await r.text();
    assert.deepEqual([r.status, r.headers.get("location")], [307, "/sign-in"], p);
    assert.ok(!html.includes("Sign out"), p);
  }
  for (const p of ["/", "/emergency", "/guide", "/privacy", "/join", "/reset"]) assert.equal((await b.get(p)).status, 200, p);
});

test("joining: weak passwords and duplicate emails are refused, nothing is stored in the clear", async () => {
  const b = new Browser(), form = (email: string, password: string) => b.submit("/join", 'name="name"', { name: "Plaintextname", email, password });
  assert.match((await form("new@example.test", "password12345")).html, /easy to guess/);
  assert.match((await form("new@example.test", "short")).html, /at least 12/);
  const ok = await form("new@example.test", PASSWORD);
  assert.match(ok.html, /[A-Z2-9]{5}-[A-Z2-9]{5}/);
  assert.match((await b.get("/home")).status.toString(), /200/);
  assert.match((await new Browser().submit("/join", 'name="name"', { name: "x", email: "NEW@example.test", password: PASSWORD })).html, /couldn(&#x27;|')t create/);
  const [upload] = [await b.submit("/ready", 'name="number"', { operator: "ntc", number: "9811112222", code: "PLAINCODE", registeredWith: "own" })];
  assert.equal(upload.status, 200);
  for (const c of await mongoose.connection.db!.collections()) {
    const raw = JSON.stringify(await c.find().toArray());
    for (const secret of ["Plaintextname", "new@example.test", "9811112222", "PLAINCODE", PASSWORD]) assert.ok(!raw.includes(secret), `${secret} found in ${c.collectionName}`);
  }
});

test("with a mail server, an account stays shut until its email is confirmed", async () => {
  const email = "owner@example.test", join = (b: Browser, password = PASSWORD) => b.submit("/join", 'name="name"', { name: "Owner", email, password });
  const code = async (n: number) => (await mailTo(email, n)).match(/Your code is (\d{6})/)![1];
  // A stranger signs up with someone else's address and can't get any further.
  const squatter = new Browser(MAIL); await join(squatter);
  const first = await code(1);
  for (const p of ["/home", "/documents", "/settings"]) assert.equal((await squatter.get(p)).headers.get("location"), "/verify", p);
  assert.match((await squatter.submit("/verify", 'name="code"', { code: first === "000000" ? "000001" : "000000" })).html, /wrong or expired/);
  // The real owner starts over: the stranger is thrown out and the old code is dead.
  const owner = new Browser(MAIL); await join(owner);
  const second = await code(2);
  assert.equal((await squatter.get("/home")).headers.get("location"), "/sign-in");
  if (first !== second) assert.match((await owner.submit("/verify", 'name="code"', { code: first })).html, /wrong or expired/);
  assert.equal((await owner.submit("/verify", 'name="code"', { code: second })).to, "/home");
  assert.equal((await owner.get("/home")).status, 200);
  // Once confirmed, joining again can't take it over.
  await join(new Browser(MAIL), "another lantern 99 river");
  assert.equal((await owner.get("/home")).status, 200);
  // Guesses run out.
  const g = new Browser(MAIL); await g.submit("/join", 'name="name"', { name: "G", email: "guess@example.test", password: PASSWORD });
  const real = (await mailTo("guess@example.test")).match(/Your code is (\d{6})/)![1];
  for (let i = 0; i < 8; i++) await g.submit("/verify", 'name="code"', { code: "x" });
  await g.submit("/verify", 'name="code"', { code: real });
  assert.equal((await g.get("/home")).headers.get("location"), "/verify");
});

test("sign-in: wrong password, operator injection and guessing limits", async () => {
  const p = await person(), b = new Browser();
  assert.match((await b.submit("/sign-in", 'name="email"', { email: p.email, password: "nope" })).html, /don(&#x27;|')t match/);
  assert.match((await b.submit("/sign-in", 'name="email"', { email: '{"$ne":null}', password: '{"$ne":null}' })).html, /full email address/);
  assert.match((await b.submit("/sign-in", 'name="email"', { "email[$ne]": "x", email: "", password: "x" })).html, /full email address/);
  for (let i = 0; i < 7; i++) await b.submit("/sign-in", 'name="email"', { email: p.email, password: `bad${i}` });
  assert.match((await b.submit("/sign-in", 'name="email"', { email: p.email, password: PASSWORD })).html, /Too many attempts/);
  const good = new Browser(), r = await good.submit("/sign-in", 'name="email"', { email: p.email, password: PASSWORD, borrowed: "on" });
  assert.equal(r.to, "/home");
  const s = await m.Session.findOne({ userId: p.user._id, borrowed: true });
  assert.ok(s!.expiresAt.getTime() - Date.now() <= 3.6e6);
});

test("two-step codes work once", async () => {
  const p = await person(), secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  await m.User.updateOne({ _id: p.user._id }, { $set: { totpEnc: seal(secret, `user:${p.user._id}:totp`) } });
  const code = totpAt(secret, Math.floor(Date.now() / 30000)), go = (c: string) => new Browser().submit("/sign-in", 'name="email"', { email: p.email, password: PASSWORD, code: c });
  assert.match((await go("")).html, /authenticator app/);
  assert.equal((await go(code)).to, "/home");
  assert.match((await go(code)).html, /didn(&#x27;|')t work/);
});

test("a rescue code can't be spent twice, even at the same moment", async () => {
  const p = await person();
  await m.User.updateOne({ _id: p.user._id }, { $set: { rescueCodes: [mac(`rescue:${p.user._id}`, "ABCDE23456")] } });
  const go = () => new Browser().submit("/reset", 'name="code"', { email: p.email, code: "abcde-23456", password: "another good phrase 9" });
  const r = await Promise.all([go(), go(), go()]);
  assert.equal(r.filter((x) => x.to.startsWith("/sign-in")).length, 1);
  assert.equal(await m.Session.countDocuments({ userId: p.user._id }), 0, "reset signs out every device");
});

test("one citizen can't read, share, change or delete another's things", async () => {
  const [a, b] = await Promise.all([person(), person()]);
  const [docA, docB] = await Promise.all([addDoc(a.user._id), addDoc(b.user._id)]);
  const shareA = await addShare(docA), shareB = await addShare(docB);
  assert.equal((await a.get(`/api/documents/${docA._id}/image`)).status, 200);
  assert.equal((await b.get(`/api/documents/${docA._id}/image`)).status, 404);
  assert.equal((await new Browser().get(`/api/documents/${docA._id}/image`)).status, 404);
  assert.equal((await b.get(`/documents/${docA._id}`)).status, 404);
  const page = `/documents/${docB._id}`, id = String(docA._id);
  await b.submit(page, "Delete this copy", { id });
  await b.submit(page, 'name="recipient"', { id, recipient: "x", purpose: "x", hours: "1", views: "1" });
  await b.submit(page, "Get a counter code", { id });
  await b.submit(page, String(shareB._id), { id: String(shareA._id) });
  assert.ok(await m.Doc.exists({ _id: docA._id }));
  assert.equal(await m.Share.countDocuments({ documentId: docA._id }), 1);
  assert.equal(await m.Counter.countDocuments({ documentId: docA._id }), 0);
  assert.equal((await m.Share.findById(shareA._id))!.revokedAt, undefined);
  await b.submit("/settings", "Sign out every other device", { id: String((await m.Session.findOne({ userId: a.user._id }))!._id) }).catch(() => {});
  assert.equal(await m.Session.countDocuments({ userId: a.user._id }), 1);
});

test("requests from another site are refused", async () => {
  const p = await person(), doc = await addDoc(p.user._id);
  const r = await p.submit(`/documents/${doc._id}`, "Delete this copy", {}, { origin: "https://evil.example" });
  assert.ok(r.status >= 400, String(r.status));
  assert.ok(await m.Doc.exists({ _id: doc._id }));
});

test("share links: view limit holds under a rush, copies are stamped, ending works", async () => {
  const p = await person(), doc = await addDoc(p.user._id), s = await addShare(doc, 3);
  const open = () => new Browser().submit(`/s/${s.token}`, 'name="token"', {});
  await new Browser().get(`/s/${s.token}`); // a chat app's link preview
  const r = await Promise.all(Array.from({ length: 8 }, open));
  assert.equal(r.filter((x) => x.html.includes("data:image/jpeg")).length, 3);
  assert.equal((await m.Share.findById(s._id))!.views, 3);
  const t = await addShare(doc);
  await p.submit(`/documents/${doc._id}`, String(t._id), {});
  assert.match((await new Browser().submit(`/s/${t.token}`, 'name="token"', {})).html, /This link has ended/);
});

test("counter check: only the right desk, only with the code, only once", async () => {
  const p = await person(), doc = await addDoc(p.user._id);
  const [one, two, telecom] = await Promise.all([official("documents"), official("documents"), official("telecom")]);
  assert.equal((await one.get(`/api/documents/${doc._id}/image`)).status, 404, "officials can't use the citizen route");
  assert.equal((await telecom.get("/desk/counter")).status, 404);
  const code = (await p.submit(`/documents/${doc._id}`, "Get a counter code", {})).html.match(/>([A-Z2-9]{4}-[A-Z2-9]{4})</)![1];
  const rush = await Promise.all([one, two].map((o) => o.submit("/desk/counter", 'name="code"', { code })));
  const i = rush.findIndex((x) => x.to.startsWith("/desk/counter/"));
  assert.equal(rush.filter((x) => x.to.startsWith("/desk/counter/")).length, 1);
  const [winner, loser] = i === 0 ? [one, two] : [two, one], visit = rush[i].to.split("/").pop()!;
  assert.equal((await winner.get(`/api/counter/${visit}/image`)).status, 200);
  for (const x of [loser, telecom, p, new Browser()]) assert.equal((await x.get(`/api/counter/${visit}/image`)).status, 404);
  assert.match((await winner.submit(`/desk/counter/${visit}`, "holding the original", { original: "on" })).html, /Tick all three/);
  assert.equal((await winner.submit(`/desk/counter/${visit}`, "holding the original", { original: "on", person: "on", copy: "on" })).to, "/desk/counter?done=match");
  assert.equal((await winner.get(`/api/counter/${visit}/image`)).status, 404, "closed when finished");
  const saved = await m.Doc.findById(doc._id);
  assert.equal(saved!.seen!.contentMac, saved!.contentMac);
  assert.match(await (await p.get(`/documents/${doc._id}`)).text(), /using your code/);
});

test("emergency: locks out the thief, stays private until sent, then each desk sees only its part", async () => {
  const simId = new Types.ObjectId();
  const p = await person({ sims: [{ _id: simId, operator: "ntc", numberEnc: seal("9833334444", `sim:${simId}:number`), codeEnc: seal("SIMCODE77", `sim:${simId}:code`) }] });
  const doc = await addDoc(p.user._id), s = await addShare(doc);
  const thief = new Browser(); await thief.submit("/sign-in", 'name="email"', { email: p.email, password: PASSWORD });
  assert.equal((await thief.get("/home")).status, 200);
  const start = await p.submit("/emergency", "$ACTION", {});
  const ref = start.to.split("/").pop()!;
  assert.match(ref, /^AG-/);
  assert.equal((await thief.get("/home")).headers.get("location"), "/sign-in");
  assert.match((await new Browser().submit(`/s/${s.token}`, 'name="token"', {})).html, /This link has ended/);
  const [triage, police, telecom, other] = await Promise.all([official("triage"), official("police"), official("telecom"), person()]);
  const sees = async (b: Browser) => { const r = await b.get(`/desk/incidents/${ref}`); assert.ok([200, 404].includes(r.status)); return r.status === 200; };
  assert.equal(await sees(triage), false, "unsent reports are invisible to every desk");
  assert.equal((await other.get(`/incidents/${ref}`)).status, 404);
  assert.match((await p.submit(`/incidents/${ref}`, 'name="contact"', { contact: "aunt@example.test" })).html, /Tick the box/);
  await p.submit(`/incidents/${ref}`, 'name="contact"', { contact: "aunt@example.test", consent: "on", simRequest: "on" });
  assert.deepEqual([await sees(triage), await sees(police), await sees(telecom)], [true, false, true]);
  const read = async (b: Browser) => (await b.get(`/desk/incidents/${ref}`)).text();
  const [t, o] = [await read(triage), await read(telecom)];
  assert.ok(t.includes("aunt@example.test") && !t.includes("9833334444"), "coordination sees the contact, not the SIM number");
  assert.ok(o.includes("9833334444") && !o.includes("aunt@example.test") && !o.includes(`Person ${p.user._id}`), "operator sees the number, not the person");
  assert.ok(!(t + o).includes("SIMCODE77"));
  await triage.submit(`/desk/incidents/${ref}`, 'name="department"', { department: "police", status: "in_review", note: "quiet note", internal: "on" });
  assert.equal(await sees(police), true);
  await telecom.submit(`/desk/incidents/${ref}`, 'name="operatorRef"', { operatorRef: "OP-1" });
  assert.match(await (await p.get("/settings")).text(), new RegExp(`Read report ${ref} at Incident coordination desk`));
  const mine = await (await p.get(`/incidents/${ref}`)).text();
  assert.ok(mine.includes("Reference: OP-1") && !mine.includes("quiet note"));
});

test("SOS: one press by the trusted person does everything the owner agreed to, and shows them nothing else", async () => {
  const [simId, bankId, mailId] = [new Types.ObjectId(), new Types.ObjectId(), new Types.ObjectId()];
  const p = await person({
    sims: [{ _id: simId, operator: "ncell", numberEnc: seal("9811112222", `sim:${simId}:number`), codeEnc: seal("SIMCODE88", `sim:${simId}:code`) }],
    accounts: [{ _id: bankId, kind: "bank", name: "Test Bank", loginEnc: seal("bank-login-1", `account:${bankId}:login`) }, { _id: mailId, kind: "email", name: "Test Mail", loginEnc: seal("mail-login-1", `account:${mailId}:login`) }],
  });
  const plan = await p.submit("/ready", 'name="consent"', { name: "Helperina", phone: "9800000002", consent: "on" });
  const link = plan.html.match(/\/c\/[\w-]{43}/)![0], helper = new Browser(), bad = `/c/${newToken()}`;
  const raw = JSON.stringify(await m.User.findById(p.user._id).lean());
  assert.ok(!raw.includes(link.slice(3)) && !raw.includes("Helperina") && !raw.includes("9800000002"), "the plan is stored encrypted");
  assert.match(await (await helper.get(bad)).text(), /no longer works/);
  const quiet = await (await helper.get(link)).text();
  assert.ok(!quiet.includes("9811112222"), "nothing personal before an emergency");
  // Two presses at the same moment make one report.
  const doc = await addDoc(p.user._id), share = await addShare(doc);
  await Promise.all([helper.submit(link, "$ACTION", {}), new Browser().submit(link, "$ACTION", {})]);
  assert.equal(await m.Incident.countDocuments({ userId: p.user._id }), 1);
  const { ref } = (await m.Incident.findOne({ userId: p.user._id }))!;
  assert.equal((await p.get("/home")).headers.get("location"), "/sign-in", "every device is signed out");
  assert.match((await new Browser().submit(`/s/${share.token}`, 'name="token"', {})).html, /This link has ended/);
  const after = await (await helper.get(link)).text();
  assert.ok(after.includes("9811112222"));
  for (const secret of ["SIMCODE88", "bank-login-1", "mail-login-1", p.email, String(doc._id)]) assert.ok(!after.includes(secret), secret);
  // Each desk gets its own part and nothing else.
  const [triage, telecom, bank, police] = await Promise.all((["triage", "telecom", "bank", "police"] as const).map((d) => official(d)));
  const page = `/desk/incidents/${ref}`, read = async (b: Browser) => (await b.get(page)).text();
  assert.equal((await police.get(page)).status, 404);
  const [t, s, b] = [await read(triage), await read(telecom), await read(bank)];
  const has = (html: string, ...w: string[]) => ["Helperina", "9811112222", "bank-login-1", "mail-login-1", "SIMCODE88", `Person ${p.user._id}`].filter((x) => html.includes(x)).join() === w.join();
  assert.ok(has(t, "Helperina", `Person ${p.user._id}`), "coordination desk");
  assert.ok(has(s, "9811112222"), "operator desk");
  assert.ok(has(b, "bank-login-1", `Person ${p.user._id}`), "bank desk");
  // The bank desk can't record the operator's part, and one desk's reference ticks only its step.
  await bank.submit(page, 'name="operatorRef"', { operatorRef: "BK-9" });
  await triage.submit(page, 'value="in_review"', { status: "in_review" });
  const now = (await m.Incident.findOne({ ref }))!;
  assert.ok(now.money!.confirmedAt && !now.sim!.confirmedAt && now.status === "in_review");
  assert.deepEqual(now.steps.filter((x) => x.doneAt).map((x) => x.key), ["money"]);
  await helper.submit(link, 'value="social"', { step: "social" });
  await helper.submit(link, 'value="sim"', { step: "police" }); // not one of the two jobs a helper has
  assert.deepEqual((await m.Incident.findOne({ ref }))!.steps.filter((x) => x.doneAt).map((x) => x.key).sort(), ["money", "social"]);
  // Taking the link back works.
  const again = new Browser(); await again.submit("/sign-in", 'name="email"', { email: p.email, password: PASSWORD });
  const mine = await (await again.get(`/incidents/${ref}`)).text();
  assert.ok(mine.includes("Helperina is helping") && mine.includes("A person at the desk has it"));
  await again.submit("/ready", "Remove or change", {});
  assert.match(await (await helper.get(link)).text(), /no longer works/);
});

test("SOS without permission locks the account but sends nothing", async () => {
  const p = await person();
  await p.submit("/ready", 'name="consent"', { name: "Quiet", phone: "9800000003" });
  const to = (await p.submit("/emergency", "$ACTION", {})).to;
  const incident = (await m.Incident.findOne({ ref: to.split("/").pop()! }))!;
  assert.equal(incident.status, "private");
  assert.equal((await (await official("triage")).get(`/desk/incidents/${incident.ref}`)).status, 404);
});

test("outside demo mode officials need two-step sign-in", async () => {
  const o = await official("triage", STRICT);
  const r = await o.get("/desk"), html = await r.text();
  assert.equal(r.headers.get("location"), "/two-step");
  const q = await official("documents", STRICT);
  const visit = await m.Counter.create({ codeMac: "x", userId: q.user._id, documentId: q.user._id, expiresAt: new Date(), officialId: q.user._id, viewUntil: new Date(Date.now() + 6e4) });
  assert.equal((await q.get(`/api/counter/${visit._id}/image`)).status, 404);
  assert.ok(!html.includes("Oldest unanswered"));
  assert.ok(!(await (await new Browser(STRICT).get("/")).text()).includes("Demo. Fictional"));
});

test("deleting an account removes the data", async () => {
  const p = await person(), doc = await addDoc(p.user._id); await addShare(doc);
  assert.match((await p.submit("/settings", "Delete everything", { password: "wrong" })).html, /isn(&#x27;|')t right/);
  assert.ok(await m.User.exists({ _id: p.user._id }));
  assert.equal((await p.submit("/settings", "Delete everything", { password: PASSWORD })).to, "/?deleted=1");
  const q = { userId: p.user._id };
  assert.deepEqual(await Promise.all([m.Doc.countDocuments(q), m.Share.countDocuments(q), m.Session.countDocuments(q), m.User.countDocuments({ _id: p.user._id })]), [0, 0, 0, 0]);
});

test("leaked passwords are refused, and only five characters of a hash ever leave", async () => {
  const b = new Browser(), r = await b.submit("/join", 'name="password"', { name: "Mina", email: "mina@example.test", password: LEAKED });
  assert.match(r.html, /leaked passwords/); assert.equal(b.cookie, "");
  const hash = createHash("sha1").update(LEAKED).digest("hex").toUpperCase();
  assert.ok(asked.length > 0 && asked.every((u) => /^\/[0-9A-F]{5}$/.test(u)));
  assert.equal((await (await b.get(`/api/leaked?p=${hash.slice(0, 5)}`)).json())[hash.slice(5)], 42);
  for (const bad of ["", "ABC", "../..", "ABCDEF", "abcde"]) assert.equal((await b.get(`/api/leaked?p=${encodeURIComponent(bad)}`)).status, 400);
});

/* ---------- Is it really them? ---------- */

async function family(p: Awaited<ReturnType<typeof person>>, lang: "en" | "ne" = "en", name = "Sita") {
  const _id = new Types.ObjectId(), token = newToken();
  await m.Member.create({ _id, userId: p.user._id, lang, ...sealMember(_id, name, token) });
  const b = new Browser(p.base);
  return Object.assign(b, { path: `/f/${token}`, id: _id, async see() { return (await (await b.get(`/f/${token}`)).text()).replace(/<!-- -->/g, "").replace(/&#x27;/g, "'"); }, async ask(amount = "50,000", to = "9800000099") { if ((await this.see()).includes("Ask about another")) await b.submit(`/f/${token}`, "Ask about another", {}); return b.submit(`/f/${token}`, 'name="amount"', { amount, to }); } });
}
const question = async (p: { user: { _id: Types.ObjectId } }) => (await m.Ask.findOne({ userId: p.user._id }).sort({ at: -1 }))!;

test("asking: a stolen password is refused once a fingerprint exists, and no warns the whole family", async () => {
  const p = await person(), sita = await family(p), aama = await family(p, "ne", "Aama"), stranger = await family(await person());
  await sita.ask();
  assert.match(await sita.see(), /Don't send yet/);
  const home = (await (await p.get("/home")).text()).replace(/<!-- -->/g, "");
  assert.match(home, /Did you ask for Rs 50,000/); assert.match(home, /9800000099/);
  await p.submit("/home", 'value="yes"', { password: "wrong password here" });
  assert.equal((await question(p)).answer, undefined);
  await p.submit("/home", 'value="yes"', { password: PASSWORD });
  assert.match(await sita.see(), /Yes, it's Person[\s\S]*Rs 50,000 → 9800000099[\s\S]*password only\. Call/, "a password alone is never shown as certain");
  assert.doesNotMatch(await aama.see(), /हो, Person/, "the answer is for whoever asked");
  // From now on there's a fingerprint, so the same password no longer counts.
  await sita.ask("60000"); const q = await question(p);
  const html = await (await p.get("/home")).text();
  await m.Passkey.create({ userId: p.user._id, credId: `x${p.user._id}`, publicKey: "x", counter: 0, device: "Test" });
  const form = [...html.matchAll(/<form[\s\S]*?<\/form>/g)].map((x) => x[0]).find((x) => x.includes('value="yes"'))!, data = new FormData();
  for (const [tag] of form.matchAll(/<input[^>]*type="hidden"[^>]*>/g)) data.set(tag.match(/ name="([^"]*)"/)![1], (tag.match(/ value="([^"]*)"/)?.[1] ?? "").replace(/&quot;/g, '"').replace(/&amp;/g, "&"));
  data.set("password", PASSWORD);
  assert.match(await (await fetch(p.base + "/home", { method: "POST", body: data, headers: { cookie: p.cookie, origin: p.base } })).text(), /password isn(&#x27;|')t enough/);
  assert.equal((await m.Ask.findById(q._id))!.answer, undefined);
  await p.submit("/home", 'value="no"', {});
  assert.match(await sita.see(), /It isn't Person/); assert.match(await aama.see(), /नाममा पैसा माग्दैछ/); assert.doesNotMatch(await stranger.see(), /isn't Person|Someone is using/);
  // Ending the warning needs the password, so a thief in the account can't quietly do it.
  await p.submit("/home", "End it", { password: "wrong password here" }).catch(() => {});
  assert.ok((await m.User.findById(p.user._id))!.warnAt);
});

test("a yes is for one payment, now: it expires, and SOS stops it", async () => {
  const p = await person(), sita = await family(p);
  await sita.ask(); await p.submit("/home", 'value="yes"', { password: PASSWORD });
  await m.Ask.updateOne({ memberId: sita.id }, { $set: { answeredAt: new Date(Date.now() - 61 * 60_000) } });
  assert.doesNotMatch(await sita.see(), /Yes, it's/);
  await sita.ask("१५,०००", "<script>alert(1)</script>");
  const q = await question(p); assert.equal(q.amount, 15000); assert.ok(!(await sita.see()).includes("<script>alert"));
  assert.ok(!JSON.stringify(q).includes("alert"), "the account is encrypted");
  await p.submit("/emergency", "Hold", {});
  await p.submit("/home", 'value="yes"', { password: PASSWORD });
  assert.equal((await question(p)).answer, undefined); assert.match(await sita.see(), /phone was stolen/);
  await m.Ask.updateOne({ _id: q._id }, { $set: { at: new Date(Date.now() - 25 * 3.6e6) } });
  assert.doesNotMatch(await (await p.get("/home")).text(), /Did you ask for/);
});

test("a family link opens one page, and stops when its owner removes it", async () => {
  const [a, b] = await Promise.all([person(), person()]), sita = await family(a), theirs = await family(b);
  const page = await sita.see(), token = sita.path.slice(3);
  for (const secret of [a.email, "example.test"]) assert.ok(!page.includes(secret));
  for (const bad of [`/f/${newToken()}`, "/f/x", `/c/${token}`]) assert.match(await (await new Browser().get(bad)).text(), /no longer works/);
  assert.equal((await fetch(`${DEMO}/home`, { redirect: "manual", headers: { cookie: `__Host-aegis=${token}` } })).status, 307);
  await a.submit("/home", `value="${sita.id}"`, { id: String(theirs.id) }).catch(() => {});
  assert.ok(await m.Member.findById(theirs.id), "someone else's family stays");
  await m.Member.deleteOne({ _id: sita.id }); assert.match(await sita.see(), /no longer works/);
  assert.equal((await new Browser(STRICT).get("/demo")).status, 404, "demo links exist only in demo mode");
});

/** A stand-in for the key inside the phone. */
function fingerKey() { const k = generateKeyPairSync("ec", { namedCurve: "prime256v1" }); return { pub: k.publicKey.export({ type: "spki", format: "der" }).toString("base64"), sign: (s: string) => sign("sha256", Buffer.from(s), k.privateKey).toString("base64") }; }
const bearer = (t: string) => ({ authorization: `Bearer ${t}` });

test("the app's yes must be signed by this phone's own confirmed key, for this exact question", async () => {
  const p = await person(), sita = await family(p), key = fingerKey(), other = fingerKey();
  const connect = async (k: unknown) => phoneCall(p, "/api/phone", { label: "Demo phone", admin: false, secure: true, key: k }, { cookie: p.cookie, "x-aegis-app": "1" });
  const rsa = generateKeyPairSync("rsa", { modulusLength: 1024 }).publicKey.export({ type: "spki", format: "der" }).toString("base64");
  for (const bad of ["nonsense", rsa]) assert.equal((await connect({ pub: bad, bio: true })).status, 400);
  const token = (await (await connect({ pub: key.pub, bio: true })).json()).token as string;
  await sita.ask();
  const { ask: q } = await (await phoneCall(p, "/api/phone/ask", {}, bearer(token))).json();
  assert.deepEqual([q.from, q.amount, q.to, q.ready], ["Sita", 50000, "9800000099", false]);
  const line = (x: Record<string, unknown>) => ["AEGIS-1", x.id, x.nonce, x.amount, x.to].join("|");
  const yes = (signature?: string, id = q.id) => phoneCall(p, "/api/phone/ask", { id, answer: "yes", ...(signature ? { signature } : {}) }, bearer(token)).then((r) => r.status);
  assert.equal(await yes(key.sign(line(q))), 403, "a new key counts only after the password");
  const agent = { "user-agent": "Android AegisApp/1.0" };
  const trust = async (password: string) => { const html = await (await fetch(p.base + "/home", { headers: { cookie: p.cookie, ...agent } })).text(); const f = [...html.matchAll(/<form[\s\S]*?<\/form>/g)].map((x) => x[0]).find((x) => x.includes("Use my fingerprint"))!, d = new FormData(); for (const [tag] of f.matchAll(/<input[^>]*type="hidden"[^>]*>/g)) d.set(tag.match(/ name="([^"]*)"/)![1], (tag.match(/ value="([^"]*)"/)?.[1] ?? "").replace(/&quot;/g, '"').replace(/&amp;/g, "&")); d.set("password", password); await fetch(p.base + "/home", { method: "POST", body: d, headers: { cookie: p.cookie, origin: p.base, ...agent } }); };
  await trust("wrong password here"); assert.equal(await yes(key.sign(line(q))), 403);
  await trust(PASSWORD);
  for (const [why, s] of [["none", undefined], ["junk", "AAAA"], ["another key", other.sign(line(q))], ["another amount", key.sign(line({ ...q, amount: 5 }))], ["another account", key.sign(line({ ...q, to: "1" }))]] as const) assert.equal(await yes(s), 403, why);
  assert.equal(await yes(key.sign(line(q))), 200); assert.match(await sita.see(), /Yes, it's Person[\s\S]*fingerprint on their own phone/);
  assert.equal(await yes(key.sign(line(q))), 410, "once only");
  await sita.ask(); assert.equal(await yes(key.sign(line(q)), String((await question(p))._id)), 403, "an old signature doesn't fit a new question");
  assert.equal((await phoneCall(p, "/api/phone/ask", { id: String((await question(p))._id), answer: "no" }, bearer(await link(await person())))).status, 410, "a stranger's phone can't answer");
  assert.equal((await phoneCall(p, "/api/phone/ask", { id: String((await question(p))._id), answer: "no" }, bearer(token))).status, 200);
  assert.match(await sita.see(), /It isn't Person/);
  // The same key stays confirmed after reconnecting. A swapped one doesn't.
  const again = async (k: { pub: string }) => { const r = await phoneCall(p, "/api/phone", { label: "Demo phone", admin: false, secure: true, key: { pub: k.pub, bio: true } }, { cookie: p.cookie, "x-aegis-app": "1", ...bearer(token) }); await r.json(); return Boolean((await m.Phone.findOne({ userId: p.user._id }))!.keyAt); };
  assert.equal(await again(key), true); 
});

test("a key swapped in with a stolen cookie can't answer", async () => {
  const p = await person(), key = fingerKey(), thief = fingerKey();
  const connect = async (k: string, old = "") => (await (await phoneCall(p, "/api/phone", { label: "x", admin: false, secure: true, key: { pub: k, bio: true } }, { cookie: p.cookie, "x-aegis-app": "1", ...(old ? bearer(old) : {}) })).json()).token as string;
  const token = await connect(key.pub); await m.Phone.updateOne({ userId: p.user._id }, { $set: { keyAt: new Date() } });
  await connect(thief.pub, token);
  assert.equal(await m.Phone.countDocuments({ userId: p.user._id, keyAt: { $ne: null } }), 0);
});

test("a question reaches the waiting phone within two seconds", async () => {
  const p = await person(), sita = await family(p), token = await link(p), t = Date.now();
  const waiting = checkIn(p, token, { seen: { sos: false, ask: null } }).then((r) => ({ ...r, at: Date.now() }));
  await new Promise((r) => setTimeout(r, 1500)); await sita.ask(); const asked = Date.now(), got = await waiting;
  assert.ok(got.at - t > 1400, "it waited"); assert.ok(got.body.ask); assert.ok(got.at - asked < 2000, `took ${got.at - asked} ms`);
});

/* A software passkey, and the browser calls behind the buttons. */
const actions = Object.entries(JSON.parse(readFileSync(".next/server/server-reference-manifest.json", "utf8")).node as Record<string, { exportedName?: string }>);
async function act(b: Browser, name: string, ...args: unknown[]) {
  const id = actions.find(([, v]) => v.exportedName === name)?.[0]; assert.ok(id, name);
  const text = await (await fetch(b.base + "/home", { method: "POST", body: JSON.stringify(args), headers: { cookie: b.cookie, origin: b.base, "next-action": id, "content-type": "text/plain;charset=UTF-8" } })).text();
  const row = text.split("\n").find((l) => l.startsWith("1:")); return row ? JSON.parse(row.slice(2)) : null;
}
const sha = (b: string | Buffer) => createHash("sha256").update(b).digest(), u64 = (b: Buffer) => b.toString("base64url");
function passkey(origin: string, uv = true) {
  const k = generateKeyPairSync("ec", { namedCurve: "prime256v1" }), jwk = k.publicKey.export({ format: "jwk" }), id = randomBytes(16);
  const data = (type: string, challenge: string) => Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
  const auth = (n: number, more = Buffer.alloc(0)) => { const c = Buffer.alloc(4); c.writeUInt32BE(n); return Buffer.concat([sha("localhost"), Buffer.from([1 | (uv ? 4 : 0) | (more.length ? 64 : 0)]), c, more]); };
  return { create(challenge: string) {
    const cose = Buffer.concat([Buffer.from("a5010203262001215820", "hex"), Buffer.from(jwk.x!, "base64url"), Buffer.from("225820", "hex"), Buffer.from(jwk.y!, "base64url")]);
    const a = auth(0, Buffer.concat([Buffer.alloc(16), Buffer.from([0, 16]), id, cose])), len = Buffer.from([0x58, a.length]);
    const att = Buffer.concat([Buffer.from("a363666d74646e6f6e656761747453746d74a0686175746844617461", "hex"), len, a]);
    return { id: u64(id), rawId: u64(id), type: "public-key", clientExtensionResults: {}, response: { clientDataJSON: u64(data("webauthn.create", challenge)), attestationObject: u64(att) } };
  }, get(challenge: string, n = 1) {
    const a = auth(n), c = data("webauthn.get", challenge);
    return { id: u64(id), rawId: u64(id), type: "public-key", clientExtensionResults: {}, response: { clientDataJSON: u64(c), authenticatorData: u64(a), signature: u64(sign("sha256", Buffer.concat([a, sha(c)]), k.privateKey)) } };
  } };
}

test("passkeys: adding needs the password, and a yes fits one question and this site only", async () => {
  const p = await person(), sita = await family(p), k = passkey(DEMO);
  assert.match((await act(p, "passkeyStart", "wrong password here")).error, /isn't right/);
  const { options } = await act(p, "passkeyStart", PASSWORD);
  assert.ok((await act(p, "passkeyFinish", passkey("https://evil.example").create(options.challenge))).error, "made on another site");
  assert.ok((await act(p, "passkeyFinish", k.create(options.challenge))).error, "a challenge works once");
  const next = (await act(p, "passkeyStart", PASSWORD)).options;
  assert.deepEqual(await act(p, "passkeyFinish", k.create(next.challenge)), {});
  await sita.ask(); const q = String((await question(p))._id), s = (await act(p, "answerStart", q)).options;
  assert.ok((await act(p, "answerFinish", q, passkey(DEMO).get(s.challenge))).error, "an unknown key");
  assert.ok((await act(p, "answerFinish", q, k.get(u64(randomBytes(32))))).error, "another question");
  assert.equal((await question(p)).answer, undefined);
  const stranger = await person(); assert.ok((await act(stranger, "answerFinish", q, k.get(s.challenge))).error);
  assert.deepEqual(await act(p, "answerFinish", q, k.get(s.challenge)), {});
  assert.match(await sita.see(), /Yes, it's Person[\s\S]*fingerprint, face or PIN/);
});

test("notifications: our server can only be pointed at the browsers' own services", async () => {
  const p = await person(), sita = await family(p), token = sita.path.slice(3), keys = { p256dh: "B".repeat(87), auth: "A".repeat(22) };
  for (const endpoint of ["http://127.0.0.1:27018/", "https://169.254.169.254/latest", "https://fcm.googleapis.com.evil.example/x", "https://evil.example/#fcm.googleapis.com", "https://u@fcm.googleapis.com/x", "https://fcm.googleapis.com:8443/x"]) {
    assert.equal(await act(sita, "saveMemberPush", token, { endpoint, keys }), false, endpoint);
    assert.equal(await act(p, "saveOwnerPush", { endpoint, keys }), false, endpoint);
  }
  assert.equal(await act(sita, "saveMemberPush", newToken(), { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys }), false, "needs a real link");
  assert.equal(await act(sita, "saveMemberPush", token, { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys }), true);
  const saved = await m.Push.findOne({ memberId: sita.id }); assert.ok(!JSON.stringify(saved).includes("googleapis"), "stored encrypted");
});

test("each kind of report gets its own steps and a written complaint; old reports keep theirs", async () => {
  const a = await person(), r = await a.submit("/report", 'name="category"', { category: "fraud", detail: "<b>Paid</b> a fake shop" });
  const ref = r.to.split("/").pop()!, html = await (await a.get(`/incidents/${ref}`)).text();
  assert.match(html, /Call your bank or wallet now/); assert.match(html, /To: Cyber Bureau/); assert.ok(!html.includes("<b>Paid</b>"));
  await m.Incident.updateOne({ ref }, { $set: { steps: ["stop", "issuer", "watch", "police"].map((key) => ({ key })) } });
  assert.match(await (await a.get(`/incidents/${ref}`)).text(), /Stop the copy spreading/);
});

test("the message checker needs no account and never receives the message", async () => {
  const b = new Browser(), r = await b.get("/check");
  assert.equal(r.status, 200); assert.match(r.headers.get("content-security-policy")!, /worker-src 'self'/);
  const share = (await (await b.get("/manifest.webmanifest")).json()).share_target;
  assert.equal(share.method, "post", "a GET would put the message in an address");
  assert.equal((await b.get("/sw.js")).status, 200);
});

/* ---------- The Android app ---------- */

const phoneCall = (b: Browser, path: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(b.base + path, { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json", "x-test-ip": b.ip, ...headers } });
const link = async (p: Browser, old = "") => (await (await phoneCall(p, "/api/phone", { label: "Demo phone", admin: true, secure: true }, { cookie: p.cookie, "x-aegis-app": "1", ...(old ? { authorization: `Bearer ${old}` } : {}) })).json()).token as string;
const checkIn = async (p: Browser, token: string, extra: Record<string, unknown> = {}) => { const r = await phoneCall(p, "/api/phone/check", { admin: true, secure: true, ...extra }, { authorization: `Bearer ${token}` }); return { status: r.status, body: await r.json() }; };
async function withHelper() {
  const p = await person(), token = newToken();
  await m.User.updateOne({ _id: p.user._id }, { $set: { sos: sealPlan(p.user, { name: "Sita", phone: "9800000000", email: "", token, consent: false }) } });
  return { p, page: `/c/${token}`, helper: new Browser() };
}

test("only a signed-in app can link a phone, and its key opens nothing else", async () => {
  const p = await person(), body = { label: "Demo phone", admin: true, secure: true };
  assert.equal((await phoneCall(p, "/api/phone", body, { cookie: p.cookie })).status, 400, "another website can't link");
  assert.equal((await phoneCall(p, "/api/phone", body, { "x-aegis-app": "1" })).status, 401);
  assert.equal((await phoneCall(p, "/api/phone", { label: { $ne: "" }, admin: 1 }, { cookie: p.cookie, "x-aegis-app": "1" })).status, 400);
  const o = await official("police");
  assert.equal((await phoneCall(o, "/api/phone", body, { cookie: o.cookie, "x-aegis-app": "1" })).status, 401);
  const token = await link(p);
  for (const bad of ["", "x".repeat(43), `${token}x`, p.cookie.split("=")[1]]) assert.equal((await checkIn(p, bad)).status, 401);
  const { body: got } = await checkIn(p, token);
  assert.deepEqual(got, { sos: false, lock: null, ask: null });
  assert.equal((await fetch(`${DEMO}/home`, { redirect: "manual", headers: { cookie: `__Host-aegis=${token}` } })).headers.get("location"), "/sign-in");
  const again = await link(p, token);
  assert.equal(await m.Phone.countDocuments({ userId: p.user._id }), 1, "linking again replaces the old key");
  assert.equal((await checkIn(p, token)).status, 401);
  assert.equal((await checkIn(p, again)).status, 200);
});

test("SOS locks the linked phone once, and 'locked' is shown only after the phone says so", async () => {
  const { p, page, helper } = await withHelper(), stranger = await person();
  const token = await link(p), other = await link(stranger);
  // A lock that nobody ordered can't be reported.
  await checkIn(p, token, { done: { lock: 1, result: "locked" } });
  assert.equal(await m.Phone.countDocuments({ userId: p.user._id, lockResult: "locked" }), 0);
  await helper.submit(page, "Hold", {});
  assert.match(await (await helper.get(page)).text(), /Waiting for Demo phone to lock/);
  assert.equal((await checkIn(stranger, other)).body.lock, null, "a stranger's phone is left alone");
  const { body } = await checkIn(p, token);
  assert.equal(body.sos, true); assert.ok(body.lock);
  assert.equal((await checkIn(p, token, { done: { lock: body.lock - 1, result: "locked" } })).body.lock, body.lock, "an old answer doesn't close a new order");
  assert.equal((await checkIn(p, token, { done: { lock: body.lock, result: "locked" } })).body.lock, null);
  assert.match(await (await helper.get(page)).text(), /Demo phone locked its screen/);
  assert.equal((await checkIn(p, token)).body.lock, null, "it locks once per order");
  await helper.submit(page, "Lock it again", {});
  assert.ok((await checkIn(p, token)).body.lock > body.lock);
  // Closing the report frees the phone.
  await m.Incident.updateMany({ userId: p.user._id }, { $set: { status: "closed" } });
  assert.deepEqual((await checkIn(p, token)).body, { sos: false, lock: null, ask: null });
});

test("a phone without a PIN is never called locked", async () => {
  const { p, page, helper } = await withHelper(), token = await link(p);
  await helper.submit(page, "Hold", {});
  const { body } = await checkIn(p, token, { secure: false });
  await checkIn(p, token, { secure: false, done: { lock: body.lock, result: "no_pin" } });
  const html = await (await helper.get(page)).text();
  assert.match(html, /has no screen lock/); assert.doesNotMatch(html, /locked its screen/);
});

test("SOS pressed on the phone itself leaves it open, and the trusted person can still lock it", async () => {
  const { p, page, helper } = await withHelper(), token = await link(p);
  const { to } = await p.submit("/emergency", "Hold", {});
  assert.match(to, /^\/incidents\//);
  assert.deepEqual((await checkIn(p, token)).body, { sos: true, lock: null, ask: null });
  assert.doesNotMatch(await (await p.get(to)).text(), /Demo phone isn/, "the phone in your hand isn't a problem to solve");
  assert.match(await (await helper.get(page)).text(), /Demo phone isn(&#x27;|')t locked/);
  await helper.submit(page, "Lock it", {});
  assert.ok((await checkIn(p, token)).body.lock);
});

test("removing a phone needs the password, and only its owner can", async () => {
  const [a, b] = await Promise.all([person(), person()]);
  await Promise.all([link(a), link(b)]);
  const [pa, pb] = await Promise.all([a, b].map((x) => m.Phone.findOne({ userId: x.user._id })));
  const id = `value="${pa!._id}"`;
  await a.submit("/settings", id, { password: "wrong" });
  assert.equal(await m.Phone.countDocuments({ _id: pa!._id }), 1);
  await a.submit("/settings", id, { id: String(pb!._id), password: PASSWORD });
  assert.equal(await m.Phone.countDocuments({ _id: pb!._id }), 1, "someone else's phone stays");
  await a.submit("/settings", id, { password: PASSWORD });
  assert.equal(await m.Phone.countDocuments({ _id: pa!._id }), 0);
});
