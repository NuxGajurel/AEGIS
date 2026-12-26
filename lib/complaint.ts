/** A plain complaint the person can hand in or paste into the Cyber Bureau's form. States only what they told us. */
export function complaint(o: { ref: string; name: string; email: string; what: string; detail: string; started: string; accounts: string[]; done: string[] }) {
  return [
    "To: Cyber Bureau, Nepal Police",
    `Subject: Complaint about online crime. ${o.what}`, "",
    `My name is ${o.name}. I am reporting the following: ${o.what.toLowerCase()}.`,
    `I started recording this on ${o.started}.`, "",
    "What happened:", o.detail || "[Write what happened, in order]", "",
    "Payment details, if money was sent:", "Amount: [ ]", "Date and time: [ ]", "Transaction ID: [ ]", "Paid from: " + (o.accounts.length ? `[ choose: ${o.accounts.join(", ")} ]` : "[ ]"), "Receiver's name, number or account: [ ]", "",
    ...(o.done.length ? ["What I have already done:", ...o.done.map((d) => `- ${d}`), ""] : []),
    "I ask you to investigate, and to have the receiving account held if possible. I will bring screenshots and my ID.", "",
    `Name: ${o.name}`, `Email: ${o.email}`, "Phone: [ ]", "Address: [ ]", "Signature:", "",
    `Written with AEGIS, private record ${o.ref}. This is not a police report number.`,
  ].join("\n");
}
