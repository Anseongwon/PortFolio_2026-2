import { getAdminSession, isSameOriginMutation, requireAdminMutation } from "@/lib/admin-auth";
import { cleanText } from "@/lib/guestbook-helpers";
import { addIssueComment, allowIssueComment, getIssueComments, moderateIssueComment } from "@/lib/issue-comments";
import { ISSUE_NICKNAME_LIMIT, ISSUE_SUGGESTION_LIMIT, issueExternalUrl } from "@/lib/issue-filters";
import { readIssueJson } from "@/lib/issue-request";
import { getPublicIssue } from "@/lib/issues";
import type { IssueReview } from "@/types/issue";

type Context = { params: Promise<{ slug: string }> };
const message = (text: string, status: number) => Response.json({ message: text }, { status });
const missing = () => message("공개된 이슈를 찾을 수 없습니다.", 404);
const invalid = () => message("요청 내용을 확인해주세요.", 400);
const unavailable = () => message("잠시 후 다시 시도해주세요.", 503);

export async function GET(request: Request, { params }: Context) {
  try {
    const issue = await getPublicIssue((await params).slug);
    if (!issue) return missing();
    const cursor = new URL(request.url).searchParams.get("cursor") ?? "";
    if (cursor && !/^\d{13}\.[a-f0-9]{24}$/.test(cursor)) return invalid();
    const admin = Boolean(await getAdminSession());
    return Response.json({ ...await getIssueComments(issue._id, cursor, admin), admin }, {
      headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
    });
  } catch { return unavailable(); }
}

export async function POST(request: Request, { params }: Context) {
  if (!isSameOriginMutation(request)) return message("이 사이트에서 다시 시도해주세요.", 403);
  const body = await readIssueJson(request, 16 * 1024);
  if (!body || body.website !== "") return invalid();
  const nickname = cleanText(body.nickname);
  const content = cleanText(body.content);
  const rawReference = cleanText(body.reference);
  const reference = issueExternalUrl(rawReference);
  const errors: Record<string, string> = {};
  if (!nickname || nickname.length > ISSUE_NICKNAME_LIMIT || /[\u0000-\u001f\u007f]/.test(nickname)) errors.nickname = "닉네임은 1~20자로 입력해주세요.";
  if (!content || content.length > ISSUE_SUGGESTION_LIMIT) errors.content = "조언은 1~2000자로 입력해주세요.";
  if (rawReference && (!reference || rawReference.length > 500 || reference.length > 500)) errors.reference = "500자 이하의 HTTP 또는 HTTPS 주소를 입력해주세요.";
  if (Object.keys(errors).length) return Response.json({ errors, message: "입력 내용을 확인해주세요." }, { status: 400 });
  try {
    const issue = await getPublicIssue((await params).slug);
    if (!issue) return missing();
    if (!await allowIssueComment()) {
      return Response.json({ message: "댓글 요청이 많습니다. 잠시 후 다시 남겨주세요." }, { status: 429, headers: { "Retry-After": "120" } });
    }
    await addIssueComment(issue._id, nickname, content, reference);
    return Response.json({ ok: true }, { status: 201 });
  } catch { return unavailable(); }
}

export async function PATCH(request: Request, { params }: Context) {
  const denial = await requireAdminMutation(request);
  if (denial) return denial;
  const body = await readIssueJson(request, 16 * 1024);
  if (!body || typeof body.id !== "string" || !/^[a-f0-9]{24}$/.test(body.id)) return invalid();
  const { action } = body;
  const content = cleanText(body.content);
  let change: Parameters<typeof moderateIssueComment>[2];
  if (action === "hide" || action === "show") change = { hidden: action === "hide" };
  else if (action === "review" && ["unverified", "reviewed", "applied"].some((value) => value === body.review)) change = { review: body.review as IssueReview };
  else if (action === "reply" && content && content.length <= ISSUE_SUGGESTION_LIMIT) change = { reply: { content, createdAt: new Date() } };
  else return invalid();
  try {
    const issue = await getPublicIssue((await params).slug);
    if (!issue) return missing();
    const updated = await moderateIssueComment(issue._id, body.id, change);
    return updated ? Response.json({ comment: updated }) : message("댓글을 찾을 수 없습니다.", 404);
  } catch { return unavailable(); }
}
