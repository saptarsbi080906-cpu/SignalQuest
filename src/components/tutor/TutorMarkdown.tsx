import { type ReactNode, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { MathFormula } from '../MathFormula';

interface TutorMarkdownProps {
  content: string;
}

interface MathSegment {
  tex: string;
  display: boolean;
}

const TOKEN_RE = /@@SQMATH_(BLOCK|INLINE)_(\d+)@@/g;

function extractMath(raw: string): { text: string; math: MathSegment[] } {
  const math: MathSegment[] = [];
  const codePlaceholders: string[] = [];

  // 1. Protect fenced code blocks and inline code from math extraction
  let protectedText = raw.replace(/```[\s\S]*?```|`[^`\n]+`/g, (match) => {
    const idx = codePlaceholders.length;
    codePlaceholders.push(match);
    return `@@SQCODE_${idx}@@`;
  });

  // 2. Extract block math $$...$$
  protectedText = protectedText.replace(/\$\$([\s\S]+?)\$\$/g, (_m, tex: string) => {
    const idx = math.length;
    math.push({ tex: tex.trim(), display: true });
    return `\n\n@@SQMATH_BLOCK_${idx}@@\n\n`;
  });

  // 3. Extract inline math $...$ (avoid currency like $5 and $10 on same line)
  protectedText = protectedText.replace(
    /(?<!\\)\$(?!\s)((?:\\.|[^$\\\n])+?)(?<!\s)\$/g,
    (_m, tex: string) => {
      const idx = math.length;
      math.push({ tex: tex.trim(), display: false });
      return `@@SQMATH_INLINE_${idx}@@`;
    }
  );

  // 4. Restore code blocks
  const restored = protectedText.replace(/@@SQCODE_(\d+)@@/g, (_m, i: string) => {
    return codePlaceholders[Number(i)] ?? '';
  });

  return { text: restored, math };
}

function renderWithMath(node: ReactNode, math: MathSegment[]): ReactNode {
  if (typeof node === 'string') {
    if (!node.includes('@@SQMATH_')) return node;
    const parts: ReactNode[] = [];
    let lastIndex = 0;
    TOKEN_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = TOKEN_RE.exec(node)) !== null) {
      if (match.index > lastIndex) {
        parts.push(node.slice(lastIndex, match.index));
      }
      const entry = math[Number(match[2])];
      if (entry) {
        parts.push(
          entry.display ? (
            <span
              key={`m-${match.index}`}
              className="my-2.5 block overflow-x-auto rounded-lg border border-[#1e2a3d] bg-[#070b12] px-3 py-2.5 text-center"
            >
              <MathFormula tex={entry.tex} display />
            </span>
          ) : (
            <MathFormula key={`m-${match.index}`} tex={entry.tex} />
          )
        );
      }
      lastIndex = match.index + match[0].length;
    }
    if (lastIndex < node.length) {
      parts.push(node.slice(lastIndex));
    }
    return parts;
  }
  if (Array.isArray(node)) {
    return node.map((child, idx) => (
      <span key={idx}>{renderWithMath(child, math)}</span>
    ));
  }
  return node;
}

export function TutorMarkdown({ content }: TutorMarkdownProps) {
  const { text, math } = useMemo(() => extractMath(content), [content]);

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-slate-200 break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h3 className="mt-3 text-base font-bold text-slate-50">
              {renderWithMath(children, math)}
            </h3>
          ),
          h2: ({ children }) => (
            <h4 className="mt-3 text-sm font-bold text-cyan-200">
              {renderWithMath(children, math)}
            </h4>
          ),
          h3: ({ children }) => (
            <h5 className="mt-2.5 text-sm font-semibold text-slate-100">
              {renderWithMath(children, math)}
            </h5>
          ),
          p: ({ children }) => (
            <p className="leading-relaxed text-slate-200">
              {renderWithMath(children, math)}
            </p>
          ),
          ul: ({ children }) => (
            <ul className="list-disc space-y-1 pl-5 text-slate-200">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal space-y-1 pl-5 text-slate-200">{children}</ol>
          ),
          li: ({ children }) => (
            <li className="leading-relaxed">{renderWithMath(children, math)}</li>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-slate-50">
              {renderWithMath(children, math)}
            </strong>
          ),
          em: ({ children }) => (
            <em className="italic text-slate-200">{renderWithMath(children, math)}</em>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-cyan-400/50 pl-3 text-slate-300">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="my-2 overflow-x-auto rounded-lg border border-[#1e2a3d]">
              <table className="w-full border-collapse text-left text-xs">{children}</table>
            </div>
          ),
          thead: ({ children }) => <thead className="bg-[#070b12] text-slate-200">{children}</thead>,
          th: ({ children }) => (
            <th className="border-b border-[#1e2a3d] px-3 py-2 font-semibold">
              {renderWithMath(children, math)}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-[#1e2a3d]/70 px-3 py-2 text-slate-300">
              {renderWithMath(children, math)}
            </td>
          ),
          code: ({ className, children }) => {
            const isBlock = Boolean(className?.includes('language-'));
            if (isBlock) {
              return (
                <pre className="my-2 overflow-x-auto rounded-lg border border-[#1e2a3d] bg-[#070b12] p-3 font-mono text-xs text-emerald-200">
                  <code>{children}</code>
                </pre>
              );
            }
            return (
              <code className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-xs text-cyan-200">
                {children}
              </code>
            );
          },
          pre: ({ children }) => <>{children}</>,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-cyan-300 underline hover:text-cyan-200"
            >
              {children}
            </a>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
