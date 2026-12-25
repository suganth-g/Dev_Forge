import type {
  ActivityCategory,
  ActivityEvent,
  ApiEndpointAuthType,
  ApiEndpointRecord,
  ApiEnvironmentConfig,
  ApiExecutionRequest,
  ApiExecutionResponse,
  DeveloperNotification,
  ExtensionCategory,
  ExtensionManifest,
  ExtensionPermission,
  ExtensionVersionEntry,
  HttpMethod,
  IntegrationAccountSummary,
  IntegrationAuthMode,
  IntegrationConfig,
  IntegrationConnectPayload,
  IntegrationProviderId,
  IntegrationRepoSummary,
  IntegrationRecord,
  IntegrationStatus,
  KeyboardShortcutBinding,
  KeyValuePair,
  LocalWebhookListenerStatus,
  RecentFileEntry,
  VsCodeIntegrationInfo,
  WebhookConfigRecord,
  WebhookCreatePayload,
  WebhookDeliveryLog,
  WebhookEventType,
  WorkspaceBackupConfig,
  WorkspaceBackupRecord,
  WorkspaceProfile,
  WorkspaceProjectSettings,
  WorkspaceSearchMatch,
  WorkspaceSearchOptions,
} from '../../electron/phase5Types';

export type {
  ActivityCategory,
  ActivityEvent,
  ApiEndpointAuthType,
  ApiEndpointRecord,
  ApiEnvironmentConfig,
  ApiExecutionRequest,
  ApiExecutionResponse,
  DeveloperNotification,
  ExtensionCategory,
  ExtensionManifest,
  ExtensionPermission,
  ExtensionVersionEntry,
  HttpMethod,
  IntegrationAccountSummary,
  IntegrationAuthMode,
  IntegrationConfig,
  IntegrationConnectPayload,
  IntegrationProviderId,
  IntegrationRepoSummary,
  IntegrationRecord,
  IntegrationStatus,
  KeyboardShortcutBinding,
  KeyValuePair,
  LocalWebhookListenerStatus,
  RecentFileEntry,
  VsCodeIntegrationInfo,
  WebhookConfigRecord,
  WebhookCreatePayload,
  WebhookDeliveryLog,
  WebhookEventType,
  WorkspaceBackupConfig,
  WorkspaceBackupRecord,
  WorkspaceProfile,
  WorkspaceProjectSettings,
  WorkspaceSearchMatch,
  WorkspaceSearchOptions,
};

import type {
  ScheduleFrequency,
  ScheduleHistoryEntry,
  WorkflowActionKind,
  WorkflowConditionOperator,
  WorkflowDefinition,
  WorkflowEdge,
  WorkflowEdgeCondition,
  WorkflowExecutionConfig,
  WorkflowFileOperation,
  WorkflowGitOperation,
  WorkflowLogEntry,
  WorkflowNode,
  WorkflowNodeConfig,
  WorkflowNodeExecutionDetail,
  WorkflowNodeRunStatus,
  WorkflowNodeType,
  WorkflowNotificationEvent,
  WorkflowQueueSnapshot,
  WorkflowRetryPolicy,
  WorkflowRunRecord,
  WorkflowRunStatus,
  WorkflowSchedule,
  WorkflowScriptMode,
  WorkflowStats,
  WorkflowStatus,
  WorkflowTemplate,
  WorkflowTriggerConfig,
  WorkflowTriggerType,
  WorkflowValidationIssue,
  WorkflowValidationResult,
} from '../../electron/phase6Types';

export type {
  ScheduleFrequency,
  ScheduleHistoryEntry,
  WorkflowActionKind,
  WorkflowConditionOperator,
  WorkflowDefinition,
  WorkflowEdge,
  WorkflowEdgeCondition,
  WorkflowExecutionConfig,
  WorkflowFileOperation,
  WorkflowGitOperation,
  WorkflowLogEntry,
  WorkflowNode,
  WorkflowNodeConfig,
  WorkflowNodeExecutionDetail,
  WorkflowNodeRunStatus,
  WorkflowNodeType,
  WorkflowNotificationEvent,
  WorkflowQueueSnapshot,
  WorkflowRetryPolicy,
  WorkflowRunRecord,
  WorkflowRunStatus,
  WorkflowSchedule,
  WorkflowScriptMode,
  WorkflowStats,
  WorkflowStatus,
  WorkflowTemplate,
  WorkflowTriggerConfig,
  WorkflowTriggerType,
  WorkflowValidationIssue,
  WorkflowValidationResult,
};

export type NavModule =
  | 'explorer'
  | 'search'
  | 'git'
  | 'api'
  | 'extensions'
  | 'marketplace'
  | 'integrations'
  | 'workspaces'
  | 'timeline'
  | 'automation'
  | 'settings';

export type ThemeMode = 'dark' | 'midnight' | 'light';

export type BottomTab = 'terminal' | 'problems' | 'output' | 'debug';

export type TerminalProfile = 'powershell' | 'cmd';

export interface TerminalSession {
  id: string;
  title: string;
  profile: TerminalProfile;
  shellName: string;
  cwd: string;
  exited: boolean;
  exitCode?: number;
}

export type SettingsSection =
  | 'appearance'
  | 'editor'
  | 'terminal'
  | 'shortcuts'
  | 'preferences'
  | 'security';

export type ApiRequestTab = 'params' | 'headers' | 'body' | 'auth';

export type ApiStudioSection =
  | 'runner'
  | 'registry'
  | 'environments'
  | 'webhooks'
  | 'docs';

export interface FileNode {
  id: string;
  name: string;
  path: string;
  type: 'file' | 'folder';
  language?: string;
  content?: string;
  children?: FileNode[];
}

export interface EditorTab {
  id: string;
  fileId: string;
  name: string;
  path: string;
  language: string;
  isDirty: boolean;
}

export interface CursorPosition {
  line: number;
  column: number;
}

export interface GitChange {
  id: string;
  path: string;
  status: 'M' | 'A' | 'D' | 'R' | 'U';
  staged: boolean;
  additions?: number;
  deletions?: number;
}

export interface GitBranch {
  name: string;
  isCurrent: boolean;
  ahead?: number;
  behind?: number;
  lastCommit: string;
}

export interface GitRemote {
  name: string;
  url: string;
}

export interface GitCommitNode {
  hash: string;
  shortHash: string;
  parents: string[];
  author: string;
  email: string;
  date: string;
  refs: string[];
  message: string;
}

export interface GitCommitDetail {
  hash: string;
  author: string;
  date: string;
  message: string;
  files: string[];
}

export interface ActiveDiffView {
  filePath: string;
  staged: boolean;
  original: string;
  modified: string;
  language: string;
}

export interface ExtensionItem {
  id: string;
  name: string;
  publisher: string;
  description: string;
  version: string;
  downloads: string;
  installed: boolean;
  category: string;
  badgeColor: string;
}

export interface ProblemItem {
  id: string;
  severity: 'error' | 'warning' | 'info';
  message: string;
  file: string;
  line: number;
  column: number;
  code: string;
  source?: string;
}

export interface NotificationToast {
  id: string;
  title: string;
  description?: string;
  variant?: 'info' | 'warning' | 'success';
}
