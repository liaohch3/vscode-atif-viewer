import React, { useState } from 'react';
import type {
  AtifObservationResult,
  AtifToolCall,
  NormalizedTrajectory,
} from '../../../shared/atifTypes';
import {
  formatArguments,
  formatJson,
  getToolCallName,
  isMultimodalContent,
  renderMessageContent,
} from '../../../shared/formatters';
import { useI18n } from '../i18n/I18nContext';
import { CodeBlock } from './CodeBlock';
import { ContentPartsView } from './ContentPartsView';
import { CopyButton } from './CopyButton';
import { SubagentRefLink } from './SubagentRefLink';

interface ToolCallItemProps {
  toolCall: AtifToolCall;
  obsResult?: AtifObservationResult;
  anomalyLabel?: string;
  renderMarkdown: boolean;
  mediaMap: Record<string, string>;
  onOpenImage: (src: string, caption?: string) => void;
  trajectories: NormalizedTrajectory[];
  sessionMap: Record<string, number>;
  trajectoryIdMap: Record<string, number>;
  onJumpToTrajectory: (targetIndex: number) => void;
}

export const ToolCallItem: React.FC<ToolCallItemProps> = ({
  toolCall,
  obsResult,
  anomalyLabel,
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

  const fnName = getToolCallName(toolCall);
  const argsStr = formatArguments(toolCall);
  const hasTcExtra =
    toolCall.extra != null && Object.keys(toolCall.extra).length > 0;
  const hasObsContent = obsResult != null && obsResult.content != null;
  const multimodalObs =
    hasObsContent && isMultimodalContent(obsResult.content);
  const obsContentStr = hasObsContent
    ? renderMessageContent(obsResult.content)
    : '';
  const hasObsExtra =
    obsResult?.extra != null && Object.keys(obsResult.extra).length > 0;
  const hasSubagents =
    Array.isArray(obsResult?.subagent_trajectory_ref) &&
    obsResult.subagent_trajectory_ref.length > 0;

  const isErrored = Boolean(
    anomalyLabel || toolCall.errored || toolCall.error != null
  );
  const canonicalType = toolCall.canonical?.type;
  const approval = toolCall.approval;

  return (
    <div
      className={`tool-call${expanded ? ' expanded' : ''}${isErrored ? ' has-error' : ''}`}
    >
      <button
        type="button"
        className="tool-call-header"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
      >
        <span className="tool-fn-name">{fnName}</span>
        {toolCall.tool_call_id && (
          <span className="tool-call-id">{toolCall.tool_call_id}</span>
        )}
        {toolCall.executor && (
          <span
            className="meta-pill"
            title={`${t('labelExecutor')}: ${toolCall.executor}`}
          >
            {toolCall.executor}
          </span>
        )}
        {canonicalType && canonicalType !== fnName && (
          <span className="meta-pill canonical">{canonicalType}</span>
        )}
        {approval && (
          <span
            className={`approval-badge ${approval.decision}`}
            title={`${t('labelApproval')}: ${approval.decision} (${approval.authority})`}
          >
            {approval.decision}
          </span>
        )}
        {isErrored && (
          <span className="error-pill">
            <span className="codicon codicon-error" />
            <span>{anomalyLabel || t('badgeError')}</span>
          </span>
        )}
        <span className="step-chevron" aria-hidden="true">
          ▶
        </span>
      </button>
      {expanded && (
        <div className="tool-call-body">
          {toolCall.error && (
            <div className="inline-error-box">
              <span className="codicon codicon-error" />
              <span>
                {toolCall.error.code ? `[${toolCall.error.code}] ` : ''}
                {toolCall.error.message || t('badgeError')}
              </span>
            </div>
          )}

          <CodeBlock label={t('labelArguments')} text={argsStr} />

          {hasTcExtra && (
            <CodeBlock
              label={t('labelExtra')}
              text={formatJson(toolCall.extra)}
              spaced
            />
          )}

          {hasObsContent &&
            (multimodalObs ? (
              <div className="code-block-group spaced">
                <div className="sub-label">
                  <span>{t('labelResult')}</span>
                  <CopyButton text={obsContentStr} title={t('labelCopy')} />
                </div>
                <ContentPartsView
                  content={obsResult!.content!}
                  renderMarkdown={renderMarkdown}
                  mediaMap={mediaMap}
                  onOpenImage={onOpenImage}
                />
              </div>
            ) : (
              <CodeBlock
                label={t('labelResult')}
                text={obsContentStr}
                spaced
              />
            ))}

          {hasObsExtra && (
            <CodeBlock
              label={t('labelResultExtra')}
              text={formatJson(obsResult!.extra)}
              spaced
            />
          )}

          {hasSubagents && (
            <>
              <div className="sub-label spaced">{t('labelSubagents')}</div>
              {obsResult!.subagent_trajectory_ref!.map((subRef, idx) => (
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
