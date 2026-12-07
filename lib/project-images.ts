import "server-only";

import { Types } from "mongoose";
import { requireDatabaseConnection } from "@/lib/mongodb";
import { PROJECT_IMAGE_LIMIT, PROJECT_IMAGE_PREFIX, projectImageId } from "@/lib/project-image-rules";
import ProjectModel from "@/models/Project";
import IssueModel from "@/models/Issue";
import type { Project } from "@/types/project";

type ImageAsset = { _id: Types.ObjectId; contentType: string; data: Buffer; createdAt: Date };

async function images() {
  const connection = await requireDatabaseConnection();
  const db = connection.connection.db;
  if (!db) throw new Error("Database unavailable");
  return db.collection<ImageAsset>("project_images");
}

export class ImageUploadError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export async function saveImageUpload(request: Request) {
  const length = Number(request.headers.get("content-length"));
  if (length > PROJECT_IMAGE_LIMIT) throw new ImageUploadError("이미지는 4MB 이하만 업로드할 수 있습니다.", 413);
  const reader = request.body?.getReader();
  if (!reader) throw new ImageUploadError("이미지 파일을 선택해주세요.", 400);
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > PROJECT_IMAGE_LIMIT) {
      await reader.cancel().catch(() => {});
      throw new ImageUploadError("이미지는 4MB 이하만 업로드할 수 있습니다.", 413);
    }
    chunks.push(value);
  }
  const data = Buffer.concat(chunks, total);
  const contentType = imageType(data);
  if (!contentType || request.headers.get("content-type") !== contentType) {
    throw new ImageUploadError("JPG, PNG, WebP 이미지 파일만 지원합니다.", 415);
  }
  const _id = new Types.ObjectId();
  await (await images()).insertOne({ _id, contentType, data, createdAt: new Date() });
  return PROJECT_IMAGE_PREFIX + _id.toHexString();
}

function imageType(data: Buffer) {
  if (data.length >= 12 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff
    && data.lastIndexOf(Buffer.from([0xff, 0xd9])) > 2) return "image/jpeg";
  if (data.length >= 33 && data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    && data.toString("ascii", 12, 16) === "IHDR") return "image/png";
  if (data.length >= 20 && data.toString("ascii", 0, 4) === "RIFF"
    && data.toString("ascii", 8, 12) === "WEBP" && data.readUInt32LE(4) + 8 <= data.length
    && ["VP8 ", "VP8L", "VP8X"].includes(data.toString("ascii", 12, 16))) return "image/webp";
}

export async function readProjectImage(id: string, admin: boolean) {
  if (!/^[a-f0-9]{24}$/.test(id)) return null;
  const src = PROJECT_IMAGE_PREFIX + id;
  const collection = await images();
  if (!admin) {
    const project = await ProjectModel.exists({
      isPublic: { $ne: false }, status: { $ne: "draft" },
      visibility: { $nin: ["private", "draft", "unpublished"] },
      $or: [{ thumbnail: src }, { lightThumbnail: src }, { "gallery.src": src }, { architectureImage: src }],
    }).maxTimeMS(3000);
    if (!project && !await IssueModel.exists({ isPublic: true, imageRefs: src }).maxTimeMS(3000)) return null;
  }
  return collection.findOne({ _id: new Types.ObjectId(id) }, { promoteBuffers: true, maxTimeMS: 3000 });
}

export async function projectUploadsExist(project: Project) {
  const ids = new Set([project.thumbnail, project.lightThumbnail, project.architectureImage,
    ...(project.gallery?.map(({ src }) => src) ?? [])].flatMap((src) => src ? projectImageId(src) ?? [] : []));
  if (ids.size === 0) return true;
  const count = await (await images()).countDocuments({
    _id: { $in: [...ids].map((id) => new Types.ObjectId(id)) },
  }, { maxTimeMS: 3000 });
  return count === ids.size;
}
