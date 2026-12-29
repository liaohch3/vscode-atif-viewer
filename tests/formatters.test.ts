import { describe, expect, it } from 'vitest';
import {
  doesTrajectorySpanMultipleDays,
  extractMediaPaths,
  formatElapsed,
  formatLocalDateTime,
  formatStepLocalTime,
  getDuration,
  getMatchedObservationMap,
  getPreview,
  getStandaloneObservations,
  hasEscapedSequences,
  renderMessageContent,
  unescapeDisplayText,
} from '../shared/formatters';

describe('formatters', () => {
  it('formats elapsed durations', () => {
    expect(formatElapsed(45_000)).toBe('45s');
    expect(formatElapsed(192_000)).toBe('3m 12s');
    expect(formatElapsed(3_725_000)).toBe('1h 2m 5s');
    expect(formatElapsed(-10)).toBeNull();
  });

  it('computes relative step durations', () => {
    const steps = [
      { timestamp: '2026-01-01T00:00:00.000Z' },
      { timestamp: '2026-01-01T00:00:00.002Z' },
      { timestamp: '2026-01-01T00:00:01.252Z' },
      { timestamp: '2026-01-01T00:00:26.652Z' },
      { timestamp: '2026-01-01T00:02:31.652Z' },
    ];

    expect(getDuration(steps[0], 0, steps)).toBeNull();
    expect(getDuration(steps[1], 1, steps)).toBe('<0.01s');
    expect(getDuration(steps[2], 2, steps)).toBe('1.25s');
    expect(getDuration(steps[3], 3, steps)).toBe('25.4s');
    expect(getDuration(steps[4], 4, steps)).toBe('2m 5s');
  });

  it('unescapes JSON-escaped sequences in a single pass without double-unescaping', () => {
    const raw = 'line1\\nline2\\t\\"quoted\\"\\r\\n\\\\n literal\\u0021';
    expect(hasEscapedSequences(raw)).toBe(true);
    expect(unescapeDisplayText(raw)).toBe(
      'line1\nline2\t"quoted"\n\\n literal!'
    );
    expect(hasEscapedSequences('plain text without escapes')).toBe(false);
  });

  it('formats local system timestamps for same-day and multi-day trajectories', () => {
    const sameDay = [
      { timestamp: '2026-06-01T02:00:00Z' },
      { timestamp: '2026-06-01T02:05:30Z' },
    ];
    expect(doesTrajectorySpanMultipleDays(sameDay)).toBe(false);
    const shortSame = formatStepLocalTime(sameDay[0].timestamp, false);
    expect(shortSame?.short).toMatch(/^\d{2}:\d{2}:\d{2}$/);
    expect(shortSame?.full).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    expect(formatLocalDateTime(sameDay[0].timestamp)).toBe(shortSame?.full);

    const multiDay = [
      { timestamp: '2026-06-01T02:00:00Z' },
      { timestamp: '2026-06-03T02:00:00Z' },
    ];
    expect(doesTrajectorySpanMultipleDays(multiDay)).toBe(true);
    const shortMulti = formatStepLocalTime(multiDay[0].timestamp, true);
    expect(shortMulti?.short).toMatch(/^\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  });

  it('renders multimodal messages including ATIF v1.8 audio and extracts local media paths', () => {
    const msg = [
      { type: 'text', text: 'First line\nSecond line' },
      { type: 'image', source: { media_type: 'image/png', path: 'assets/a.png' } },
      { type: 'image', source: { media_type: 'image/png', path: 'data:image/png;base64,abc' } },
      { type: 'audio', source: { media_type: 'audio/mpeg', path: 'assets/clip.mp3', duration_sec: 3.5 } },
    ];
    expect(renderMessageContent(msg)).toBe(
      'First line\nSecond line\n[Image: assets/a.png]\n[Image: data:image/png;base64,abc]\n[Audio: assets/clip.mp3 (3.5s)]'
    );
    expect(getPreview(msg)).toBe(
      'First line Second line [Image: assets/a.png] [Image: data:image/png;base64,abc] [Audio: assets/clip.'
    );

    const paths = extractMediaPaths([
      {
        index: 0,
        paneId: 'single',
        embedded: false,
        role: 'parent',
        allSameModel: true,
        resolvedModel: null,
        trajectory: {
          schema_version: 'ATIF-v1.8',
          agent: {},
          steps: [{ message: msg }],
        },
      },
    ]);
    expect(paths).toEqual(['assets/a.png', 'assets/clip.mp3']);
  });

  it('separates matched and standalone observation results', () => {
    const step = {
      tool_calls: [{ tool_call_id: 'call_1', function_name: 'read_file' }],
      observation: {
        results: [
          { source_call_id: 'call_1', content: 'file body' },
          { source_call_id: 'orphan', content: 'unmatched' },
          { content: 'routing info' },
        ],
      },
    };

    const matched = getMatchedObservationMap(step);
    expect(matched.call_1?.content).toBe('file body');

    const standalone = getStandaloneObservations(step);
    expect(standalone).toHaveLength(2);
    expect(standalone[0].content).toBe('unmatched');
    expect(standalone[1].content).toBe('routing info');
  });
});
