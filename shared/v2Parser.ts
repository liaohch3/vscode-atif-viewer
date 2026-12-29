import type {
  AtifAgent,
  AtifApprovalInfo,
  AtifCanonicalAction,
  AtifCompactionInfo,
  AtifContentPart,
  AtifEnvironmentDefinition,
  AtifErrorInfo,
  AtifFinalMetrics,
  AtifMediaSource,
  AtifMessage,
  AtifObservationResult,
  AtifStep,
  AtifStepMetrics,
  AtifSubagentRef,
  AtifToolCall,
  AtifToolDefinition,
  AtifTrajectory,
  NormalizedTrajectory,
  ParsedAtifResult,
  TrajectoryRole,
} from './atifTypes';

interface V2ModelMetadata {
  name?: string;
  provider?: string;
  version?: string;
  reasoning_effort?: string | number;
  reasoning_budget?: number;
}

interface V2ToolDefinition {
  name?: string;
  title?: string;
  description?: string;
  input_schema?: AtifToolDefinition['parameters'];
  parameters?: AtifToolDefinition['parameters'];
  executor?: string;
  mcp_server?: string;
}

interface V2AgentMetadata {
  name?: string;
  version?: string;
  role?: string;
  model?: V2ModelMetadata;
  tools?: V2ToolDefinition[];
  extensions?: Record<string, unknown>;
}

interface V2Action {
  action_id: string;
  event_ids?: string[];
  type?: string;
  parent_action_id?: string;
  executor?: string;
  environment_name?: string;
  errored?: boolean;
  error?: AtifErrorInfo;
  name?: string;
  arguments?: unknown;
  approval?: AtifApprovalInfo;
  output?: AtifContentPart[];
  canonical?: AtifCanonicalAction;
  model?: V2ModelMetadata;
  metrics?: V2StepMetrics;
  start_time?: string;
  end_time?: string;
  extensions?: Record<string, unknown>;
}

interface V2StepMetrics {
  input_tokens?: number;
  output_tokens?: number;
  cache_read_tokens?: number;
  cache_write_tokens?: number;
  reasoning_tokens?: number;
  cost_usd?: number;
  cost_source?: string;
  retry_count?: number;
  time_to_first_token_ms?: number;
  duration_ms?: number;
  prompt_token_ids?: number[];
  completion_token_ids?: number[];
  logprobs?: number[];
  extra?: Record<string, unknown>;
  extensions?: Record<string, unknown>;
}

interface V2FinalMetrics {
  total_input_tokens?: number;
  total_output_tokens?: number;
  total_cache_read_tokens?: number;
  total_cache_write_tokens?: number;
  total_reasoning_tokens?: number;
  total_cost_usd?: number;
  cost_source?: string;
  total_steps?: number;
  total_llm_calls?: number;
  total_duration_ms?: number;
  extra?: Record<string, unknown>;
  extensions?: Record<string, unknown>;
}

interface V2Step {
  step_id?: number;
  event_ids?: string[];
  original_trajectory_id?: string;
  original_trajectory_reason?: string;
  source?: string;
  agent_name?: string;
  start_time?: string;
  end_time?: string;
  model?: V2ModelMetadata;
  compaction?: AtifCompactionInfo;
  content?: AtifContentPart[];
  actions?: V2Action[];
  error?: AtifErrorInfo;
  stop_reason?: string;
  metrics?: V2StepMetrics;
  extensions?: Record<string, unknown>;
  __sourceLine?: number;
  __responseId?: string;
}

interface V2TrajectoryPatch {
  parent_trajectory_id?: string;
  parent_reason?: string;
  parent_event_id?: string;
  parent_action_id?: string;
  parent_step_id?: number;
  parent_steps_excluded?: boolean;
  status?: string;
  error?: AtifErrorInfo;
  start_time?: string;
  end_time?: string;
  agent?: V2AgentMetadata;
  environments?: AtifEnvironmentDefinition[];
  final_metrics?: V2FinalMetrics;
  tags?: string[];
  notes?: string;
  extensions?: Record<string, unknown>;
}

interface V2Event {
  event_id?: string;
  branch?: {
    after_event_id?: string;
    reason?: string;
  };
  seq?: number;
  timestamp?: string;
  response_id?: string;
  session?: Record<string, unknown>;
  trajectory?: V2TrajectoryPatch;
  step?: V2Step;
  action?: V2Action;
  extensions?: Record<string, unknown>;
}

interface V2Record {
  type?: string;
  session_id?: string;
  trajectory_id?: string;
  meta?: {
    schema_version?: string;
    document_type?: string;
    [key: string]: unknown;
  };
  trajectory?: V2TrajectoryPatch;
  step?: V2Step;
  event?: V2Event;
  session?: Record<string, unknown>;
  extension?: Record<string, unknown>;
}

interface TrajectoryBucket {
  trajectoryId: string;
  sessionId?: string;
  meta: V2TrajectoryPatch;
  steps: V2Step[];
}

export function isAtifV2Text(text: string): 'trajectories' | 'events' | null {
  const lines = text.split(/\r?\n/);
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      continue;
    }
    try {
      const obj = JSON.parse(trimmed) as V2Record;
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
        return null;
      }
      if (obj.type === 'meta') {
        return obj.meta?.document_type === 'events' ? 'events' : 'trajectories';
      }
      if (obj.type === 'event') {
        return 'events';
      }
      if (
        obj.type === 'session' ||
        obj.type === 'trajectory' ||
        obj.type === 'step'
      ) {
        return 'trajectories';
      }
      return null;
    } catch {
      return null;
    }
  }
  return null;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function normalizeV2ContentPart(part: AtifContentPart): AtifContentPart {
  if (!isPlainObject(part)) {
    return part;
  }
  if (typeof part.type === 'string') {
    return part;
  }
  if ('reasoning' in part) {
    return { ...part, type: 'reasoning' };
  }
  if ('text' in part) {
    return { ...part, type: 'text' };
  }
  if ('data' in part) {
    return { ...part, type: 'data' };
  }
  if ('action_id' in part) {
    return { ...part, type: 'action' };
  }
  if ('source' in part && isPlainObject(part.source)) {
    const mediaType =
      typeof part.source.media_type === 'string' ? part.source.media_type : '';
    if (mediaType.startsWith('image/')) {
      return { ...part, type: 'image' };
    }
    if (mediaType.startsWith('audio/')) {
      return { ...part, type: 'audio' };
    }
    if (mediaType.startsWith('video/')) {
      return { ...part, type: 'video' };
    }
    return { ...part, type: 'document' };
  }
  return part;
}

function mapV2Metrics(m?: V2StepMetrics): AtifStepMetrics | undefined {
  if (!m) {
    return undefined;
  }
  const compat = isPlainObject(m.extensions?.['com.harborframework.v1'])
    ? (m.extensions!['com.harborframework.v1'] as Record<string, unknown>)
    : undefined;
  return {
    prompt_tokens: m.input_tokens,
    completion_tokens: m.output_tokens,
    cached_tokens: m.cache_read_tokens,
    cache_write_tokens: m.cache_write_tokens,
    reasoning_tokens: m.reasoning_tokens,
    cost_usd: m.cost_usd,
    cost_source: m.cost_source,
    duration_ms: m.duration_ms,
    time_to_first_token_ms: m.time_to_first_token_ms,
    retry_count: m.retry_count,
    prompt_token_ids: m.prompt_token_ids,
    completion_token_ids: m.completion_token_ids,
    logprobs: m.logprobs,
    extra:
      m.extra ??
      (isPlainObject(compat?.extra)
        ? (compat.extra as Record<string, unknown>)
        : undefined),
  };
}

function mapV2FinalMetrics(m?: V2FinalMetrics): AtifFinalMetrics | undefined {
  if (!m) {
    return undefined;
  }
  return {
    total_steps: m.total_steps,
    total_prompt_tokens: m.total_input_tokens,
    total_completion_tokens: m.total_output_tokens,
    total_cached_tokens: m.total_cache_read_tokens,
    total_cache_write_tokens: m.total_cache_write_tokens,
    total_reasoning_tokens: m.total_reasoning_tokens,
    total_cost_usd: m.total_cost_usd,
    cost_source: m.cost_source,
    total_llm_calls: m.total_llm_calls,
    total_duration_ms: m.total_duration_ms,
    extra: m.extra,
  };
}

function mapCanonicalSubagentRefs(
  canonical?: AtifCanonicalAction,
  extensions?: Record<string, unknown>
): AtifSubagentRef[] {
  const refs: AtifSubagentRef[] = [];
  const v1Compat = isPlainObject(extensions?.['com.harborframework.v1'])
    ? (extensions!['com.harborframework.v1'] as Record<string, unknown>)
    : undefined;

  if (Array.isArray(v1Compat?.subagent_trajectory_ref)) {
    for (const raw of v1Compat.subagent_trajectory_ref) {
      if (isPlainObject(raw)) {
        refs.push(raw as AtifSubagentRef);
      }
    }
    return refs;
  }

  if (!canonical) {
    return refs;
  }

  const collect = (c: AtifCanonicalAction) => {
    if (c.subagent && isPlainObject(c.subagent)) {
      const sub = c.subagent;
      refs.push({
        trajectory_id:
          typeof sub.trajectory_id === 'string' ? sub.trajectory_id : undefined,
        trajectory_path: typeof sub.uri === 'string' ? sub.uri : undefined,
        extra: sub.agent_name ? { agent_name: sub.agent_name } : undefined,
      });
    }
    if (c.multi && Array.isArray(c.multi.actions)) {
      for (const nested of c.multi.actions) {
        if (nested && isPlainObject(nested)) {
          collect(nested);
        }
      }
    }
  };

  collect(canonical);
  return refs;
}

function toObservationMessage(
  output?: AtifContentPart[]
): AtifMessage | null {
  if (!Array.isArray(output) || output.length === 0) {
    return null;
  }
  const normalized = output.map(normalizeV2ContentPart);
  if (
    normalized.length === 1 &&
    isPlainObject(normalized[0]) &&
    normalized[0].type === 'text' &&
    typeof normalized[0].text === 'string'
  ) {
    return normalized[0].text;
  }
  return normalized;
}

function inferCanonicalType(
  canonical?: AtifCanonicalAction
): AtifCanonicalAction | undefined {
  if (!canonical || !isPlainObject(canonical)) {
    return canonical;
  }
  if (typeof canonical.type === 'string') {
    return canonical;
  }
  for (const key of Object.keys(canonical)) {
    if (key !== 'mcp' && key !== 'type') {
      return { ...canonical, type: key };
    }
  }
  if (canonical.mcp) {
    return { ...canonical, type: 'mcp_tool' };
  }
  return canonical;
}

function convertV2Step(step: V2Step, idx: number): AtifStep {
  const rawParts = Array.isArray(step.content)
    ? step.content.map(normalizeV2ContentPart)
    : [];
  const reasoningTexts: string[] = [];
  let reasoningSummarized = false;
  const messageParts: AtifContentPart[] = [];

  for (const part of rawParts) {
    if (!isPlainObject(part)) {
      continue;
    }
    if (part.type === 'action') {
      continue;
    }
    if (part.type === 'reasoning') {
      const r = isPlainObject(part.reasoning) ? part.reasoning : undefined;
      if (r) {
        if (typeof r.text === 'string' && r.text.length > 0) {
          reasoningTexts.push(r.text);
        }
        if (r.summarized === true) {
          reasoningSummarized = true;
        }
      }
      continue;
    }
    messageParts.push(part);
  }

  let message: AtifMessage | undefined;
  if (
    messageParts.length === 1 &&
    isPlainObject(messageParts[0]) &&
    messageParts[0].type === 'text' &&
    typeof messageParts[0].text === 'string'
  ) {
    message = messageParts[0].text;
  } else if (messageParts.length > 0) {
    message = messageParts;
  }

  const toolCalls: AtifToolCall[] = [];
  const obsResults: AtifObservationResult[] = [];

  if (Array.isArray(step.actions)) {
    for (const action of step.actions) {
      const canonical = inferCanonicalType(action.canonical);
      const isSyntheticObservation =
        action.type === 'internal' &&
        action.name === 'observation' &&
        action.arguments == null;

      const subagentRefs = mapCanonicalSubagentRefs(canonical, action.extensions);
      const obsContent = toObservationMessage(action.output);

      if (isSyntheticObservation) {
        obsResults.push({
          source_call_id: action.action_id,
          content: obsContent,
          subagent_trajectory_ref:
            subagentRefs.length > 0 ? subagentRefs : undefined,
          extra: action.extensions,
        });
        continue;
      }

      const v1ActionCompat = isPlainObject(
        action.extensions?.['com.harborframework.v1']
      )
        ? (action.extensions!['com.harborframework.v1'] as Record<
            string,
            unknown
          >)
        : undefined;

      toolCalls.push({
        tool_call_id: action.action_id,
        function_name: action.name || canonical?.type || 'action',
        arguments: action.arguments,
        action_type: action.type,
        executor: action.executor,
        environment_name: action.environment_name,
        errored: action.errored === true || action.error != null,
        error: action.error,
        approval: action.approval,
        canonical,
        start_time: action.start_time,
        end_time: action.end_time,
        metrics: mapV2Metrics(action.metrics),
        extra:
          isPlainObject(v1ActionCompat?.tool_call_extra)
            ? (v1ActionCompat.tool_call_extra as Record<string, unknown>)
            : action.extensions,
      });

      if (
        obsContent !== null ||
        subagentRefs.length > 0 ||
        isPlainObject(v1ActionCompat?.observation_extra)
      ) {
        obsResults.push({
          source_call_id: action.action_id,
          content: obsContent,
          subagent_trajectory_ref:
            subagentRefs.length > 0 ? subagentRefs : undefined,
          extra: isPlainObject(v1ActionCompat?.observation_extra)
            ? (v1ActionCompat.observation_extra as Record<string, unknown>)
            : undefined,
        });
      }
    }
  }

  const v1StepCompat = isPlainObject(step.extensions?.['com.harborframework.v1'])
    ? (step.extensions!['com.harborframework.v1'] as Record<string, unknown>)
    : undefined;

  const extraObj: Record<string, unknown> = {
    ...(isPlainObject(v1StepCompat?.extra)
      ? (v1StepCompat.extra as Record<string, unknown>)
      : {}),
  };
  if (step.extensions) {
    for (const key of Object.keys(step.extensions)) {
      if (key !== 'com.harborframework.v1' && !(key in extraObj)) {
        extraObj[key] = step.extensions[key];
      }
    }
  }

  const llmCallCount =
    typeof v1StepCompat?.llm_call_count === 'number'
      ? v1StepCompat.llm_call_count
      : undefined;

  return {
    step_id: step.step_id ?? idx + 1,
    sourceLine: step.__sourceLine,
    timestamp: step.start_time,
    end_time: step.end_time,
    source: step.source || 'agent',
    agent_name: step.agent_name,
    model_name: step.model?.name,
    model_provider: step.model?.provider,
    reasoning_effort: step.model?.reasoning_effort,
    reasoning_budget: step.model?.reasoning_budget,
    message,
    reasoning_content:
      reasoningTexts.length > 0 ? reasoningTexts.join('\n\n') : undefined,
    reasoning_summarized: reasoningSummarized || undefined,
    compaction: step.compaction,
    tool_calls: toolCalls.length > 0 ? toolCalls : undefined,
    observation: obsResults.length > 0 ? { results: obsResults } : undefined,
    metrics: mapV2Metrics(step.metrics),
    stop_reason: step.stop_reason,
    error: step.error,
    llm_call_count: llmCallCount,
    is_copied_context: Boolean(step.original_trajectory_id),
    original_trajectory_id: step.original_trajectory_id,
    extra: Object.keys(extraObj).length > 0 ? extraObj : undefined,
  };
}

function mapV2Agent(agentMeta?: V2AgentMetadata): AtifAgent {
  const toolDefs: AtifToolDefinition[] | undefined = Array.isArray(
    agentMeta?.tools
  )
    ? agentMeta!.tools.map((t) => ({
        name: t.name,
        title: t.title,
        description: t.description,
        parameters: t.parameters ?? t.input_schema,
        input_schema: t.input_schema,
        executor: t.executor,
        mcp_server: t.mcp_server,
      }))
    : undefined;

  return {
    name: agentMeta?.name || 'ATIF v2 Agent',
    version: agentMeta?.version,
    role: agentMeta?.role,
    model_name: agentMeta?.model?.name,
    tool_definitions: toolDefs,
    extra: agentMeta?.extensions,
  };
}

function computeModelResolution(steps: AtifStep[]): {
  allSameModel: boolean;
  resolvedModel: string | null;
} {
  let allSameModel = true;
  let seenModel: string | null = null;

  for (const step of steps) {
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

function mapParentReasonToRole(parentReason?: string): TrajectoryRole {
  switch (parentReason) {
    case 'retry':
      return 'retry';
    case 'rewind':
      return 'rewind';
    case 'fork':
      return 'fork';
    case 'compaction':
      return 'compaction';
    case 'candidate':
      return 'candidate';
    case 'continuation':
      return 'continuation';
    default:
      return 'sub';
  }
}

function mergeAgentMeta(
  base: V2AgentMetadata | undefined,
  patch: V2AgentMetadata | undefined
): V2AgentMetadata | undefined {
  if (!patch) return base;
  if (!base) return { ...patch };
  return {
    ...base,
    ...patch,
    model:
      base.model || patch.model
        ? { ...(base.model ?? {}), ...(patch.model ?? {}) }
        : undefined,
    tools: patch.tools ?? base.tools,
    extensions:
      base.extensions || patch.extensions
        ? { ...(base.extensions ?? {}), ...(patch.extensions ?? {}) }
        : undefined,
  };
}

function mergeTrajectoryPatch(
  base: V2TrajectoryPatch,
  patch: V2TrajectoryPatch
): V2TrajectoryPatch {
  const environments = patch.environments
    ? [...patch.environments]
    : base.environments;
  return {
    ...base,
    ...patch,
    agent: mergeAgentMeta(base.agent, patch.agent),
    environments,
    extensions:
      base.extensions || patch.extensions
        ? { ...(base.extensions ?? {}), ...(patch.extensions ?? {}) }
        : undefined,
  };
}

function mergeActions(existing: V2Action, incoming: V2Action): V2Action {
  const output: AtifContentPart[] = [];
  if (Array.isArray(existing.output)) output.push(...existing.output);
  if (Array.isArray(incoming.output)) output.push(...incoming.output);

  const canonical: AtifCanonicalAction | undefined =
    existing.canonical || incoming.canonical
      ? {
          ...(existing.canonical ?? {}),
          ...(incoming.canonical ?? {}),
          ...(existing.canonical?.shell_command ||
          incoming.canonical?.shell_command
            ? {
                shell_command: {
                  ...(existing.canonical?.shell_command ?? {}),
                  ...(incoming.canonical?.shell_command ?? {}),
                },
              }
            : {}),
        }
      : undefined;

  return {
    ...existing,
    ...incoming,
    name: incoming.name || existing.name,
    arguments: incoming.arguments ?? existing.arguments,
    output: output.length > 0 ? output : undefined,
    canonical,
    errored:
      existing.errored === true ||
      incoming.errored === true ||
      existing.error != null ||
      incoming.error != null,
    error: incoming.error ?? existing.error,
    approval: incoming.approval ?? existing.approval,
    end_time: incoming.end_time ?? existing.end_time,
    event_ids: [
      ...(existing.event_ids ?? []),
      ...(incoming.event_ids ?? []),
    ],
  };
}

function rollupMetricsFromSteps(steps: AtifStep[]): AtifFinalMetrics {
  let promptTokens = 0;
  let completionTokens = 0;
  let cachedTokens = 0;
  let cacheWriteTokens = 0;
  let reasoningTokens = 0;
  let hasPrompt = false;
  let hasCompletion = false;
  let hasCached = false;
  let hasCacheWrite = false;
  let hasReasoning = false;
  let totalCost = 0;
  let llmCalls = 0;
  let allLlmHaveCost = true;

  for (const s of steps) {
    const isLlm =
      s.metrics != null ||
      (s.source === 'agent' && (s.message != null || s.reasoning_content != null));
    if (isLlm) {
      llmCalls += 1;
      if (s.metrics?.cost_usd != null) {
        totalCost += s.metrics.cost_usd;
      } else {
        allLlmHaveCost = false;
      }
    }
    if (s.metrics) {
      if (s.metrics.prompt_tokens != null) {
        promptTokens += s.metrics.prompt_tokens;
        hasPrompt = true;
      }
      if (s.metrics.completion_tokens != null) {
        completionTokens += s.metrics.completion_tokens;
        hasCompletion = true;
      }
      if (s.metrics.cached_tokens != null) {
        cachedTokens += s.metrics.cached_tokens;
        hasCached = true;
      }
      if (s.metrics.cache_write_tokens != null) {
        cacheWriteTokens += s.metrics.cache_write_tokens;
        hasCacheWrite = true;
      }
      if (s.metrics.reasoning_tokens != null) {
        reasoningTokens += s.metrics.reasoning_tokens;
        hasReasoning = true;
      }
    }
  }

  return {
    total_steps: steps.length,
    total_llm_calls: llmCalls,
    total_prompt_tokens: hasPrompt ? promptTokens : undefined,
    total_completion_tokens: hasCompletion ? completionTokens : undefined,
    total_cached_tokens: hasCached ? cachedTokens : undefined,
    total_cache_write_tokens: hasCacheWrite ? cacheWriteTokens : undefined,
    total_reasoning_tokens: hasReasoning ? reasoningTokens : undefined,
    total_cost_usd: llmCalls > 0 && allLlmHaveCost ? totalCost : undefined,
  };
}

function consolidateEvents(
  records: Array<{ lineNumber: number; record: V2Record }>
): TrajectoryBucket[] {
  interface EventState {
    bucket: TrajectoryBucket;
    eventToStep: Map<string, V2Step>;
    actionToStep: Map<string, V2Step>;
    branchCount: number;
  }

  const states = new Map<string, EventState>();
  const order: TrajectoryBucket[] = [];

  const getOrCreate = (trajId: string, sessionId?: string): EventState => {
    let state = states.get(trajId);
    if (!state) {
      const bucket: TrajectoryBucket = {
        trajectoryId: trajId,
        sessionId,
        meta: {},
        steps: [],
      };
      state = {
        bucket,
        eventToStep: new Map(),
        actionToStep: new Map(),
        branchCount: 0,
      };
      states.set(trajId, state);
      order.push(bucket);
    } else if (sessionId && !state.bucket.sessionId) {
      state.bucket.sessionId = sessionId;
    }
    return state;
  };

  for (const { lineNumber, record } of records) {
    if (record.type !== 'event' || !record.event) {
      continue;
    }
    const ev = record.event;
    if (ev.session && !record.trajectory_id) {
      continue;
    }
    const trajId = record.trajectory_id || record.session_id || 'default';
    const state = getOrCreate(trajId, record.session_id);

    if (ev.trajectory) {
      state.bucket.meta = mergeTrajectoryPatch(state.bucket.meta, ev.trajectory);
      continue;
    }

    if (ev.action) {
      const targetStep = state.actionToStep.get(ev.action.action_id);
      if (targetStep && Array.isArray(targetStep.actions)) {
        const idx = targetStep.actions.findIndex(
          (a) => a.action_id === ev.action!.action_id
        );
        if (idx !== -1) {
          targetStep.actions[idx] = mergeActions(targetStep.actions[idx], {
            ...ev.action,
            event_ids: ev.event_id ? [ev.event_id] : undefined,
          });
        }
        const newEnd = ev.action.end_time || ev.timestamp;
        if (newEnd) {
          targetStep.end_time = newEnd;
        }
        if (ev.event_id) {
          targetStep.event_ids = [...(targetStep.event_ids ?? []), ev.event_id];
          state.eventToStep.set(ev.event_id, targetStep);
        }
      }
      continue;
    }

    // Handle branching (rewind / retry)
    if (ev.branch) {
      const afterId = ev.branch.after_event_id;
      let cutIndex = state.bucket.steps.length;
      if (!afterId) {
        cutIndex = 0;
      } else {
        const anchorStep = state.eventToStep.get(afterId);
        if (anchorStep) {
          const anchorIdx = state.bucket.steps.indexOf(anchorStep);
          if (anchorIdx !== -1) {
            cutIndex = anchorIdx + 1;
          }
        }
      }
      if (cutIndex < state.bucket.steps.length) {
        const discarded = state.bucket.steps.splice(cutIndex);
        state.branchCount += 1;
        const reason = ev.branch.reason || 'retry';
        const branchId = `${trajId}#${reason}-${state.branchCount}`;
        const branchBucket: TrajectoryBucket = {
          trajectoryId: branchId,
          sessionId: state.bucket.sessionId,
          meta: {
            ...state.bucket.meta,
            parent_trajectory_id: trajId,
            parent_reason: reason,
            parent_event_id: afterId,
            parent_step_id: cutIndex > 0 ? cutIndex : undefined,
            parent_steps_excluded: true,
            status: 'cancelled',
            final_metrics: undefined,
          },
          steps: discarded.map((s, i) => ({ ...s, step_id: cutIndex + i + 1 })),
        };
        order.push(branchBucket);
      }
    }

    if (!ev.step) {
      continue;
    }

    const incoming = ev.step;
    const lastStep = state.bucket.steps[state.bucket.steps.length - 1];
    const shouldFold =
      Boolean(ev.response_id) &&
      lastStep != null &&
      lastStep.__responseId === ev.response_id &&
      !ev.branch;

    if (shouldFold && lastStep) {
      if (Array.isArray(incoming.content)) {
        lastStep.content = [...(lastStep.content ?? []), ...incoming.content];
      }
      if (Array.isArray(incoming.actions)) {
        const nextActions = [...(lastStep.actions ?? [])];
        for (const a of incoming.actions) {
          const existingIdx = nextActions.findIndex(
            (x) => x.action_id === a.action_id
          );
          if (existingIdx !== -1) {
            nextActions[existingIdx] = mergeActions(nextActions[existingIdx], a);
          } else {
            nextActions.push({
              ...a,
              event_ids: ev.event_id ? [ev.event_id] : undefined,
            });
          }
          state.actionToStep.set(a.action_id, lastStep);
        }
        lastStep.actions = nextActions;
      }
      if (incoming.metrics) {
        lastStep.metrics = incoming.metrics;
      }
      if (incoming.stop_reason) {
        lastStep.stop_reason = incoming.stop_reason;
      }
      if (incoming.error) {
        lastStep.error = incoming.error;
      }
      lastStep.end_time = incoming.end_time || ev.timestamp || lastStep.end_time;
      if (ev.event_id) {
        lastStep.event_ids = [...(lastStep.event_ids ?? []), ev.event_id];
        state.eventToStep.set(ev.event_id, lastStep);
      }
    } else {
      const created: V2Step = {
        ...incoming,
        start_time: incoming.start_time || ev.timestamp,
        end_time: incoming.end_time || ev.timestamp,
        event_ids: ev.event_id ? [ev.event_id] : undefined,
        __sourceLine: lineNumber,
        __responseId: ev.response_id,
      };
      if (Array.isArray(created.actions)) {
        for (const a of created.actions) {
          state.actionToStep.set(a.action_id, created);
        }
      }
      state.bucket.steps.push(created);
      if (ev.event_id) {
        state.eventToStep.set(ev.event_id, created);
      }
    }
  }

  for (const bucket of order) {
    if (!bucket.meta.parent_steps_excluded) {
      bucket.steps.forEach((s, i) => {
        s.step_id = i + 1;
      });
    }
  }

  return order;
}

export function parseAtifV2Document(
  text: string,
  mode: 'trajectories' | 'events'
): ParsedAtifResult {
  const rawLines = text.split(/\r?\n/);
  const parsedRecords: Array<{ lineNumber: number; record: V2Record }> = [];
  let schemaVersion = 'ATIF-v2.0';

  // Find last non-empty line index for crash-tolerant event stream handling
  let lastNonEmptyIdx = -1;
  for (let i = rawLines.length - 1; i >= 0; i -= 1) {
    if (rawLines[i].trim().length > 0) {
      lastNonEmptyIdx = i;
      break;
    }
  }

  for (let i = 0; i < rawLines.length; i += 1) {
    const trimmed = rawLines[i].trim();
    if (!trimmed) {
      continue;
    }
    const lineNumber = i + 1;
    try {
      const rec = JSON.parse(trimmed) as V2Record;
      if (!rec || typeof rec !== 'object' || Array.isArray(rec)) {
        throw new Error('Expected JSON object');
      }
      if (rec.type === 'meta' && typeof rec.meta?.schema_version === 'string') {
        schemaVersion = rec.meta.schema_version;
      }
      parsedRecords.push({ lineNumber, record: rec });
    } catch {
      if (mode === 'events' && i === lastNonEmptyIdx) {
        // Crash-tolerant: ignore incomplete/truncated trailing line in event streams
        continue;
      }
      return {
        ok: false,
        errorTitle: 'Invalid JSONL',
        errorMessage: `Failed to parse ATIF v2.0 JSONL at line ${lineNumber}. Please check for syntax errors.`,
      };
    }
  }

  let buckets: TrajectoryBucket[];
  if (mode === 'events') {
    buckets = consolidateEvents(parsedRecords);
  } else {
    const bucketMap = new Map<string, TrajectoryBucket>();
    buckets = [];

    const getOrCreate = (trajId: string, sessionId?: string): TrajectoryBucket => {
      let b = bucketMap.get(trajId);
      if (!b) {
        b = { trajectoryId: trajId, sessionId, meta: {}, steps: [] };
        bucketMap.set(trajId, b);
        buckets.push(b);
      } else if (sessionId && !b.sessionId) {
        b.sessionId = sessionId;
      }
      return b;
    };

    for (const { lineNumber, record } of parsedRecords) {
      if (record.type === 'trajectory' && record.trajectory) {
        const trajId =
          record.trajectory_id || record.session_id || 'trajectory-1';
        const bucket = getOrCreate(trajId, record.session_id);
        bucket.meta = mergeTrajectoryPatch(bucket.meta, record.trajectory);
      } else if (record.type === 'step' && record.step) {
        const trajId =
          record.trajectory_id || record.session_id || 'trajectory-1';
        const bucket = getOrCreate(trajId, record.session_id);
        bucket.steps.push({ ...record.step, __sourceLine: lineNumber });
      }
    }
  }

  if (buckets.length === 0) {
    return {
      ok: false,
      errorTitle: 'Not an ATIF Trajectory',
      errorMessage:
        'This ATIF v2.0 file does not contain any trajectory or step records.',
    };
  }

  const sessionMap: Record<string, number> = {};
  const trajectoryIdMap: Record<string, number> = {};
  const trajectories: NormalizedTrajectory[] = [];

  buckets.forEach((bucket, index) => {
    const steps = bucket.steps.map((s, idx) => convertV2Step(s, idx));
    const { allSameModel, resolvedModel } = computeModelResolution(steps);
    const finalMetrics =
      mapV2FinalMetrics(bucket.meta.final_metrics) ??
      rollupMetricsFromSteps(steps);

    const trajectory: AtifTrajectory = {
      schema_version: schemaVersion,
      document_type: mode,
      session_id: bucket.sessionId,
      trajectory_id: bucket.trajectoryId,
      parent_trajectory_id: bucket.meta.parent_trajectory_id,
      parent_reason: bucket.meta.parent_reason,
      status: bucket.meta.status,
      error: bucket.meta.error,
      start_time: bucket.meta.start_time,
      end_time: bucket.meta.end_time,
      tags: bucket.meta.tags,
      environments: bucket.meta.environments,
      agent: mapV2Agent(bucket.meta.agent),
      steps,
      notes: bucket.meta.notes,
      final_metrics: finalMetrics,
      extra: bucket.meta.extensions,
    };

    if (trajectory.session_id && !(trajectory.session_id in sessionMap)) {
      sessionMap[trajectory.session_id] = index;
    }
    if (
      trajectory.trajectory_id &&
      !(trajectory.trajectory_id in trajectoryIdMap)
    ) {
      trajectoryIdMap[trajectory.trajectory_id] = index;
    }

    const role: TrajectoryRole = bucket.meta.parent_trajectory_id
      ? mapParentReasonToRole(bucket.meta.parent_reason)
      : 'parent';

    trajectories.push({
      index,
      paneId: buckets.length === 1 ? 'single' : `traj-${index}`,
      trajectory,
      embedded: false,
      role,
      allSameModel,
      resolvedModel,
    });
  });

  return {
    ok: true,
    trajectories,
    sessionMap,
    trajectoryIdMap,
  };
}
