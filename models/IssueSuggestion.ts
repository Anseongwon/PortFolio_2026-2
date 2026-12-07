import "server-only";

import { Schema, model, models } from "mongoose";

import { ISSUE_SUGGESTION_LIMIT } from "@/lib/issue-filters";

const schema = new Schema(
  {
    issueId: { type: Schema.Types.ObjectId, required: true, ref: "Issue", index: true },
    content: { type: String, required: true, trim: true, maxlength: ISSUE_SUGGESTION_LIMIT },
    nickname: { type: String, trim: true, maxlength: 20 },
    reference: { type: String, maxlength: 500 },
    hidden: { type: Boolean },
    review: { type: String, enum: ["unverified", "reviewed", "applied"] },
    reply: { type: new Schema({
      content: { type: String, required: true, maxlength: ISSUE_SUGGESTION_LIMIT },
      createdAt: { type: Date, required: true },
    }, { _id: false }), default: undefined },
  },
  { collection: "issue_suggestions", timestamps: true },
);

schema.index({ issueId: 1, hidden: 1, createdAt: 1, _id: 1 });

const IssueSuggestionModel = models.IssueSuggestion ?? model("IssueSuggestion", schema);

export default IssueSuggestionModel;
