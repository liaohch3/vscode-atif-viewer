import type {
  AtifMediaSource,
  AtifMessage,
  AtifObservationResult,
  AtifStep,
  AtifToolCall,
  NormalizedTrajectory,
} from './atifTypes';

export function getToolCallName(tc: AtifToolCall): string {
  return tc.function_name || tc.function?.name || tc.name || 'unknown';
}

export function getToolCallArguments(tc: AtifToolCall): unknown {
  const raw = tc.arguments ?? tc.function?.arguments;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  }
  return raw;
}

function getMediaPath(source?: AtifMediaSource): string {
  if (!source) {
    return 'embedded';
  }
  if (typeof source.path === 'string' && source.path) {
    return source.path;
  }
  if (typeof source.uri === 'string' && source.uri) {
    return source.uri;
  }
  if (typeof source.filename === 'string' && source.filename) {
    return source.filename;
  }
  return 'embedded';
}

export function renderMessageContent(
  msg: AtifMessage | null | undefined
): string {
  if (msg == null) {
    return '';
  }
  if (typeof msg === 'string') {
    return msg;
  }
  if (Array.isArray(msg)) {
    return msg
      .map((part) => {
        if (part && typeof part === 'object') {
          if (part.type === 'text') {
            return typeof part.text === 'string' ? part.text : '';
          }
          if (part.type === 'reasoning') {
            const reasoning = part.reasoning as { text?: string } | undefined;
            return reasoning?.text || '[Reasoning]';
          }
          if (part.type === 'data') {
            return formatJson(part.data);
          }
          if (part.type === 'image') {
            const source = part.source as AtifMediaSource | undefined;
            return `[Image: ${getMediaPath(source)}]`;
          }
          if (part.type === 'audio') {
            const source = part.source as AtifMediaSource | undefined;
            const dur =
              typeof source?.duration_sec === 'number'
                ? ` (${source.duration_sec.toFixed(1)}s)`
                : '';
            return `[Audio: ${getMediaPath(source)}${dur}]`;
          }
          if (part.type === 'video') {
            const source = part.source as AtifMediaSource | undefined;
            return `[Video: ${getMediaPath(source)}]`;
          }
          if (part.type === 'document') {
            const source = part.source as AtifMediaSource | undefined;
            return `[Document: ${getMediaPath(source)}]`;
          }
        }
        return JSON.stringify(part);
      })
      .join('\n');
  }
  return JSON.stringify(msg, null, 2);
}

export function isMultimodalContent(
  msg: AtifMessage | null | undefined
): boolean {
  if (!Array.isArray(msg)) {
    return false;
  }
  return msg.some(
    (part) =>
      part &&
      typeof part === 'object' &&
      (part.type === 'image' ||
        part.type === 'audio' ||
        part.type === 'video' ||
        part.type === 'document' ||
        part.type === 'data')
  );
}

export function getPreview(msg: AtifMessage | null | undefined): string {
  const text =
    typeof msg === 'string' || Array.isArray(msg)
      ? renderMessageContent(msg)
      : '';
  return text.substring(0, 100).replace(/\r?\n/g, ' ');
}

export function formatJson(obj: unknown): string {
  if (typeof obj === 'string') {
    return obj;
  }
  try {
    return JSON.stringify(obj, null, 2);
  } catch {
    return String(obj);
  }
}

export function formatArguments(tc: AtifToolCall): string {
  return formatJson(getToolCallArguments(tc));
}

export function formatNum(n: number): string {
  if (typeof n !== 'number' || Number.isNaN(n)) {
    return String(n);
  }
  return n.toLocaleString();
}

export function truncate(s: string, len: number): string {
  if (!s) {
    return '';
  }
  return s.length > len ? `${s.substring(0, len)}...` : s;
}

const ESCAPE_SEQ_REGEX = /\\(\\|r\\n|n|r|t|"|'|u[0-9a-fA-F]{4})/g;

/**
 * Single-pass display unescape for JSON-escaped text blocks so literal `\n`,
 * `\t`, `\"`, `\uXXXX` become readable whitespace/characters while preserving
 * double-escaped `\\n` as `\n`.
 */
export function unescapeDisplayText(text: string): string {
  return text.replace(ESCAPE_SEQ_REGEX, (_match, seq: string) => {
    switch (seq) {
      case '\\':
        return '\\';
      case 'r\\n':
      case 'n':
        return '\n';
      case 'r':
        return '\r';
      case 't':
        return '\t';
      case '"':
        return '"';
      case "'":
        return "'";
      default:
        if (seq.startsWith('u') && seq.length === 5) {
          return String.fromCharCode(parseInt(seq.slice(1), 16));
        }
        return _match;
    }
  });
}

export function hasEscapedSequences(text: string): boolean {
  if (!text || !text.includes('\\')) {
    return false;
  }
  return unescapeDisplayText(text) !== text;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function toLocalDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function formatLocalDateTime(ts: string): string | null {
  if (!ts) {
    return null;
  }
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) {
    return null;
  }
  return `${toLocalDateKey(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

export function doesTrajectorySpanMultipleDays(steps: AtifStep[]): boolean {
  let firstKey: string | null = null;
  for (const step of steps) {
    if (!step.timestamp) {
      continue;
    }
    const d = new Date(step.timestamp);
    if (Number.isNaN(d.getTime())) {
      continue;
    }
    const key = toLocalDateKey(d);
    if (firstKey === null) {
      firstKey = key;
    } else if (key !== firstKey) {
      return true;
    }
  }
  return false;
}

export function formatStepLocalTime(
  ts: string | undefined,
  spansMultipleDays: boolean
): { short: string; full: string } | null {
  if (!ts) {
    return null;
  }
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) {
    return null;
  }
  const timePart = `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
  const full = `${toLocalDateKey(d)} ${timePart}`;
  const short = spansMultipleDays
    ? `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${timePart}`
    : timePart;
  return { short, full };
}

export function getFirstTimestamp(steps: AtifStep[]): string | null {
  for (const step of steps) {
    if (step.timestamp) {
      return step.timestamp;
    }
  }
  return null;
}

export function getLastTimestamp(steps: AtifStep[]): string | null {
  for (let i = steps.length - 1; i >= 0; i -= 1) {
    if (steps[i].end_time) {
      return steps[i].end_time ?? null;
    }
    if (steps[i].timestamp) {
      return steps[i].timestamp ?? null;
    }
  }
  return null;
}

export function formatElapsed(ms: number): string | null {
  if (Number.isNaN(ms) || ms < 0) {
    return null;
  }
  let secs = Math.floor(ms / 1000);
  let mins = Math.floor(secs / 60);
  const hrs = Math.floor(mins / 60);
  secs = secs % 60;
  mins = mins % 60;
  if (hrs > 0) {
    return `${hrs}h ${mins}m ${secs}s`;
  }
  if (mins > 0) {
    return `${mins}m ${secs}s`;
  }
  return `${secs}s`;
}

function formatDurationMs(diffMs: number): string {
  const diffSec = diffMs / 1000;
  if (diffSec < 0.01) {
    return '<0.01s';
  }
  if (diffSec < 10) {
    return `${diffSec.toFixed(2)}s`;
  }
  if (diffSec < 60) {
    return `${diffSec.toFixed(1)}s`;
  }
  const min = Math.floor(diffSec / 60);
  const sec = Math.round(diffSec % 60);
  return `${min}m ${sec}s`;
}

export function getDuration(
  step: AtifStep,
  index: number,
  steps: AtifStep[]
): string | null {
  if (!step.timestamp || index === 0) {
    return null;
  }
  const prevStep = steps[index - 1];
  if (!prevStep?.timestamp) {
    return null;
  }
  const cur = new Date(step.timestamp).getTime();
  const prev = new Date(prevStep.timestamp).getTime();
  if (Number.isNaN(cur) || Number.isNaN(prev)) {
    return null;
  }
  return formatDurationMs(cur - prev);
}

export function getStepDisplayDuration(
  step: AtifStep,
  index: number,
  steps: AtifStep[]
): string | null {
  if (
    typeof step.metrics?.duration_ms === 'number' &&
    step.metrics.duration_ms > 0
  ) {
    return formatDurationMs(step.metrics.duration_ms);
  }
  if (step.timestamp && step.end_time) {
    const start = new Date(step.timestamp).getTime();
    const end = new Date(step.end_time).getTime();
    if (!Number.isNaN(start) && !Number.isNaN(end) && end > start) {
      return formatDurationMs(end - start);
    }
  }
  return getDuration(step, index, steps);
}

export function getMatchedObservationMap(
  step: AtifStep
): Record<string, AtifObservationResult> {
  const obsMap: Record<string, AtifObservationResult> = {};
  if (!step.observation?.results) {
    return obsMap;
  }
  for (const result of step.observation.results) {
    if (result.source_call_id) {
      obsMap[result.source_call_id] = result;
    }
  }
  return obsMap;
}

export function getStandaloneObservations(
  step: AtifStep
): AtifObservationResult[] {
  if (!step.observation?.results) {
    return [];
  }
  const toolCallIds = new Set<string>();
  if (step.tool_calls) {
    for (const tc of step.tool_calls) {
      if (tc.tool_call_id) {
        toolCallIds.add(tc.tool_call_id);
      }
    }
  }
  return step.observation.results.filter(
    (r) => !(r.source_call_id && toolCallIds.has(r.source_call_id))
  );
}

function isLocalMediaRef(raw: string): boolean {
  return (
    raw.length > 0 &&
    !raw.startsWith('http://') &&
    !raw.startsWith('https://') &&
    !raw.startsWith('data:')
  );
}

function collectMediaFromMessage(
  msg: AtifMessage | null | undefined,
  out: Set<string>
): void {
  if (!Array.isArray(msg)) {
    return;
  }
  for (const part of msg) {
    if (
      part &&
      typeof part === 'object' &&
      (part.type === 'image' ||
        part.type === 'audio' ||
        part.type === 'video' ||
        part.type === 'document')
    ) {
      const source = part.source as AtifMediaSource | undefined;
      const ref = source?.path || source?.uri;
      if (typeof ref === 'string' && isLocalMediaRef(ref)) {
        out.add(ref);
      }
    }
  }
}

export function extractMediaPaths(
  trajectories: NormalizedTrajectory[]
): string[] {
  const out = new Set<string>();
  for (const item of trajectories) {
    for (const step of item.trajectory.steps) {
      collectMediaFromMessage(step.message, out);
      if (Array.isArray(step.observation?.results)) {
        for (const r of step.observation!.results) {
          collectMediaFromMessage(r.content, out);
        }
      }
    }
  }
  return Array.from(out);
}
