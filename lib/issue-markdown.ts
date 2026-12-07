import "server-only";

import type { RootContent } from "mdast";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { combineIssueSections, emptyIssueSections, hasIssueBody, issueSectionNames } from "@/lib/issue-body";
import { issueExternalUrl } from "@/lib/issue-filters";
import { projectImageId } from "@/lib/project-image-rules";

const parser = unified().use(remarkParse).use(remarkGfm);

export function splitIssueSections(body: string) {
  const source = body.trim();
  const sections = { ...emptyIssueSections };
  if (!source) return sections;
  const headings = parser.parse(source).children.flatMap((node) => {
    if (node.type !== "heading" || node.depth !== 2 || !node.position) return [];
    const { start, end } = node.position;
    const from = start.offset ?? 0;
    const to = end.offset ?? 0;
    const name = issueSectionNames.find((item) => source.slice(from, to) === `## ${item}`);
    return name ? [{ name, from, to }] : [];
  });
  for (const [index, heading] of headings.entries()) {
    if (sections[heading.name]) return null;
    sections[heading.name] = source.slice(heading.to, headings[index + 1]?.from ?? source.length).trim();
  }
  return combineIssueSections(sections) === source ? sections : null;
}

export function inspectIssueMarkdown(markdown: string) {
  const tree = parser.parse(markdown);
  const definitions = new Map<string, string>();
  for (const node of tree.children) {
    if (node.type === "definition" && !definitions.has(node.identifier)) definitions.set(node.identifier, node.url);
  }
  const images = new Set<string>();
  function containsContent(node: RootContent): boolean {
    if (node.type === "image" || node.type === "imageReference") {
      const source = node.type === "image" ? node.url : definitions.get(node.identifier) ?? "";
      if (projectImageId(source)) { images.add(source); return true; }
      return Boolean(issueExternalUrl(source));
    }
    if (node.type === "text" || node.type === "code" || node.type === "inlineCode") return Boolean(node.value.trim());
    if ("children" in node) return node.children.map(containsContent).some(Boolean);
    return false;
  }
  const content = tree.children.map(containsContent).some(Boolean) && hasIssueBody(markdown);
  return { content, images: [...images] };
}
