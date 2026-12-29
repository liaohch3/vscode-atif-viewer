import type {
  AtifTrajectory,
  NormalizedTrajectory,
  ParsedAtifResult,
  TrajectoryRole,
} from './atifTypes';
import { locateV1StepLines } from './sourceLocator';
import { isAtifV2Text, parseAtifV2Document } from './v2Parser';

export function isAtifTrajectory(obj: unknown): obj is AtifTrajectory {
  if (!obj || typeof obj !== 'object') {
    return false;
  }
  const candidate = obj as Record<string, unknown>;
  return (
    typeof candidate.schema_version === 'string' &&
    (typeof candidate.session_id === 'string' ||
      typeof candidate.trajectory_id === 'string') &&
    candidate.agent !== null &&
    typeof candidate.agent === 'object' &&
    Array.isArray(candidate.steps)
  );
}

interface FlattenedEntry {
  trajectory: AtifTrajectory;
  embedded: boolean;
}

function attachStepLines(
  t: AtifTrajectory,
  lineMap: Map<string, number[]>,
  pathKey: string
): AtifTrajectory {
  const stepLines = lineMap.get(pathKey);
  if (!stepLines || stepLines.length === 0) {
    return { ...t, document_type: 'v1' };
  }
  return {
    ...t,
    document_type: 'v1',
    steps: t.steps.map((step, idx) =>
      stepLines[idx] !== undefined
        ? { ...step, sourceLine: stepLines[idx] }
        : step
    ),
  };
}

function flattenTrajectories(
  roots: Array<{ trajectory: AtifTrajectory; pathKey: string }>,
  lineMap: Map<string, number[]>
): FlattenedEntry[] {
  const result: FlattenedEntry[] = [];

  const visit = (t: AtifTrajectory, embedded: boolean, pathKey: string) => {
    const withLines = attachStepLines(t, lineMap, pathKey);
    result.push({ trajectory: withLines, embedded });
    if (Array.isArray(t.subagent_trajectories)) {
      t.subagent_trajectories.forEach((sub, subIdx) => {
        if (isAtifTrajectory(sub)) {
          visit(sub, true, `${pathKey}.sub.${subIdx}`);
        }
      });
    }
  };

  for (const root of roots) {
    visit(root.trajectory, false, root.pathKey);
  }

  return result;
}

function computeModelResolution(trajectory: AtifTrajectory): {
  allSameModel: boolean;
  resolvedModel: string | null;
} {
  let allSameModel = true;
  let seenModel: string | null = null;

  for (const step of trajectory.steps) {
    if (step.model_name) {
      if (seenModel === null) {
        seenModel = step.model_name;
      } else if (step.model_name !== seenModel) {
        allSameModel = false;
      }
    }
  }

  return {
    allSameModel,
    resolvedModel: allSameModel ? seenModel : null,
  };
}

function computeReferencedIds(entries: FlattenedEntry[]): {
  referencedTrajectoryIds: Set<string>;
  referencedSessionIds: Set<string>;
} {
  const referencedTrajectoryIds = new Set<string>();
  const referencedSessionIds = new Set<string>();

  for (const entry of entries) {
    for (const step of entry.trajectory.steps) {
      const results = step.observation?.results;
      if (!results) {
        continue;
      }
      for (const r of results) {
        if (!r.subagent_trajectory_ref) {
          continue;
        }
        for (const ref of r.subagent_trajectory_ref) {
          if (ref.trajectory_id) {
            referencedTrajectoryIds.add(ref.trajectory_id);
          }
          if (ref.session_id) {
            referencedSessionIds.add(ref.session_id);
          }
        }
      }
    }
  }

  return { referencedTrajectoryIds, referencedSessionIds };
}

function isReferencedByOther(
  target: AtifTrajectory,
  entries: FlattenedEntry[]
): boolean {
  for (const other of entries) {
    if (other.trajectory === target) {
      continue;
    }
    for (const step of other.trajectory.steps) {
      const results = step.observation?.results;
      if (!results) {
        continue;
      }
      for (const r of results) {
        if (!r.subagent_trajectory_ref) {
          continue;
        }
        for (const ref of r.subagent_trajectory_ref) {
          if (
            (ref.trajectory_id &&
              target.trajectory_id &&
              ref.trajectory_id === target.trajectory_id) ||
            (ref.session_id &&
              target.session_id &&
              ref.session_id === target.session_id)
          ) {
            return true;
          }
        }
      }
    }
  }
  return false;
}

export function parseAtifDocument(jsonText: string): ParsedAtifResult {
  const v2Mode = isAtifV2Text(jsonText);
  if (v2Mode) {
    return parseAtifV2Document(jsonText, v2Mode);
  }

  let data: unknown;
  try {
    data = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      errorTitle: 'Invalid JSON',
      errorMessage:
        'This file does not contain valid JSON or ATIF v2.0 JSONL. Please check the file for syntax errors.',
    };
  }

  const roots: Array<{ trajectory: AtifTrajectory; pathKey: string }> = [];
  if (Array.isArray(data)) {
    data.forEach((item, idx) => {
      if (isAtifTrajectory(item)) {
        roots.push({ trajectory: item, pathKey: String(idx) });
      }
    });
    if (roots.length === 0) {
      return {
        ok: false,
        errorTitle: 'Not an ATIF Trajectory',
        errorMessage:
          'This JSON array does not contain any valid ATIF trajectories. Each trajectory requires: schema_version, session_id or trajectory_id, agent, and steps fields.',
      };
    }
  } else if (isAtifTrajectory(data)) {
    roots.push({ trajectory: data, pathKey: '' });
  } else {
    return {
      ok: false,
      errorTitle: 'Not an ATIF Trajectory',
      errorMessage:
        'This JSON file does not appear to be a valid ATIF trajectory. An ATIF file requires at minimum: schema_version, session_id or trajectory_id, agent, and steps fields.',
    };
  }

  const lineMap = locateV1StepLines(jsonText);
  const flattened = flattenTrajectories(roots, lineMap);
  const sessionMap: Record<string, number> = {};
  const trajectoryIdMap: Record<string, number> = {};

  flattened.forEach((entry, index) => {
    if (entry.trajectory.session_id && !(entry.trajectory.session_id in sessionMap)) {
      sessionMap[entry.trajectory.session_id] = index;
    }
    if (
      entry.trajectory.trajectory_id &&
      !(entry.trajectory.trajectory_id in trajectoryIdMap)
    ) {
      trajectoryIdMap[entry.trajectory.trajectory_id] = index;
    }
  });

  const { referencedTrajectoryIds, referencedSessionIds } =
    computeReferencedIds(flattened);

  const trajectories: NormalizedTrajectory[] = flattened.map((entry, index) => {
    const t = entry.trajectory;
    let role: TrajectoryRole = 'parent';
    if (entry.embedded) {
      role = 'embedded';
    } else if (
      ((t.trajectory_id && referencedTrajectoryIds.has(t.trajectory_id)) ||
        (t.session_id && referencedSessionIds.has(t.session_id))) &&
      isReferencedByOther(t, flattened)
    ) {
      role = 'sub';
    }

    const { allSameModel, resolvedModel } = computeModelResolution(t);
    const paneId = flattened.length === 1 ? 'single' : `traj-${index}`;

    return {
      index,
      paneId,
      trajectory: t,
      embedded: entry.embedded,
      role,
      allSameModel,
      resolvedModel,
    };
  });

  return {
    ok: true,
    trajectories,
    sessionMap,
    trajectoryIdMap,
  };
}
