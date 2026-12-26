# AEGIS

A message from family asks for money. **Is it really them?**

Ask in AEGIS. The question goes to their own phone, outside the chat. No is one tap and warns the whole family. Yes needs their fingerprint, and counts for that amount and account only.

It also checks messages for scam signs (`/check`, no account needed), and has an SOS button for a stolen phone.

**This is a prototype.** No government office, police unit, bank or mobile operator is connected. The desks for them are simulated.

## Run it

Needs Node 22.14 or later. No database install needed.

```
npm install
npm run dev      # http://localhost:3000
```

The first run writes `.env.local` with random keys, downloads a local MongoDB, starts it and adds fictional people. Data is kept in `.data/`.

**Demo accounts:** `citizen@`, `triage@`, `documents@`, `telecom@`, `bank@` and `police@demo.test`. The password for all of them is `namaste-aegis`, set as `DEMO_PASSWORD`. The sign-in page has a button for each. To start again with clean data, which deletes everything in the local database, run `npm run seed -- --reset`.

To try the main idea, open `/demo`: it has a link for each fictional family member, and Asha's sign-in. The pitch, demo script and likely questions are in [MENTORS.md](MENTORS.md). The guide for users is at `/guide`.

## Test it

```
npm test            # encryption, codes, photo check, watermark
npm run build
npm run test:e2e    # attacks the production build; needs the database: keep "npm run dev" or "npm run db" running
```

## The Android app (parked)

The website does everything the demo needs. This app is an early test build and isn't needed.

It lives in `android/`. It shows the website, and adds what a website can't do: ringing within a second or two when the family asks, answering with a key locked behind the fingerprint, locking the screen when SOS is pressed, and "Check with AEGIS" in the Share menu. It needs Android 10 or later, and asks for one device power only: locking the screen.

Install Android Studio, open the `android` folder, and let it fetch what it needs. Or from a terminal in `android`, with `JAVA_HOME` and `ANDROID_HOME` set:

```
gradlew :app:assembleDebug                                      # uses http://localhost:3000
adb reverse tcp:3000 tcp:3000                                   # lets a phone on a USB cable reach it
gradlew :app:assembleRelease -PaegisUrl=https://your-address    # refuses anything but https; you sign it
```

Then open the app, sign in, and tap **Set up this phone**. Type your password once to finish.

## Deploy it (Vercel and MongoDB Atlas)

1. Create an Atlas cluster and a database user limited to one database. Turn on backups.
2. Import the repository in Vercel. Set `MONGODB_URI`, `DATA_KEY`, `INDEX_KEY` and `DEMO_MODE` from `.env.example`. Use new keys, not your local ones.
3. Pick the Vercel region closest to the database.
4. In Atlas, allow Vercel to connect. Without a fixed outgoing address that means allowing all addresses, so the database password must be long and random.
5. Set `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` for notifications. `npx web-push generate-vapid-keys` makes a pair.
6. Set `SMTP_URL`, `MAIL_FROM` and `APP_URL` so new accounts confirm their email and SOS can email the trusted person.
7. After deploying, open `/api/health`. It should say `{"ok":true}`.
8. Hackathon demo: set `DEMO_MODE=true` and `DEMO_PASSWORD`, then run the seed against that database.
9. Real officials: `npm run create-official -- name@office.example "Full Name" triage`. They must set up two-step sign-in before the desk opens.

On another host, use `npm run build` and `npm start` behind HTTPS. Set `TRUSTED_IP_HEADER` to turn on limits per address.

## How it is protected

- **Encryption:** AES-256-GCM on names, contacts, numbers, notes and photos. Each photo has its own key. Every value is tied to its record, so it can't be moved to another.
- **Sign-in:** scrypt password hashing, hashed session tokens, optional two-step sign-in (required for officials outside demo mode), single-use rescue codes. Nothing is sent by SMS.
- **Permissions:** checked beside every read and write. Each desk sees only its own reports. No desk can browse documents.
- **Requests:** strict content security policy with a new nonce per page, cross-site requests refused, attempt limits stored in the database.
- **Checked messages:** read in the browser by `lib/scam.ts`. They are never sent to the server.
- **Leaked passwords:** five characters of a SHA-1 hash go to Have I Been Pwned. If it can't be reached, joining and resetting still work.
- **Saying yes:** signed by a key in the phone's secure hardware, or by a passkey. The signature covers the question, amount and account, so it can't be reused or changed. A new key counts only after the password. Once there is a key, the password alone can't say yes.
- **Family links:** 256-bit random, looked up by a keyed hash. They show the owner's first name and the answers, nothing else.
- **Notifications:** carry no name or amount. The server sends them only to the browsers' own services.
- **Connected phones:** each has its own token, stored as a keyed hash. It can ask whether to lock, read the open question, and say no.
- **Photos:** decoded and re-encoded on the server, which removes location data and hidden content.
- **Log:** citizens see each time an official opens their report or document.

## Known limits

- The server holds the keys, so whoever runs it could decrypt data. Use a managed key service before handling real documents.
- Without `SMTP_URL`, email addresses aren't confirmed and SOS sends no email. The recovery page offers Call and Text buttons instead.
- The scam check is a list of written rules, tested on example messages we wrote. It misses new tricks and can be wrong.
- A family member who opens the link in a private window, or loses it, needs a new one.
- Sharing a message into AEGIS needs the installed app on Android. It hasn't been tried on a real phone.
- The phone lock was tested on one phone (Redmi Note 10, Android 12) over a cable. It needs internet and a PIN on the phone. Phones that stop background apps, such as Xiaomi's, need AEGIS on their Autostart list.
- A connected phone keeps one request open, and the server looks for news every second. That is fine for a demo. For many users, replace it with push messages. On Vercel it uses function time all day.
- The server believes the app when it says a key needs a fingerprint. Verify Android key attestation before real use.
- A changed `APP_URL` or domain makes old passkeys stop working.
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
