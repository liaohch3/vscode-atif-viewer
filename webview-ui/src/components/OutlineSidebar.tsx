import React, { useEffect, useRef } from 'react';
import type { StepAnomalyInfo } from '../../../shared/anomalies';
import type { AtifStep } from '../../../shared/atifTypes';
import {
  formatStepLocalTime,
  getPreview,
  getToolCallName,
} from '../../../shared/formatters';
import { useI18n } from '../i18n/I18nContext';

interface OutlineItemData {
  step: AtifStep;
  index: number;
  hidden: boolean;
  dimmed: boolean;
  anomaly: StepAnomalyInfo;
}

interface OutlineSidebarProps {
  items: OutlineItemData[];
  spansMultipleDays: boolean;
  focusedIndex: number;
  errorCount: number;
  isDrawer: boolean;
  onClose: () => void;
  onSelectStep: (index: number) => void;
  onJumpNextError: () => void;
}

export const OutlineSidebar: React.FC<OutlineSidebarProps> = ({
  items,
  spansMultipleDays,
  focusedIndex,
  errorCount,
  isDrawer,
  onClose,
  onSelectStep,
  onJumpNextError,
}) => {
  const { t } = useI18n();
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest' });
  }, [focusedIndex]);

  const visibleItems = items.filter((item) => !item.hidden);
  const matchingCount = visibleItems.filter((item) => !item.dimmed).length;

  const sidebar = (
    <aside
      className={`outline-sidebar ${isDrawer ? 'drawer' : 'docked'}`}
      aria-label={t('outlineTitle')}
    >
      <div className="outline-header">
        <div className="outline-title-row">
          <span className="outline-title">{t('outlineTitle')}</span>
          <span className="outline-header-right">
            <span className="outline-count">
              {matchingCount}/{visibleItems.length}
            </span>
            <button
              type="button"
              className="outline-close-btn"
              title={t('labelClose')}
              aria-label={t('labelClose')}
              onClick={onClose}
            >
              <span className="codicon codicon-close" />
            </button>
          </span>
        </div>
        {errorCount > 0 && (
          <button
            type="button"
            className="outline-error-jump-btn"
            onClick={onJumpNextError}
          >
            <span className="codicon codicon-error" />
            <span>
              {t('outlineNextError')} ({errorCount})
            </span>
          </button>
        )}
      </div>

      <div className="outline-list">
        {visibleItems.length === 0 ? (
          <div className="outline-empty">{t('outlineEmpty')}</div>
        ) : (
          visibleItems.map((item) => {
            const { step, index, dimmed, anomaly } = item;
            const role = step.source || 'unknown';
            const isActive = index === focusedIndex;
            const msgPreview = getPreview(
              step.message ?? step.reasoning_content
            );
            const fallbackTool =
              !msgPreview && step.tool_calls && step.tool_calls.length > 0
                ? getToolCallName(step.tool_calls[0])
                : '';
            const label =
              msgPreview || fallbackTool || step.compaction?.trigger || role;
            const localTime = formatStepLocalTime(
              step.timestamp,
              spansMultipleDays
            );

            return (
              <button
                key={step.step_id ?? index}
                ref={isActive ? activeRef : null}
                type="button"
                className={`outline-item${isActive ? ' active' : ''}${dimmed ? ' dimmed' : ''}${anomaly.hasError ? ' has-error' : ''}`}
                title={
                  localTime
                    ? `${t('labelLocalTime', { time: localTime.full })} — ${label}`
                    : label
                }
                onClick={() => onSelectStep(index)}
              >
                <span className={`outline-role-dot ${role}`} />
                <span className="outline-step-id">
                  #{step.step_id ?? index + 1}
                </span>
                <span className="outline-step-text">{label}</span>
                {anomaly.hasError && (
                  <span
                    className="outline-error-dot"
                    title={t('titleAnomaly')}
                  />
                )}
              </button>
            );
          })
        )}
      </div>

      <div className="outline-footer">{t('outlineHint')}</div>
    </aside>
  );

  if (isDrawer) {
    return (
      <>
        <div
          className="outline-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
        {sidebar}
      </>
    );
  }

  return sidebar;
};
