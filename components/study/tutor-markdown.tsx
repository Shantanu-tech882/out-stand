"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

interface TutorMarkdownProps {
  content: string;
}

function getSafeHref(href?: string): string | undefined {
  if (!href) return undefined;
  const trimmed = href.trim();
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }
  return undefined;
}

export function TutorMarkdown({ content }: TutorMarkdownProps) {
  return (
    <div className="tutor-markdown text-body-sm leading-relaxed text-foreground space-y-2.5 break-words [&_.katex-display]:overflow-x-auto [&_.katex-display]:py-1.5 [&_.katex-display]:my-1">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          h1: ({ children }) => (
            <h1 className="text-base font-bold text-foreground mt-3 mb-1 first:mt-0">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-[15px] font-bold text-foreground mt-3 mb-1 first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-body-sm font-bold text-foreground mt-2.5 mb-1 first:mt-0">
              {children}
            </h3>
          ),
          p: ({ children }) => <p className="leading-relaxed">{children}</p>,
          ul: ({ children }) => (
            <ul className="list-disc pl-5 space-y-1">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-5 space-y-1">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-semibold text-foreground">{children}</strong>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-primary/60 pl-3 py-0.5 text-muted-foreground italic">
              {children}
            </blockquote>
          ),
          a: ({ href, children }) => {
            const safe = getSafeHref(href);
            if (!safe) return <span>{children}</span>;
            return (
              <a
                href={safe}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline underline-offset-2 hover:opacity-85"
              >
                {children}
              </a>
            );
          },
          // Block arbitrary remote markdown image tracking beacons
          img: () => null,
          pre: ({ children }) => (
            <pre className="my-2 overflow-x-auto rounded-xl border border-white/10 bg-[#0d1117] p-3 text-xs font-mono text-slate-200">
              {children}
            </pre>
          ),
          code: ({ className, children, ...props }) => {
            const isBlock = Boolean(className && className.includes("language-"));
            if (isBlock) {
              return (
                <code className={className} {...props}>
                  {children}
                </code>
              );
            }
            return (
              <code
                className="rounded bg-[#0d1117] border border-white/10 px-1.5 py-0.5 text-[0.85em] font-mono text-primary-foreground/90 text-slate-200"
                {...props}
              >
                {children}
              </code>
            );
          },
          table: ({ children }) => (
            <div className="my-2 w-full overflow-x-auto rounded-lg border border-white/10">
              <table className="w-full border-collapse text-left text-xs">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-[#0d1117] text-foreground">{children}</thead>
          ),
          th: ({ children }) => (
            <th className="border-b border-white/10 px-3 py-2 font-semibold">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-white/10 px-3 py-1.5 text-muted-foreground">
              {children}
            </td>
          ),
          hr: () => <hr className="border-border my-2" />,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
