import React, { useMemo, useState } from 'react';
import {
  hasEscapedSequences,
  unescapeDisplayText,
} from '../../../shared/formatters';
import { useI18n } from '../i18n/I18nContext';
import { CopyButton } from './CopyButton';

interface CodeBlockProps {
  label?: string;
  text: string;
  spaced?: boolean;
  compact?: boolean;
  copyTitle?: string;
}

export const CodeBlock: React.FC<CodeBlockProps> = ({
  label,
  text,
  spaced = false,
  compact = false,
  copyTitle,
}) => {
  const { t } = useI18n();
  const [unescaped, setUnescaped] = useState(false);

  const canUnescape = useMemo(() => hasEscapedSequences(text), [text]);
  const displayText = useMemo(
    () => (unescaped && canUnescape ? unescapeDisplayText(text) : text),
    [text, unescaped, canUnescape]
  );

  return (
    <div className={`code-block-group${spaced ? ' spaced' : ''}`}>
      <div className="sub-label">
        <span>{label ?? ''}</span>
        <span className="sub-label-actions">
          {canUnescape && (
            <button
              type="button"
              className={`unescape-btn${unescaped ? ' active' : ''}`}
              title={unescaped ? t('labelEscapeRaw') : t('labelUnescape')}
              aria-label={unescaped ? t('labelEscapeRaw') : t('labelUnescape')}
              aria-pressed={unescaped}
              onClick={(e) => {
                e.stopPropagation();
                setUnescaped((prev) => !prev);
              }}
            >
              <span className="codicon codicon-newline" />
            </button>
          )}
          <CopyButton text={displayText} title={copyTitle ?? t('labelCopy')} />
        </span>
      </div>
      <div
        className={`code-block${compact ? ' compact' : ''}${unescaped ? ' unescaped' : ''}`}
      >
        {displayText}
      </div>
    </div>
  );
};
