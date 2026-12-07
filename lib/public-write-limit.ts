import "server-only";

import { requireDatabaseConnection } from "@/lib/mongodb";
import PublicWriteLimit from "@/models/PublicWriteLimit";

const limits = { guestbook: 12, impression: 30 } as const;
const windowMs = 60_000;

export async function limitPublicWrite(scope: keyof typeof limits) {
  await requireDatabaseConnection();
  const now = Date.now();
  const slot = Math.floor(now / windowMs);
  const expiresAt = new Date((slot + 1) * windowMs);
  const limit = limits[scope];
  const previous = await PublicWriteLimit.findOneAndUpdate(
    { _id: `${scope}:${slot}` },
    [{ $set: { attempts: { $min: [limit, { $add: [{ $ifNull: ["$attempts", 0] }, 1] }] }, expiresAt } }],
    { upsert: true, returnDocument: "before", updatePipeline: true },
  ).select("attempts").maxTimeMS(3000).lean();

  if (!previous || previous.attempts < limit) return null;
  const retryAfter = Math.max(1, Math.ceil((expiresAt.getTime() - Date.now()) / 1000));
  return Response.json({ message: `${retryAfter}초 후 다시 시도해주세요.` }, {
    status: 429,
    headers: { "Retry-After": String(retryAfter), "Cache-Control": "no-store" },
  });
}
