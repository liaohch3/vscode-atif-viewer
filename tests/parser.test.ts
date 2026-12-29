import { describe, expect, it } from 'vitest';
import { isAtifTrajectory, parseAtifDocument } from '../shared/parser';

describe('parser', () => {
  it('returns error for invalid JSON', () => {
    const result = parseAtifDocument('{ invalid json');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errorTitle).toBe('Invalid JSON');
    }
  });

  it('returns error for non-ATIF object', () => {
    const result = parseAtifDocument(JSON.stringify({ hello: 'world' }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errorTitle).toBe('Not an ATIF Trajectory');
    }
  });

  it('returns error for array with no valid ATIF entries', () => {
    const result = parseAtifDocument(JSON.stringify([{ foo: 1 }, 'bar']));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errorTitle).toBe('Not an ATIF Trajectory');
    }
  });

  it('accepts trajectory_id-only trajectory without session_id', () => {
    const doc = {
      schema_version: 'ATIF-v1.7',
      trajectory_id: 'only-traj-id',
      agent: { name: 'solo-agent', version: '1.0.0' },
      steps: [{ step_id: 1, source: 'user', message: 'hi' }],
    };
    expect(isAtifTrajectory(doc)).toBe(true);
    const result = parseAtifDocument(JSON.stringify(doc));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.trajectories).toHaveLength(1);
      expect(result.trajectories[0].paneId).toBe('single');
      expect(result.trajectories[0].role).toBe('parent');
      expect(result.trajectoryIdMap['only-traj-id']).toBe(0);
    }
  });

  it('flattens embedded subagent_trajectories recursively and assigns roles', () => {
    const doc = [
      {
        schema_version: 'ATIF-v1.7',
        trajectory_id: 'parent-1',
        session_id: 'sess-parent',
        agent: { name: 'parent', model_name: 'auto' },
        subagent_trajectories: [
          {
            schema_version: 'ATIF-v1.7',
            trajectory_id: 'emb-1',
            agent: { name: 'embedded-child' },
            subagent_trajectories: [
              {
                schema_version: 'ATIF-v1.7',
                trajectory_id: 'emb-grandchild',
                agent: { name: 'embedded-grandchild' },
                steps: [],
              },
            ],
            steps: [],
          },
        ],
        steps: [
          {
            step_id: 1,
            source: 'agent',
            model_name: 'gpt-5-codex',
            observation: {
              results: [
                {
                  subagent_trajectory_ref: [
                    { trajectory_id: 'emb-1' },
                    { session_id: 'sess-sub' },
                  ],
                },
              ],
            },
          },
          {
            step_id: 2,
            source: 'agent',
            model_name: 'gpt-5-codex',
          },
        ],
      },
      {
        schema_version: 'ATIF-v1.7',
        session_id: 'sess-sub',
        agent: { name: 'array-sub' },
        steps: [
          { step_id: 1, source: 'agent', model_name: 'model-a' },
          { step_id: 2, source: 'agent', model_name: 'model-b' },
        ],
      },
    ];

    const result = parseAtifDocument(JSON.stringify(doc));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.trajectories).toHaveLength(4);
      expect(result.trajectories.map((t) => t.role)).toEqual([
        'parent',
        'embedded',
        'embedded',
        'sub',
      ]);
      expect(result.trajectories.map((t) => t.paneId)).toEqual([
        'traj-0',
        'traj-1',
        'traj-2',
        'traj-3',
      ]);
      expect(result.trajectories[0].allSameModel).toBe(true);
      expect(result.trajectories[0].resolvedModel).toBe('gpt-5-codex');
      expect(result.trajectories[3].allSameModel).toBe(false);
      expect(result.trajectories[3].resolvedModel).toBeNull();
      expect(result.trajectoryIdMap['emb-1']).toBe(1);
      expect(result.trajectoryIdMap['emb-grandchild']).toBe(2);
      expect(result.sessionMap['sess-sub']).toBe(3);
      // Ensure original input object wasn't mutated with _embedded
      expect(
        Object.prototype.hasOwnProperty.call(
          result.trajectories[1].trajectory,
          '_embedded'
        )
      ).toBe(false);
    }
  });
});
