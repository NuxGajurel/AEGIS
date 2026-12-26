import { CONTACTS, LINKS, type Contact } from "./contacts";

export type Step = {
  key: string; en: string; ne: string; why: string; how: string[];
  contacts?: Contact[]; links?: { label: string; href: string }[];
  /** What to write down when it is done. */
  note?: string;
};

// Ordered by how fast a thief can do damage: the SIM receives codes that open everything else.
export const PHONE_STEPS: Step[] = [
  {
    key: "sim", en: "Block the SIM", ne: "सिम ब्लक गर्नुहोस्",
    why: "Codes for your bank, wallet and email arrive on this SIM. Block it first.",
    how: [
      "Call your operator from the phone you are using now and ask them to block the SIM.",
      "NTC may ask for the security code printed on the paper that came with the SIM.",
      "Ncell may ask for the ID number used to register the SIM, plus your name, address and date of birth.",
      "Don't have these? Go to the operator's counter with the ID the SIM is registered under.",
    ],
    contacts: [...CONTACTS.ntc, ...CONTACTS.ncell], note: "Complaint number, or who you spoke to",
  },
  {
    key: "money", en: "Freeze bank and wallets", ne: "बैंक र वालेट रोक्नुहोस्",
    why: "With your SIM, a thief can reset a wallet PIN.",
    how: ["Call your bank and ask to stop mobile banking and cards. The number is on your card, cheque book or the bank's website.", "Call each wallet and ask them to suspend the account."],
    contacts: CONTACTS.wallets, note: "Reference number from the bank or wallet",
  },
  {
    key: "device", en: "Lock the phone from here", ne: "फोन टाढैबाट लक गर्नुहोस्",
    why: "Google and Apple can lock or erase the phone when it is next online.",
    how: ["Sign in with the account used on the stolen phone.", "Choose to secure or mark the phone as lost. Erase it if you don't expect to get it back.", "Sign out of this borrowed device afterwards."],
    links: [{ label: "Find an Android phone", href: LINKS.findAndroid }, { label: "Find an iPhone", href: LINKS.findApple }],
  },
  {
    key: "email", en: "Secure your main email", ne: "इमेल सुरक्षित गर्नुहोस्",
    why: "Whoever holds your email can reset your other passwords.",
    how: ["Change the password.", "Sign out of every other device.", "Remove the stolen number as a recovery option until the SIM is replaced."],
    links: [{ label: "See devices on your Google account", href: LINKS.googleDevices }],
  },
  {
    key: "social", en: "Sign out of social and chat apps", ne: "सामाजिक सञ्जालबाट साइन आउट गर्नुहोस्",
    why: "Thieves message your family asking for money.",
    how: ["Tell close family the number is stolen and not to send money.", "In each app, open security settings and sign out of the stolen phone."],
  },
  {
    key: "police", en: "Report it to the police", ne: "प्रहरीमा उजुरी दिनुहोस्",
    why: "A police report gives you dated proof if someone misuses your identity later.",
    how: ["Go to the nearest police office with your ID, and the phone's IMEI number and purchase bill if you have them.", "If someone is already using your identity or accounts, report it to the Cyber Bureau too."],
    contacts: CONTACTS.police, links: [{ label: "Cyber Bureau report page", href: LINKS.cyberReport }], note: "Police report number",
  },
  {
    key: "replace", en: "Get your number back", ne: "नयाँ सिम लिनुहोस्",
    why: "You need the same number to receive codes and recover accounts.",
    how: [
      "NTC: apply online for a lost SIM, then collect it at a counter with your ID. Press reports from July 2026 give the fee as Rs 50.",
      "NTC lets someone else collect it if you name them on the form and they bring their own ID.",
      "Ncell: go to an Ncell centre with the ID the SIM is registered under.",
    ],
    links: [{ label: "NTC lost SIM application", href: LINKS.ntcReplacement }], note: "Date you got the new SIM",
  },
];

export const LEAK_STEPS: Step[] = [
  {
    key: "stop", en: "Stop the copy spreading", ne: "फैलिन रोक्नुहोस्",
    why: "The fewer copies there are, the less chance of misuse.",
    how: ["Ask whoever posted or received it to delete it.", "Report the post inside the app where you saw it.", "Save a screenshot with the date before it is removed."],
  },
  {
    key: "issuer", en: "Tell the office that issued it", ne: "जारी गर्ने कार्यालयलाई जानकारी दिनुहोस्",
    why: "Only the issuing office can cancel, replace or flag an official document.",
    how: ["Citizenship: District Administration Office. Since the 2083 rule change, press reports say any district's office can issue a copy.", "Passport: Department of Passports.", "Driving licence: Department of Transport Management.", "Bring the original and this report."],
    note: "Office and date visited",
  },
  {
    key: "watch", en: "Watch for loans, SIMs and accounts in your name", ne: "आफ्नो नाममा कारोबार भए नभएको हेर्नुहोस्",
    why: "Copies of ID are used to open accounts and register SIMs.",
    how: ["Ask your bank whether any new account or loan was requested.", "Ask NTC and Ncell which SIMs are registered under your ID."],
    contacts: [...CONTACTS.ntc, ...CONTACTS.ncell],
  },
  {
    key: "police", en: "Report misuse to the Cyber Bureau", ne: "साइबर ब्युरोमा उजुरी दिनुहोस्",
    why: "A dated report protects you if the document is used for a crime.",
    how: ["Report online or at the nearest police office.", "Attach your screenshots."],
    contacts: CONTACTS.police, links: [{ label: "Cyber Bureau report page", href: LINKS.cyberReport }], note: "Report number",
  },
];

export const FRAUD_STEPS: Step[] = [
  {
    key: "money", en: "Call your bank or wallet now", ne: "बैंक वा वालेटलाई तुरुन्त फोन गर्नुहोस्",
    why: "Money can sometimes be held if they hear quickly. Every minute counts.",
    how: ["Say you were cheated. Ask them to hold the payment and freeze your account.", "Give the transaction ID, amount, time and the receiver's number.", "The bank's number is on your card, cheque book or its website. Don't use one from the message."],
    contacts: CONTACTS.wallets, note: "Reference number from the bank or wallet",
  },
  {
    key: "app", en: "Remove any app they made you install", ne: "उनीहरूले राख्न लगाएको एप हटाउनुहोस्",
    why: "It may still be reading your SMS codes.",
    how: ["Turn off mobile data and Wi-Fi on that phone first.", "Uninstall the app. If it won't go, back up your photos and reset the phone.", "Didn't install anything? Mark this done."],
  },
  {
    key: "passwords", en: "Change your PINs and passwords", ne: "पिन र पासवर्ड फेर्नुहोस्",
    why: "Anything you typed on a fake page is now theirs.",
    how: ["Use a different phone or computer if you installed an app.", "Start with your wallet PIN, then mobile banking, then email."],
    links: [{ label: "See devices on your Google account", href: LINKS.googleDevices }],
  },
  {
    key: "proof", en: "Keep the proof", ne: "प्रमाण सुरक्षित राख्नुहोस्",
    why: "Police need it, and the other side will delete theirs.",
    how: ["Take screenshots of the chat, the profile, the number and the payment.", "Don't delete the conversation.", "Ignore anyone who offers to get your money back for a fee. That's a second scam."],
  },
  {
    key: "police", en: "Report it to the police", ne: "प्रहरीमा उजुरी दिनुहोस्",
    why: "Police said in July 2026 that they had recovered Rs 17 crore from online fraud that fiscal year.",
    how: ["Use the complaint AEGIS has written for you, below these steps.", "Any district police office takes these complaints. You can also report to the Cyber Bureau."],
    contacts: CONTACTS.police, links: [{ label: "Cyber Bureau report page", href: LINKS.cyberReport }], note: "Police report number",
  },
];

export const ACCOUNT_STEPS: Step[] = [
  {
    key: "warn", en: "Warn your family and friends", ne: "परिवार र साथीलाई सचेत गराउनुहोस्",
    why: "The next message from your account will ask them for money.",
    how: ["Phone the people most likely to send money.", "Ask a friend to post that the account isn't you right now."],
  },
  {
    key: "email", en: "Secure your main email", ne: "इमेल सुरक्षित गर्नुहोस्",
    why: "Whoever holds your email can reset your other passwords.",
    how: ["Change the password.", "Sign out of every other device."],
    links: [{ label: "See devices on your Google account", href: LINKS.googleDevices }],
  },
  {
    key: "social", en: "Take the account back", ne: "खाता फिर्ता लिनुहोस्",
    why: "Apps let you prove who you are and remove the intruder.",
    how: ["In the app, choose the option for a hacked or forgotten account.", "WhatsApp: register your number again on your own phone. That signs the other one out.", "Is it a copy of you, not your own account? Ask friends to report the fake profile inside the app.", "Then turn on two-step sign-in and sign out of every other device."],
  },
  {
    key: "police", en: "Report it to the Cyber Bureau", ne: "साइबर ब्युरोमा उजुरी दिनुहोस्",
    why: "A dated report protects you if someone is cheated in your name.",
    how: ["Use the complaint AEGIS has written for you, below these steps.", "Attach screenshots of the messages or profile."],
    contacts: CONTACTS.police, links: [{ label: "Cyber Bureau report page", href: LINKS.cyberReport }], note: "Report number",
  },
];

/** A report keeps the steps it started with, even if its list has changed since. */
export function stepsFor(category: string, saved?: string[]) {
  const steps = category === "stolen_phone" ? PHONE_STEPS : category === "fraud" ? FRAUD_STEPS : category === "account_access" || category === "impersonation" ? ACCOUNT_STEPS : LEAK_STEPS;
  return saved && !steps.every((s) => saved.includes(s.key)) ? LEAK_STEPS : steps;
}
