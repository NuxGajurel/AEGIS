import "server-only";
import { z } from "zod";

export type State = { ok?: string; error?: string; ask?: "code"; codes?: string[]; code?: string; expires?: string; link?: string; image?: string; lines?: string[]; secret?: string; qr?: string } | null;

export const text = (label: string, max: number, min = 1) =>
  z.string({ error: `${label} is missing.` }).trim().min(min, `${label} is missing.`).max(max, `${label} is too long. Use up to ${max} characters.`);
export const optional = (label: string, max: number) =>
  z.string().trim().max(max, `${label} is too long. Use up to ${max} characters.`).optional().default("");
export const id = z.string().regex(/^[a-f0-9]{24}$/, "That item no longer exists.");
export const checkbox = z.literal("on").optional().transform((v) => v === "on");

export function parse<T extends z.ZodType>(schema: T, form: FormData): { data: z.infer<T>; error?: undefined } | { error: string; data?: undefined } {
  const r = schema.safeParse(Object.fromEntries(form));
  return r.success ? { data: r.data } : { error: r.error.issues[0].message };
}
