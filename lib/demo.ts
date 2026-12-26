import { env } from "./env";

// Fictional people for trying the app. Their password is public on purpose, so they
// exist only in demo mode and nobody can change or delete them.
export const DEMO_PEOPLE = [
  { email: "citizen@demo.test", name: "Asha", role: "Asha, who works abroad" },
  { email: "triage@demo.test", name: "Bikash", role: "Coordination desk" },
  { email: "documents@demo.test", name: "Chandra", role: "Document office" },
  { email: "telecom@demo.test", name: "Deepa", role: "Mobile operator" },
  { email: "bank@demo.test", name: "Farid", role: "Bank and wallets" },
  { email: "police@demo.test", name: "Eshan", role: "Cyber crime desk" },
];
export const isDemo = (email: string) => env.demo && DEMO_PEOPLE.some((p) => p.email === email);
