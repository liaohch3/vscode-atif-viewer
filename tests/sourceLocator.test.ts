import { describe, expect, it } from 'vitest';
import { locateV1StepLines } from '../shared/sourceLocator';

describe('sourceLocator', () => {
  it('finds exact 1-based lines for single trajectory and escaped strings', () => {
    const doc = [
      '{',
      '  "schema_version": "ATIF-v1.8",',
      '  "session_id": "s1",',
      '  "agent": { "name": "a", "note": "escaped \\"steps\\": [{}]" },',
      '  "steps": [',
      '    {',
      '      "step_id": 1,',
      '      "source": "user",',
      '      "message": "hi"',
      '    },',
      '    {',
      '      "step_id": 2,',
      '      "source": "agent",',
      '      "message": "bye"',
      '    }',
      '  ]',
      '}',
    ].join('\n');

    const map = locateV1StepLines(doc);
    expect(map.get('')).toEqual([6, 11]);
  });

  it('tracks embedded subagent_trajectories separately when step_ids overlap', () => {
    const doc = [
      '[',
      '  {',
      '    "schema_version": "ATIF-v1.8",',
      '    "trajectory_id": "parent",',
      '    "agent": { "name": "p" },',
      '    "subagent_trajectories": [',
      '      {',
      '        "schema_version": "ATIF-v1.8",',
      '        "trajectory_id": "child",',
      '        "agent": { "name": "c" },',
      '        "steps": [',
      '          { "step_id": 1, "source": "user" }',
      '        ]',
      '      }',
      '    ],',
      '    "steps": [',
      '      { "step_id": 1, "source": "user" }',
      '    ]',
      '  }',
      ']',
    ].join('\n');

    const map = locateV1StepLines(doc);
    expect(map.get('0')).toEqual([17]);
    expect(map.get('0.sub.0')).toEqual([12]);
  });

  it('handles minified single-line JSON and malformed input safely', () => {
    const minified = JSON.stringify({
      schema_version: 'ATIF-v1.8',
      session_id: 's1',
      agent: { name: 'a' },
      steps: [{ step_id: 1 }, { step_id: 2 }],
    });
    expect(locateV1StepLines(minified).get('')).toEqual([1, 1]);
    expect(locateV1StepLines('{ broken').size).toBe(0);
  });
});
