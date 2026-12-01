import React from 'react';

// ── Gemini Markdown Formatter ────────────────────────────────────────────────
export const parseInline = (text) => {
  if (!text) return '';
  const parts = [];
  const regex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let match;
  let lastIndex = 0;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code key={key++} style={{ background: 'rgba(0,0,0,0.06)', padding: '1px 5px', borderRadius: 4, fontFamily: 'monospace', fontSize: 11, color: '#047857' }}>
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(<strong key={key++} style={{ fontWeight: 700, color: '#064e3b' }}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(<em key={key++}>{token.slice(1, -1)}</em>);
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts.length > 0 ? parts : text;
};

export const renderMarkdownText = (rawText) => {
  if (!rawText) return null;
  const lines = rawText.split('\n');
  return (
    <div className="gemini-markdown-view" style={{ lineHeight: 1.65 }}>
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={idx} style={{ height: 6 }} />;
        }
        if (trimmed.startsWith('### ')) {
          return <h4 key={idx} style={{ fontSize: 13.5, fontWeight: 700, margin: '8px 0 3px', color: '#064e3b' }}>{parseInline(trimmed.slice(4))}</h4>;
        }
        if (trimmed.startsWith('## ')) {
          return <h3 key={idx} style={{ fontSize: 14.5, fontWeight: 800, margin: '10px 0 4px', color: '#064e3b' }}>{parseInline(trimmed.slice(3))}</h3>;
        }
        if (trimmed.startsWith('# ')) {
          return <h2 key={idx} style={{ fontSize: 16, fontWeight: 800, margin: '12px 0 6px', color: '#064e3b' }}>{parseInline(trimmed.slice(2))}</h2>;
        }
        if (trimmed.startsWith('• ') || trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={idx} style={{ display: 'flex', gap: 6, margin: '2px 0', paddingLeft: 4 }}>
              <span style={{ color: '#10b981', fontWeight: 700 }}>•</span>
              <div style={{ flex: 1 }}>{parseInline(trimmed.slice(2))}</div>
            </div>
          );
        }
        const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={idx} style={{ display: 'flex', gap: 6, margin: '2px 0', paddingLeft: 4 }}>
              <span style={{ color: '#059669', fontWeight: 700, minWidth: 16 }}>{numMatch[1]}.</span>
              <div style={{ flex: 1 }}>{parseInline(numMatch[2])}</div>
            </div>
          );
        }
        if (trimmed.startsWith('> ')) {
          return (
            <blockquote key={idx} style={{ borderLeft: '3px solid #10b981', paddingLeft: 10, margin: '5px 0', color: '#374151', fontStyle: 'italic', background: 'rgba(16,185,129,0.06)', borderRadius: '0 6px 6px 0', padding: '6px 10px' }}>
              {parseInline(trimmed.slice(2))}
            </blockquote>
          );
        }
        return <p key={idx} style={{ margin: '2px 0' }}>{parseInline(line)}</p>;
      })}
    </div>
  );
};
