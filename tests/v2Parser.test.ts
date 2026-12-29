import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseAtifDocument } from '../shared/parser';
import { isAtifV2Text } from '../shared/v2Parser';

const ROOT = path.resolve(__dirname, '..');

describe('ATIF v2.0 parser', () => {
  it('detects v2 trajectories, v2 events, headerless events, and v1 JSON', () => {
    expect(
      isAtifV2Text(
        '{"type":"meta","meta":{"schema_version":"ATIF-v2.0","document_type":"trajectories"}}'
      )
    ).toBe('trajectories');
    expect(
      isAtifV2Text(
        '{"type":"meta","meta":{"schema_version":"ATIF-v2.0","document_type":"events"}}'
      )
    ).toBe('events');
    expect(
      isAtifV2Text('{"type":"event","event":{"event_id":"ev-1"}}')
    ).toBe('events');
    expect(
      isAtifV2Text('{"schema_version":"ATIF-v1.8","session_id":"s","agent":{},"steps":[]}')
    ).toBeNull();
  });

  it('parses consolidated ATIF v2.0 sample-trajectory.atif.jsonl cleanly', () => {
    const text = fs.readFileSync(
      path.join(ROOT, 'sample-trajectory.atif.jsonl'),
      'utf8'
    );
    const result = parseAtifDocument(text);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.trajectories).toHaveLength(2);
    const main = result.trajectories[0];
    const retry = result.trajectories[1];

    expect(main.role).toBe('parent');
    expect(main.trajectory.schema_version).toBe('ATIF-v2.0');
    expect(main.trajectory.status).toBe('completed');
    expect(main.trajectory.steps).toHaveLength(4);
    expect(main.trajectory.steps[0].sourceLine).toBe(4);
    expect(main.trajectory.steps[1].compaction?.trigger).toBe('limit');
    expect(main.trajectory.steps[2].reasoning_summarized).toBe(true);
    expect(main.trajectory.steps[2].tool_calls).toHaveLength(2);
    expect(main.trajectory.steps[2].tool_calls?.[1].errored).toBe(true);
    expect(main.trajectory.steps[2].tool_calls?.[1].approval?.decision).toBe(
      'approved'
    );
    expect(main.trajectory.steps[2].observation?.results?.[1].content).toContain(
      'FAILED'
    );
    expect(main.trajectory.final_metrics?.total_cache_write_tokens).toBe(150);
    expect(main.trajectory.final_metrics?.total_reasoning_tokens).toBe(42);

    expect(retry.role).toBe('retry');
    expect(retry.trajectory.status).toBe('cancelled');
    expect(retry.trajectory.steps).toHaveLength(1);
  });

  it('consolidates streaming ATIF v2.0 events and tolerates a truncated last line', () => {
    const text =
      fs.readFileSync(path.join(ROOT, 'sample-events.atif-e.jsonl'), 'utf8') +
      '\n{"type":"event","partial":true';
    const result = parseAtifDocument(text);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.trajectories).toHaveLength(2);
    const trunk = result.trajectories[0];
    const branch = result.trajectories[1];

    expect(trunk.trajectory.document_type).toBe('events');
    expect(trunk.trajectory.status).toBe('completed');
    // user step, folded agent step (ev-2 + ev-3 + ev-4), final retry step (ev-6)
    expect(trunk.trajectory.steps).toHaveLength(3);
    expect(trunk.trajectory.steps[1].reasoning_content).toContain('git status');
    expect(trunk.trajectory.steps[1].tool_calls?.[0].function_name).toBe('Bash');
    expect(
      trunk.trajectory.steps[1].observation?.results?.[0].content
    ).toContain('M src/index.ts');
    expect(
      trunk.trajectory.steps[1].tool_calls?.[0].canonical?.shell_command
        ?.exit_code
    ).toBe(0);

    expect(branch.role).toBe('retry');
    expect(branch.trajectory.steps).toHaveLength(1);
    expect(branch.trajectory.steps[0].message).toContain('speculative draft');
  });

  it('parses ATIF v1.8 sample-trajectory.json cleanly with step source lines', () => {
    const text = fs.readFileSync(
      path.join(ROOT, 'sample-trajectory.json'),
      'utf8'
    );
    const result = parseAtifDocument(text);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.trajectories).toHaveLength(2);
    const parent = result.trajectories[0];
    const embedded = result.trajectories[1];
    expect(parent.trajectory.schema_version).toBe('ATIF-v1.8');
    expect(parent.trajectory.steps[0].sourceLine).toBeGreaterThan(1);
    expect(embedded.trajectory.steps[0].sourceLine).toBeGreaterThan(1);
    expect(parent.trajectory.steps[0].sourceLine).not.toBe(
      embedded.trajectory.steps[0].sourceLine
    );
  });
});
