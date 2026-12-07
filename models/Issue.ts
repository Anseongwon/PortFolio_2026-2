import "server-only";

import { Schema, model, models, type Model } from "mongoose";

import {
  categoryLabels,
  ISSUE_SLUG_PATTERN,
  ISSUE_BODY_LIMIT,
  issueDifficulties,
  statusLabels,
} from "@/lib/issue-filters";
import type { IssueDetail } from "@/types/issue";

const issueSchema = new Schema<IssueDetail>(
  {
    issueNumber: { type: String, required: true, unique: true, match: /^DEV-\d{4}-\d{3,}$/ },
    slug: { type: String, required: true, unique: true, trim: true, maxlength: 80, match: ISSUE_SLUG_PATTERN },
    projectSlug: { type: String, trim: true, maxlength: 80 },
    title: { type: String, trim: true, maxlength: 160 },
    summary: { type: String, trim: true, maxlength: 400 },
    body: { type: String, maxlength: ISSUE_BODY_LIMIT },
    references: { type: [String], default: undefined },
    imageRefs: { type: [String], default: undefined },
    symptoms: { type: String, trim: true, maxlength: 4000, default: "" },
    cause: { type: String, trim: true, maxlength: 4000, default: "" },
    attempts: { type: String, trim: true, maxlength: 4000, default: "" },
    resolution: { type: String, trim: true, maxlength: 4000, default: "" },
    outcome: { type: String, trim: true, maxlength: 4000, default: "" },
    techTags: { type: [{ type: String, trim: true, maxlength: 40 }], default: [] },
    category: { type: String, enum: Object.keys(categoryLabels) },
    difficulty: { type: String, enum: issueDifficulties },
    status: { type: String, enum: Object.keys(statusLabels) },
    isPublic: { type: Boolean, default: false },
    deletedAt: { type: Date },
  },
  { collection: "issues", timestamps: true },
);

issueSchema.index({ isPublic: 1, createdAt: -1, _id: -1 });
issueSchema.index({ isPublic: 1, imageRefs: 1 });

const IssueModel = process.env.NODE_ENV === "development"
  ? model<IssueDetail>("Issue", issueSchema, undefined, { overwriteModels: true })
  : (models.Issue as Model<IssueDetail> | undefined) ?? model<IssueDetail>("Issue", issueSchema);

export default IssueModel;
