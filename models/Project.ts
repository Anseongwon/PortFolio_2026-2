import "server-only";

import { Schema, deleteModel, model, models } from "mongoose";

const projectGalleryItemSchema = new Schema(
  {
    src: { type: String, required: true, trim: true, maxlength: 500 },
    title: { type: String, trim: true, maxlength: 80 },
    alt: { type: String, trim: true, maxlength: 180 },
  },
  { _id: false },
);

const featureSchema = new Schema({
  name: { type: String, trim: true, maxlength: 180 },
  description: { type: String, trim: true, maxlength: 1500 },
}, { _id: false });

const projectSchema = new Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 80,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    title: { type: String, trim: true, maxlength: 80 },
    summary: { type: String, trim: true, maxlength: 300 },
    type: { type: String, enum: ["team", "personal"] },
    status: {
      type: String,
      enum: ["completed", "in-progress", "maintenance"],
    },
    startedAt: { type: String, trim: true, default: "" },
    endedAt: { type: String, trim: true },
    period: { type: String, trim: true, maxlength: 80, default: "" },
    learningTopic: { type: String, trim: true, maxlength: 180, default: "" },
    role: { type: String, trim: true, maxlength: 500, default: "" },
    overview: { type: String, trim: true, maxlength: 1500, default: "" },
    techStack: {
      type: [{ type: String, trim: true, maxlength: 40 }],
      default: [],
    },
    features: {
      type: [{ type: String, trim: true, maxlength: 180 }],
      default: [],
    },
    featureItems: { type: [featureSchema], default: undefined },
    learnings: { type: String, trim: true, maxlength: 1500, default: "" },
    thumbnail: { type: String, trim: true, maxlength: 500, default: "" },
    lightThumbnail: { type: String, trim: true, maxlength: 500, default: "" },
    includeThumbnailInGallery: { type: Boolean, default: true },
    gallery: { type: [projectGalleryItemSchema], default: [] },
    githubUrl: { type: String, trim: true, maxlength: 500, default: "" },
    demoUrl: { type: String, trim: true, maxlength: 500, default: "" },
    demoPending: { type: Boolean, default: false },
    isPublic: { type: Boolean, default: true },
    architecture: { type: String, trim: true, maxlength: 3000 },
    architectureImage: { type: String, trim: true, maxlength: 500 },
    featureDetails: { type: Schema.Types.Mixed },
  },
  { collection: "projects", timestamps: true },
);

if (process.env.NODE_ENV === "development" && models.Project && !models.Project.schema.path("featureItems")) {
  deleteModel("Project");
}
const ProjectModel = models.Project ?? model("Project", projectSchema);

export default ProjectModel;
