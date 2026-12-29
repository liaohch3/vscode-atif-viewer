import React from 'react';
import { useI18n } from '../i18n/I18nContext';

interface CopyButtonProps {
  text: string;
  title?: string;
}

export const CopyButton: React.FC<CopyButtonProps> = ({ text, title }) => {
  const { t } = useI18n();
  const [copied, setCopied] = React.useState(false);
  const timerRef = React.useRef<number | undefined>(undefined);

  React.useEffect(() => {
    return () => {
      if (timerRef.current !== undefined) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    let ok = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        ok = false;
      }
    }
    if (!ok) {
      const { postToExtension } = await import('../vscodeApi');
      postToExtension({ type: 'copyText', text });
    }
    setCopied(true);
    if (timerRef.current !== undefined) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
    }, 1500);
  };

  const tooltip = copied ? t('labelCopied') : (title ?? t('labelCopy'));

  return (
    <button
      type="button"
      className={`copy-btn${copied ? ' copied' : ''}`}
      title={tooltip}
      aria-label={tooltip}
      onClick={handleClick}
    >
      <span
        className={`codicon ${copied ? 'codicon-check' : 'codicon-copy'}`}
      />
    </button>
  );
};
