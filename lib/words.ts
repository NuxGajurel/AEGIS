// What the family reads. Kept short, because it is read in a hurry.
export type Lang = "en" | "ne";
const en = {
  title: (n: string) => `Did ${n} ask you for money?`,
  intro: (n: string) => `Accounts get hacked. Ask ${n} here before you send anything.`,
  amount: "How much?", to: "Send to which number or account?", skip: "Leave empty if you don't know",
  ask: (n: string) => `Ask ${n}`, again: "Ask about another message", busy: "Asking…",
  wait: "Don't send yet.", waitText: (n: string) => `We asked ${n}. The answer appears here by itself.`, waitCall: (n: string) => `No answer? Call ${n} on the number you've always used. Don't use a new one.`,
  no: (n: string) => `It isn't ${n}.`, noText: "Don't send money. Don't reply to that message.", noAll: "Your whole family has been warned.",
  warn: (n: string) => `Someone is using ${n}'s name to ask for money.`,
  yes: (n: string) => `Yes, it's ${n}.`, yesText: (what: string) => `Confirmed for ${what}.`, any: "this request", yesOnly: "Only for this payment. A different amount or account is a new question.",
  how: { fingerprint: "with a fingerprint on their own phone", passkey: "with the fingerprint, face or PIN of their own device", pin: "with the PIN of their own phone", password: "with a password only. Call and hear their voice before you send" },
  fresh: "They added that phone today. Call and hear their voice before you send.",
  stolen: (n: string) => `${n}'s phone was stolen.`, stolenText: "Any message from that number could be the thief. Don't send money.",
  bell: "Warn me at once", bellOn: "You'll be warned on this phone.", bellNo: "This browser can't show warnings. Keep this page open.",
  dead: "This link no longer works", deadText: "Ask the person who sent it to you for a new one.",
  keep: "Keep this page. Add it to your home screen so you can find it.", check: "Check the message for scam signs",
  pushNo: "Don't send money", pushYes: "There's an answer", pushOpen: "Open AEGIS to see.", other: "नेपाली",
  stop: "Too many questions today. Call them instead.", gone: "This link no longer works.",
};
const ne: typeof en = {
  title: (n) => `${n}ले साँच्चै पैसा मागेको हो?`,
  intro: (n) => `खाता ह्याक हुन सक्छ। पैसा पठाउनुअघि ${n}लाई यहीँबाट सोध्नुहोस्।`,
  amount: "कति रकम?", to: "कुन नम्बर वा खातामा?", skip: "थाहा छैन भने खाली छोड्नुहोस्",
  ask: (n) => `${n}लाई सोध्नुहोस्`, again: "अर्को म्यासेजबारे सोध्नुहोस्", busy: "सोध्दै…",
  wait: "अहिले पैसा नपठाउनुहोस्।", waitText: (n) => `हामीले ${n}लाई सोध्यौं। जवाफ यहीँ आफैं आउँछ।`, waitCall: (n) => `जवाफ आएन? ${n}को पुरानै नम्बरमा फोन गर्नुहोस्। नयाँ नम्बरमा नगर्नुहोस्।`,
  no: (n) => `यो ${n} होइन।`, noText: "पैसा नपठाउनुहोस्। त्यो म्यासेजको जवाफ पनि नदिनुहोस्।", noAll: "तपाईंको पूरै परिवारलाई सावधान गराइएको छ।",
  warn: (n) => `कसैले ${n}को नाममा पैसा माग्दैछ।`,
  yes: (n) => `हो, ${n} नै हो।`, yesText: (what) => `${what} का लागि पुष्टि भयो।`, any: "यो अनुरोध", yesOnly: "यो भुक्तानीका लागि मात्र। रकम वा खाता फरक भए फेरि सोध्नुहोस्।",
  how: { fingerprint: "आफ्नै फोनमा औंठाछापले", passkey: "आफ्नै फोनको औंठाछाप, अनुहार वा पिनले", pin: "आफ्नै फोनको पिनले", password: "पासवर्डले मात्र। पठाउनुअघि फोन गरेर आवाज सुन्नुहोस्" },
  fresh: "त्यो फोन आजै थपिएको हो। पठाउनुअघि फोन गरेर आवाज सुन्नुहोस्।",
  stolen: (n) => `${n}को फोन चोरी भएको छ।`, stolenText: "त्यो नम्बरबाट आएको म्यासेज चोरको हुन सक्छ। पैसा नपठाउनुहोस्।",
  bell: "मलाई तुरुन्तै सावधान गराउनुहोस्", bellOn: "यो फोनमा सूचना आउनेछ।", bellNo: "यो ब्राउजरमा सूचना आउँदैन। यो पेज खुलै राख्नुहोस्।",
  dead: "यो लिंकले अब काम गर्दैन", deadText: "पठाउने व्यक्तिसँग नयाँ लिंक माग्नुहोस्।",
  keep: "यो पेज जोगाएर राख्नुहोस्। सजिलै भेटिन होम स्क्रिनमा थप्नुहोस्।", check: "म्यासेज ठगी हो कि जाँच्नुहोस्",
  pushNo: "पैसा नपठाउनुहोस्", pushYes: "जवाफ आयो", pushOpen: "हेर्न AEGIS खोल्नुहोस्।", other: "English",
  stop: "आज धेरै पटक सोधियो। बरु फोन गर्नुहोस्।", gone: "यो लिंकले अब काम गर्दैन।",
};
export const WORDS: Record<Lang, typeof en> = { en, ne };
