import "server-only";
import type { Department } from "./labels";

/** Which reports a desk may see. Reports a citizen hasn't sent are never included. */
export function scope(department: Department) {
  const sent = { status: { $ne: "private" as const } };
  if (department === "triage") return sent;
  if (department === "telecom") return { ...sent, $or: [{ department }, { "sim.requestedAt": { $ne: null } }] };
  if (department === "bank") return { ...sent, $or: [{ department }, { "money.requestedAt": { $ne: null } }] };
  return { ...sent, department };
}
