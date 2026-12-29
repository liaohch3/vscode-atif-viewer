import React from 'react';
import type {
  NormalizedTrajectory,
  TrajectoryRole,
} from '../../../shared/atifTypes';
import { truncate } from '../../../shared/formatters';
import { useI18n } from '../i18n/I18nContext';
import type { TranslationKey } from '../i18n/translations';

interface TrajectoryTabsProps {
  trajectories: NormalizedTrajectory[];
  activeIndex: number;
  onSelect: (index: number) => void;
}

const ROLE_LABEL_KEY: Record<TrajectoryRole, TranslationKey> = {
  parent: 'badgeParent',
  embedded: 'badgeEmbedded',
  sub: 'badgeSub',
  retry: 'badgeRetry',
  rewind: 'badgeRewind',
  fork: 'badgeFork',
  compaction: 'badgeCompaction',
  candidate: 'badgeCandidate',
  continuation: 'badgeContinuation',
};

export const TrajectoryTabs: React.FC<TrajectoryTabsProps> = ({
  trajectories,
  activeIndex,
  onSelect,
}) => {
  const { t } = useI18n();

  return (
    <div className="trajectory-tabs" role="tablist">
      {trajectories.map((item) => {
        const { index, paneId, trajectory, role } = item;
        const tabId =
          trajectory.trajectory_id ||
          trajectory.session_id ||
          `Agent ${index + 1}`;
        const isActive = index === activeIndex;

        return (
          <button
            key={paneId}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`trajectory-tab${isActive ? ' active' : ''}`}
            onClick={() => onSelect(index)}
          >
            <span className="tab-agent">
              {trajectory.agent.name || `Agent ${index + 1}`}
            </span>
            <span className="tab-session">{truncate(tabId, 14)}</span>
            <span className={`tab-badge ${role}`}>
              {t(ROLE_LABEL_KEY[role] ?? 'badgeSub')}
            </span>
          </button>
        );
      })}
    </div>
  );
};
