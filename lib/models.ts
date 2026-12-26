import "server-only";
import mongoose, { Schema, type InferSchemaType, type HydratedDocument, type Model } from "mongoose";

// Fields ending in "Enc" are encrypted by lib/crypto before they reach the database.

const userSchema = new Schema({
  emailMac: { type: String, required: true, unique: true },
  emailEnc: { type: String, required: true },
  nameEnc: { type: String, required: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ["citizen", "official"], default: "citizen", required: true },
  department: { type: String, enum: ["triage", "documents", "telecom", "bank", "police"] },
  disabled: { type: Boolean, default: false },
  // Set when the account was made with a mail server connected. Blocks everything until confirmed.
  emailPending: { type: Boolean, default: false },
  emailCodeMac: String,
  emailCodeUntil: Date,
  totpEnc: String,
  totpPendingEnc: String,
  totpLastStep: { type: Number, default: 0 },
  rescueCodes: { type: [String], default: [] },
  // The trusted person, and what SOS may send without asking again.
  sos: { type: new Schema({ nameEnc: String, phoneEnc: String, emailEnc: String, tokenHash: String, tokenEnc: String, consentAt: Date }, { _id: false }), default: undefined },
  sosAt: Date,
  // The trusted person got a request for money and asked whether it was really the owner.
  ask: { type: new Schema({ at: Date, answer: { type: String, enum: ["yes", "no"] }, answeredAt: Date }, { _id: false }), default: undefined },
  sims: [{ operator: { type: String, enum: ["ntc", "ncell", "other"], required: true }, numberEnc: { type: String, required: true }, codeEnc: String, registeredWith: String }],
  devices: [{ label: { type: String, required: true }, imeiEnc: String }],
  accounts: [{ kind: { type: String, enum: ["email", "bank", "wallet", "government", "social", "other"], required: true }, name: { type: String, required: true }, loginEnc: String }],
}, { timestamps: true });

userSchema.index({ "sos.tokenHash": 1 }, { sparse: true });

const sessionSchema = new Schema({
  tokenHash: { type: String, required: true, unique: true },
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  device: { type: String, required: true },
  borrowed: { type: Boolean, default: false },
  lastSeen: { type: Date, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { timestamps: true });

const documentSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  kind: { type: String, required: true },
  titleEnc: { type: String, required: true },
  cipher: { type: Buffer, required: true, select: false },
  wrappedKey: { type: String, required: true, select: false },
  contentMac: { type: String, required: true },
  readable: { type: Boolean, required: true },
  problems: { type: [String], default: [] },
  // Tied to contentMac: this exact picture was compared with the original.
  seen: { type: new Schema({ at: Date, office: String, officialName: String, contentMac: String }, { _id: false }), default: undefined },
}, { timestamps: true });

const shareSchema = new Schema({
  tokenHash: { type: String, required: true, unique: true },
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  documentId: { type: Schema.Types.ObjectId, required: true, index: true },
  recipientEnc: { type: String, required: true },
  purposeEnc: { type: String, required: true },
  maxViews: { type: Number, required: true },
  views: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
  revokedAt: Date,
}, { timestamps: true });

const counterSchema = new Schema({
  codeMac: { type: String, required: true, unique: true },
  userId: { type: Schema.Types.ObjectId, required: true },
  documentId: { type: Schema.Types.ObjectId, required: true },
  expiresAt: { type: Date, required: true },
  officialId: Schema.Types.ObjectId,
  viewUntil: Date,
  outcome: { type: String, enum: ["match", "mismatch"] },
  // Codes and their links to a citizen disappear after a day; the event log keeps the outcome.
  createdAt: { type: Date, default: Date.now, expires: 86_400 },
});

const incidentSchema = new Schema({
  ref: { type: String, required: true, unique: true },
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  category: { type: String, required: true },
  status: { type: String, enum: ["private", "submitted", "in_review", "action_taken", "closed"], default: "private" },
  department: { type: String, enum: ["triage", "documents", "telecom", "bank", "police"], default: "triage" },
  nameEnc: String,
  contactEnc: String,
  detailEnc: String,
  steps: [{ _id: false, key: { type: String, required: true }, doneAt: Date, noteEnc: String }],
  auto: { type: new Schema({ sessions: Number, shares: Number }, { _id: false }), default: undefined },
  sim: { type: new Schema({ operator: String, numberEnc: String, requestedAt: Date, confirmedAt: Date, operatorRef: String }, { _id: false }), default: undefined },
  money: { type: new Schema({ listEnc: String, requestedAt: Date, confirmedAt: Date, operatorRef: String }, { _id: false }), default: undefined },
  helper: { type: new Schema({ toldAt: Date, ackAt: Date }, { _id: false }), default: undefined },
  history: [{ _id: false, at: { type: Date, required: true }, by: { type: String, required: true }, text: { type: String, required: true }, internal: { type: Boolean, default: false } }],
  submittedAt: Date,
  closedAt: Date,
}, { timestamps: true });
incidentSchema.index({ status: 1, department: 1, submittedAt: -1 });

// Never edited. Official entries are never removed; a citizen's own go when they delete their account.
const eventSchema = new Schema({
  actorId: Schema.Types.ObjectId,
  actor: { type: String, required: true },
  subjectId: { type: Schema.Types.ObjectId, index: true },
  documentId: { type: Schema.Types.ObjectId, index: true },
  official: { type: Boolean, default: false, index: true },
  action: { type: String, required: true },
  text: { type: String, required: true },
  at: { type: Date, default: Date.now, index: true },
});

const alertSchema = new Schema({
  title: { type: String, required: true },
  body: { type: String, required: true },
  office: { type: String, required: true },
  withdrawnAt: Date,
}, { timestamps: true });

const rateSchema = new Schema({
  _id: { type: String, required: true },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, expires: 0 },
});

function model<S extends Schema>(name: string, schema: S) {
  // While developing, a changed schema must replace the one from the last reload.
  if (process.env.NODE_ENV === "development" && mongoose.models[name]) mongoose.deleteModel(name);
  return (mongoose.models[name] ?? mongoose.model(name, schema)) as Model<InferSchemaType<S>>;
}

export const User = model("User", userSchema);
export const Session = model("Session", sessionSchema);
export const Doc = model("Document", documentSchema);
export const Share = model("Share", shareSchema);
export const Counter = model("Counter", counterSchema);
export const Incident = model("Incident", incidentSchema);
export const Event = model("Event", eventSchema);
export const Alert = model("Alert", alertSchema);
export const Rate = model("Rate", rateSchema);

export type UserDoc = HydratedDocument<InferSchemaType<typeof userSchema>>;
export type IncidentDoc = HydratedDocument<InferSchemaType<typeof incidentSchema>>;
