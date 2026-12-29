import React from 'react';
import type { NormalizedTrajectory } from '../../../shared/atifTypes';
import {
  formatElapsed,
  formatLocalDateTime,
  getFirstTimestamp,
  getLastTimestamp,
  truncate,
} from '../../../shared/formatters';
import { useI18n } from '../i18n/I18nContext';

interface TrajectoryHeaderProps {
  item: NormalizedTrajectory;
}

export const TrajectoryHeader: React.FC<TrajectoryHeaderProps> = ({ item }) => {
  const { t } = useI18n();
  const { trajectory, allSameModel, resolvedModel } = item;
  const startTs = trajectory.start_time || getFirstTimestamp(trajectory.steps);
  const endTs = trajectory.end_time || (startTs ? getLastTimestamp(trajectory.steps) : null);
  const startFormatted = startTs ? formatLocalDateTime(startTs) : null;
  const elapsed =
    trajectory.final_metrics?.total_duration_ms != null
      ? formatElapsed(trajectory.final_metrics.total_duration_ms)
      : startTs && endTs
        ? formatElapsed(new Date(endTs).getTime() - new Date(startTs).getTime())
        : null;

  let modelLabel: string | null = null;
  if (trajectory.agent.model_name) {
    if (
      allSameModel &&
      resolvedModel &&
      resolvedModel !== trajectory.agent.model_name
    ) {
      modelLabel = `${trajectory.agent.model_name} → ${resolvedModel}`;
    } else {
      modelLabel = trajectory.agent.model_name;
    }
  } else if (allSameModel && resolvedModel) {
    modelLabel = resolvedModel;
  }

  const env = trajectory.environments?.[0];
  const envSummary = env
    ? [env.os, env.cwd, env.vcs?.branch ? `git:${env.vcs.branch}` : null]
        .filter(Boolean)
        .join(' · ')
    : null;

  return (
    <div className="header">
      <div className="header-title-row">
        <h1>
          {trajectory.agent.name || t('unknownAgent')}{' '}
          {t('trajectoryTitleSuffix')}
        </h1>
        <span className="schema-pill">{trajectory.schema_version}</span>
        {trajectory.document_type === 'events' && (
          <span className="schema-pill events">events</span>
        )}
        {trajectory.status && (
          <span className={`status-badge ${trajectory.status}`}>
            {trajectory.status}
          </span>
        )}
      </div>
      <div className="header-meta">
        <span>
          {t('agent')}: {trajectory.agent.version || '?'}
        </span>
        {modelLabel && (
          <span>
            {t('model')}: {modelLabel}
          </span>
        )}
        {trajectory.trajectory_id && (
          <span>
            {t('trajectory')}:{' '}
            <code>{truncate(trajectory.trajectory_id, 24)}</code>
          </span>
        )}
        {trajectory.session_id && (
          <span>
            {t('session')}: <code>{truncate(trajectory.session_id, 24)}</code>
          </span>
        )}
        {startFormatted && (
          <span>
            {t('started')}: {startFormatted}
          </span>
        )}
        {elapsed && (
          <span>
            {t('duration')}: {elapsed}
          </span>
        )}
        {envSummary && (
          <span>
            {t('environment')}: <code>{envSummary}</code>
          </span>
        )}
        {trajectory.continued_trajectory_ref && (
          <span>
            {t('continues')}{' '}
            <code>{truncate(trajectory.continued_trajectory_ref, 30)}</code>
          </span>
        )}
      </div>
      {trajectory.tags && trajectory.tags.length > 0 && (
        <div className="header-tags">
          {trajectory.tags.map((tag) => (
            <span key={tag} className="tag-pill">
              {tag}
            </span>
          ))}
        </div>
      )}
      {trajectory.error && (
        <div className="inline-error-box header-error">
          <span className="codicon codicon-error" />
          <span>
            {trajectory.error.code ? `[${trajectory.error.code}] ` : ''}
            {trajectory.error.message || t('badgeError')}
          </span>
        </div>
      )}
    </div>
  );
};
