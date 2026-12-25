import { contextBridge, ipcRenderer } from 'electron';
import type {
  ActivityCategory,
  ActivityEvent,
  ApiEndpointRecord,
  ApiEnvironmentConfig,
  ApiExecutionRequest,
  ApiExecutionResponse,
  ExtensionManifest,
  IntegrationConnectPayload,
  IntegrationProviderId,
  IntegrationRecord,
  LocalWebhookListenerStatus,
  RecentFileEntry,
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
} from './phase5Types';
import type {
  ScheduleFrequency,
  WorkflowDefinition,
  WorkflowNotificationEvent,
  WorkflowQueueSnapshot,
  WorkflowRunRecord,
  WorkflowSchedule,
  WorkflowStatus,
  WorkflowTemplate,
  WorkflowValidationResult,
} from './phase6Types';

export type TerminalProfile = 'powershell' | 'cmd';

export interface FsTreeNode {
  id: string;
  name: string;
  path: string;
  type: 'file' | 'folder';
  language?: string;
  children?: FsTreeNode[];
}

export interface WorkspaceOpenResult {
  rootPath: string;
  name: string;
  tree: FsTreeNode[];
}

export interface TerminalCreateResult {
  id: string;
  profile: TerminalProfile;
  shellName: string;
  cwd: string;
}

export interface GitFileStatus {
  id: string;
  path: string;
  status: 'M' | 'A' | 'D' | 'R' | 'U';
  staged: boolean;
}

export interface GitStatusResult {
  isRepo: boolean;
  repoName: string;
  rootPath: string;
  branch: string;
  ahead: number;
  behind: number;
  staged: GitFileStatus[];
  unstaged: GitFileStatus[];
}

export interface GitBranchInfo {
  name: string;
  isCurrent: boolean;
  lastCommit: string;
}

export interface GitRemoteInfo {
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

export interface GitDiffPayload {
  filePath: string;
  staged: boolean;
  original: string;
  modified: string;
}

export interface DevForgeBridge {
  window: {
    minimize: () => Promise<void>;
    toggleMaximize: () => Promise<boolean>;
    close: () => Promise<void>;
    isMaximized: () => Promise<boolean>;
    onMaximizeChange: (callback: (isMaximized: boolean) => void) => () => void;
  };
  app: {
    getInfo: () => Promise<{
      name: string;
      version: string;
      platform: string;
      electronVersion: string;
    }>;
  };
  workspace: {
    openDialog: () => Promise<WorkspaceOpenResult | null>;
    openPath: (folderPath: string) => Promise<WorkspaceOpenResult>;
    getTree: () => Promise<FsTreeNode[]>;
  };
  fs: {
    readFile: (filePath: string) => Promise<{ content: string; mtimeMs: number }>;
    writeFile: (
      filePath: string,
      content: string,
      expectedMtimeMs?: number,
      force?: boolean
    ) => Promise<{ conflict: boolean; mtimeMs: number }>;
    saveAs: (
      defaultFilePath: string,
      content: string
    ) => Promise<{
      canceled: boolean;
      filePath?: string;
      name?: string;
      language?: string;
      mtimeMs?: number;
      insideWorkspace?: boolean;
    }>;
    createFile: (
      parentDir: string,
      name: string
    ) => Promise<FsTreeNode & { mtimeMs: number }>;
    createFolder: (parentDir: string, name: string) => Promise<FsTreeNode>;
    rename: (
      oldPath: string,
      newName: string
    ) => Promise<{
      oldPath: string;
      newPath: string;
      newName: string;
      language: string;
    }>;
    delete: (targetPath: string) => Promise<{ deletedPath: string }>;
  };
  terminal: {
    create: (
      profile?: TerminalProfile,
      cwd?: string,
      cols?: number,
      rows?: number
    ) => Promise<TerminalCreateResult>;
    write: (sessionId: string, data: string) => Promise<boolean>;
    resize: (sessionId: string, cols: number, rows: number) => Promise<boolean>;
    kill: (sessionId: string) => Promise<boolean>;
    onData: (
      callback: (payload: { sessionId: string; data: string }) => void
    ) => () => void;
    onExit: (
      callback: (payload: {
        sessionId: string;
        exitCode: number;
        signal?: number;
      }) => void
    ) => () => void;
  };
  git: {
    detect: () => Promise<{ isRepo: boolean; rootPath: string; repoName: string }>;
    init: () => Promise<void>;
    status: () => Promise<GitStatusResult>;
    stage: (filePath: string) => Promise<void>;
    unstage: (filePath: string) => Promise<void>;
    stageAll: () => Promise<void>;
    unstageAll: () => Promise<void>;
    commit: (message: string) => Promise<{ output: string }>;
    branches: () => Promise<GitBranchInfo[]>;
    createBranch: (name: string) => Promise<void>;
    switchBranch: (name: string) => Promise<void>;
    deleteBranch: (name: string, force?: boolean) => Promise<void>;
    remotes: () => Promise<GitRemoteInfo[]>;
    addRemote: (name: string, url: string) => Promise<void>;
    removeRemote: (name: string) => Promise<void>;
    fetch: (remote?: string) => Promise<string>;
    pull: (remote?: string, branch?: string) => Promise<string>;
    push: (remote?: string, branch?: string) => Promise<string>;
    history: (limit?: number) => Promise<GitCommitNode[]>;
    commitDetails: (hash: string) => Promise<GitCommitDetail>;
    diff: (filePath: string, staged: boolean) => Promise<GitDiffPayload>;
  };
  integrations: {
    list: () => Promise<IntegrationRecord[]>;
    updateConfig: (payload: IntegrationConnectPayload) => Promise<IntegrationRecord>;
    connect: (payload: IntegrationConnectPayload) => Promise<IntegrationRecord>;
    test: (id: IntegrationProviderId) => Promise<IntegrationRecord>;
    disconnect: (
      id: IntegrationProviderId,
      clearSecret?: boolean
    ) => Promise<IntegrationRecord>;
    openInVsCode: (
      targetPath?: string,
      line?: number
    ) => Promise<{ launched: boolean; message: string }>;
    readVsCodeSettings: () => Promise<{
      found: boolean;
      settings: Partial<{
        editorFontSize: number;
        editorTabSize: 2 | 4;
        editorWordWrap: 'on' | 'off';
        editorMinimap: boolean;
      }>;
      rawKeys: string[];
    }>;
    checkEnv: (names: string[]) => Promise<Array<{ name: string; isSet: boolean }>>;
    securityStatus: () => Promise<{
      encryptionAvailable: boolean;
      dataDirectory: string;
    }>;
  };
  extensions: {
    list: () => Promise<ExtensionManifest[]>;
    install: (id: string, version?: string) => Promise<ExtensionManifest>;
    uninstall: (id: string) => Promise<ExtensionManifest>;
    setEnabled: (id: string, enabled: boolean) => Promise<ExtensionManifest>;
    changeVersion: (id: string, version: string) => Promise<ExtensionManifest>;
    checkUpdates: () => Promise<{
      checkedAt: string;
      updates: ExtensionManifest[];
    }>;
    updateAll: () => Promise<ExtensionManifest[]>;
  };
  workspaces: {
    listProfiles: () => Promise<WorkspaceProfile[]>;
    createProfile: (input: {
      name?: string;
      rootPath: string;
      description?: string;
      color?: string;
      tags?: string[];
    }) => Promise<WorkspaceProfile>;
    updateProfile: (
      id: string,
      updates: Partial<{
        name: string;
        description: string;
        color: string;
        tags: string[];
        isFavorite: boolean;
        favoriteFiles: string[];
        gitBranch: string;
        settings: Partial<WorkspaceProjectSettings>;
        backupConfig: Partial<WorkspaceBackupConfig>;
      }>
    ) => Promise<WorkspaceProfile>;
    removeProfile: (id: string) => Promise<void>;
    toggleFavoriteFile: (
      workspaceId: string,
      filePath: string
    ) => Promise<WorkspaceProfile>;
    listRecentFiles: () => Promise<RecentFileEntry[]>;
    recordRecentFile: (
      entry: Omit<RecentFileEntry, 'openedAt'>
    ) => Promise<RecentFileEntry[]>;
    clearRecentFiles: () => Promise<void>;
    listActivities: (options?: {
      workspaceId?: string;
      category?: ActivityCategory;
      limit?: number;
    }) => Promise<ActivityEvent[]>;
    recordActivity: (
      event: Omit<ActivityEvent, 'id' | 'timestamp'>
    ) => Promise<ActivityEvent>;
    clearActivities: () => Promise<void>;
    search: (
      options: WorkspaceSearchOptions,
      demoFiles?: Array<{ path: string; content: string }>
    ) => Promise<WorkspaceSearchMatch[]>;
    selectBackupDir: () => Promise<string | null>;
    runBackup: (
      workspaceId: string,
      demoFiles?: Array<{ path: string; content: string }>
    ) => Promise<WorkspaceBackupRecord>;
    listBackups: (workspaceId?: string) => Promise<WorkspaceBackupRecord[]>;
  };
  apiStudio: {
    listEndpoints: () => Promise<ApiEndpointRecord[]>;
    upsertEndpoint: (
      endpoint: Omit<ApiEndpointRecord, 'id' | 'createdAt' | 'updatedAt'> & {
        id?: string;
        createdAt?: string;
      }
    ) => Promise<ApiEndpointRecord>;
    deleteEndpoint: (id: string) => Promise<void>;
    listEnvironments: () => Promise<ApiEnvironmentConfig[]>;
    upsertEnvironment: (
      env: ApiEnvironmentConfig
    ) => Promise<ApiEnvironmentConfig[]>;
    setActiveEnvironment: (id: string) => Promise<ApiEnvironmentConfig[]>;
    execute: (req: ApiExecutionRequest) => Promise<ApiExecutionResponse>;
  };
  webhooks: {
    list: () => Promise<WebhookConfigRecord[]>;
    upsert: (payload: WebhookCreatePayload) => Promise<WebhookConfigRecord>;
    toggle: (id: string, enabled: boolean) => Promise<WebhookConfigRecord>;
    delete: (id: string) => Promise<void>;
    dispatch: (
      event: WebhookEventType,
      dataPayload: Record<string, unknown>,
      specificWebhookId?: string
    ) => Promise<WebhookDeliveryLog[]>;
    retry: (deliveryId: string) => Promise<WebhookDeliveryLog>;
    deliveries: (webhookId?: string) => Promise<WebhookDeliveryLog[]>;
    clearDeliveries: () => Promise<void>;
    listenerStatus: () => Promise<LocalWebhookListenerStatus>;
    listenerStart: () => Promise<LocalWebhookListenerStatus>;
    listenerStop: () => Promise<LocalWebhookListenerStatus>;
  };
  automation: {
    listWorkflows: () => Promise<WorkflowDefinition[]>;
    saveWorkflow: (
      workflow: Partial<WorkflowDefinition> & { id?: string; name: string }
    ) => Promise<WorkflowDefinition>;
    setWorkflowStatus: (
      id: string,
      status: WorkflowStatus
    ) => Promise<WorkflowDefinition>;
    deleteWorkflow: (id: string) => Promise<void>;
    validateWorkflow: (
      workflow: Pick<WorkflowDefinition, 'name' | 'nodes' | 'edges' | 'triggers'>
    ) => Promise<WorkflowValidationResult>;
    runWorkflow: (
      id: string,
      triggerDetail?: string,
      vars?: Record<string, unknown>
    ) => Promise<WorkflowRunRecord>;
    cancelRun: (runId: string) => Promise<WorkflowRunRecord | null>;
    retryRun: (runId: string) => Promise<WorkflowRunRecord>;
    listRuns: (workflowId?: string) => Promise<WorkflowRunRecord[]>;
    clearRuns: () => Promise<void>;
    getQueueStatus: () => Promise<WorkflowQueueSnapshot>;
    listTemplates: () => Promise<WorkflowTemplate[]>;
    createFromTemplate: (
      templateId: string,
      customName?: string
    ) => Promise<WorkflowDefinition>;
    saveAsTemplate: (
      workflowId: string,
      templateName?: string
    ) => Promise<WorkflowTemplate>;
    deleteCustomTemplate: (templateId: string) => Promise<void>;
    listSchedules: () => Promise<WorkflowSchedule[]>;
    upsertSchedule: (input: {
      id?: string;
      workflowId: string;
      enabled: boolean;
      frequency: ScheduleFrequency;
      intervalMinutes?: number;
      timeOfDay: string;
      dayOfWeek?: number;
      dayOfMonth?: number;
      timezone: string;
    }) => Promise<WorkflowSchedule>;
    toggleSchedule: (id: string, enabled: boolean) => Promise<WorkflowSchedule>;
    deleteSchedule: (id: string) => Promise<void>;
    evaluateSchedules: () => Promise<WorkflowSchedule[]>;
    notifyEvent: (input: {
      kind: 'app-event' | 'project-lifecycle' | 'git-commit' | 'webhook';
      eventName: string;
      detail: string;
      data?: Record<string, unknown>;
    }) => Promise<WorkflowRunRecord[]>;
    onRunUpdated: (
      callback: (run: WorkflowRunRecord) => void
    ) => () => void;
    onWorkflowUpdated: (
      callback: (workflow: WorkflowDefinition) => void
    ) => () => void;
    onScheduleUpdated: (
      callback: (schedule: WorkflowSchedule) => void
    ) => () => void;
    onNotification: (
      callback: (event: WorkflowNotificationEvent) => void
    ) => () => void;
  };
}

const api: DevForgeBridge = {
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    toggleMaximize: () => ipcRenderer.invoke('window:toggle-maximize'),
    close: () => ipcRenderer.invoke('window:close'),
    isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
    onMaximizeChange: (callback) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        isMaximized: boolean
      ) => {
        callback(isMaximized);
      };
      ipcRenderer.on('window:maximize-changed', listener);
      return () => {
        ipcRenderer.removeListener('window:maximize-changed', listener);
      };
    },
  },
  app: {
    getInfo: () => ipcRenderer.invoke('app:get-info'),
  },
  workspace: {
    openDialog: () => ipcRenderer.invoke('workspace:open-dialog'),
    openPath: (folderPath) => ipcRenderer.invoke('workspace:open-path', folderPath),
    getTree: () => ipcRenderer.invoke('workspace:get-tree'),
  },
  fs: {
    readFile: (filePath) => ipcRenderer.invoke('fs:read-file', filePath),
    writeFile: (filePath, content, expectedMtimeMs, force) =>
      ipcRenderer.invoke('fs:write-file', filePath, content, expectedMtimeMs, force),
    saveAs: (defaultFilePath, content) =>
      ipcRenderer.invoke('fs:save-as', defaultFilePath, content),
    createFile: (parentDir, name) =>
      ipcRenderer.invoke('fs:create-file', parentDir, name),
    createFolder: (parentDir, name) =>
      ipcRenderer.invoke('fs:create-folder', parentDir, name),
    rename: (oldPath, newName) =>
      ipcRenderer.invoke('fs:rename', oldPath, newName),
    delete: (targetPath) => ipcRenderer.invoke('fs:delete', targetPath),
  },
  terminal: {
    create: (profile, cwd, cols, rows) =>
      ipcRenderer.invoke('terminal:create', profile, cwd, cols, rows),
    write: (sessionId, data) =>
      ipcRenderer.invoke('terminal:write', sessionId, data),
    resize: (sessionId, cols, rows) =>
      ipcRenderer.invoke('terminal:resize', sessionId, cols, rows),
    kill: (sessionId) => ipcRenderer.invoke('terminal:kill', sessionId),
    onData: (callback) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        payload: { sessionId: string; data: string }
      ) => {
        callback(payload);
      };
      ipcRenderer.on('terminal:data', listener);
      return () => {
        ipcRenderer.removeListener('terminal:data', listener);
      };
    },
    onExit: (callback) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        payload: { sessionId: string; exitCode: number; signal?: number }
      ) => {
        callback(payload);
      };
      ipcRenderer.on('terminal:exit', listener);
      return () => {
        ipcRenderer.removeListener('terminal:exit', listener);
      };
    },
  },
  git: {
    detect: () => ipcRenderer.invoke('git:detect'),
    init: () => ipcRenderer.invoke('git:init'),
    status: () => ipcRenderer.invoke('git:status'),
    stage: (filePath) => ipcRenderer.invoke('git:stage', filePath),
    unstage: (filePath) => ipcRenderer.invoke('git:unstage', filePath),
    stageAll: () => ipcRenderer.invoke('git:stage-all'),
    unstageAll: () => ipcRenderer.invoke('git:unstage-all'),
    commit: (message) => ipcRenderer.invoke('git:commit', message),
    branches: () => ipcRenderer.invoke('git:branches'),
    createBranch: (name) => ipcRenderer.invoke('git:create-branch', name),
    switchBranch: (name) => ipcRenderer.invoke('git:switch-branch', name),
    deleteBranch: (name, force) =>
      ipcRenderer.invoke('git:delete-branch', name, force),
    remotes: () => ipcRenderer.invoke('git:remotes'),
    addRemote: (name, url) => ipcRenderer.invoke('git:add-remote', name, url),
    removeRemote: (name) => ipcRenderer.invoke('git:remove-remote', name),
    fetch: (remote) => ipcRenderer.invoke('git:fetch', remote),
    pull: (remote, branch) => ipcRenderer.invoke('git:pull', remote, branch),
    push: (remote, branch) => ipcRenderer.invoke('git:push', remote, branch),
    history: (limit) => ipcRenderer.invoke('git:history', limit),
    commitDetails: (hash) => ipcRenderer.invoke('git:commit-details', hash),
    diff: (filePath, staged) => ipcRenderer.invoke('git:diff', filePath, staged),
  },
  integrations: {
    list: () => ipcRenderer.invoke('integration:list'),
    updateConfig: (payload) =>
      ipcRenderer.invoke('integration:update-config', payload),
    connect: (payload) => ipcRenderer.invoke('integration:connect', payload),
    test: (id) => ipcRenderer.invoke('integration:test', id),
    disconnect: (id, clearSecret) =>
      ipcRenderer.invoke('integration:disconnect', id, clearSecret),
    openInVsCode: (targetPath, line) =>
      ipcRenderer.invoke('integration:open-vscode', targetPath, line),
    readVsCodeSettings: () =>
      ipcRenderer.invoke('integration:read-vscode-settings'),
    checkEnv: (names) => ipcRenderer.invoke('integration:check-env', names),
    securityStatus: () => ipcRenderer.invoke('integration:security-status'),
  },
  extensions: {
    list: () => ipcRenderer.invoke('extension:list'),
    install: (id, version) =>
      ipcRenderer.invoke('extension:install', id, version),
    uninstall: (id) => ipcRenderer.invoke('extension:uninstall', id),
    setEnabled: (id, enabled) =>
      ipcRenderer.invoke('extension:set-enabled', id, enabled),
    changeVersion: (id, version) =>
      ipcRenderer.invoke('extension:change-version', id, version),
    checkUpdates: () => ipcRenderer.invoke('extension:check-updates'),
    updateAll: () => ipcRenderer.invoke('extension:update-all'),
  },
  workspaces: {
    listProfiles: () => ipcRenderer.invoke('workspace:list-profiles'),
    createProfile: (input) =>
      ipcRenderer.invoke('workspace:create-profile', input),
    updateProfile: (id, updates) =>
      ipcRenderer.invoke('workspace:update-profile', id, updates),
    removeProfile: (id) => ipcRenderer.invoke('workspace:remove-profile', id),
    toggleFavoriteFile: (workspaceId, filePath) =>
      ipcRenderer.invoke('workspace:toggle-favorite-file', workspaceId, filePath),
    listRecentFiles: () => ipcRenderer.invoke('workspace:recent-files'),
    recordRecentFile: (entry) =>
      ipcRenderer.invoke('workspace:record-recent-file', entry),
    clearRecentFiles: () => ipcRenderer.invoke('workspace:clear-recent-files'),
    listActivities: (options) =>
      ipcRenderer.invoke('workspace:activities', options),
    recordActivity: (event) =>
      ipcRenderer.invoke('workspace:record-activity', event),
    clearActivities: () => ipcRenderer.invoke('workspace:clear-activities'),
    search: (options, demoFiles) =>
      ipcRenderer.invoke('workspace:search', options, demoFiles),
    selectBackupDir: () => ipcRenderer.invoke('workspace:select-backup-dir'),
    runBackup: (workspaceId, demoFiles) =>
      ipcRenderer.invoke('workspace:run-backup', workspaceId, demoFiles),
    listBackups: (workspaceId) =>
      ipcRenderer.invoke('workspace:list-backups', workspaceId),
  },
  apiStudio: {
    listEndpoints: () => ipcRenderer.invoke('api:list-endpoints'),
    upsertEndpoint: (endpoint) =>
      ipcRenderer.invoke('api:upsert-endpoint', endpoint),
    deleteEndpoint: (id) => ipcRenderer.invoke('api:delete-endpoint', id),
    listEnvironments: () => ipcRenderer.invoke('api:list-environments'),
    upsertEnvironment: (env) =>
      ipcRenderer.invoke('api:upsert-environment', env),
    setActiveEnvironment: (id) =>
      ipcRenderer.invoke('api:set-active-environment', id),
    execute: (req) => ipcRenderer.invoke('api:execute', req),
  },
  webhooks: {
    list: () => ipcRenderer.invoke('webhook:list'),
    upsert: (payload) => ipcRenderer.invoke('webhook:upsert', payload),
    toggle: (id, enabled) => ipcRenderer.invoke('webhook:toggle', id, enabled),
    delete: (id) => ipcRenderer.invoke('webhook:delete', id),
    dispatch: (event, dataPayload, specificWebhookId) =>
      ipcRenderer.invoke('webhook:dispatch', event, dataPayload, specificWebhookId),
    retry: (deliveryId) => ipcRenderer.invoke('webhook:retry', deliveryId),
    deliveries: (webhookId) =>
      ipcRenderer.invoke('webhook:deliveries', webhookId),
    clearDeliveries: () => ipcRenderer.invoke('webhook:clear-deliveries'),
    listenerStatus: () => ipcRenderer.invoke('webhook:listener-status'),
    listenerStart: () => ipcRenderer.invoke('webhook:listener-start'),
    listenerStop: () => ipcRenderer.invoke('webhook:listener-stop'),
  },
  automation: {
    listWorkflows: () => ipcRenderer.invoke('automation:list-workflows'),
    saveWorkflow: (workflow) =>
      ipcRenderer.invoke('automation:save-workflow', workflow),
    setWorkflowStatus: (id, status) =>
      ipcRenderer.invoke('automation:set-workflow-status', id, status),
    deleteWorkflow: (id) =>
      ipcRenderer.invoke('automation:delete-workflow', id),
    validateWorkflow: (workflow) =>
      ipcRenderer.invoke('automation:validate-workflow', workflow),
    runWorkflow: (id, triggerDetail, vars) =>
      ipcRenderer.invoke('automation:run-workflow', id, triggerDetail, vars),
    cancelRun: (runId) => ipcRenderer.invoke('automation:cancel-run', runId),
    retryRun: (runId) => ipcRenderer.invoke('automation:retry-run', runId),
    listRuns: (workflowId) =>
      ipcRenderer.invoke('automation:list-runs', workflowId),
    clearRuns: () => ipcRenderer.invoke('automation:clear-runs'),
    getQueueStatus: () => ipcRenderer.invoke('automation:queue-status'),
    listTemplates: () => ipcRenderer.invoke('automation:list-templates'),
    createFromTemplate: (templateId, customName) =>
      ipcRenderer.invoke(
        'automation:create-from-template',
        templateId,
        customName
      ),
    saveAsTemplate: (workflowId, templateName) =>
      ipcRenderer.invoke(
        'automation:save-as-template',
        workflowId,
        templateName
      ),
    deleteCustomTemplate: (templateId) =>
      ipcRenderer.invoke('automation:delete-custom-template', templateId),
    listSchedules: () => ipcRenderer.invoke('automation:list-schedules'),
    upsertSchedule: (input) =>
      ipcRenderer.invoke('automation:upsert-schedule', input),
    toggleSchedule: (id, enabled) =>
      ipcRenderer.invoke('automation:toggle-schedule', id, enabled),
    deleteSchedule: (id) =>
      ipcRenderer.invoke('automation:delete-schedule', id),
    evaluateSchedules: () =>
      ipcRenderer.invoke('automation:evaluate-schedules'),
    notifyEvent: (input) => ipcRenderer.invoke('automation:notify-event', input),
    onRunUpdated: (callback) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        run: WorkflowRunRecord
      ) => callback(run);
      ipcRenderer.on('automation:run-updated', listener);
      return () =>
        ipcRenderer.removeListener('automation:run-updated', listener);
    },
    onWorkflowUpdated: (callback) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        wf: WorkflowDefinition
      ) => callback(wf);
      ipcRenderer.on('automation:workflow-updated', listener);
      return () =>
        ipcRenderer.removeListener('automation:workflow-updated', listener);
    },
    onScheduleUpdated: (callback) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        sch: WorkflowSchedule
      ) => callback(sch);
      ipcRenderer.on('automation:schedule-updated', listener);
      return () =>
        ipcRenderer.removeListener('automation:schedule-updated', listener);
    },
    onNotification: (callback) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        ev: WorkflowNotificationEvent
      ) => callback(ev);
      ipcRenderer.on('automation:notification', listener);
      return () =>
        ipcRenderer.removeListener('automation:notification', listener);
    },
  },
};

contextBridge.exposeInMainWorld('devforge', api);
