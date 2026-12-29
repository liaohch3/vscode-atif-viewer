import React, { useEffect } from 'react';
import { useI18n } from '../i18n/I18nContext';

interface ImageLightboxProps {
  src: string;
  caption?: string;
  onClose: () => void;
}

export const ImageLightbox: React.FC<ImageLightboxProps> = ({
  src,
  caption,
  onClose,
}) => {
  const { t } = useI18n();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={caption || 'Image preview'}
      onClick={onClose}
    >
      <div className="lightbox-modal" onClick={(e) => e.stopPropagation()}>
        <div className="lightbox-header">
          <span className="lightbox-caption">{caption || ''}</span>
          <button
            type="button"
            className="lightbox-close-btn"
            title={t('labelClose')}
            aria-label={t('labelClose')}
            onClick={onClose}
          >
            <span className="codicon codicon-close" />
          </button>
        </div>
        <div className="lightbox-body">
          <img src={src} alt={caption || 'Preview'} className="lightbox-image" />
        </div>
      </div>
    </div>
  );
};
