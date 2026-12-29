import React, { useMemo } from 'react';
import { renderSafeMarkdown } from '../utils/markdown';

interface MarkdownContentProps {
  text: string;
  enabled: boolean;
  className?: string;
}

export const MarkdownContent: React.FC<MarkdownContentProps> = ({
  text,
  enabled,
  className = '',
}) => {
  const html = useMemo(() => {
    if (!enabled) {
      return '';
    }
    return renderSafeMarkdown(text);
  }, [text, enabled]);

  if (!enabled) {
    return <div className={`plain-text-content ${className}`.trim()}>{text}</div>;
  }

  return (
    <div
      className={`markdown-body ${className}`.trim()}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};
