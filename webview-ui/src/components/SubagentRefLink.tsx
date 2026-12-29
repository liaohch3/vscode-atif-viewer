import React from 'react';
import type {
  AtifSubagentRef,
  NormalizedTrajectory,
} from '../../../shared/atifTypes';
import { formatJson, truncate } from '../../../shared/formatters';
import { postToExtension } from '../vscodeApi';

interface SubagentRefLinkProps {
  subRef: AtifSubagentRef;
  trajectories: NormalizedTrajectory[];
  sessionMap: Record<string, number>;
  trajectoryIdMap: Record<string, number>;
  onJumpToTrajectory: (targetIndex: number) => void;
}

export const SubagentRefLink: React.FC<SubagentRefLinkProps> = ({
  subRef,
  trajectories,
  sessionMap,
  trajectoryIdMap,
  onJumpToTrajectory,
}) => {
  const trajectoryId = subRef.trajectory_id || '';
  const sessionId = subRef.session_id || '';
  const trajPath = subRef.trajectory_path || '';

  let inlineIndex: number | undefined = trajectoryId
    ? trajectoryIdMap[trajectoryId]
    : undefined;
  if (inlineIndex === undefined && sessionId) {
    inlineIndex = sessionMap[sessionId];
  }

  const displayId = trajectoryId || sessionId || '';

  if (inlineIndex !== undefined && trajectories[inlineIndex]) {
    const target = trajectories[inlineIndex].trajectory;
    return (
      <button
        type="button"
        className="subagent-link"
        onClick={() => onJumpToTrajectory(inlineIndex)}
      >
        <span className="link-icon" aria-hidden="true">
          🔗
        </span>
        <span className="link-label">{target.agent.name || 'Subagent'}</span>
        <span className="link-detail">{truncate(displayId, 20)}</span>
      </button>
    );
  }

  return (
    <div className="subagent-external">
      {displayId && (
        <div className="subagent-external-id">
          {trajectoryId ? 'Trajectory' : 'Session'}:{' '}
          <code>{truncate(displayId, 30)}</code>
        </div>
      )}
      {trajPath && (
        <button
          type="button"
          className="subagent-file-link"
          onClick={() =>
            postToExtension({ type: 'openFile', path: trajPath })
          }
        >
          📂 Open {trajPath}
        </button>
      )}
      {subRef.extra && Object.keys(subRef.extra).length > 0 && (
        <div className="code-block compact">{formatJson(subRef.extra)}</div>
      )}
    </div>
  );
};
