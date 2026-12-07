"use client";

import { Children, isValidElement, useState, type ReactNode } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Element, Root, RootContent } from "hast";
import { issueExternalUrl } from "@/lib/issue-filters";
import { projectImageId } from "@/lib/project-image-rules";
import styles from "@/app/issues/issues.module.css";

function textOf(node: RootContent): string {
  if (node.type === "text") return node.value;
  return node.type === "element" ? node.children.map(textOf).join("") : "";
}

function articleContents() {
  return (tree: Root) => {
    const headings = tree.children.filter((node): node is Element =>
      node.type === "element" && /^h[1-4]$/.test(node.tagName));
    const entries = headings.map((heading, index) => {
      const id = `issue-section-${index + 1}`;
      heading.properties.id = id;
      if (heading.tagName === "h1") heading.tagName = "h2";
      return { id, title: textOf(heading), depth: Number(heading.tagName.slice(1)) };
    }).filter(({ title }) => title.trim());
    if (entries.length < 3 || tree.children.map(textOf).join("").length < 400) return;
    const node = (tagName: string, properties: Element["properties"], children: Element["children"]): Element =>
      ({ type: "element", tagName, properties, children });
    tree.children.unshift(node("nav", { ariaLabel: "본문 목차", className: [styles.toc, "glass-frame", "glass-subtle"] }, [
      node("p", {}, [{ type: "text", value: "목차" }]),
      node("ul", {}, entries.map(({ id, title, depth }) =>
        node("li", { dataDepth: depth }, [node("a", { href: `#${id}` }, [{ type: "text", value: title }])]))),
    ]));
  };
}

function CodeBlock({ children }: { children?: ReactNode }) {
  const [feedback, setFeedback] = useState("");
  const child = Children.toArray(children)[0];
  const code = isValidElement<{ className?: string; children?: ReactNode }>(child) ? child.props : undefined;
  const language = code?.className?.match(/(?:^|\s)language-([^\s]+)/)?.[1] ?? "텍스트";
  async function copy() {
    try {
      await navigator.clipboard.writeText(String(code?.children ?? "").replace(/\n$/, ""));
      setFeedback("복사됨");
    } catch {
      setFeedback("복사할 수 없습니다.");
    }
  }
  return (
    <div className={`${styles.codeBlock} glass-frame glass-subtle`}>
      <div><span>{language}</span><button type="button" onClick={() => void copy()}>복사</button><span aria-live="polite">{feedback}</span></div>
      <pre tabIndex={0}>{children}</pre>
    </div>
  );
}

export default function IssueMarkdown({ body, preview = false }: { body: string; preview?: boolean }) {
  return (
    <div className={styles.markdown}>
      <Markdown
        skipHtml
        remarkPlugins={[remarkGfm]}
        rehypePlugins={preview ? [] : [articleContents]}
        urlTransform={(url, key) => {
          if (key === "src" && projectImageId(url)) return url;
          if (key === "href" && /^#issue-section-\d+$/.test(url)) return url;
          return issueExternalUrl(url);
        }}
        components={{
          a: ({ href, children }) => href && (!preview || href.startsWith("#")) ? (
            <a href={href} target={href.startsWith("#") ? undefined : "_blank"} rel={href.startsWith("#") ? undefined : "noopener noreferrer"}>{children}</a>
          ) : <span>{children}</span>,
          img: ({ src, alt }) => typeof src === "string" && src ? (
            // eslint-disable-next-line @next/next/no-img-element -- Markdown images can use authenticated upload URLs.
            <img src={src} alt={alt ?? ""} loading="lazy" referrerPolicy="no-referrer" />
          ) : null,
          pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
          table: ({ children }) => <div className={styles.tableScroll} tabIndex={0}><table>{children}</table></div>,
        }}
      >{body}</Markdown>
    </div>
  );
}
