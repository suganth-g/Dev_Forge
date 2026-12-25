import type { HttpMethod, KeyValuePair } from './phase5Types';

export type WorkflowNodeType =
  | 'start'
  | 'end'
  | 'action'
  | 'condition'
  | 'decision'
  | 'delay'
  | 'http'
  | 'script'
  | 'notification'
  | 'git'
  | 'file';

export type WorkflowStatus = 'active' | 'paused' | 'draft';

export type WorkflowTriggerType =
  | 'manual'
  | 'scheduled'
  | 'interval'
  | 'file-change'
  | 'git-commit'
  | 'webhook'
  | 'app-event'
  | 'project-lifecycle';

export type WorkflowRunStatus =
  | 'queued'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type WorkflowNodeRunStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'failed'
  | 'skipped'
  | 'cancelled'
  | 'retrying';

export type WorkflowActionKind =
  | 'backup-workspace'
  | 'refresh-git'
  | 'check-extension-updates'
  | 'sync-vscode-settings'
  | 'health-snapshot';

export type WorkflowConditionOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'gt'
  | 'lt'
  | 'truthy';

export type WorkflowGitOperation =
  | 'status'
  | 'stage-all'
  | 'commit'
  | 'fetch'
  | 'create-branch';

export type WorkflowFileOperation =
  | 'exists'
  | 'read'
  | 'write'
  | 'append'
  | 'list'
  | 'copy';

export type WorkflowScriptMode = 'sandbox-js' | 'approved-npm-script';

export interface WorkflowNodeConfig {
  actionKind?: WorkflowActionKind;
  leftOperand?: string;
  operator?: WorkflowConditionOperator;
  rightOperand?: string;
  decisionExpression?: string;
  decisionBranches?: string[];
  delayMs?: number;
  httpMethod?: HttpMethod;
  httpUrl?: string;
  httpHeaders?: KeyValuePair[];
  httpBody?: string;
  httpAuthEnvVar?: string;
  httpTimeoutMs?: number;
  scriptMode?: WorkflowScriptMode;
  scriptCode?: string;
  npmScriptName?: string;
  notificationTitle?: string;
  notificationMessage?: string;
  notificationSeverity?: 'info' | 'success' | 'warning' | 'error';
  notificationDispatchWebhook?: boolean;
  gitOperation?: WorkflowGitOperation;
  gitCommitMessage?: string;
  gitBranchName?: string;
  gitRemote?: string;
  fileOperation?: WorkflowFileOperation;
  filePath?: string;
  fileTargetPath?: string;
  fileContent?: string;
}

export interface WorkflowRetryPolicy {
  maxRetries: number;
  retryDelayMs: number;
  backoffMultiplier?: number;
}

export interface WorkflowNode {
  id: string;
  type: WorkflowNodeType;
  label: string;
  description?: string;
  position: { x: number; y: number };
  config: WorkflowNodeConfig;
  retryPolicy?: WorkflowRetryPolicy;
  timeoutMs?: number;
  continueOnError?: boolean;
}

export type WorkflowEdgeCondition = 'always' | 'true' | 'false' | 'branch';

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  condition: WorkflowEdgeCondition;
  branchValue?: string;
  label?: string;
}

export interface WorkflowTriggerConfig {
  id: string;
  type: WorkflowTriggerType;
  name: string;
  enabled: boolean;
  config: {
    scheduleId?: string;
    intervalSeconds?: number;
    fileWatchPattern?: string;
    debounceMs?: number;
    gitBranchFilter?: string;
    webhookSecretEnvVar?: string;
    appEventName?:
      | 'integration.connected'
      | 'integration.disconnected'
      | 'extension.installed'
      | 'extension.updated'
      | 'api.request.executed'
      | 'backup.completed';
    lifecycleEvent?:
      | 'workspace.opened'
      | 'workspace.switched'
      | 'file.saved'
      | 'app.ready';
  };
}

export interface WorkflowExecutionConfig {
  maxConcurrency: number;
  defaultTimeoutMs: number;
  defaultRetries: number;
  failureRecovery: 'stop' | 'continue-branches' | 'notify-and-halt';
}

export interface WorkflowStats {
  totalRuns: number;
  successfulRuns: number;
  failedRuns: number;
  cancelledRuns: number;
  avgDurationMs: number;
  lastRunAt: string | null;
  lastRunStatus: WorkflowRunStatus | null;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  status: WorkflowStatus;
  category: string;
  tags: string[];
  workspaceScope: 'active' | 'global';
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  triggers: WorkflowTriggerConfig[];
  variables: Record<string, string>;
  executionConfig: WorkflowExecutionConfig;
  stats: WorkflowStats;
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowValidationIssue {
  nodeId?: string;
  edgeId?: string;
  message: string;
}

export interface WorkflowValidationResult {
  valid: boolean;
  errors: WorkflowValidationIssue[];
  warnings: WorkflowValidationIssue[];
}

export interface WorkflowNodeExecutionDetail {
  nodeId: string;
  nodeLabel: string;
  nodeType: WorkflowNodeType;
  status: WorkflowNodeRunStatus;
  attempt: number;
  startedAt: string | null;
  finishedAt: string | null;
  durationMs: number;
  inputSummary?: string;
  output?: unknown;
  error?: string;
}

export interface WorkflowLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'success' | 'warning' | 'error';
  nodeId?: string;
  nodeLabel?: string;
  message: string;
}

export interface WorkflowRunRecord {
  id: string;
  workflowId: string;
  workflowName: string;
  triggerType: WorkflowTriggerType;
  triggerDetail: string;
  status: WorkflowRunStatus;
  queuedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  durationMs: number;
  nodeResults: Record<string, WorkflowNodeExecutionDetail>;
  logs: WorkflowLogEntry[];
  variables: Record<string, unknown>;
  error?: string;
  retriedFromRunId?: string;
}

export type ScheduleFrequency = 'interval' | 'daily' | 'weekly' | 'monthly';

export interface ScheduleHistoryEntry {
  id: string;
  scheduledFor: string;
  triggeredAt: string;
  runId: string;
  status: WorkflowRunStatus;
}

export interface WorkflowSchedule {
  id: string;
  workflowId: string;
  workflowName: string;
  enabled: boolean;
  frequency: ScheduleFrequency;
  intervalMinutes?: number;
  timeOfDay: string;
  dayOfWeek?: number;
  dayOfMonth?: number;
  timezone: string;
  lastRunAt: string | null;
  lastSlotKey: string | null;
  nextRunAt: string | null;
  history: ScheduleHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  tags: string[];
  isCustom: boolean;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  triggers: WorkflowTriggerConfig[];
  variables: Record<string, string>;
  executionConfig: WorkflowExecutionConfig;
}

export interface WorkflowNotificationEvent {
  title: string;
  message: string;
  severity: 'info' | 'success' | 'warning' | 'error';
  workflowId: string;
  runId?: string;
  dispatchWebhook?: boolean;
}

export interface WorkflowQueueSnapshot {
  runningRunIds: string[];
  queuedRunIds: string[];
  maxConcurrentWorkflows: number;
}
