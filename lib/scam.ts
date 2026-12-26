// Reads one message or link and says what's wrong with it. Plain rules, no AI and no network:
// it runs in the browser, so what people paste never leaves their phone.

export type Finding = { key: string; weight: number; title: string; why: string; quote?: string };
export type Verdict = { level: "scam" | "careful" | "code" | "none"; findings: Finding[]; official?: string; advice: string[] };

/** Sites opened and read, or already listed as a source in contacts.ts, on 26 December 2026. */
export const OFFICIAL: { name: string; tokens: string[]; sites: string[]; /** Also an ordinary word or name, so it needs a second sign. */ common?: boolean }[] = [
  { name: "eSewa", tokens: ["esewa"], sites: ["esewa.com.np"] },
  { name: "Khalti", tokens: ["khalti"], sites: ["khalti.com"] },
  { name: "connectIPS", tokens: ["connectips"], sites: ["connectips.com"] },
  { name: "Fonepay", tokens: ["fonepay"], sites: ["fonepay.com"] },
  { name: "Nabil Bank", tokens: ["nabilbank", "nabil"], sites: ["nabilbank.com"], common: true },
  { name: "NIC Asia Bank", tokens: ["nicasia", "nicasiabank"], sites: ["nicasiabank.com"] },
  { name: "Global IME Bank", tokens: ["globalime", "globalimebank"], sites: ["globalimebank.com"] },
  { name: "NMB Bank", tokens: ["nmb", "nmbbank"], sites: ["nmb.com.np"], common: true },
  { name: "Himalayan Bank", tokens: ["himalayanbank"], sites: ["himalayanbank.com"] },
  { name: "Nepal Rastra Bank", tokens: ["nrb", "nepalrastrabank"], sites: ["nrb.org.np"], common: true },
  { name: "Nepal Telecom", tokens: ["nepaltelecom", "ntc"], sites: ["ntc.net.np"], common: true },
  { name: "Ncell", tokens: ["ncell"], sites: ["ncell.com.np", "ncell.axiata.com"] },
  { name: "Nagarik App", tokens: ["nagarikapp", "nagarik"], sites: ["nagarikapp.gov.np"], common: true },
  { name: "Nepal Police", tokens: ["nepalpolice", "cyberbureau"], sites: ["nepalpolice.gov.np"] },
  { name: "Facebook", tokens: ["facebook"], sites: ["facebook.com", "fb.com"] },
  { name: "WhatsApp", tokens: ["whatsapp"], sites: ["whatsapp.com", "wa.me"] },
];

const SHORT = ["bit.ly", "tinyurl.com", "t.co", "is.gd", "cutt.ly", "rb.gy", "shorturl.at", "ow.ly", "goo.gl", "t.ly", "s.id", "tiny.cc", "rebrand.ly"];
const LURE = /^(login|signin|sign|verify|verification|update|kyc|secure|security|support|help|bonus|gift|offer|reward|claim|bank|wallet|pay|account|nepal|online|info|service|app)$/;
const BARE = "com|net|org|np|info|top|xyz|site|online|shop|store|app|live|vip|icu|cc|me|co|io|biz|club|in|ly|gd|gy|at|tk|ml|ga|cf|gq|pro|link|click|work|buzz|win|loan|apk";

type Link = { raw: string; host: string; path: string; userinfo: boolean };

export function linksIn(text: string): Link[] {
  const found: Link[] = [], seen = new Set<string>();
  const t = text.replace(/\[\.\]|\(\.\)/g, ".").replace(/\bhxxp/gi, "http").replace(/(?<![\w/.:@-])[\w.+-]{1,64}@[\w-]{1,63}(?:\.[\w-]{1,63}){1,5}(?![\w/])/g, " ");
  const re = new RegExp(`https?://[^\\s<>"'()]{1,400}|(?<![\\w@.-])(?:[\\p{L}\\p{N}-]{1,63}\\.){1,6}(?:${BARE})(?![\\p{L}\\p{N}-])(?:[/?:][^\\s<>"'()]{0,300})?`, "giu");
  for (const [m] of t.matchAll(re)) {
    const raw = m.replace(/[.,;:!?।]+$/, "");
    try {
      const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
      if (!seen.has(u.href)) { seen.add(u.href); found.push({ raw, host: u.hostname.replace(/\.$/, ""), path: u.pathname + u.search, userinfo: Boolean(u.username || u.password) }); }
    } catch { /* not an address after all */ }
    if (found.length >= 10) break;
  }
  return found;
}

const on = (host: string, site: string) => host === site || host.endsWith(`.${site}`);
const flat = (s: string) => s.replace(/0/g, "o").replace(/[1!|]/g, "l").replace(/3/g, "e").replace(/4/g, "a").replace(/5/g, "s").replace(/rn/g, "m").replace(/vv/g, "w");
/** True when one letter was added, dropped, changed or swapped. */
export function near(a: string, b: string) {
  if (a === b || Math.abs(a.length - b.length) > 1) return a === b;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  const x = a.length - i - j, y = b.length - i - j;
  return (x <= 1 && y <= 1) || (x === 2 && y === 2 && a[i] === b[i + 1] && a[i + 1] === b[i]);
}

function pretends(host: string) {
  const parts = host.split(/[.-]/).filter(Boolean);
  for (const o of OFFICIAL) {
    if (o.sites.some((s) => on(host, s))) continue;
    for (const t of o.tokens) {
      const hit = parts.find((p) => p === t || (t.length >= 5 && (flat(p) === flat(t) || (!o.common && (p.startsWith(t) || (p.endsWith(t) && !/^cancell$/.test(p)) || near(flat(p), flat(t)))))));
      if (hit && (!o.common || parts.some((p) => p !== hit && LURE.test(p)) || (hit !== t))) return o;
    }
  }
  return null;
}

const SECRET = "(?:otp|o\\.t\\.p|one[- ]time (?:code|password)|m?pin(?: ?code| ?number)?|cvv|pass ?word|verification code|security code|sms code|6[- ]digit code|code)";
const NE_SECRET = "(?:ओटिपी|ओटीपी|पिन|पासवर्ड|कोड|otp|m?pin|password)";
const NOT = /(?:do not|don['’]?t|never|not|no one|nobody|avoid|cannot|can['’]?t)[^.!?\n]{0,40}$/i;
const NE_NOT = /(?:न(?:दिनु|भन्नु|गर्नु|पठाउ|गर|देउ|दिनुहोस्)|\bna(?:dinu|bhannu|vannu|pathau|garnu|dinus))/i;

/** Finds a request for a secret, skipping warnings such as "never share your OTP". */
function asksForSecret(t: string): string | undefined {
  const en = new RegExp(`\\b(?:send|share|tell|give|forward|provide|reply(?: with)?|enter|confirm|submit|type|read(?: me| out)?)\\b[^.!?\\n]{0,40}?\\b${SECRET}\\b`, "gi");
  for (const m of t.matchAll(en)) if (!NOT.test(t.slice(Math.max(0, m.index - 45), m.index)) && !/\b(?:not|never)\b/i.test(m[0])) return m[0];
  const ne = new RegExp(`${NE_SECRET}[^.!?।\\n]{0,40}?(?:पठाउ|भन्नु|दिनु|दिनुस|शेयर|राख्नु|\\b(?:pathau|bhannu|vannu|dinu|deu|rakhnu|share gar)|न(?:दिनु|भन्नु|गर्नु|पठाउ)|\\bna(?:dinu|bhannu|vannu|pathau))[^\\s.!?।]{0,12}`, "gi");
  for (const m of t.matchAll(ne)) if (!NE_NOT.test(t.slice(m.index, m.index + m[0].length + 25))) return m[0];
}

type Rule = { key: string; weight: number; title: string; why: string; all: RegExp[] };
const MONEY = /(?:rs\.?|npr|रु\.?|usd|\$|₹)\s?[\d,०-९]+|\b\d[\d,]{2,}\s?(?:rupees|rupiya|rs)\b|\b(?:money|rupees|paisa|paise|payment|pay|deposit|transfer|fee)\b|पैसा|रुपैयाँ|शुल्क/i;
const RULES: Rule[] = [
  { key: "remote", weight: 3, title: "Wants an app that controls your phone", why: "With it, a stranger sees your screen and your codes.", all: [/\b(?:any ?desk|team ?viewer|quick ?support|rust ?desk|screen ?shar(?:e|ing))\b/i, /\b(?:install|download|open|start|share|allow|turn on)\b|डाउनलोड|इन्स्टल/i] },
  { key: "blackmail", weight: 3, title: "Blackmail", why: "Paying brings another demand. Stop replying, keep the messages and call the Cyber Bureau.", all: [/\b(?:video|photos?|pictures?|recording|nude)\b|भिडियो|फोटो/i, /\b(?:viral|leak|expose|send (?:it |this )?to (?:all )?your (?:family|friends|contacts))|भाइरल/i] },
  { key: "arrest", weight: 3, title: "Threatens arrest over a message", why: "Police don't collect fines or settle cases by chat or video call.", all: [/\b(?:arrest|warrant|money launder|illegal parcel|court case|digital arrest)|पक्राउ|वारेन्ट/i, /\b(?:pay|transfer|fine|video call|call (?:now|immediately)|stay on)\b|पैसा|जरिवाना/i] },
  { key: "prize", weight: 3, title: "A prize you never entered for", why: "The \"fee\" or your details are what they want. There is no prize.", all: [/\b(?:you(?:['’]ve| have)? (?:been selected|won)|winner|lottery|lucky draw|jackpot|chittha)\b|चिट्ठा|लटरी|विजेता/i, /\b(?:claim|fee|tax|click|send|contact|details|rs|deposit|pay)\b|https?:|शुल्क|पठाउ|सम्पर्क/i] },
  { key: "parcel", weight: 3, title: "A parcel that needs a payment", why: "Fake customs fees are a common trick. Ask the courier on a number you find yourself.", all: [/\b(?:parcel|package|courier|customs|gift box)\b|पार्सल|भन्सार|उपहार/i, /\b(?:fee|pay|charge|clearance|tax|release|deposit)\b|शुल्क|तिर्नु|पैसा/i] },
  { key: "job", weight: 3, title: "Easy money for simple online tasks", why: "They pay a little first, then ask you to deposit more. The deposit is gone.", all: [/\b(?:part[- ]?time|work from home|online job|simple tasks?|daily (?:income|salary|earning)|ghar(?:mai|ma) bas(?:era|i))\b|घरमै बसी|अनलाइन जागिर|अनलाइन काम/i, /\b(?:earn|income|salary|rs|npr|telegram|whatsapp|per day|kamau\w*)\b|कमाउ|रु/i] },
  { key: "invest", weight: 3, title: "Promises a certain profit", why: "Nobody can guarantee a return. Screenshots of profit are easy to fake.", all: [/\b(?:guaranteed?|double your|100% (?:profit|return)|risk[- ]free|daily profit|sure profit)\b|दोब्बर|ग्यारेन्टी/i, /\b(?:invest|profit|return|crypto|bitcoin|usdt|binance|forex|trading|shares?|ipo)\b|लगानी|नाफा/i] },
  { key: "relative", weight: 3, title: "Someone you know, with a new number and a money problem", why: "This is how hacked and copied accounts are used. Hear their voice on the number you already had.", all: [/\b(?:new number|my phone (?:is )?(?:broke|broken|lost)|lost my phone|naya number|accident|hospital|emergency)\b|नयाँ नम्बर|फोन हरा|फोन बिग्रि|दुर्घटना|अस्पताल/i, /\b(?:send|need|urgent(?:ly)?|lend|pathau\w*|chahiyo)\b|पठाउ|चाहियो/i, new RegExp(`${MONEY.source}|(?<![\\d+-])\\d{3,6}(?![\\d-])`, "i")] },
  { key: "threat", weight: 2, title: "Says your account will be closed", why: "Fear makes people act before they think. Open the real app yourself and look.", all: [/\b(?:account|card|sim|wallet|mobile banking|kyc|nid|e-?sewa|khalti)\b|खाता|बैंकिङ|सिम|परिचयपत्र/i, /\b(?:block(?:ed)?|suspend(?:ed)?|clos(?:e|ed)|deactivat\w*|expir\w*|restricted|limited|banda)\b|बन्द|रोक्का|निलम्बन/i] },
  { key: "update", weight: 1, title: "Asks you to update your details", why: "Do it only inside the official app or at the branch.", all: [/\b(?:update|verify|complete|submit|renew)\b|अपडेट|प्रमाणित/i, /\b(?:kyc|nid|details|account|information|citizenship)\b|विवरण|परिचयपत्र|नागरिकता/i] },
  { key: "loan", weight: 2, title: "A loan with no checks", why: "Fake lenders take a fee first, or your contacts and photos.", all: [/\b(?:instant|quick|easy|online) loan\b|\bloan\b[^.\n]{0,40}\b(?:without|no) (?:document|collateral|guarant)|तुरुन्त ऋण|बिना धितो/i] },
  { key: "abroad", weight: 2, title: "A foreign job that asks for money", why: "Check the agency's licence with the Department of Foreign Employment before paying anyone.", all: [/\b(?:visa|work permit|foreign employment|job in (?:qatar|dubai|korea|japan|canada|australia|europe|poland|romania|malta))\b|भिसा|वैदेशिक रोजगार/i, /\b(?:fee|advance|deposit|processing|guarantee\w*|without interview)\b|शुल्क|अग्रिम/i] },
  { key: "stream", weight: 2, title: "Free viewing that needs a link or app", why: "In 2026 Nepal Police linked links like this to 115 victims who lost over Rs 2 crore.", all: [/\b(?:free|live)\b[^.\n]{0,40}\b(?:world cup|football|match|movie|cricket|stream)/i, /https?:|\b(?:download|install|click|link|app)\b/i] },
  { key: "advance", weight: 1, title: "Wants money before you get anything", why: "Pay on delivery, or see it first.", all: [/\b(?:advance payment|pay (?:first|in advance)|booking amount|advance pathau\w*)\b|अग्रिम भुक्तानी/i] },
  { key: "hurry", weight: 1, title: "Rushes you", why: "Real organisations let you check first.", all: [/\b(?:urgent(?:ly)?|immediately|within \d+ ?(?:hours?|minutes?|hrs?)|last chance|act now|expires? today|turunt\w*|aja(?:i|ko)?bhitra)\b|तुरुन्त|आजै|घण्टाभित्र|घण्टा भित्र/i] },
];

export const MAX_TEXT = 4000;

export function checkMessage(input: string): Verdict {
  const text = input.slice(0, MAX_TEXT).normalize("NFKC").replace(/[\u200b\u200e\u200f\u2060\ufeff\u00ad]/g, "");
  const findings: Finding[] = [], add = (f: Finding) => { if (!findings.some((x) => x.key === f.key)) findings.push(f); };
  const links = linksIn(text);
  let official: string | undefined, foreign: Link | undefined;

  for (const l of links) {
    const quote = l.raw.slice(0, 80), known = OFFICIAL.find((o) => o.sites.some((s) => on(l.host, s)));
    if (l.userinfo) add({ key: "disguise", weight: 3, title: "The link hides where it goes", why: `Everything before the @ is decoration. It opens ${l.host}.`, quote });
    if (/\.apk(?:$|[?#])/i.test(l.path)) add({ key: "apk", weight: 3, title: "The link installs an app from outside the Play Store", why: "Apps like this can read your SMS codes and empty a wallet.", quote });
    if (known) { official ??= known.name; continue; }
    foreign ??= l;
    const fake = pretends(l.host);
    if (fake) add({ key: "fake", weight: 3, title: `This isn't ${fake.name}`, why: `The real site is ${fake.sites[0]}. This link goes to ${l.host}.`, quote });
    else if (l.host.split(".").some((p) => p.startsWith("xn--"))) add({ key: "letters", weight: 3, title: "The address uses look-alike letters", why: "It can look the same as a real site and open a different one.", quote });
    else if (/^[\d.]+$|^\[/.test(l.host)) add({ key: "number", weight: 3, title: "The link is a bare number", why: "Banks and shops use names, not numbers.", quote });
    else if (SHORT.some((s) => on(l.host, s))) add({ key: "short", weight: 1, title: "A shortened link", why: "You can't see where it goes until it's open.", quote });
    else if (/\.(?:top|xyz|icu|vip|buzz|click|tk|ml|ga|cf|gq|win|loan|cc|work)$/.test(l.host)) add({ key: "ending", weight: 1, title: "An unusual web address", why: "Throwaway sites often use endings like this one.", quote });
  }
  if (foreign && !findings.some((f) => f.key === "fake")) {
    const said = OFFICIAL.find((o) => !o.common && new RegExp(`(?<![\\p{L}\\p{N}./-])(?:${o.tokens.join("|")}|${o.name})(?![\\p{L}\\p{N}.])`, "iu").test(text));
    if (said) add({ key: "mismatch", weight: 1, title: `It mentions ${said.name}, but the link isn't theirs`, why: `${said.name} uses ${said.sites[0]}. This link goes to ${foreign.host}.`, quote: foreign.raw.slice(0, 80) });
  }
  const secret = asksForSecret(text);
  if (secret) add({ key: "secret", weight: 3, title: "Asks for your code, PIN or password", why: "No bank, wallet, operator or police officer needs it. Whoever asks is the thief.", quote: secret.slice(0, 80) });
  for (const r of RULES) if (r.all.every((x) => x.test(text))) add({ key: r.key, weight: r.weight, title: r.title, why: r.why, quote: text.match(r.all[0])?.[0].slice(0, 80) });
  if (/\.apk\b/i.test(text) || /\b(?:install|download)\b[^.\n]{0,30}\bapk\b/i.test(text)) add({ key: "apk", weight: 3, title: "Asks you to install an app from outside the Play Store", why: "Apps like this can read your SMS codes and empty a wallet.", quote: ".apk" });

  findings.sort((a, b) => b.weight - a.weight);
  const score = findings.reduce((n, f) => n + f.weight, 0);
  const code = score < 3 && !foreign && /\b(?:otp|code|pin)\b|कोड|ओटीपी/i.test(text) && /(?<![\d,.])\d{4,8}(?![\d,])/.test(text);
  const level = score >= 3 ? "scam" : code ? "code" : score > 0 ? "careful" : "none";
  const advice = level === "scam" ? ["Don't open the link, reply or pay.", "To check, open the real app yourself or call the number on your card.", "Block the sender."]
    : level === "careful" ? ["Don't pay or type anything yet.", "Call the person or company on a number you already had."]
      : level === "code" ? ["Keep this code to yourself, even if a caller says they're from the bank.", "Didn't ask for a code? Someone may be trying to get in. Change that password now."]
        : ["Still not sure? Call them on a number you already had."];
  return { level, findings, official: foreign ? undefined : official, advice };
}
