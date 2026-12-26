# Pitching AEGIS

## One sentence

> Your brother messages: "Emergency, send Rs 50,000." It's his real account. **Is it really him?** AEGIS asks him outside the chat, and only he can say yes, with the fingerprint, face or PIN of his own phone.

## The 60-second demo

You need two phones and the site online (see the README). Nothing to install.

- **Phone A, the family:** scan Sita's code on `/demo`.
- **Phone B, Asha:** scan Asha's code, sign in, tap **Set up my fingerprint**. Do this before you go on stage, and **keep the page open**: the question appears by itself.
- **Laptop:** Aama's page from `/demo`, on the big screen, so everyone sees it turn red.

| Time | Do this | Say this |
|---|---|---|
| 0:00 | Hand phone A to a judge. Show the scam message on a slide or another phone. | "This is your sister Asha. She works in Qatar. It's her real account. **Would you send it?**" Wait for the answer. |
| 0:15 | The judge types 50,000 and taps **Ask Asha**. | "You don't ask in the chat. The thief is in the chat." |
| 0:20 | The question appears on phone B. Show it. | "AEGIS asks Asha herself, wherever she is." |
| 0:30 | Tap **No, it wasn't me**. The judge's phone and the big screen turn red. | "It isn't Asha. And her mother's page turned red too, in Nepali, before the thief wrote to her." |
| 0:45 | Ask again. This time press **Yes** with the fingerprint. | "Yes needs her finger. A stolen password can't say it. And it's yes to this amount and this account only." |

Practise it five times. **Backup:** the front page plays the same story in 3D with no phones and no accounts.

## The problem

- Nepal Police warn about hacked WhatsApp accounts asking relatives for urgent money ([TechPana](https://techpana.com/en/nepal-police-warns-public-amid-rise-in-whatsapp-hacking-and-online-fraud-cases/)). Reports link it to Nepalis working in West Asia ([OnlineKhabar](https://english.onlinekhabar.com/cyber-fraud-surges-targeting-nepalis.html)).
- Families abroad sent home Rs 2.36 trillion in fiscal year 2025/26 ([OnlineKhabar](https://english.onlinekhabar.com/remittances-nepal-2026.html)). That is the flow a thief wants to get into.
- Online fraud complaints rose from 4,154 (2080/81) to 7,740 (2081/82), then 7,799 in 11 months of 2082/83 ([Ratopati](https://english.ratopati.com/story/69286/the-scope-of-online-fraud-is-increasing-16-ways-people-are-being-cheated)).

Open each link before you put a number on a slide. We found **no confirmed Nepali case** of money lost to a copied family voice, so pitch hacked accounts. Mention voices only as what comes next.

## How it works

1. Asha adds her family. Each person gets a private link, in Nepali or English. They need no app and no account.
2. A message asks for money. Sita opens her link, types the amount and account, and taps **Ask**.
3. The question goes to Asha through AEGIS, not through the chat.
4. **No** is one tap. Every family phone shows the warning.
5. **Yes** is a signature. Asha's phone holds a secret key that opens only with her fingerprint, face or PIN. It signs this question, amount and account. The server checks the signature.
6. **No answer** means "Don't send yet".

## Why it's different

| Instead of | The gap | AEGIS |
|---|---|---|
| Calling | They're asleep or at work, the "new number" is the thief's, a voice can be copied | The question waits on their own phone. We still say: call too |
| A family code word | Whoever reads your old chats can read it | Nothing to read or steal |
| Google's Key Verifier | Checks a contact's encryption keys, not whether they asked for money | Confirms this payment |
| A scam detector | The message comes from a real account and looks normal | Doesn't judge the message. Asks the person |
| An office or the police | Closed at night, and slower than the thief | Answers before the money moves |

We searched and found no app that does this. We may have missed one, so say "we didn't find one", never "nobody does this".

## Questions they will ask

**What if the thief knows Asha's password?**
Once her fingerprint is set up, the password can't say yes. Adding another device needs the password, alerts Asha if she allowed notifications, and for a day the family sees "They added that phone today. Call."

**What if the thief has her phone too?**
They need her fingerprint, face or phone PIN. If they know the PIN, they could say yes. That is why she or her trusted person presses SOS: after that nobody can say yes, and the family sees "Asha's phone was stolen".

**What if someone forces her to say yes?**
We can't stop that. For a large amount, call as well.

**What if she says yes and the thief changes the account number?**
The yes names the account Sita typed. A different account is a new question.

**Why would she set it up?**
She does it for her mother, not for herself. Once, on the website, with nothing to install.

**How would it grow?**
Every person who joins sends a link to the people who would pay for them. The family sees it work, and wants it the other way round too.

**Who pays?**
Free for families. Remittance companies and wallets could show the same question before a transfer. That's an idea: no company has agreed to anything.

**Can you read the messages?**
There are none. We store a question, an amount and an account number for 30 days. The account number is encrypted; the amount is not.

**Is it secure?**
32 tests attack the finished app: forged fingerprints, replayed answers, changed amounts, stolen passwords, other people's links. That's evidence, not proof.

## Say this before they find it

- It can't get money back, and it doesn't stop a transfer. It gives a true answer before one.
- The person being asked about must set it up **before** the thief arrives.
- It's a website. The question reaches Asha at once if the page is open or she allowed notifications. Otherwise it waits until she opens it, or an email tells her if a mail server is connected.
- On an iPhone, notifications need the site added to the home screen first.
- Passkeys can sync through her Google or Apple account. A thief who takes over that whole account, and gets past its own checks, could have the key.
- An Android app that rings and locks the phone exists as an early test build. It isn't part of this pitch.
- Warnings pop up on family phones only if they allowed them. Otherwise they see it when they open the link.
- The Nepali text needs a native speaker's review.
- The police, bank and operator desks in the code are simulated. They aren't part of this pitch.

## The rest of the app

Mention these only if asked. They support the main idea.

| Feature | The problem | What it does | How it works |
|---|---|---|---|
| **Scam check** (`/check`) | Most people are tricked, not hacked. | Paste or share a message. It names each trick and what to do. No account needed. | About 25 written rules plus a list of real sites. It runs in the browser, with no AI. "No known signs" never means "safe". |
| **Leaked-password check** | One leak opens many accounts. | Refuses leaked passwords when you join or reset. | Only 5 characters of a SHA-1 hash are sent. If the service is down, you can still continue. |
| **Written complaint** | Victims don't know what to write. | Your report becomes a complaint with blanks for the payment details. | Uses only what you typed. Nothing is sent for you. |
| **SOS button** | Victims face many separate calls and forms. | One hold signs out devices, ends shared links, reports, and asks for the SIM and bank blocks. | One server function, `raiseSos`. A lock in the database means two presses make one report. |
| **Trusted person** | You can't press a button on a phone you don't have. | A private link that presses SOS for you, then becomes their to-do list. | A 256-bit random link, looked up by its keyed hash. It can be cancelled. |
| **Permission in advance** | Automatic must not mean without consent. | You agree once to what SOS may send. Without that, SOS only locks AEGIS. | A dated consent on the account, checked at each press. |
| **Live tracker** | "Did anyone get it?" | Shows what's done, waiting, or needs you. After 10 minutes without an answer it tells you not to wait. | The page asks the server for changes every 8 seconds. |
| **Desks** | Officials shouldn't see everything. | Received, Accepted, Acted, Closed, with one next action each. | Every query is limited to that desk's reports. |
| **Readiness home** | People learn what they need too late. | Everything you need is laid out in 3D. An empty dashed place is missing. Tap to add. | three.js scene fed by real account data. |
| **Photo check** | Blurred copies get rejected. | The camera frame turns green when the writing can be read. | Measures sharpness in 24 tiles, plus glare and darkness. No AI. The server checks again. |
| **Counter code** | Nepal verifies in person. | The official compares person, original and photo, then stamps that photo. | A code valid for 10 minutes that works once. The stamp is tied to that exact image. |
| **Safe sharing** | ID photos get forwarded forever. | A link that ends, with the recipient's name across the picture. | Watermarked on the server on each opening. |
| **Rescue codes** | SMS codes go to the thief. | Paper codes that get you in. | Eight single-use codes, stored as keyed hashes. |
| **Borrowed device** | You'll use someone else's phone. | Signs out after an hour. | A short session. |
| **Access history** | Trust needs proof. | You see each time an official opens your report or document. | Written on every opening. |
| **Alerts** | Scams spread quickly. | The coordination and cyber crime desks publish warnings. | Shown on every citizen's home page. |
| **3D guide** (`/guide`) | Instructions get skipped. | You try each part instead of reading a manual. | The same scenes the app uses. |

## What we built it with

| Tool | What it does here | Why this one |
|---|---|---|
| Next.js 16, React 19, TypeScript | Pages and server in one app | One thing to secure and deploy. We don't need a separate Express server. |
| MongoDB with Mongoose | The database | A report holds its own steps and history, which fits a document. Old sessions expire by themselves. |
| Tailwind CSS 4 | Styling | Small and consistent |
| three.js | The 3D models, drawn in code | No downloaded models. It loads only near the screen, and never on the emergency page. |
| sharp | Reads, cleans and watermarks photos | Re-encoding removes GPS location |
| WebAuthn (SimpleWebAuthn) | Fingerprint, face or PIN answers in any browser, iPhone too | The open standard behind passkeys |
| web-push | Warnings on family phones | A web standard, with no tracking service of ours |
| zod | Checks every form on the server | Never trust the browser |
| nodemailer | Email codes and SOS emails | Works with any mail provider |
| qrcode | Setup code for two-step sign-in | |
| Node's built-in crypto | Encryption and password hashing | No home-made cryptography |
| Anek Devanagari, Mukta | Fonts with proper Nepali | |


**Sign-in is our own code:** passwords are hashed with scrypt, and sessions are random tokens stored only as hashes. With a mail server connected, new accounts must confirm their email.
