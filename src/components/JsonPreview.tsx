import type { ReactNode } from "react";

const TOKEN_REGEX = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;

function renderLine(line: string, lineKey: number): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  TOKEN_REGEX.lastIndex = 0;
  let tokenIndex = 0;

  while ((match = TOKEN_REGEX.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(
        <span key={`${lineKey}-p-${tokenIndex++}`} className="text-muted">
          {line.slice(lastIndex, match.index)}
        </span>,
      );
    }
    if (match[1] !== undefined) {
      const isKey = Boolean(match[2]);
      nodes.push(
        <span key={`${lineKey}-s-${tokenIndex++}`} className={isKey ? "text-[#9DB4D6]" : "text-[#9CCFA9]"}>
          {match[1]}
        </span>,
      );
      if (match[2]) {
        nodes.push(
          <span key={`${lineKey}-c-${tokenIndex++}`} className="text-muted">
            {match[2]}
          </span>,
        );
      }
    } else {
      nodes.push(
        <span key={`${lineKey}-l-${tokenIndex++}`} className="text-[#D6B47A]">
          {match[0]}
        </span>,
      );
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < line.length) {
    nodes.push(
      <span key={`${lineKey}-t-${tokenIndex++}`} className="text-muted">
        {line.slice(lastIndex)}
      </span>,
    );
  }
  return nodes;
}

export function JsonPreview({ content, className }: { content: string; className?: string }) {
  const lines = content.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n");
  return (
    <div className={`selectable overflow-auto bg-console font-mono text-[11.5px] leading-[18px] ${className ?? ""}`}>
      <div className="min-w-max py-2.5">
        {lines.map((line, index) => (
          <div key={index} className="flex">
            <span className="w-10 shrink-0 select-none pr-3 text-right text-[#454C57]">{index + 1}</span>
            <span className="whitespace-pre pr-4">{renderLine(line, index)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
