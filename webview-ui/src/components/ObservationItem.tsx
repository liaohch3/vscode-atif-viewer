import React, { useState } from 'react';
import type {
  AtifObservationResult,
  NormalizedTrajectory,
} from '../../../shared/atifTypes';
import {
  formatJson,
  isMultimodalContent,
  renderMessageContent,
} from '../../../shared/formatters';
import { useI18n } from '../i18n/I18nContext';
import { CodeBlock } from './CodeBlock';
import { ContentPartsView } from './ContentPartsView';
import { CopyButton } from './CopyButton';
import { SubagentRefLink } from './SubagentRefLink';

interface ObservationItemProps {
  result: AtifObservationResult;
  renderMarkdown: boolean;
  mediaMap: Record<string, string>;
  onOpenImage: (src: string, caption?: string) => void;
  trajectories: NormalizedTrajectory[];
  sessionMap: Record<string, number>;
  trajectoryIdMap: Record<string, number>;
  onJumpToTrajectory: (targetIndex: number) => void;
}

export const ObservationItem: React.FC<ObservationItemProps> = ({
  result,
  renderMarkdown,
  mediaMap,
  onOpenImage,
  trajectories,
  sessionMap,
  trajectoryIdMap,
  onJumpToTrajectory,
}) => {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);

  const hasContent = result.content != null;
  const multimodal = hasContent && isMultimodalContent(result.content);
  const contentStr = hasContent ? renderMessageContent(result.content) : '';
  const hasExtra =
    result.extra != null && Object.keys(result.extra).length > 0;
  const hasSubagents =
    Array.isArray(result.subagent_trajectory_ref) &&
    result.subagent_trajectory_ref.length > 0;

  return (
    <div className={`obs-result${expanded ? ' expanded' : ''}`}>
      <button
        type="button"
        className="obs-result-header"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
      >
        <span className="step-chevron" aria-hidden="true">
          ▶
        </span>
        <span>{t('labelResult')}</span>
        {result.source_call_id && (
          <span className="obs-source-id">→ {result.source_call_id}</span>
        )}
      </button>
      {expanded && (
        <div className="obs-result-body">
          {hasContent &&
            (multimodal ? (
              <>
                <div className="sub-label">
                  <span>{t('labelContent')}</span>
                  <CopyButton text={contentStr} title={t('labelCopy')} />
                </div>
                <ContentPartsView
                  content={result.content!}
                  renderMarkdown={renderMarkdown}
                  mediaMap={mediaMap}
                  onOpenImage={onOpenImage}
                />
              </>
            ) : (
              <CodeBlock label={t('labelContent')} text={contentStr} />
            ))}
          {hasExtra && (
            <CodeBlock
              label={t('labelExtra')}
              text={formatJson(result.extra)}
              spaced
            />
          )}
          {hasSubagents && (
            <>
              <div className="sub-label spaced">{t('labelSubagents')}</div>
              {result.subagent_trajectory_ref!.map((subRef, idx) => (
                <SubagentRefLink
                  key={`${subRef.trajectory_id || subRef.session_id || subRef.trajectory_path || idx}`}
                  subRef={subRef}
                  trajectories={trajectories}
                  sessionMap={sessionMap}
                  trajectoryIdMap={trajectoryIdMap}
                  onJumpToTrajectory={onJumpToTrajectory}
                />
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
};
