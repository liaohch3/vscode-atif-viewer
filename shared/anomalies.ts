import type { AtifMessage, AtifStep } from './atifTypes';
import { renderMessageContent } from './formatters';

export type AnomalyKind =
  | 'step_error'
  | 'stop_reason'
  | 'action_error'
  | 'exit_code'
  | 'approval_rejected'
  | 'timeout'
  | 'traceback'
  | 'error_output';

export interface AnomalyReason {
  kind: AnomalyKind;
  detail?: string;
  toolCallId?: string;
}

export interface StepAnomalyInfo {
  hasError: boolean;
  reasons: AnomalyReason[];
  erroredToolCallIds: Record<string, string>;
}

const ERROR_STOP_REASONS = new Set([
  'errored',
  'timed_out',
  'refused',
  'context_limit',
]);

const NON_ZERO_EXIT_REGEX =
  /(?:exit(?:ed)?\s+(?:with\s+)?(?:code|status)|return\s*code)\s*[:=]?\s*(-?[1-9]\d*)/i;
const TIMEOUT_REGEX =
  /\b(?:command\s+timed?\s+out|timed?\s+out\s+after|TimeoutError|DeadlineExceeded|ETIMEDOUT)\b/i;
const TRACEBACK_REGEX = /Traceback \(most recent call last\):/;
const ERROR_LINE_REGEX =
  /(?:^|\n)\s*(?:[A-Z][A-Za-z0-9_]*(?:Error|Exception|Panic)|FATAL|PANIC)\s*:/;
const NPM_ERR_REGEX = /(?:^|\n)\s*npm ERR!/;
const COMMAND_FAILED_REGEX = /Command failed with exit code (-?[1-9]\d*)/i;

function checkStructuredJsonError(
  obj: Record<string, unknown>
): { kind: AnomalyKind; label: string; detail: string } | null {
  if (obj.isError === true || obj.is_error === true) {
    return {
      kind: 'error_output',
      label: 'Error',
      detail: 'isError: true',
    };
  }
  if (obj.ok === false || obj.success === false) {
    return {
      kind: 'error_output',
      label: 'Error',
      detail: obj.ok === false ? 'ok: false' : 'success: false',
    };
  }
  if (
    typeof obj.status === 'string' &&
    ['error', 'failed', 'timeout'].includes(obj.status.toLowerCase())
  ) {
    const isTimeout = obj.status.toLowerCase() === 'timeout';
    return {
      kind: isTimeout ? 'timeout' : 'error_output',
      label: isTimeout ? 'Timeout' : 'Error',
      detail: `status: ${obj.status}`,
    };
  }
  for (const key of ['exit_code', 'exitCode', 'returncode']) {
    const val = obj[key];
    if (typeof val === 'number' && val !== 0) {
      return {
        kind: 'exit_code',
        label: `Exit ${val}`,
        detail: `${key}: ${val}`,
      };
    }
  }
  return null;
}

function inspectObservationContent(
  content: AtifMessage | null | undefined
): { kind: AnomalyKind; label: string; detail: string } | null {
  if (content == null) {
    return null;
  }

  if (typeof content === 'object' && !Array.isArray(content)) {
    const structErr = checkStructuredJsonError(content);
    if (structErr) {
      return structErr;
    }
  }

  const text = renderMessageContent(content);
  if (!text) {
    return null;
  }

  const trimmed = text.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const structErr = checkStructuredJsonError(
          parsed as Record<string, unknown>
        );
        if (structErr) {
          return structErr;
        }
      }
    } catch {
      // Not valid JSON; proceed with text heuristics.
    }
  }

  const cmdFailed = COMMAND_FAILED_REGEX.exec(text);
  if (cmdFailed) {
    return {
      kind: 'exit_code',
      label: `Exit ${cmdFailed[1]}`,
      detail: cmdFailed[0],
    };
  }

  const exitMatch = NON_ZERO_EXIT_REGEX.exec(text);
  if (exitMatch) {
    return {
      kind: 'exit_code',
      label: `Exit ${exitMatch[1]}`,
      detail: exitMatch[0],
    };
  }

  if (TIMEOUT_REGEX.test(text)) {
    return {
      kind: 'timeout',
      label: 'Timeout',
      detail: TIMEOUT_REGEX.exec(text)?.[0] || 'Timeout',
    };
  }

  if (TRACEBACK_REGEX.test(text)) {
    return {
      kind: 'traceback',
      label: 'Traceback',
      detail: 'Traceback (most recent call last)',
    };
  }

  if (NPM_ERR_REGEX.test(text)) {
    return {
      kind: 'error_output',
      label: 'npm ERR!',
      detail: 'npm ERR!',
    };
  }

  const errLine = ERROR_LINE_REGEX.exec(text);
  if (errLine) {
    const label = errLine[0].trim().replace(/:$/, '');
    return {
      kind: 'error_output',
      label: label.length > 20 ? 'Error' : label,
      detail: errLine[0].trim(),
    };
  }

  return null;
}

export function detectStepAnomalies(step: AtifStep): StepAnomalyInfo {
  const reasons: AnomalyReason[] = [];
  const erroredToolCallIds: Record<string, string> = {};

  if (step.error) {
    reasons.push({
      kind: 'step_error',
      detail: step.error.code || step.error.message || 'Step error',
    });
  }

  if (step.stop_reason && ERROR_STOP_REASONS.has(step.stop_reason)) {
    reasons.push({
      kind: 'stop_reason',
      detail: `stop_reason: ${step.stop_reason}`,
    });
  }

  if (Array.isArray(step.tool_calls)) {
    for (const tc of step.tool_calls) {
      const id = tc.tool_call_id;
      if (tc.errored === true || tc.error != null) {
        const detail = tc.error?.code || tc.error?.message || 'Action errored';
        reasons.push({ kind: 'action_error', detail, toolCallId: id });
        if (id && !(id in erroredToolCallIds)) {
          erroredToolCallIds[id] = tc.error?.code || 'Error';
        }
      }

      const shellExit = tc.canonical?.shell_command?.exit_code;
      const scriptExit = tc.canonical?.script_exec?.exit_code;
      const exitCode =
        typeof shellExit === 'number'
          ? shellExit
          : typeof scriptExit === 'number'
            ? scriptExit
            : undefined;
      if (exitCode !== undefined && exitCode !== 0) {
        reasons.push({
          kind: 'exit_code',
          detail: `exit_code: ${exitCode}`,
          toolCallId: id,
        });
        if (id) {
          erroredToolCallIds[id] = `Exit ${exitCode}`;
        }
      }

      if (
        tc.approval?.decision === 'rejected' ||
        tc.approval?.decision === 'timeout'
      ) {
        const label =
          tc.approval.decision === 'timeout' ? 'Timeout' : 'Rejected';
        reasons.push({
          kind: 'approval_rejected',
          detail: `approval: ${tc.approval.decision}`,
          toolCallId: id,
        });
        if (id && !(id in erroredToolCallIds)) {
          erroredToolCallIds[id] = label;
        }
      }
    }
  }

  if (Array.isArray(step.observation?.results)) {
    for (const result of step.observation!.results) {
      const obsErr = inspectObservationContent(result.content);
      if (obsErr) {
        reasons.push({
          kind: obsErr.kind,
          detail: obsErr.detail,
          toolCallId: result.source_call_id,
        });
        if (
          result.source_call_id &&
          !(result.source_call_id in erroredToolCallIds)
        ) {
          erroredToolCallIds[result.source_call_id] = obsErr.label;
        }
      }
    }
  }

  return {
    hasError: reasons.length > 0,
    reasons,
    erroredToolCallIds,
  };
}
