export interface AtifMediaSource {
  media_type?: string;
  path?: string;
  uri?: string;
  data?: string;
  duration_sec?: number;
  filename?: string;
  size_bytes?: number;
  digest?: string;
  [key: string]: unknown;
}

export interface AtifReasoningBlock {
  text?: string;
  summarized?: boolean;
  signature?: string;
}

export interface AtifTextContentPart {
  type: 'text';
  text?: string;
}

export interface AtifReasoningContentPart {
  type: 'reasoning';
  reasoning?: AtifReasoningBlock;
}

export interface AtifDataContentPart {
  type: 'data';
  data?: unknown;
}

export interface AtifImageContentPart {
  type: 'image';
  source?: AtifMediaSource;
}

export interface AtifAudioContentPart {
  type: 'audio';
  source?: AtifMediaSource;
}

export interface AtifVideoContentPart {
  type: 'video';
  source?: AtifMediaSource;
}

export interface AtifDocumentContentPart {
  type: 'document';
  source?: AtifMediaSource;
}

export interface AtifActionMarkerContentPart {
  type: 'action';
  action_id?: string;
}

export type AtifContentPart =
  | AtifTextContentPart
  | AtifReasoningContentPart
  | AtifDataContentPart
  | AtifImageContentPart
  | AtifAudioContentPart
  | AtifVideoContentPart
  | AtifDocumentContentPart
  | AtifActionMarkerContentPart
  | Record<string, unknown>;

export type AtifMessage = string | AtifContentPart[] | Record<string, unknown>;

export interface AtifErrorInfo {
  code?: string;
  message?: string;
  extensions?: Record<string, unknown>;
}

export interface AtifApprovalInfo {
  decision: 'approved' | 'rejected' | 'timeout' | string;
  authority: 'user' | 'agent' | 'policy' | string;
  reason?: string;
  reviewer?: string;
  decision_time?: string;
  extensions?: Record<string, unknown>;
}

export interface AtifCompactionInfo {
  trigger?: string;
  boundary?: string;
  step_id_start?: number;
  step_id_end?: number;
  summary?: string;
  tokens_before?: number;
  tokens_after?: number;
  compaction_trajectory_id?: string;
  extensions?: Record<string, unknown>;
}

export interface AtifEnvironmentSandbox {
  type?: string;
  image?: string;
  approval_mode?: string;
  [key: string]: unknown;
}

export interface AtifEnvironmentVcs {
  system?: string;
  branch?: string;
  commit?: string;
  dirty?: boolean;
  [key: string]: unknown;
}

export interface AtifEnvironmentDefinition {
  name?: string;
  os?: string;
  os_version?: string;
  arch?: string;
  cwd?: string;
  shell?: string;
  sandbox?: AtifEnvironmentSandbox;
  vcs?: AtifEnvironmentVcs;
  [key: string]: unknown;
}

export interface AtifCanonicalSkillRef {
  name?: string;
  uri?: string;
  path?: string;
  [key: string]: unknown;
}

export interface AtifCanonicalSubagent {
  trajectory_id?: string;
  uri?: string;
  agent_name?: string;
  prompt?: string;
  [key: string]: unknown;
}

export interface AtifCanonicalAction {
  type?: string;
  shell_command?: { command?: string; cwd?: string; exit_code?: number; [key: string]: unknown };
  script_exec?: { exit_code?: number; [key: string]: unknown };
  subagent?: AtifCanonicalSubagent;
  skill_activate?: AtifCanonicalSkillRef;
  skill_reference?: AtifCanonicalSkillRef;
  skill_script?: AtifCanonicalSkillRef;
  mcp?: { server?: string; tool?: string; [key: string]: unknown };
  multi?: { actions?: AtifCanonicalAction[]; [key: string]: unknown };
  [key: string]: unknown;
}

export interface AtifToolParameterProperty {
  type?: string;
  description?: string;
  [key: string]: unknown;
}

export interface AtifToolParameters {
  type?: string;
  properties?: Record<string, AtifToolParameterProperty>;
  required?: string[];
  [key: string]: unknown;
}

export interface AtifToolFunction {
  name?: string;
  title?: string;
  description?: string;
  parameters?: AtifToolParameters;
  input_schema?: AtifToolParameters;
}

export interface AtifToolDefinition extends AtifToolFunction {
  type?: string;
  function?: AtifToolFunction;
  executor?: string;
  mcp_server?: string;
}

export interface AtifAgent {
  name?: string;
  version?: string;
  role?: string;
  model_name?: string;
  tool_definitions?: AtifToolDefinition[];
  extra?: Record<string, unknown>;
}

export interface AtifStepMetrics {
  prompt_tokens?: number;
  completion_tokens?: number;
  cached_tokens?: number;
  cache_write_tokens?: number;
  reasoning_tokens?: number;
  cost_usd?: number;
  cost_source?: string;
  duration_ms?: number;
  time_to_first_token_ms?: number;
  retry_count?: number;
  prompt_token_ids?: number[];
  completion_token_ids?: number[];
  logprobs?: number[];
  extra?: Record<string, unknown>;
}

export interface AtifToolCall {
  tool_call_id?: string;
  function_name?: string;
  name?: string;
  arguments?: unknown;
  function?: {
    name?: string;
    arguments?: unknown;
  };
  action_type?: string;
  executor?: string;
  environment_name?: string;
  errored?: boolean;
  error?: AtifErrorInfo;
  approval?: AtifApprovalInfo;
  canonical?: AtifCanonicalAction;
  start_time?: string;
  end_time?: string;
  metrics?: AtifStepMetrics;
  extra?: Record<string, unknown>;
}

export interface AtifSubagentRef {
  trajectory_id?: string;
  session_id?: string;
  trajectory_path?: string;
  extra?: Record<string, unknown>;
}

export interface AtifObservationResult {
  source_call_id?: string;
  content?: AtifMessage | null;
  subagent_trajectory_ref?: AtifSubagentRef[];
  extra?: Record<string, unknown>;
}

export interface AtifObservation {
  results?: AtifObservationResult[];
}

export interface AtifStep {
  step_id?: number;
  sourceLine?: number;
  timestamp?: string;
  end_time?: string;
  source?: string;
  agent_name?: string;
  model_name?: string;
  model_provider?: string;
  reasoning_effort?: string | number;
  reasoning_budget?: number;
  message?: AtifMessage;
  reasoning_content?: string;
  reasoning_summarized?: boolean;
  compaction?: AtifCompactionInfo;
  tool_calls?: AtifToolCall[];
  observation?: AtifObservation;
  metrics?: AtifStepMetrics;
  stop_reason?: string;
  error?: AtifErrorInfo;
  llm_call_count?: number;
  is_copied_context?: boolean;
  original_trajectory_id?: string;
  extra?: Record<string, unknown>;
}

export interface AtifFinalMetrics {
  total_steps?: number;
  total_prompt_tokens?: number;
  total_completion_tokens?: number;
  total_cached_tokens?: number;
  total_cache_write_tokens?: number;
  total_reasoning_tokens?: number;
  total_cost_usd?: number;
  cost_source?: string;
  total_llm_calls?: number;
  total_duration_ms?: number;
  extra?: Record<string, unknown>;
}

export interface AtifTrajectory {
  schema_version: string;
  document_type?: 'v1' | 'trajectories' | 'events';
  session_id?: string;
  trajectory_id?: string;
  parent_trajectory_id?: string;
  parent_reason?: string;
  status?: string;
  error?: AtifErrorInfo;
  start_time?: string;
  end_time?: string;
  tags?: string[];
  environments?: AtifEnvironmentDefinition[];
  agent: AtifAgent;
  steps: AtifStep[];
  notes?: string;
  final_metrics?: AtifFinalMetrics;
  continued_trajectory_ref?: string;
  subagent_trajectories?: AtifTrajectory[];
  extra?: Record<string, unknown>;
}

export type TrajectoryRole =
  | 'parent'
  | 'embedded'
  | 'sub'
  | 'retry'
  | 'rewind'
  | 'fork'
  | 'compaction'
  | 'candidate'
  | 'continuation';

export interface NormalizedTrajectory {
  index: number;
  paneId: string;
  trajectory: AtifTrajectory;
  embedded: boolean;
  role: TrajectoryRole;
  allSameModel: boolean;
  resolvedModel: string | null;
}

export type ParsedAtifResult =
  | {
      ok: true;
      trajectories: NormalizedTrajectory[];
      sessionMap: Record<string, number>;
      trajectoryIdMap: Record<string, number>;
    }
  | {
      ok: false;
      errorTitle: string;
      errorMessage: string;
    };
