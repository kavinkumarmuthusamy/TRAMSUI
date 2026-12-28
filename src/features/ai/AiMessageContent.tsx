import React from 'react';

interface AiMessageContentProps {
  content: string;
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return (
        <strong key={i} className="font-semibold text-heading">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      return (
        <code key={i} className="px-1 py-0.5 rounded bg-subtle text-[12px] font-mono text-heading">
          {tok.slice(1, -1)}
        </code>
      );
    }
    if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
      return (
        <em key={i} className="italic">
          {tok.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={i}>{tok}</React.Fragment>;
  });
}

export const AiMessageContent: React.FC<AiMessageContentProps> = ({ content }) => {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const nodes: React.ReactNode[] = [];

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (nodes.length > 0) {
        nodes.push(<div key={`sp-${idx}`} className="h-1.5" />);
      }
      return;
    }

    const headingMatch = /^#{1,3}\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      nodes.push(
        <p key={`hd-${idx}`} className="font-bold text-heading text-sm mt-1">
          {renderInlineMarkdown(headingMatch[1])}
        </p>
      );
      return;
    }

    const bulletMatch = /^[-*•]\s+(.+)$/.exec(trimmed);
    const isIndented = /^\s{2,}[-*•]\s+/.test(rawLine);
    if (bulletMatch) {
      nodes.push(
        <div
          key={`bl-${idx}`}
          className={`flex items-start gap-2 text-sm leading-relaxed ${isIndented ? 'pl-4' : 'pl-1'}`}
        >
          <span className="mt-2 w-1.5 h-1.5 rounded-full bg-accent shrink-0" />
          <span className="min-w-0 flex-1">{renderInlineMarkdown(bulletMatch[1])}</span>
        </div>
      );
      return;
    }

    const numberedMatch = /^(\d+\.)\s+(.+)$/.exec(trimmed);
    if (numberedMatch) {
      nodes.push(
        <div key={`nm-${idx}`} className="flex items-start gap-1.5 text-sm leading-relaxed mt-0.5">
          <span className="font-semibold text-heading shrink-0">{numberedMatch[1]}</span>
          <span className="min-w-0 flex-1">{renderInlineMarkdown(numberedMatch[2])}</span>
        </div>
      );
      return;
    }

    nodes.push(
      <p key={`p-${idx}`} className="text-sm leading-relaxed">
        {renderInlineMarkdown(trimmed)}
      </p>
    );
  });

  return <div className="space-y-0.5 break-words [overflow-wrap:anywhere]">{nodes}</div>;
};
