import { randomUUID } from "node:crypto";
import { Error as MongooseError } from "mongoose";
import { requireAdminMutation } from "@/lib/admin-auth";
import { readIssueJson } from "@/lib/issue-request";
import { isIssueSlug } from "@/lib/issue-filters";
import { deleteIssue, saveIssue } from "@/lib/issue-write";
import { isDatabaseConfigurationError, isDatabaseConnectionError } from "@/lib/mongodb";

export async function POST(request: Request) {
  const denial = await requireAdminMutation(request);
  if (denial) return denial;
  const input = await readIssueJson(request, 320 * 1024);
  if (!input) return Response.json({ message: "저장할 내용을 확인해주세요." }, { status: 400 });
  try {
    const result = await saveIssue(input);
    return Response.json(result, { status: result.status ?? 200 });
  } catch (error) {
    const requestId = randomUUID();
    const cause = error instanceof Error ? error.cause : undefined;
    const code = typeof error === "object" && error !== null && "code" in error && typeof error.code === "number"
      ? error.code : undefined;
    const unavailable = isDatabaseConfigurationError(error) || isDatabaseConnectionError(error);
    console.error(`[issues/editor] Save failed ${JSON.stringify({
      requestId,
      intent: input.intent === "publish" ? "publish" : "draft",
      operation: typeof input.slug === "string" ? "update" : "create",
      errorType: error instanceof Error ? error.constructor.name : "UnknownError",
      causeType: cause instanceof Error ? cause.constructor.name : undefined,
      code,
      validation: error instanceof MongooseError.ValidationError
        ? Object.fromEntries(Object.entries(error.errors).map(([path, issue]) => [path, issue.kind]))
        : undefined,
    })}`);
    const message = unavailable
      ? "저장 서비스에 연결하지 못했습니다. 입력을 유지했으니 잠시 후 다시 시도해주세요."
      : "저장하지 못했습니다. 입력을 유지했으니 다시 시도해주세요.";
    return Response.json(
      { message: `${message} (오류 ID ${requestId})` },
      { status: unavailable ? 503 : 500 },
    );
  }
}

export async function DELETE(request: Request) {
  const denial = await requireAdminMutation(request);
  if (denial) return denial;
  const input = await readIssueJson(request, 1024);
  if (typeof input?.slug !== "string" || !isIssueSlug(input.slug)) {
    return Response.json({ message: "삭제할 이슈를 확인해주세요." }, { status: 400 });
  }
  try {
    const deleted = await deleteIssue(input.slug);
    return Response.json({ deleted });
  } catch {
    return Response.json({ message: "이슈를 삭제하지 못했습니다. 잠시 후 다시 시도해주세요." }, { status: 503 });
  }
}
