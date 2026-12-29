import React, { useState } from 'react';
import type {
  AtifMediaSource,
  AtifMessage,
} from '../../../shared/atifTypes';
import { formatJson } from '../../../shared/formatters';
import { useI18n } from '../i18n/I18nContext';
import { postToExtension } from '../vscodeApi';
import { CodeBlock } from './CodeBlock';
import { MarkdownContent } from './MarkdownContent';

interface ContentPartsViewProps {
  content: AtifMessage;
  renderMarkdown: boolean;
  mediaMap: Record<string, string>;
  onOpenImage: (src: string, caption?: string) => void;
}

function resolveMediaUrl(
  source: AtifMediaSource | undefined,
  mediaMap: Record<string, string>
): { src: string | null; label: string; localPath: string | null } {
  if (!source) {
    return { src: null, label: 'embedded', localPath: null };
  }
  const ref = source.path || source.uri || '';
  const isDataUri = ref.startsWith('data:');
  const label =
    source.filename || (isDataUri ? 'inline media' : ref) || 'embedded';

  if (typeof source.data === 'string' && source.data.length > 0) {
    const mime = source.media_type || 'application/octet-stream';
    const src = source.data.startsWith('data:')
      ? source.data
      : `data:${mime};base64,${source.data}`;
    return { src, label, localPath: ref || null };
  }

  if (
    ref.startsWith('data:') ||
    ref.startsWith('https://') ||
    ref.startsWith('http://')
  ) {
    return { src: ref, label, localPath: null };
  }

  if (ref && mediaMap[ref]) {
    return { src: mediaMap[ref], label, localPath: ref };
  }

  return { src: null, label, localPath: ref || null };
}

const ImagePart: React.FC<{
  source?: AtifMediaSource;
  mediaMap: Record<string, string>;
  onOpenImage: (src: string, caption?: string) => void;
}> = ({ source, mediaMap, onOpenImage }) => {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  const { src, label } = resolveMediaUrl(source, mediaMap);

  if (!src || failed) {
    return (
      <div className="media-fallback">
        <span className="codicon codicon-file-media" />
        <span>{t('mediaImageMissing', { path: label })}</span>
      </div>
    );
  }

  return (
    <button
      type="button"
      className="media-image-card"
      onClick={() => onOpenImage(src, label)}
      title={label}
    >
      <img
        src={src}
        alt={label}
        className="media-image-thumb"
        onError={() => setFailed(true)}
      />
      <span className="media-image-caption">
        <span className="codicon codicon-file-media" />
        <span>{label}</span>
        {source?.media_type && (
          <span className="media-meta-pill">{source.media_type}</span>
        )}
      </span>
    </button>
  );
};

const AudioPart: React.FC<{
  source?: AtifMediaSource;
  mediaMap: Record<string, string>;
}> = ({ source, mediaMap }) => {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  const { src, label } = resolveMediaUrl(source, mediaMap);
  const durationLabel =
    typeof source?.duration_sec === 'number'
      ? `${source.duration_sec.toFixed(1)}s`
      : null;

  if (!src || failed) {
    return (
      <div className="media-fallback">
        <span className="codicon codicon-unmute" />
        <span>{t('mediaAudioMissing', { path: label })}</span>
        {durationLabel && <span className="media-meta-pill">{durationLabel}</span>}
      </div>
    );
  }

  return (
    <div className="media-audio-card">
      <div className="media-audio-header">
        <span className="codicon codicon-unmute" />
        <span className="media-file-label">{label}</span>
        {source?.media_type && (
          <span className="media-meta-pill">{source.media_type}</span>
        )}
        {durationLabel && <span className="media-meta-pill">{durationLabel}</span>}
      </div>
      <audio
        controls
        src={src}
        className="media-audio-player"
        onError={() => setFailed(true)}
      />
    </div>
  );
};

export const ContentPartsView: React.FC<ContentPartsViewProps> = ({
  content,
  renderMarkdown,
  mediaMap,
  onOpenImage,
}) => {
  const { t } = useI18n();

  if (typeof content === 'string') {
    return (
      <MarkdownContent
        text={content}
        enabled={renderMarkdown}
        className="message-content"
      />
    );
  }

  if (Array.isArray(content)) {
    return (
      <div className="content-parts-list">
        {content.map((part, idx) => {
          if (!part || typeof part !== 'object') {
            return (
              <div key={idx} className="message-content">
                {String(part)}
              </div>
            );
          }
          if (part.type === 'text') {
            return (
              <MarkdownContent
                key={idx}
                text={typeof part.text === 'string' ? part.text : ''}
                enabled={renderMarkdown}
                className="message-content"
              />
            );
          }
          if (part.type === 'reasoning') {
            const reasoning = part.reasoning as
              | { text?: string; summarized?: boolean }
              | undefined;
            return (
              <div key={idx} className="reasoning-content">
                {reasoning?.summarized && (
                  <span className="reasoning-meta-badge">
                    {t('badgeSummarized')}
                  </span>
                )}
                <MarkdownContent
                  text={reasoning?.text || ''}
                  enabled={renderMarkdown}
                />
              </div>
            );
          }
          if (part.type === 'data') {
            return (
              <CodeBlock
                key={idx}
                label="JSON Data"
                text={formatJson(part.data)}
                compact
              />
            );
          }
          if (part.type === 'image') {
            return (
              <ImagePart
                key={idx}
                source={part.source as AtifMediaSource | undefined}
                mediaMap={mediaMap}
                onOpenImage={onOpenImage}
              />
            );
          }
          if (part.type === 'audio') {
            return (
              <AudioPart
                key={idx}
                source={part.source as AtifMediaSource | undefined}
                mediaMap={mediaMap}
              />
            );
          }
          if (part.type === 'video' || part.type === 'document') {
            const source = part.source as AtifMediaSource | undefined;
            const { label, localPath } = resolveMediaUrl(source, mediaMap);
            return (
              <div key={idx} className="media-file-card">
                <span className="codicon codicon-file-media" />
                <span className="media-file-label">{label}</span>
                {source?.media_type && (
                  <span className="media-meta-pill">{source.media_type}</span>
                )}
                {localPath && (
                  <button
                    type="button"
                    className="subagent-file-link"
                    onClick={() =>
                      postToExtension({ type: 'openFile', path: localPath })
                    }
                  >
                    {t('mediaOpenDocument')}
                  </button>
                )}
              </div>
            );
          }
          return (
            <CodeBlock
              key={idx}
              text={formatJson(part)}
              compact
            />
          );
        })}
      </div>
    );
  }

  return <CodeBlock text={formatJson(content)} compact />;
};
