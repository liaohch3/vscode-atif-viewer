import { describe, expect, it } from 'vitest';
import { detectStepAnomalies } from '../shared/anomalies';

describe('anomalies detection', () => {
  it('detects structured step, action, exit_code, and approval errors', () => {
    expect(
      detectStepAnomalies({
        error: { code: 'RATE_LIMIT', message: 'Too many requests' },
      }).hasError
    ).toBe(true);

    expect(
      detectStepAnomalies({ stop_reason: 'timed_out' }).hasError
    ).toBe(true);

    const actionErr = detectStepAnomalies({
      tool_calls: [
        { tool_call_id: 'c1', errored: true, error: { code: 'BOOM' } },
        {
          tool_call_id: 'c2',
          canonical: { shell_command: { exit_code: 2 } },
        },
        {
          tool_call_id: 'c3',
          approval: { decision: 'rejected', authority: 'user' },
        },
      ],
    });
    expect(actionErr.hasError).toBe(true);
    expect(actionErr.erroredToolCallIds.c1).toBe('BOOM');
    expect(actionErr.erroredToolCallIds.c2).toBe('Exit 2');
    expect(actionErr.erroredToolCallIds.c3).toBe('Rejected');
  });

  it('detects observation text and JSON error patterns', () => {
    const tb = detectStepAnomalies({
      observation: {
        results: [
          {
            source_call_id: 't1',
            content: 'Traceback (most recent call last):\n  File "a.py"',
          },
        ],
      },
    });
    expect(tb.hasError).toBe(true);
    expect(tb.erroredToolCallIds.t1).toBe('Traceback');

    expect(
      detectStepAnomalies({
        observation: {
          results: [{ content: 'Command timed out after 30s' }],
        },
      }).hasError
    ).toBe(true);

    expect(
      detectStepAnomalies({
        observation: {
          results: [{ content: 'npm ERR! code ENOENT' }],
        },
      }).hasError
    ).toBe(true);

    expect(
      detectStepAnomalies({
        observation: {
          results: [{ content: '{"isError": true, "message": "failed"}' }],
        },
      }).hasError
    ).toBe(true);

    expect(
      detectStepAnomalies({
        observation: {
          results: [{ content: { ok: false, exit_code: 1 } }],
        },
      }).hasError
    ).toBe(true);
  });

  it('avoids false positives on prose and passing outputs', () => {
    expect(
      detectStepAnomalies({
        source: 'user',
        message: 'Please fix this TypeError in my app and check Traceback logs.',
        reasoning_content: 'Command timed out previously according to user.',
        tool_calls: [
          {
            tool_call_id: 'ok1',
            canonical: { shell_command: { exit_code: 0 } },
          },
        ],
        observation: {
          results: [
            {
              source_call_id: 'ok1',
              content: 'exit code 0\n0 errors, 12 passed in 0.42s',
            },
          ],
        },
      }).hasError
    ).toBe(false);
  });
});
