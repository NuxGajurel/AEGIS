# Explaining AEGIS to the mentors

## The one-sentence pitch

> Most online crime in Nepal happens to people, not computers: a fake link, a hacked friend, a stolen phone. AEGIS shows you the trick before you pay, lets family check it's really you, and locks a thief out with one button.

## The problem, with sources

| What we found | Source |
|---|---|
| 20,526 cybercrime complaints in Nepal in fiscal year 2082/83 (mid-July 2025 to mid-July 2026). 161 cases filed, 155 people arrested. | [The Mainstream, Aug 2026](https://themainstream.co.in/nepal-records-over-20000-cybercrime/) |
| Online fraud complaints rose from 4,154 (2080/81) to 7,740 (2081/82), then 7,799 in 11 months of 2082/83. | [Ratopati, July 2026](https://english.ratopati.com/story/69286/the-scope-of-online-fraud-is-increasing-16-ways-people-are-being-cheated) |
| 115 people lost over Rs 2.29 crore to free-football links. | Same article |
| Hacked accounts are used to ask friends and family for money. | [TechPana](https://techpana.com/en/scammer-target-apf-ex-chief-santakumar-basnet-whatsapp-hacked/), [Hamro Patro](https://www.hamropatro.com/en/news/detail/1261211517361581-teen-arrested-for-hacking-facebook-accounts-to-defraud-victims-friends) |
| Worldwide: people are involved in about 62% of breaches. | [Verizon 2026 report](https://www.verizon.com/about/news/breach-industry-wide-dbir-finds) |
| United States: over 1 million complaints and about $20.9 billion lost in 2025. Phishing was the most common complaint. | [SecurityWeek on the FBI report](https://securityweek.com/fbi-cybercrime-losses-neared-21-billion-in-2025) |
| Worldwide: 23% of adults surveyed lost money to scams in a year. | [Global Anti-Scam Alliance 2025](https://gasa.org/knowledge-base/blog/global-scams-on-the-rise-over-half-of-adults-worldwide-report-scam-encounters) |

These are press reports of police figures. Read the originals before quoting them on a slide. Fraud complaints and all cybercrime complaints are different counts, so don't add them up.

## Why not just go to an office?

An office can check **who you are**. It can't help when a fake message arrives at ten at night, or a "brother" abroad needs money in five minutes. Those are the problems AEGIS answers by itself:

| Problem | What AEGIS does by itself | Needs a partner? |
|---|---|---|
| Fake links, prizes, jobs, parcels, loans, OTP requests | Reads the message on your device and says why it's fake | No |
| A hacked account asks family for money | Asks the real person. "Yes" needs their password | No |
| Leaked and reused passwords | Refuses them when you join or reset, and checks any other for you | No. Uses the free Have I Been Pwned list |
| Stolen phone | One hold signs the thief out, ends shared copies and alerts your person | No |
| Reporting takes effort | Writes the police complaint and gives steps for that crime | No. You still hand it in |
| Blocking the SIM, freezing the bank | Sends the request to a desk | **Yes. Simulated today** |
| Proving an original document | An official compares it in person | **Yes. We don't replace the visit** |

It can't stop attacks on banks' or government servers. That is their work, not a citizen app's.

## The five-minute demo

Use two browsers, such as Chrome and Edge, because two tabs share one sign-in. Reset the fictional data first with `npm run seed -- --reset`. This deletes everything in your local database.

| Time | Do this | Say this |
|---|---|---|
| Before you start | Open `/check`. Tap **Fake bank**, then **Parcel**. | "It answers as you paste, in Nepali too. The message never leaves the phone." |
| 0:00 | Front page. Point at the lock screen, then hold **SOS**. | "A thief reads your bank codes without unlocking anything. This is what one press changes. The last two are requests, and we say so." |
| 0:40 | Browser A: sign in as **Citizen**. Point at the empty dashed place. | "An empty place is something you'd be asked for and don't have. You fill it before the theft, not after." |
| 1:10 | Tap **Trusted person**. Copy the link. | "Your phone is gone, so someone else needs the button. Sita has no account, only this link." |
| 1:30 | Browser B: open the link. Hold **SOS**. | "One press. Nobody typed a form." |
| 2:00 | Browser A: refresh. It asks you to sign in. | "Asha's stolen phone is signed out too. That is the thief losing access." |
| 2:20 | Sign in again and open the recovery. | "The report, SIM request and bank request went out by themselves." |
| 2:50 | Browser B: sign in as **Coordination desk**. Open the report, press **Accept**. | "Browser A updates within about eight seconds. Asha knows a person has it." |
| 3:20 | Browser B: sign in as **Mobile operator**. | "They see a number to block, and no name. Each desk gets only its part." |
| 4:00 | Browser A: **Documents**, **Add**, use a blurry photo, then a clear one. | "A blurred copy is useless at a counter. We say so before the trip." |
| 4:40 | Close on the limits below. | "Here's what is real, and what needs a partner." |

## Every feature, and why it exists

| Feature | The problem | What it does | How it works |
|---|---|---|---|
| **Scam check** (`/check`) | Most people are tricked, not hacked. | Paste or share a message. It names each trick and what to do. No account needed. | About 25 written rules plus a list of real sites. It runs in the browser, with no AI. "No known signs" never means "safe". |
| **Is it really them?** | Hacked accounts ask family for money. | The trusted person presses **Ask**. The owner answers inside AEGIS. | "Yes" needs the password, so a thief holding the unlocked phone can't vouch for themselves. Answers expire after a day. |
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

## What happens after SOS

1. **AEGIS, at once:** other devices signed out, shared links ended, unused counter codes deleted.
2. **Trusted person:** warns the family, calls the operator, and lends you a phone.
3. **Coordination desk:** accepts, calls to confirm it's real, and follows it. It can pass the report to the cyber crime desk.
4. **Operator desk and bank desk:** check the owner and block in *their own* systems, then record a reference. Your step ticks itself.
5. **You:** do what only you can, such as locking the phone through Google or Apple.
6. **It's over:** you close the report. A false alarm ends the same way.

## What we built it with

| Tool | What it does here | Why this one |
|---|---|---|
| Next.js 16, React 19, TypeScript | Pages and server in one app | One thing to secure and deploy. We don't need a separate Express server. |
| MongoDB with Mongoose | The database | A report holds its own steps and history, which fits a document. Old sessions expire by themselves. |
| Tailwind CSS 4 | Styling | Small and consistent |
| three.js | The 3D models, drawn in code | No downloaded models. It loads only near the screen, and never on the emergency page. |
| sharp | Reads, cleans and watermarks photos | Re-encoding removes GPS location |
| zod | Checks every form on the server | Never trust the browser |
| nodemailer | Email codes and SOS emails | Works with any mail provider |
| qrcode | Setup code for two-step sign-in | |
| Node's built-in crypto | Encryption and password hashing | No home-made cryptography |
| Anek Devanagari, Mukta | Fonts with proper Nepali | |

**Sign-in is our own code, and it's real:** passwords are hashed with scrypt, sessions are random tokens stored only as hashes, and officials need an authenticator app outside demo mode. With a mail server connected, new accounts must confirm their email.

## Questions they will ask

**Offices check people in person. Why use this?**
We agree with the offices. AEGIS covers the hours before they open, stops a wasted trip with an unreadable photo, and keeps proof that the original was seen.

**Can you really block a SIM?**
No, and the app says so. Only NTC or Ncell can. We send the request to a desk that is simulated today, and show the number to call. The agreement we'd need is in the README.

**What if the thief presses SOS or gets the link?**
SOS only locks things and sends a report. It shows no documents, codes or account names. The thief would be signing themselves out.

**What about false alarms?**
You have to hold the button. The coordination desk confirms by voice, the link can start SOS three times a day at most, and you can cancel the link.

**Can the government read my documents?**
No desk can browse documents. An official needs your code, gets 10 minutes, and you see it in your history.

**Can you read them?**
Whoever runs the server technically could, because it holds the keys. That's what lets you back in from a borrowed phone. Before real use we'd move the keys to a managed key service.

**Does the photo check detect fakes?**
No. It checks whether a photo can be read. Only a person holding the original can say it's genuine.

**How do you know it's secure?**
20 tests attack the finished app: reading other people's data, reusing codes, guessing, and cross-site requests. That's evidence, not proof. An independent test comes before real documents.

## Say this before they find it

- No office, bank, police unit or operator is connected.
- Ncell's 9005 and Khalti's number aren't confirmed on their own websites.
- The photo check was tuned on generated samples.
- The scam check will miss new tricks and can be wrong. It was tested on 40 or so example messages we wrote, not on real reports.
- The question "is it really them?" reaches the owner by email only when a mail server is connected. Otherwise they see it when they open AEGIS.
- Sharing a message straight into AEGIS works on Android with the app installed. We tested the hand-over in Edge on Windows, not on a phone. iPhones need copy and paste.
- The Nepali text needs a native speaker's review.
