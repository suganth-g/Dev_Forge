export type IntegrationProviderId =
  | 'github'
  | 'gitlab'
  | 'bitbucket'
  | 'vscode'
  | 'external-api'
  | 'webhooks';

export type IntegrationStatus =
  | 'connected'
  | 'disconnected'
  | 'error'
  | 'checking';

export type IntegrationAuthMode = 'env' | 'token' | 'local';

export interface IntegrationConfig {
  baseUrl?: string;
  username?: string;
  organization?: string;
  serviceName?: string;
  healthEndpoint?: string;
  authHeaderName?: string;
  authScheme?: 'Bearer' | 'ApiKey' | 'Basic' | 'None';
  authMode: IntegrationAuthMode;
  envVarName?: string;
  syncGitRemotes?: boolean;
  timeoutMs?: number;
  vscodeAutoSyncSettings?: boolean;
}

export interface IntegrationRepoSummary {
  name: string;
  fullName: string;
  url: string;
  private: boolean;
  updatedAt?: string;
}

export interface IntegrationAccountSummary {
  login?: string;
  name?: string;
  avatarUrl?: string;
  repoCount?: number;
  repos?: IntegrationRepoSummary[];
}

export interface VsCodeIntegrationInfo {
  installed: boolean;
  executablePath: string | null;
  version: string | null;
  extensionsCount: number;
  extensions: string[];
  workspaceConfigExists: boolean;
}

export interface IntegrationRecord {
  id: IntegrationProviderId;
  name: string;
  subtitle: string;
  category: 'vcs' | 'ide' | 'api' | 'automation';
  status: IntegrationStatus;
  config: IntegrationConfig;
  hasSecret: boolean;
  secretMask: string | null;
  envVarSet: boolean;
  lastCheckedAt: string | null;
  lastConnectedAt: string | null;
  lastError: string | null;
  accountSummary?: IntegrationAccountSummary;
  vscodeInfo?: VsCodeIntegrationInfo;
}

export interface IntegrationConnectPayload {
  id: IntegrationProviderId;
  config: IntegrationConfig;
  secret?: string;
  clearSecret?: boolean;
}

export type ExtensionCategory =
  | 'Linters'
  | 'Formatters'
  | 'SCM'
  | 'Languages'
  | 'API Tools'
  | 'DevOps'
  | 'Themes'
  | 'Productivity';

export type ExtensionPermission =
  | 'workspace:read'
  | 'editor:diagnostics'
  | 'editor:format'
  | 'git:read'
  | 'api:validate'
  | 'notifications:send'
  | 'theme:apply';

export interface ExtensionVersionEntry {
  version: string;
  releasedAt: string;
  notes: string;
}

export interface ExtensionManifest {
  id: string;
  name: string;
  publisher: string;
  description: string;
  longDescription: string;
  version: string;
  installedVersion: string | null;
  latestVersion: string;
  updateAvailable: boolean;
  downloads: string;
  rating: number;
  size: string;
  installed: boolean;
  enabled: boolean;
  verified: boolean;
  category: ExtensionCategory;
  badgeColor: string;
  permissions: ExtensionPermission[];
  grantedPermissions: ExtensionPermission[];
  capabilities: string[];
  versions: ExtensionVersionEntry[];
  installedAt: string | null;
  updatedAt: string | null;
  repositoryUrl: string;
}

export interface WorkspaceProjectSettings {
  editorFontSize: number;
  editorTabSize: 2 | 4;
  editorWordWrap: 'on' | 'off';
  editorMinimap: boolean;
  defaultTerminalProfile: 'powershell' | 'cmd';
  autoSave: boolean;
  autoSaveDelayMs: number;
  formatOnSave: boolean;
  excludePatterns: string[];
}

export interface WorkspaceBackupConfig {
  enabled: boolean;
  destinationPath: string;
  intervalMinutes: number;
  includeGit: boolean;
  maxSnapshots: number;
  lastBackupAt: string | null;
  lastBackupStatus: 'idle' | 'success' | 'error';
  lastBackupMessage: string | null;
}

export interface WorkspaceBackupRecord {
  id: string;
  workspaceId: string;
  workspaceName: string;
  createdAt: string;
  backupPath: string;
  fileCount: number;
  totalBytes: number;
  status: 'success' | 'error';
  error?: string;
}

export interface WorkspaceProfile {
  id: string;
  name: string;
  rootPath: string | null;
  isDemo: boolean;
  description: string;
  color: string;
  tags: string[];
  isFavorite: boolean;
  favoriteFiles: string[];
  lastOpenedAt: string;
  createdAt: string;
  gitBranch?: string;
  settings: WorkspaceProjectSettings;
  backupConfig: WorkspaceBackupConfig;
}

export interface RecentFileEntry {
  path: string;
  name: string;
  workspaceId: string;
  workspaceName: string;
  language: string;
  openedAt: string;
}

export type ActivityCategory =
  | 'workspace'
  | 'editor'
  | 'git'
  | 'terminal'
  | 'integration'
  | 'extension'
  | 'api'
  | 'webhook'
  | 'backup';

export interface ActivityEvent {
  id: string;
  timestamp: string;
  category: ActivityCategory;
  action: string;
  detail: string;
  workspaceId?: string;
  workspaceName?: string;
  status: 'info' | 'success' | 'warning' | 'error';
}

export interface WorkspaceSearchOptions {
  query: string;
  isRegex?: boolean;
  caseSensitive?: boolean;
  wholeWord?: boolean;
  includePattern?: string;
  excludePattern?: string;
  maxResults?: number;
}

export interface WorkspaceSearchMatch {
  filePath: string;
  relativePath: string;
  line: number;
  column: number;
  lineText: string;
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface KeyValuePair {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

export type ApiEndpointAuthType = 'none' | 'bearer' | 'api-key' | 'basic';

export interface ApiEndpointRecord {
  id: string;
  name: string;
  service: string;
  method: HttpMethod;
  url: string;
  description: string;
  params: KeyValuePair[];
  headers: KeyValuePair[];
  body: string;
  authType: ApiEndpointAuthType;
  authEnvVar?: string;
  tags: string[];
  responseSchema: string;
  sampleResponse: string;
  createdAt: string;
  updatedAt: string;
  lastTestedAt?: string | null;
  lastStatus?: number | null;
}

export interface ApiEnvironmentConfig {
  id: string;
  name: string;
  baseUrl: string;
  timeoutMs: number;
  defaultHeaders: KeyValuePair[];
  authEnvVar?: string;
  isActive: boolean;
}

export interface ApiExecutionRequest {
  method: HttpMethod;
  url: string;
  params: KeyValuePair[];
  headers: KeyValuePair[];
  body: string;
  authType: ApiEndpointAuthType;
  authToken?: string;
  authEnvVar?: string;
  authHeaderName?: string;
  timeoutMs?: number;
  endpointId?: string;
}

export interface ApiExecutionResponse {
  ok: boolean;
  status: number;
  statusText: string;
  durationMs: number;
  sizeBytes: number;
  headers: Record<string, string>;
  body: string;
  resolvedUrl: string;
  error?: string;
}

export type WebhookEventType =
  | 'workspace.opened'
  | 'file.saved'
  | 'git.commit'
  | 'git.branch.switched'
  | 'integration.connected'
  | 'integration.disconnected'
  | 'extension.installed'
  | 'extension.updated'
  | 'backup.completed'
  | 'api.request.executed'
  | 'webhook.test';

export interface WebhookConfigRecord {
  id: string;
  name: string;
  targetUrl: string;
  events: WebhookEventType[];
  enabled: boolean;
  hasSecret: boolean;
  secretMask: string | null;
  secretEnvVar?: string;
  headers: KeyValuePair[];
  maxRetries: number;
  createdAt: string;
  updatedAt: string;
  lastDeliveryAt: string | null;
  lastDeliveryStatus: 'success' | 'failed' | null;
}

export interface WebhookCreatePayload {
  id?: string;
  name: string;
  targetUrl: string;
  events: WebhookEventType[];
  enabled: boolean;
  secret?: string;
  clearSecret?: boolean;
  secretEnvVar?: string;
  headers: KeyValuePair[];
  maxRetries: number;
}

export interface WebhookDeliveryLog {
  id: string;
  webhookId: string;
  webhookName: string;
  event: WebhookEventType;
  targetUrl: string;
  timestamp: string;
  status: 'success' | 'failed';
  statusCode: number | null;
  durationMs: number;
  attempt: number;
  requestHeaders: Record<string, string>;
  requestPayload: string;
  responseHeaders: Record<string, string>;
  responseBody: string;
  error?: string;
}

export interface LocalWebhookListenerStatus {
  running: boolean;
  url: string | null;
  port: number | null;
  receivedCount: number;
  lastReceivedAt: string | null;
}

export interface DeveloperNotification {
  id: string;
  title: string;
  message: string;
  category: 'integration' | 'extension' | 'workspace' | 'webhook' | 'system';
  severity: 'info' | 'success' | 'warning' | 'error';
  timestamp: string;
  read: boolean;
  actionLabel?: string;
  actionModule?: string;
}

export interface KeyboardShortcutBinding {
  id: string;
  label: string;
  category: string;
  keys: string;
  defaultKeys: string;
}
