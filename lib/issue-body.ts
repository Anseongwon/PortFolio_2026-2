import type { IssueDetail } from "@/types/issue";

export const issueSectionNames = ["상황", "원인", "해결과정"] as const;
export type IssueSectionName = (typeof issueSectionNames)[number];
export type IssueSections = Record<IssueSectionName, string>;
export const emptyIssueSections: IssueSections = { 상황: "", 원인: "", 해결과정: "" };

export function combineIssueSections(sections: IssueSections) {
  return issueSectionNames.flatMap((name) => {
    const text = sections[name].trim();
    return text ? [`## ${name}\n\n${text}`] : [];
  }).join("\n\n");
}

export function getIssueBody(issue: Pick<IssueDetail, "body" | "summary" | "symptoms" | "attempts" | "cause" | "resolution" | "outcome">) {
  if (typeof issue.body === "string") return issue.body;
  const fields = [
    ["상황", issue.summary], ["증상과 영향", issue.symptoms], ["시도한 방법", issue.attempts],
    ["원인", issue.cause], ["해결 과정", issue.resolution], ["결과와 배운 점", issue.outcome],
  ];
  return fields.filter(([, value]) => value?.trim()).map(([heading, value]) => {
    const escaped = value.replace(/[\\`*_{}[\]()#+.!|<>~-]/g, "\\$&");
    return `## ${heading}\n\n${escaped}`;
  }).join("\n\n");
}

export function hasIssueBody(value: string) {
  return value.split("\n").some((line) =>
    line.trim() && !/^\s*(?:#{1,6}\s+(?:상황|증상과 영향|시도한 방법|원인|해결\s*과정|결과와 배운 점)|[`~]{3,}[\w+-]*|[-*=_]+)\s*$/.test(line),
  );
}
