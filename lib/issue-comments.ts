import "server-only";

import { Types, type QueryFilter } from "mongoose";
import { requireDatabaseConnection } from "@/lib/mongodb";
import IssueSuggestionModel from "@/models/IssueSuggestion";
import type { IssueComment, IssueCommentPage, IssueReview } from "@/types/issue";

const pageSize = 10;
const interval = 120_000;

export async function allowIssueComment() {
  const connection = await requireDatabaseConnection();
  const collection = connection.connection.db!.collection<{ _id: string; attempts: number; expiresAt: Date }>("issue_comment_limits");
  const slot = Math.floor(Date.now() / interval) * interval;
  try {
    await collection.updateOne(
      { _id: String(slot), attempts: { $lt: 24 } },
      { $inc: { attempts: 1 }, $setOnInsert: { expiresAt: new Date(slot + interval) } },
      { upsert: true },
    );
    await collection.deleteMany({ _id: { $lt: String(slot - interval) }, expiresAt: { $lt: new Date() } }).catch(() => {});
    return true;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) return false;
    throw error;
  }
}

type Stored = {
  _id: Types.ObjectId; issueId: Types.ObjectId; nickname: string; content: string; reference?: string;
  hidden: boolean; review: IssueReview; createdAt: Date; reply?: { content: string; createdAt: Date };
};

function serialize(row: Stored): IssueComment {
  return {
    id: String(row._id), nickname: row.nickname, content: row.content, reference: row.reference,
    hidden: row.hidden, review: row.review ?? "unverified", createdAt: row.createdAt.toISOString(),
    reply: row.reply ? { content: row.reply.content, createdAt: row.reply.createdAt.toISOString() } : undefined,
  };
}

export async function getIssueComments(issueId: Types.ObjectId, cursor: string, admin: boolean): Promise<IssueCommentPage> {
  const match: QueryFilter<Stored> = { issueId, hidden: admin ? { $in: [false, true] } : false };
  const parts = /^(\d{13})\.([a-f0-9]{24})$/.exec(cursor);
  if (parts) {
    const time = new Date(Number(parts[1]));
    match.$or = [{ createdAt: { $gt: time } }, { createdAt: time, _id: { $gt: new Types.ObjectId(parts[2]) } }];
  }
  const [rows, total] = await Promise.all([
    IssueSuggestionModel.find(match).sort({ createdAt: 1, _id: 1 }).limit(pageSize + 1).maxTimeMS(3000).lean<Stored[]>(),
    IssueSuggestionModel.countDocuments({ issueId, hidden: false }).maxTimeMS(3000),
  ]);
  const shown = rows.slice(0, pageSize);
  const last = shown.at(-1);
  const next = last && rows.length > pageSize ? `${last.createdAt.getTime()}.${last._id}` : null;
  return { items: shown.map(serialize), total, next };
}

export async function addIssueComment(issueId: Types.ObjectId, nickname: string, content: string, reference: string) {
  const record = await IssueSuggestionModel.create({ issueId, nickname, content, reference, hidden: false, review: "unverified" });
  return serialize(record as unknown as Stored);
}

export async function moderateIssueComment(issueId: Types.ObjectId, id: string, change: {
  hidden?: boolean; review?: IssueReview; reply?: { content: string; createdAt: Date };
}) {
  const row = await IssueSuggestionModel.findOneAndUpdate(
    { _id: new Types.ObjectId(id), issueId, hidden: { $in: [true, false] } }, { $set: change }, { new: true, runValidators: true },
  ).maxTimeMS(3000).lean<Stored>();
  return row && serialize(row);
}
