import { readIssueFilters } from "@/lib/issue-filters";
import { getPublicIssues } from "@/lib/issues";
import { isDatabaseUnavailableError } from "@/lib/mongodb";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const filters = readIssueFilters(new URL(request.url).searchParams);

  try {
    return Response.json(await getPublicIssues(filters), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return Response.json(
      { message: "개발 기록을 불러오지 못했습니다." },
      { status: isDatabaseUnavailableError(error) ? 503 : 500 },
    );
  }
}
