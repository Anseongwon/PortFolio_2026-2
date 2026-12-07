import "server-only";

import { Schema, model, models } from "mongoose";

const sessionSchema = new Schema({
  _id: { type: String, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { collection: "admin_sessions", versionKey: false });

const attemptSchema = new Schema({
  _id: { type: String, required: true },
  attempts: { type: Number, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { collection: "admin_login_attempts", versionKey: false });

export const AdminSession = models.AdminSession ?? model("AdminSession", sessionSchema);
export const AdminLoginAttempt = models.AdminLoginAttempt ?? model("AdminLoginAttempt", attemptSchema);
