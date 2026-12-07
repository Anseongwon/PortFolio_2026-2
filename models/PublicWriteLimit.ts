import "server-only";

import { Schema, model, models, type Model } from "mongoose";

type PublicWriteBucket = { _id: string; attempts: number; expiresAt: Date };

const schema = new Schema<PublicWriteBucket>({
  _id: { type: String, required: true },
  attempts: { type: Number, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { collection: "public_write_limits", versionKey: false });

export default (models.PublicWriteLimit as Model<PublicWriteBucket> | undefined)
  ?? model<PublicWriteBucket>("PublicWriteLimit", schema);
