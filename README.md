# AEGIS

Three jobs, for people in Nepal:

1. **Before you pay:** paste a message or link and see at once why it's a scam (`/check`, no account needed).
2. **When "family" asks for money:** your trusted person asks through AEGIS whether it's really you.
3. **When your phone is stolen:** one SOS button locks the thief out and tells the right people.

**This is a prototype.** No government office, police unit, bank or mobile operator is connected.

## Why use it, if offices check people in person?

AEGIS doesn't replace the counter.

| When | What it does |
|---|---|
| Before the visit | A theft at night can't wait for an office to open. One SOS press, by you or your trusted person, signs out other devices, ends shared links and sends the requests you agreed to. The checklist shows who to call. |
| At the counter | The official compares three things: the person, the original, and the saved photo. They can open the photo only with the citizen's one-time code, for 10 minutes. |
| After the visit | That exact photo is marked as seen. Shared copies carry the recipient and purpose across the picture, and links can be ended. |

## Run it

Needs Node 22.14 or later. No database install needed.

```
npm install
npm run dev      # http://localhost:3000
```

The first run writes `.env.local` with random keys, downloads a local MongoDB, starts it and adds fictional people. Data is kept in `.data/`.

**Demo accounts:** `citizen@`, `triage@`, `documents@`, `telecom@`, `bank@` and `police@demo.test`. The password for all of them is `namaste-aegis`, set as `DEMO_PASSWORD`. The sign-in page has a button for each. To start again with clean data, which deletes everything in the local database, run `npm run seed -- --reset`.

The demo script, every feature and likely questions are in [MENTORS.md](MENTORS.md). The guide for users is at `/guide`.

## Test it

```
npm test            # encryption, codes, photo check, watermark
npm run build
npm run test:e2e    # attacks the production build; needs the database: keep "npm run dev" or "npm run db" running
```

## Deploy it (Vercel and MongoDB Atlas)

1. Create an Atlas cluster and a database user limited to one database. Turn on backups.
2. Import the repository in Vercel. Set `MONGODB_URI`, `DATA_KEY`, `INDEX_KEY` and `DEMO_MODE` from `.env.example`. Use new keys, not your local ones.
3. Pick the Vercel region closest to the database.
4. In Atlas, allow Vercel to connect. Without a fixed outgoing address that means allowing all addresses, so the database password must be long and random.
5. Set `SMTP_URL`, `MAIL_FROM` and `APP_URL` so new accounts confirm their email and SOS can email the trusted person.
6. After deploying, open `/api/health`. It should say `{"ok":true}`.
7. Hackathon demo: set `DEMO_MODE=true` and `DEMO_PASSWORD`, then run the seed against that database.
8. Real officials: `npm run create-official -- name@office.example "Full Name" triage`. They must set up two-step sign-in before the desk opens.

On another host, use `npm run build` and `npm start` behind HTTPS. Set `TRUSTED_IP_HEADER` to turn on limits per address.

## How it is protected

- **Encryption:** AES-256-GCM on names, contacts, numbers, notes and photos. Each photo has its own key. Every value is tied to its record, so it can't be moved to another.
- **Sign-in:** scrypt password hashing, hashed session tokens, optional two-step sign-in (required for officials outside demo mode), single-use rescue codes. Nothing is sent by SMS.
- **Permissions:** checked beside every read and write. Each desk sees only its own reports. No desk can browse documents.
- **Requests:** strict content security policy with a new nonce per page, cross-site requests refused, attempt limits stored in the database.
- **Checked messages:** read in the browser by `lib/scam.ts`. They are never sent to the server.
- **Leaked passwords:** five characters of a SHA-1 hash go to Have I Been Pwned. If it can't be reached, joining and resetting still work.
- **Photos:** decoded and re-encoded on the server, which removes location data and hidden content.
- **Log:** citizens see each time an official opens their report or document.

## Known limits

- The server holds the keys, so whoever runs it could decrypt data. Use a managed key service before handling real documents.
- Without `SMTP_URL`, email addresses aren't confirmed and SOS sends no email. The recovery page offers Call and Text buttons instead.
- The scam check is a list of written rules, tested on example messages we wrote. It misses new tricks and can be wrong.
- Sharing a message into AEGIS needs the installed app on Android. It hasn't been tried on a real phone.
- The blur check was tuned on generated samples, not real document photos. Try it on real ones and adjust `SHARPNESS_FLOOR` in `lib/photo-check.ts`.
- The Nepali text needs review by a native speaker.
- Before real use: an independent security test, legal review under Nepal's Individual Privacy Act, 2075, and signed agreements with each institution.

## Phone numbers

They live in `lib/contacts.ts` with a source and a date. Ncell's 9005 and Khalti's number could not be confirmed on the companies' own pages, and the site says so. Check all of them before each release.

## What each SIM operator would need to agree to

- A named team that receives block requests, and how fast it answers.
- How it proves the caller owns the number. AEGIS passes on a request and does not decide ownership.
- A reference number returned for each block, which the citizen sees.

The stack is Next.js 16, React 19, Tailwind CSS 4, MongoDB with Mongoose, and three.js. The brief suggested Express, but Next.js already runs the server code, so a second server would add another thing to secure and deploy.
