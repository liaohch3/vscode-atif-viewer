import React from 'react';
import type { AtifFinalMetrics } from '../../../shared/atifTypes';
import { formatNum } from '../../../shared/formatters';
import { useI18n } from '../i18n/I18nContext';

interface MetricsBarProps {
  metrics?: AtifFinalMetrics;
  toolCount: number;
  errorCount: number;
  errorsOnly: boolean;
  toolsOpen: boolean;
  onToggleTools: () => void;
  onToggleErrorsOnly: () => void;
}

export const MetricsBar: React.FC<MetricsBarProps> = ({
  metrics,
  toolCount,
  errorCount,
  errorsOnly,
  toolsOpen,
  onToggleTools,
  onToggleErrorsOnly,
}) => {
  const { t } = useI18n();

  return (
    <div className="metrics-bar">
      {toolCount > 0 && (
        <button
          type="button"
          className={`metric-card clickable tools-metric${toolsOpen ? ' active' : ''}`}
          aria-expanded={toolsOpen}
          onClick={onToggleTools}
        >
          <div className="metric-label">
            {t('metricsTools')}{' '}
            <span
              className={`codicon ${toolsOpen ? 'codicon-chevron-up' : 'codicon-chevron-down'}`}
            />
          </div>
          <div className="metric-value">{toolCount}</div>
        </button>
      )}
      {metrics?.total_steps != null && (
        <div className="metric-card">
          <div className="metric-label">{t('metricsSteps')}</div>
          <div className="metric-value">{metrics.total_steps}</div>
        </div>
      )}
      {errorCount > 0 && (
        <button
          type="button"
          className={`metric-card clickable error-metric${errorsOnly ? ' active' : ''}`}
          aria-pressed={errorsOnly}
          onClick={onToggleErrorsOnly}
        >
          <div className="metric-label">{t('metricsErrors')}</div>
          <div className="metric-value error-value">{errorCount}</div>
        </button>
      )}
      {metrics?.total_prompt_tokens != null && (
        <div className="metric-card">
          <div className="metric-label">{t('metricsPromptTokens')}</div>
          <div className="metric-value">
            {formatNum(metrics.total_prompt_tokens)}
          </div>
        </div>
      )}
      {metrics?.total_completion_tokens != null && (
        <div className="metric-card">
          <div className="metric-label">{t('metricsCompletionTokens')}</div>
          <div className="metric-value">
            {formatNum(metrics.total_completion_tokens)}
          </div>
        </div>
      )}
      {metrics?.total_cached_tokens != null && (
        <div className="metric-card">
          <div className="metric-label">{t('metricsCachedTokens')}</div>
          <div className="metric-value">
            {formatNum(metrics.total_cached_tokens)}
          </div>
        </div>
      )}
      {metrics?.total_cache_write_tokens != null && (
        <div className="metric-card">
          <div className="metric-label">{t('metricsCacheWriteTokens')}</div>
          <div className="metric-value">
            {formatNum(metrics.total_cache_write_tokens)}
          </div>
        </div>
      )}
      {metrics?.total_reasoning_tokens != null && (
        <div className="metric-card">
          <div className="metric-label">{t('metricsReasoningTokens')}</div>
          <div className="metric-value">
            {formatNum(metrics.total_reasoning_tokens)}
          </div>
        </div>
      )}
      {metrics?.total_llm_calls != null && (
        <div className="metric-card">
          <div className="metric-label">{t('metricsLlmCalls')}</div>
          <div className="metric-value">
            {formatNum(metrics.total_llm_calls)}
          </div>
        </div>
      )}
      {metrics?.total_cost_usd != null && (
        <div
          className="metric-card"
          title={metrics.cost_source ? `source: ${metrics.cost_source}` : undefined}
        >
          <div className="metric-label">{t('metricsTotalCost')}</div>
          <div className="metric-value">
            ${metrics.total_cost_usd.toFixed(5)}
          </div>
        </div>
      )}
    </div>
  );
};
