export type Department = "triage" | "documents" | "telecom" | "bank" | "police";

// Desks are named by function. No real institution takes part in this prototype.
export const DEPARTMENTS: Record<Department, string> = {
  triage: "Incident coordination desk",
  documents: "Document issuing office",
  telecom: "Mobile operator desk",
  bank: "Bank and wallet desk",
  police: "Cyber crime desk",
};

export const DOC_KINDS: Record<string, { en: string; ne: string }> = {
  citizenship: { en: "Citizenship certificate", ne: "नागरिकता" },
  passport: { en: "Passport", ne: "राहदानी" },
  licence: { en: "Driving licence", ne: "सवारी चालक अनुमतिपत्र" },
  national_id: { en: "National ID card", ne: "राष्ट्रिय परिचयपत्र" },
  academic: { en: "Academic certificate", ne: "शैक्षिक प्रमाणपत्र" },
  birth: { en: "Birth certificate", ne: "जन्मदर्ता" },
  marriage: { en: "Marriage certificate", ne: "विवाह दर्ता" },
  land: { en: "Land ownership certificate", ne: "जग्गाधनी पुर्जा" },
  other: { en: "Other document", ne: "अन्य कागजात" },
};

export const CATEGORIES: Record<string, string> = {
  stolen_phone: "Stolen phone and SIM",
  identity_theft: "Someone is using my identity",
  exposed_document: "My document was leaked",
  account_access: "Someone got into my account",
  impersonation: "Someone is pretending to be me",
  fraud: "Money was taken",
};

export const STATUS: Record<string, string> = {
  private: "Only you can see this",
  submitted: "Waiting for a desk",
  in_review: "Being looked at",
  action_taken: "Action taken",
  closed: "Closed",
};

export const ACCOUNT_KINDS: Record<string, string> = {
  email: "Email", bank: "Bank", wallet: "Digital wallet", government: "Government service", social: "Social media", other: "Other",
};

export const OPERATORS: Record<string, string> = { ntc: "Nepal Telecom (NTC)", ncell: "Ncell", other: "Another operator" };

export const PROBLEMS: Record<string, string> = {
  blurred: "The writing is blurred. Rest your elbows on the table, tap the document on screen to focus, then take it again.",
  glare: "Light is reflecting off the surface. Tilt the document away from the lamp or window, and turn the flash off.",
  dark: "The photo is too dark to read. Move closer to a window or a light.",
  small: "The photo is too small to read. Move closer until the document fills the frame.",
  empty: "No writing was found. Check that the document is in the frame.",
};

const dateTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kathmandu" });
export const when = (d: Date | string | null | undefined) => (d ? dateTime.format(new Date(d)) : "");
