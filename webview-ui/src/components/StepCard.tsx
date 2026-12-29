import React from 'react';
import type { StepAnomalyInfo } from '../../../shared/anomalies';
import type {
  AtifStep,
  NormalizedTrajectory,
} from '../../../shared/atifTypes';
import { isUtilityStep } from '../../../shared/filters';
import {
  formatNum,
  formatStepLocalTime,
  getMatchedObservationMap,
  getPreview,
  getStandaloneObservations,
  getStepDisplayDuration,
} from '../../../shared/formatters';
import { getStepSkills } from '../../../shared/skills';
import { useI18n } from '../i18n/I18nContext';
import { postToExtension } from '../vscodeApi';
import { ContentPartsView } from './ContentPartsView';
import { MarkdownContent } from './MarkdownContent';
import { ObservationItem } from './ObservationItem';
import { ToolCallItem } from './ToolCallItem';

interface StepCardProps {
  step: AtifStep;
  index: number;
  steps: AtifStep[];
  allSameModel: boolean;
  spansMultipleDays: boolean;
  expanded: boolean;
  focused: boolean;
  hidden: boolean;
  dimmed: boolean;
  anomaly: StepAnomalyInfo;
  renderMarkdown: boolean;
  mediaMap: Record<string, string>;
  onOpenImage: (src: string, caption?: string) => void;
  onToggle: () => void;
  trajectories: NormalizedTrajectory[];
  sessionMap: Record<string, number>;
  trajectoryIdMap: Record<string, number>;
  onJumpToTrajectory: (targetIndex: number) => void;
  cardRef?: React.Ref<HTMLDivElement>;
}

export const StepCard: React.FC<StepCardProps> = ({
  step,
  index,
  steps,
  allSameModel,
  spansMultipleDays,
  expanded,
  focused,
  hidden,
  dimmed,
  anomaly,
  renderMarkdown,
  mediaMap,
  onOpenImage,
  onToggle,
  trajectories,
  sessionMap,
  trajectoryIdMap,
  onJumpToTrajectory,
  cardRef,
}) => {
  const { t } = useI18n();
  const source = step.source || 'unknown';
  const isUtility = isUtilityStep(step);
  const stepSkills = getStepSkills(step);
  const standaloneObs = getStandaloneObservations(step);
  const matchedObsMap = getMatchedObservationMap(step);
  const duration = getStepDisplayDuration(step, index, steps);
  const localTime = formatStepLocalTime(step.timestamp, spansMultipleDays);
  const eventType =
    step.extra && typeof step.extra.event_type === 'string'
      ? step.extra.event_type
      : null;

  const classNames = ['step'];
  if (expanded) classNames.push('expanded');
  if (focused) classNames.push('active-step');
  if (anomaly.hasError) classNames.push('has-error');
  if (step.is_copied_context) classNames.push('copied-context');
  if (hidden) classNames.push('utility-hidden');
  else if (dimmed) classNames.push('dimmed');

  const toolCalls = Array.isArray(step.tool_calls) ? step.tool_calls : [];
  const anomalyTooltip = anomaly.reasons
    .map((r) => r.detail || r.kind)
    .join('; ');

  const compactionTargetIndex = step.compaction?.compaction_trajectory_id
    ? trajectoryIdMap[step.compaction.compaction_trajectory_id]
    : undefined;

  const handleHeaderKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onToggle();
    }
  };

  return (
    <div ref={cardRef} className={classNames.join(' ')}>
      <div
        className="step-header"
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        onClick={onToggle}
        onKeyDown={handleHeaderKeyDown}
      >
        <span className="step-number">#{step.step_id ?? index + 1}</span>
        <span className="source-badge-slot">
          <span className={`source-badge ${source}`}>{source}</span>
        </span>
        {step.is_copied_context && (
          <span className="copied-context-badge">
            {t('badgeCopiedContext')}
          </span>
        )}
        {isUtility && (
          <span className="utility-icon" title={t('titleUtilityStep')}>
            <span className="codicon codicon-wrench" />
          </span>
        )}
        {step.llm_call_count === 0 ? (
          <span
            className="llm-count-badge deterministic"
            title={t('titleDeterministic')}
          >
            {t('badgeDeterministic')}
          </span>
        ) : (
          step.llm_call_count != null &&
          step.llm_call_count > 1 && (
            <span
              className="llm-count-badge"
              title={t('titleAggregatedLlm', { count: step.llm_call_count })}
            >
              {t('badgeLlmCalls', { count: step.llm_call_count })}
            </span>
          )
        )}
        {step.model_name && !allSameModel && (
          <span className="model-badge">{step.model_name}</span>
        )}
        {step.reasoning_effort != null && (
          <span className="meta-pill">effort: {step.reasoning_effort}</span>
        )}
        {step.stop_reason && step.stop_reason !== 'completed' && (
          <span
            className={`stop-reason-badge${
              ['errored', 'timed_out', 'refused', 'context_limit'].includes(
                step.stop_reason
              )
                ? ' error'
                : ''
            }`}
          >
            {step.stop_reason}
          </span>
        )}
        {eventType && (
          <span className="event-type-badge" title="event_type">
            {eventType}
          </span>
        )}
        {anomaly.hasError && (
          <span
            className="error-pill"
            title={anomalyTooltip || t('titleAnomaly')}
          >
            <span className="codicon codicon-error" />
            <span>{t('badgeError')}</span>
          </span>
        )}
        <span className="step-preview">
          {getPreview(
            step.message ?? step.reasoning_content ?? step.compaction?.summary
          )}
        </span>
        <span className="step-indicators">
          {step.message != null && step.message !== '' && (
            <span className="step-indicator" title={t('titleMessage')}>
              <span className="step-indicator-icon codicon codicon-comment" />
            </span>
          )}
          {step.reasoning_content && (
            <span className="step-indicator" title={t('titleReasoning')}>
              <span className="step-indicator-icon codicon codicon-lightbulb" />
            </span>
          )}
          {toolCalls.length > 0 && (
            <span className="step-indicator" title={t('titleToolCalls')}>
              <span className="step-indicator-icon codicon codicon-tools" />
              <span className="step-indicator-count">{toolCalls.length}</span>
            </span>
          )}
          {standaloneObs.length > 0 && (
            <span className="step-indicator" title={t('titleObservation')}>
              <span className="step-indicator-icon codicon codicon-eye" />
            </span>
          )}
          {stepSkills.length > 0 && (
            <span
              className="step-indicator skill-indicator"
              title={`Skill${stepSkills.length > 1 ? 's' : ''}: ${stepSkills.join(', ')}`}
            >
              <span className="step-indicator-icon codicon codicon-mortar-board" />
              <span className="step-indicator-count">{stepSkills.length}</span>
            </span>
          )}
        </span>
        {localTime && (
          <span
            className="step-clock"
            title={t('labelLocalTime', { time: localTime.full })}
          >
            {localTime.short}
          </span>
        )}
        {duration !== null && (
          <span className="step-timestamp">{duration}</span>
        )}
        {step.sourceLine != null && (
          <button
            type="button"
            className="jump-source-btn"
            title={t('labelJumpToSource', { line: step.sourceLine })}
            aria-label={t('labelJumpToSource', { line: step.sourceLine })}
            onClick={(e) => {
              e.stopPropagation();
              postToExtension({ type: 'revealLine', line: step.sourceLine! });
            }}
          >
            <span className="codicon codicon-go-to-file" />
          </button>
        )}
        <span className="step-chevron" aria-hidden="true">
          ▶
        </span>
      </div>

      {expanded && (
        <div className="step-body">
          {step.error && (
            <div className="section">
              <div className="section-title error-title">
                {t('sectionError')}
              </div>
              <div className="inline-error-box">
                <span className="codicon codicon-error" />
                <span>
                  {step.error.code ? `[${step.error.code}] ` : ''}
                  {step.error.message || t('badgeError')}
                </span>
              </div>
            </div>
          )}

          {step.message != null && step.message !== '' && (
            <div className="section">
              <div className="section-title">{t('sectionMessage')}</div>
              <ContentPartsView
                content={step.message}
                renderMarkdown={renderMarkdown}
                mediaMap={mediaMap}
                onOpenImage={onOpenImage}
              />
            </div>
          )}

          {step.reasoning_content && (
            <div className="section">
              <div className="section-title">
                <span>{t('sectionReasoning')}</span>
                {step.reasoning_summarized && (
                  <span className="reasoning-meta-badge">
                    {t('badgeSummarized')}
                  </span>
                )}
              </div>
              <div className="reasoning-content">
                <MarkdownContent
                  text={step.reasoning_content}
                  enabled={renderMarkdown}
                />
              </div>
            </div>
          )}

          {step.compaction && (
            <div className="section">
              <div className="section-title">{t('sectionCompaction')}</div>
              <div className="compaction-box">
                <div className="compaction-meta">
                  {step.compaction.trigger && (
                    <span>
                      {t('labelCompactionTrigger')}:{' '}
                      <strong>{step.compaction.trigger}</strong>
                    </span>
                  )}
                  {step.compaction.boundary && (
                    <span>
                      {t('labelCompactionBoundary')}:{' '}
                      <strong>{step.compaction.boundary}</strong>
                    </span>
                  )}
                  {step.compaction.step_id_start != null && (
                    <span>
                      {t('labelCompactionRange')}:{' '}
                      <strong>
                        #{step.compaction.step_id_start}–#
                        {step.compaction.step_id_end ??
                          step.compaction.step_id_start}
                      </strong>
                    </span>
                  )}
                  {(step.compaction.tokens_before != null ||
                    step.compaction.tokens_after != null) && (
                    <span>
                      {t('labelCompactionTokens')}:{' '}
                      <strong>
                        {step.compaction.tokens_before != null
                          ? formatNum(step.compaction.tokens_before)
                          : '?'}{' '}
                        →{' '}
                        {step.compaction.tokens_after != null
                          ? formatNum(step.compaction.tokens_after)
                          : '?'}
                      </strong>
                    </span>
                  )}
                </div>
                {step.compaction.summary && (
                  <MarkdownContent
                    text={step.compaction.summary}
                    enabled={renderMarkdown}
                    className="compaction-summary"
                  />
                )}
                {compactionTargetIndex !== undefined && (
                  <button
                    type="button"
                    className="subagent-link"
                    onClick={() => onJumpToTrajectory(compactionTargetIndex)}
                  >
                    <span className="link-icon" aria-hidden="true">
                      🔗
                    </span>
                    <span className="link-label">
                      {t('labelCompactionTrajectory')}
                    </span>
                    <span className="link-detail">
                      {step.compaction.compaction_trajectory_id}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}

          {toolCalls.length > 0 && (
            <div className="section">
              <div className="section-title">
                {t('sectionToolCalls', { count: toolCalls.length })}
              </div>
              {toolCalls.map((tc, tcIdx) => (
                <ToolCallItem
                  key={tc.tool_call_id || `${index}-tc-${tcIdx}`}
                  toolCall={tc}
                  obsResult={
                    tc.tool_call_id ? matchedObsMap[tc.tool_call_id] : undefined
                  }
                  anomalyLabel={
                    tc.tool_call_id
                      ? anomaly.erroredToolCallIds[tc.tool_call_id]
                      : undefined
                  }
                  renderMarkdown={renderMarkdown}
                  mediaMap={mediaMap}
                  onOpenImage={onOpenImage}
                  trajectories={trajectories}
                  sessionMap={sessionMap}
                  trajectoryIdMap={trajectoryIdMap}
                  onJumpToTrajectory={onJumpToTrajectory}
                />
              ))}
            </div>
          )}

          {standaloneObs.length > 0 && (
            <div className="section">
              <div className="section-title">{t('sectionObservation')}</div>
              {standaloneObs.map((result, obsIdx) => (
                <ObservationItem
                  key={result.source_call_id || `${index}-obs-${obsIdx}`}
                  result={result}
                  renderMarkdown={renderMarkdown}
                  mediaMap={mediaMap}
                  onOpenImage={onOpenImage}
                  trajectories={trajectories}
                  sessionMap={sessionMap}
                  trajectoryIdMap={trajectoryIdMap}
                  onJumpToTrajectory={onJumpToTrajectory}
                />
              ))}
            </div>
          )}

          {step.metrics && (
            <div className="section">
              <div className="section-title">{t('sectionMetrics')}</div>
              <div className="step-metrics">
                {step.metrics.prompt_tokens != null && (
                  <div className="step-metric">
                    <span className="step-metric-label">
                      {t('labelPrompt')}:{' '}
                    </span>
                    <span className="step-metric-value">
                      {formatNum(step.metrics.prompt_tokens)}
                    </span>
                  </div>
                )}
                {step.metrics.completion_tokens != null && (
                  <div className="step-metric">
                    <span className="step-metric-label">
                      {t('labelCompletion')}:{' '}
                    </span>
                    <span className="step-metric-value">
                      {formatNum(step.metrics.completion_tokens)}
                    </span>
                  </div>
                )}
                {step.metrics.cached_tokens != null && (
                  <div className="step-metric">
                    <span className="step-metric-label">
                      {t('labelCached')}:{' '}
                    </span>
                    <span className="step-metric-value">
                      {formatNum(step.metrics.cached_tokens)}
                    </span>
                  </div>
                )}
                {step.metrics.cache_write_tokens != null && (
                  <div className="step-metric">
                    <span className="step-metric-label">
                      {t('labelCacheWrite')}:{' '}
                    </span>
                    <span className="step-metric-value">
                      {formatNum(step.metrics.cache_write_tokens)}
                    </span>
                  </div>
                )}
                {step.metrics.reasoning_tokens != null && (
                  <div className="step-metric">
                    <span className="step-metric-label">
                      {t('labelReasoning')}:{' '}
                    </span>
                    <span className="step-metric-value">
                      {formatNum(step.metrics.reasoning_tokens)}
                    </span>
                  </div>
                )}
                {step.metrics.duration_ms != null && (
                  <div className="step-metric">
                    <span className="step-metric-label">
                      {t('labelDuration')}:{' '}
                    </span>
                    <span className="step-metric-value">
                      {(step.metrics.duration_ms / 1000).toFixed(2)}s
                    </span>
                  </div>
                )}
                {step.metrics.time_to_first_token_ms != null && (
                  <div className="step-metric">
                    <span className="step-metric-label">
                      {t('labelTtft')}:{' '}
                    </span>
                    <span className="step-metric-value">
                      {formatNum(Math.round(step.metrics.time_to_first_token_ms))}
                      ms
                    </span>
                  </div>
                )}
                {step.metrics.cost_usd != null && (
                  <div className="step-metric">
                    <span className="step-metric-label">
                      {t('labelCost')}:{' '}
                    </span>
                    <span className="step-metric-value">
                      ${step.metrics.cost_usd.toFixed(5)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
