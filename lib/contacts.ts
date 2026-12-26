// Every number here was looked up on CHECKED_ON. "official" means it was read on the
// organisation's own site; otherwise the page says so and tells people to confirm it.
// Re-check before each release: npm run test covers the format, not the truth.
export const CHECKED_ON = "26 December 2026";

export type Contact = { label: string; number: string; note?: string; official: boolean; source: string };

export const CONTACTS = {
  ntc: [
    { label: "Nepal Telecom, from an NTC number", number: "1498", official: true, source: "https://www.ntc.net.np/about-us/contact" },
    { label: "Nepal Telecom, from any other phone", number: "015901498", official: true, source: "https://www.ntc.net.np/about-us/contact" },
    { label: "Nepal Telecom, from abroad", number: "+97715901498", official: true, source: "https://www.ntc.net.np/about-us/contact" },
  ],
  ncell: [
    { label: "Ncell, from an Ncell number", number: "9005", note: "Choose a language, then 9 for a person.", official: false, source: "https://www.nepalitelecom.com/how-to-block-sim-cards-of-ntc-ncell-and-smartcell" },
  ],
  police: [
    { label: "Nepal Police", number: "100", official: true, source: "https://cyberbureau.nepalpolice.gov.np/" },
    { label: "Cyber Bureau, toll-free", number: "16600141516", official: true, source: "https://cyberbureau.nepalpolice.gov.np/" },
    { label: "Cyber Bureau office", number: "015319044", official: true, source: "https://cyberbureau.nepalpolice.gov.np/" },
  ],
  wallets: [
    { label: "eSewa, from an NTC number", number: "16600102121", official: true, source: "https://blog.esewa.com.np/contact-us" },
    { label: "eSewa, from an Ncell number", number: "18102102121", official: true, source: "https://blog.esewa.com.np/contact-us" },
    { label: "Khalti, toll-free", number: "16600158888", official: false, source: "https://khalti.com/contact/" },
  ],
} satisfies Record<string, Contact[]>;

export const LINKS = {
  ntcReplacement: "https://esim.ntc.net.np/",
  cyberReport: "https://cyberbureau.nepalpolice.gov.np/report-cyber-crime/",
  findAndroid: "https://www.google.com/android/find",
  findApple: "https://www.icloud.com/find",
  googleDevices: "https://myaccount.google.com/device-activity",
};
