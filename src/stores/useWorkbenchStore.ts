import { create } from 'zustand';
import {
  ActiveDiffView,
  ActivityCategory,
  ActivityEvent,
  ApiEndpointAuthType,
  ApiEndpointRecord,
  ApiEnvironmentConfig,
  ApiExecutionRequest,
  ApiExecutionResponse,
  ApiRequestTab,
  ApiStudioSection,
  BottomTab,
  CursorPosition,
  DeveloperNotification,
  EditorTab,
  ExtensionItem,
  ExtensionManifest,
  FileNode,
  GitBranch,
  GitChange,
  GitCommitDetail,
  GitCommitNode,
  GitRemote,
  HttpMethod,
  IntegrationConnectPayload,
  IntegrationProviderId,
  IntegrationRecord,
  KeyboardShortcutBinding,
  KeyValuePair,
  LocalWebhookListenerStatus,
  NavModule,
  NotificationToast,
  RecentFileEntry,
  SettingsSection,
  TerminalProfile,
  TerminalSession,
  ThemeMode,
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
  ScheduleFrequency,
  WorkflowDefinition,
  WorkflowQueueSnapshot,
  WorkflowRunRecord,
  WorkflowSchedule,
  WorkflowStatus,
  WorkflowTemplate,
} from '@/types/ide';

export type AutomationSection =
  | 'dashboard'
  | 'builder'
  | 'monitor'
  | 'templates'
  | 'schedules';
import {
  INITIAL_EXTENSIONS,
  INITIAL_GIT_BRANCHES,
  INITIAL_GIT_CHANGES,
  SAMPLE_FILE_TREE,
  SAMPLE_WORKSPACE_NAME,
} from '@/services/sampleWorkspace';
import { detectLanguageFromFilename } from '@/services/languageSupport';
import { formatCodeWithExtensions } from '@/services/extensionRuntime';
import { DEFAULT_SHORTCUTS } from '@/services/shortcutsConfig';

const LAST_WORKSPACE_KEY = 'devforge.lastWorkspaceRoot';
const THEME_STORAGE_KEY = 'devforge.theme';
const SHORTCUTS_STORAGE_KEY = 'devforge.shortcuts';

function loadSavedTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'midnight' || saved === 'light') {
      document.documentElement.setAttribute('data-theme', saved);
      return saved;
    }
  } catch {
    // Ignore storage error
  }
  return 'dark';
}

function loadSavedShortcuts(): KeyboardShortcutBinding[] {
  try {
    const raw = localStorage.getItem(SHORTCUTS_STORAGE_KEY);
    if (!raw) return DEFAULT_SHORTCUTS;
    const parsed = JSON.parse(raw) as Array<{ id: string; keys: string }>;
    const byId = new Map(parsed.map((item) => [item.id, item.keys]));
    return DEFAULT_SHORTCUTS.map((def) => ({
      ...def,
      keys: byId.get(def.id) || def.defaultKeys,
    }));
  } catch {
    return DEFAULT_SHORTCUTS;
  }
}

function mapManifestToExtensionItem(m: ExtensionManifest): ExtensionItem {
  return {
    id: m.id,
    name: m.name,
    publisher: m.publisher,
    description: m.description,
    version: m.version,
    downloads: m.downloads,
    installed: m.installed,
    category: m.category,
    badgeColor: m.badgeColor,
  };
}

function collectDemoSearchFiles(
  nodes: FileNode[],
  contents: Record<string, string>
): Array<{ path: string; content: string }> {
  const out: Array<{ path: string; content: string }> = [];
  const walk = (list: FileNode[]) => {
    for (const node of list) {
      if (node.type === 'file') {
        out.push({
          path: node.path,
          content: contents[node.id] ?? node.content ?? '',
        });
      } else if (node.children) {
        walk(node.children);
      }
    }
  };
  walk(nodes);
  return out;
}

function findNodeById(nodes: FileNode[], id: string): FileNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    if (node.children) {
      const found = findNodeById(node.children, id);
      if (found) return found;
    }
  }
  return null;
}

function collectFolderIds(nodes: FileNode[]): string[] {
  const ids: string[] = [];
  for (const node of nodes) {
    if (node.type === 'folder') {
      ids.push(node.id);
      if (node.children) {
        ids.push(...collectFolderIds(node.children));
      }
    }
  }
  return ids;
}

function collectFileContents(
  nodes: FileNode[],
  map: Record<string, string> = {}
): Record<string, string> {
  for (const node of nodes) {
    if (node.type === 'file') {
      map[node.id] = node.content ?? '';
    } else if (node.children) {
      collectFileContents(node.children, map);
    }
  }
  return map;
}

function insertNodeInTree(
  nodes: FileNode[],
  parentFolderId: string | null,
  newNode: FileNode
): FileNode[] {
  if (!parentFolderId) {
    return [...nodes, newNode];
  }
  return nodes.map((node) => {
    if (node.id === parentFolderId && node.type === 'folder') {
      return {
        ...node,
        children: [...(node.children ?? []), newNode],
      };
    }
    if (node.children) {
      return {
        ...node,
        children: insertNodeInTree(node.children, parentFolderId, newNode),
      };
    }
    return node;
  });
}

function getParentDirectory(
  node: FileNode | null,
  workspaceRoot: string | null
): string | null {
  if (!workspaceRoot) return null;
  if (!node) return workspaceRoot;
  if (node.type === 'folder') return node.path;
  const idx = Math.max(node.path.lastIndexOf('/'), node.path.lastIndexOf('\\'));
  return idx > 0 ? node.path.slice(0, idx) : workspaceRoot;
}

interface WorkbenchState {
  hasSeenIntro: boolean;
  isAuthenticated: boolean;
  showWelcomePage: boolean;
  userName: string;
  userEmail: string;
  workspaceName: string;
  workspaceRoot: string | null;
  isRealWorkspace: boolean;
  activeModule: NavModule;
  sidebarOpen: boolean;
  sidebarWidth: number;
  bottomPanelOpen: boolean;
  bottomPanelHeight: number;
  activeBottomTab: BottomTab;
  rightPanelOpen: boolean;
  commandPaletteOpen: boolean;
  quickOpenMode: boolean;
  theme: ThemeMode;

  // Explorer & Editor
  fileTree: FileNode[];
  expandedFolders: string[];
  selectedNodeId: string | null;
  fileContents: Record<string, string>;
  fileMtimes: Record<string, number>;
  openTabs: EditorTab[];
  activeTabId: string | null;
  isSplitEditor: boolean;
  splitTabId: string | null;
  cursorPosition: CursorPosition;

  // Prompts & Confirmations
  unsavedPromptTabId: string | null;
  overwriteConflictTabId: string | null;
  deleteConfirmNode: FileNode | null;
  newFileTriggerCount: number;

  // Editor & Terminal preferences
  editorFontSize: number;
  editorMinimap: boolean;
  editorWordWrap: 'on' | 'off';
  editorTabSize: 2 | 4;
  terminalFontSize: number;
  terminalCursorStyle: 'block' | 'bar' | 'underline';
  autoSave: boolean;
  autoSaveDelayMs: number;
  formatOnSave: boolean;
  telemetryEnabled: boolean;

  // Settings
  settingsSection: SettingsSection;

  // Source Control
  isGitRepo: boolean;
  gitRepoName: string;
  gitCurrentBranch: string;
  gitAhead: number;
  gitBehind: number;
  gitLoading: boolean;
  gitBranches: GitBranch[];
  gitChanges: GitChange[];
  gitRemotes: GitRemote[];
  gitHistory: GitCommitNode[];
  selectedCommitDetail: GitCommitDetail | null;
  activeDiff: ActiveDiffView | null;
  gitGraphOpen: boolean;
  branchDeleteConfirm: string | null;
  commitMessage: string;

  // API Studio & Webhooks
  apiStudioSection: ApiStudioSection;
  apiMethod: HttpMethod;
  apiUrl: string;
  apiActiveTab: ApiRequestTab;
  apiParams: KeyValuePair[];
  apiHeaders: KeyValuePair[];
  apiBody: string;
  apiAuthType: ApiEndpointAuthType;
  apiAuthToken: string;
  apiAuthEnvVar: string;
  apiAuthHeaderName: string;
  apiResponse: ApiExecutionResponse | null;
  apiExecuting: boolean;
  apiActiveEndpointId: string | null;
  apiEndpoints: ApiEndpointRecord[];
  apiEnvironments: ApiEnvironmentConfig[];
  webhooks: WebhookConfigRecord[];
  webhookDeliveries: WebhookDeliveryLog[];
  webhookListener: LocalWebhookListenerStatus;

  // Extensions
  extensionSearch: string;
  extensions: ExtensionItem[];
  extensionManifests: ExtensionManifest[];
  selectedExtensionId: string | null;
  extensionUpdatesCount: number;

  // Integrations
  integrations: IntegrationRecord[];
  integrationLoadingId: IntegrationProviderId | null;
  securityStatus: { encryptionAvailable: boolean; dataDirectory: string } | null;

  // Phase 5 Workspaces, Search, Timeline, Notifications & Shortcuts
  phase5Initialized: boolean;
  workspaceProfiles: WorkspaceProfile[];
  activeWorkspaceProfileId: string;
  recentFiles: RecentFileEntry[];
  activities: ActivityEvent[];
  backups: WorkspaceBackupRecord[];
  outputLogs: Array<{
    id: string;
    timestamp: string;
    source: string;
    message: string;
    level: 'info' | 'success' | 'warning' | 'error';
  }>;
  notifications: DeveloperNotification[];
  notificationCenterOpen: boolean;
  projectSwitcherOpen: boolean;
  keyboardShortcuts: KeyboardShortcutBinding[];
  advancedSearchResults: WorkspaceSearchMatch[];
  advancedSearchLoading: boolean;
  advancedSearchOpenRequest: number;

  // Phase 6 Automation & Workflow Engine
  phase6Initialized: boolean;
  automationSection: AutomationSection;
  workflows: WorkflowDefinition[];
  selectedWorkflowId: string | null;
  workflowRuns: WorkflowRunRecord[];
  selectedRunId: string | null;
  workflowTemplates: WorkflowTemplate[];
  workflowSchedules: WorkflowSchedule[];
  workflowQueue: WorkflowQueueSnapshot;

  // Terminal Sessions
  terminalSessions: TerminalSession[];
  activeTerminalId: string | null;
  splitTerminalId: string | null;
  isTerminalSplit: boolean;
  isTerminalMaximized: boolean;
  defaultTerminalProfile: TerminalProfile;
  terminalClearSignal: number;
  terminalInitInFlight: boolean;

  // Toasts
  toasts: NotificationToast[];

  // Actions
  proceedToLogin: () => void;
  backToIntro: () => void;
  signIn: (name: string, email: string) => void;
  signOut: () => void;
  setShowWelcomePage: (show: boolean) => void;
  setActiveModule: (module: NavModule) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  toggleBottomPanel: () => void;
  setBottomPanelHeight: (height: number) => void;
  setActiveBottomTab: (tab: BottomTab) => void;
  toggleRightPanel: () => void;
  setCommandPaletteOpen: (open: boolean, quickFileOnly?: boolean) => void;
  setTheme: (theme: ThemeMode) => void;
  triggerNewFileInExplorer: () => void;

  // Workspace & FS
  openWorkspaceDialog: () => Promise<void>;
  openWorkspaceByPath: (folderPath: string, silent?: boolean) => Promise<void>;
  restoreLastWorkspace: () => Promise<void>;
  refreshWorkspaceTree: () => Promise<void>;

  toggleFolder: (folderId: string) => void;
  collapseAllFolders: () => void;
  expandAllFolders: () => void;
  selectNode: (nodeId: string) => void;
  openFile: (fileId: string, toSplit?: boolean) => Promise<void>;
  requestCloseTab: (tabId: string) => void;
  forceCloseTab: (tabId: string) => void;
  cancelCloseTabPrompt: () => void;
  setActiveTab: (tabId: string) => void;
  toggleSplitEditor: () => void;
  updateFileContent: (fileId: string, content: string) => void;
  saveFile: (tabId: string, force?: boolean) => Promise<boolean>;
  saveActiveFile: () => Promise<boolean>;
  saveFileAs: (tabId: string) => Promise<void>;
  cancelOverwriteConflict: () => void;
  setCursorPosition: (pos: CursorPosition) => void;
  createTreeNode: (name: string, type: 'file' | 'folder') => Promise<void>;
  renameTreeNode: (node: FileNode, newName: string) => Promise<void>;
  requestDeleteNode: (node: FileNode) => void;
  cancelDeleteNode: () => void;
  confirmDeleteNode: () => Promise<void>;

  setSettingsSection: (section: SettingsSection) => void;
  updatePreference: <
    K extends keyof Pick<
      WorkbenchState,
      | 'editorFontSize'
      | 'editorMinimap'
      | 'editorWordWrap'
      | 'editorTabSize'
      | 'terminalFontSize'
      | 'terminalCursorStyle'
      | 'autoSave'
      | 'autoSaveDelayMs'
      | 'formatOnSave'
      | 'telemetryEnabled'
    >,
  >(
    key: K,
    value: WorkbenchState[K]
  ) => void;

  // Phase 5 Initialization & Productivity
  initializePhase5: () => Promise<void>;
  appendOutputLog: (
    source: string,
    message: string,
    level?: 'info' | 'success' | 'warning' | 'error'
  ) => void;
  logActivity: (
    category: ActivityCategory,
    action: string,
    detail: string,
    status?: ActivityEvent['status'],
    webhookEvent?: { event: WebhookEventType; data: Record<string, unknown> }
  ) => Promise<void>;
  pushNotification: (
    title: string,
    message: string,
    category: DeveloperNotification['category'],
    severity?: DeveloperNotification['severity'],
    actionLabel?: string,
    actionModule?: NavModule
  ) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
  setNotificationCenterOpen: (open: boolean) => void;
  setProjectSwitcherOpen: (open: boolean) => void;
  updateShortcutBinding: (id: string, keys: string) => void;
  resetShortcutBindings: () => void;
  formatActiveDocument: () => boolean;
  openFileAtLocation: (
    filePath: string,
    line?: number,
    column?: number
  ) => Promise<void>;

  // Phase 5 Integrations
  refreshIntegrations: () => Promise<void>;
  connectIntegration: (payload: IntegrationConnectPayload) => Promise<IntegrationRecord | null>;
  updateIntegrationConfig: (
    payload: IntegrationConnectPayload
  ) => Promise<IntegrationRecord | null>;
  testIntegration: (id: IntegrationProviderId) => Promise<IntegrationRecord | null>;
  disconnectIntegration: (
    id: IntegrationProviderId,
    clearSecret?: boolean
  ) => Promise<void>;
  openInVsCode: (targetPath?: string, line?: number) => Promise<void>;
  syncVsCodeSettings: () => Promise<void>;

  // Phase 5 Extensions
  refreshExtensions: () => Promise<void>;
  installExtension: (id: string, version?: string) => Promise<void>;
  uninstallExtension: (id: string) => Promise<void>;
  setExtensionEnabled: (id: string, enabled: boolean) => Promise<void>;
  changeExtensionVersion: (id: string, version: string) => Promise<void>;
  checkForExtensionUpdates: (silent?: boolean) => Promise<void>;
  updateAllExtensions: () => Promise<void>;
  openExtensionDetails: (id: string | null) => void;

  // Phase 5 Workspaces, Search & Backups
  refreshWorkspaces: () => Promise<void>;
  switchWorkspace: (profileId: string) => Promise<void>;
  createWorkspaceProfile: (input: {
    name?: string;
    rootPath: string;
    description?: string;
    color?: string;
    tags?: string[];
  }) => Promise<WorkspaceProfile | null>;
  updateWorkspaceProfile: (
    id: string,
    updates: Partial<{
      name: string;
      description: string;
      color: string;
      tags: string[];
      isFavorite: boolean;
      favoriteFiles: string[];
      settings: Partial<WorkspaceProjectSettings>;
      backupConfig: Partial<WorkspaceBackupConfig>;
    }>
  ) => Promise<void>;
  removeWorkspaceProfile: (id: string) => Promise<void>;
  toggleFavoriteFile: (filePath: string) => Promise<void>;
  runWorkspaceBackup: (workspaceId?: string) => Promise<void>;
  refreshActivities: (options?: {
    workspaceId?: string;
    category?: ActivityCategory;
  }) => Promise<void>;
  clearActivities: () => Promise<void>;
  clearRecentFiles: () => Promise<void>;
  searchWorkspace: (options: WorkspaceSearchOptions) => Promise<void>;
  triggerAdvancedSearch: () => void;

  refreshGitState: () => Promise<void>;
  initGitRepo: () => Promise<void>;
  toggleStageChange: (changeId: string) => Promise<void>;
  stageAllChanges: () => Promise<void>;
  unstageAllChanges: () => Promise<void>;
  setCommitMessage: (msg: string) => void;
  commitStagedChanges: () => Promise<void>;
  createGitBranch: (name: string) => Promise<void>;
  switchBranch: (branchName: string) => Promise<void>;
  requestDeleteBranch: (branchName: string) => void;
  cancelDeleteBranch: () => void;
  confirmDeleteBranch: (force?: boolean) => Promise<void>;
  addGitRemote: (name: string, url: string) => Promise<void>;
  removeGitRemote: (name: string) => Promise<void>;
  fetchGitRemote: (remote?: string) => Promise<void>;
  pullGitRemote: (remote?: string) => Promise<void>;
  pushGitRemote: (remote?: string) => Promise<void>;
  openFileDiff: (filePath: string, staged: boolean) => Promise<void>;
  closeFileDiff: () => void;
  setGitGraphOpen: (open: boolean) => void;
  selectCommitForDetail: (hash: string | null) => Promise<void>;

  setApiStudioSection: (section: ApiStudioSection) => void;
  setApiMethod: (method: HttpMethod) => void;
  setApiUrl: (url: string) => void;
  setApiActiveTab: (tab: ApiRequestTab) => void;
  setApiBody: (body: string) => void;
  setApiAuthType: (type: ApiEndpointAuthType) => void;
  setApiAuthToken: (token: string) => void;
  setApiAuthEnvVar: (envVar: string) => void;
  setApiAuthHeaderName: (headerName: string) => void;
  toggleApiPair: (kind: 'params' | 'headers', id: string) => void;
  addApiPair: (kind: 'params' | 'headers') => void;
  updateApiPair: (
    kind: 'params' | 'headers',
    id: string,
    field: 'key' | 'value',
    value: string
  ) => void;
  removeApiPair: (kind: 'params' | 'headers', id: string) => void;
  loadApiEndpoint: (endpoint: ApiEndpointRecord) => void;
  saveCurrentApiEndpoint: (meta: {
    id?: string;
    name: string;
    service: string;
    description: string;
    tags: string[];
    responseSchema?: string;
  }) => Promise<void>;
  deleteApiEndpoint: (id: string) => Promise<void>;
  setActiveApiEnvironment: (id: string) => Promise<void>;
  upsertApiEnvironment: (env: ApiEnvironmentConfig) => Promise<void>;
  executeCurrentApiRequest: () => Promise<void>;

  // Webhooks
  refreshWebhooks: () => Promise<void>;
  upsertWebhook: (payload: WebhookCreatePayload) => Promise<void>;
  toggleWebhook: (id: string, enabled: boolean) => Promise<void>;
  deleteWebhook: (id: string) => Promise<void>;
  dispatchWebhookTest: (
    event: WebhookEventType,
    specificWebhookId?: string
  ) => Promise<void>;
  retryWebhookDelivery: (deliveryId: string) => Promise<void>;
  clearWebhookDeliveries: () => Promise<void>;
  toggleLocalWebhookListener: () => Promise<void>;

  setExtensionSearch: (query: string) => void;

  // Phase 6 Automation Actions
  initializePhase6: () => Promise<void>;
  setAutomationSection: (section: AutomationSection) => void;
  selectWorkflowForBuilder: (workflowId: string | null) => void;
  selectRunForMonitor: (runId: string | null) => void;
  refreshAutomationState: () => Promise<void>;
  saveWorkflow: (
    workflow: Partial<WorkflowDefinition> & { id?: string; name: string }
  ) => Promise<WorkflowDefinition | null>;
  setWorkflowStatus: (id: string, status: WorkflowStatus) => Promise<void>;
  deleteWorkflow: (id: string) => Promise<void>;
  runWorkflow: (
    id: string,
    triggerDetail?: string,
    vars?: Record<string, unknown>
  ) => Promise<WorkflowRunRecord | null>;
  cancelWorkflowRun: (runId: string) => Promise<void>;
  retryWorkflowRun: (runId: string) => Promise<void>;
  clearWorkflowRuns: () => Promise<void>;
  createWorkflowFromTemplate: (
    templateId: string,
    customName?: string
  ) => Promise<WorkflowDefinition | null>;
  saveWorkflowAsTemplate: (
    workflowId: string,
    templateName?: string
  ) => Promise<void>;
  deleteCustomTemplate: (templateId: string) => Promise<void>;
  upsertWorkflowSchedule: (input: {
    id?: string;
    workflowId: string;
    enabled: boolean;
    frequency: ScheduleFrequency;
    intervalMinutes?: number;
    timeOfDay: string;
    dayOfWeek?: number;
    dayOfMonth?: number;
    timezone: string;
  }) => Promise<void>;
  toggleWorkflowSchedule: (id: string, enabled: boolean) => Promise<void>;
  deleteWorkflowSchedule: (id: string) => Promise<void>;
  evaluateDueSchedules: () => Promise<void>;

  // Terminal Actions
  createTerminalSession: (
    profile?: TerminalProfile,
    toSplit?: boolean
  ) => Promise<void>;
  killTerminalSession: (sessionId: string) => Promise<void>;
  setActiveTerminal: (sessionId: string) => void;
  markTerminalExited: (sessionId: string, exitCode: number) => void;
  toggleTerminalSplit: () => Promise<void>;
  toggleTerminalMaximized: () => void;
  setDefaultTerminalProfile: (profile: TerminalProfile) => void;
  clearActiveTerminal: () => void;

  pushToast: (
    title: string,
    description?: string,
    variant?: NotificationToast['variant']
  ) => void;
  dismissToast: (id: string) => void;
}

const initialContents = collectFileContents(SAMPLE_FILE_TREE);

export const useWorkbenchStore = create<WorkbenchState>((set, get) => ({
  hasSeenIntro: false,
  isAuthenticated: false,
  showWelcomePage: true,
  userName: localStorage.getItem('devx.userName') || 'Developer',
  userEmail: localStorage.getItem('devx.userEmail') || 'dev@devx.local',
  workspaceName: SAMPLE_WORKSPACE_NAME,
  workspaceRoot: null,
  isRealWorkspace: false,
  activeModule: 'explorer',
  sidebarOpen: true,
  sidebarWidth: 268,
  bottomPanelOpen: true,
  bottomPanelHeight: 220,
  activeBottomTab: 'terminal',
  rightPanelOpen: true,
  commandPaletteOpen: false,
  quickOpenMode: false,
  theme: loadSavedTheme(),

  fileTree: SAMPLE_FILE_TREE,
  expandedFolders: ['folder-src', 'folder-src-api', 'folder-src-services'],
  selectedNodeId: 'file-router',
  fileContents: initialContents,
  fileMtimes: {},
  openTabs: [
    {
      id: 'tab-file-router',
      fileId: 'file-router',
      name: 'router.ts',
      path: 'src/api/router.ts',
      language: 'typescript',
      isDirty: false,
    },
    {
      id: 'tab-file-project-service',
      fileId: 'file-project-service',
      name: 'projectService.ts',
      path: 'src/services/projectService.ts',
      language: 'typescript',
      isDirty: false,
    },
  ],
  activeTabId: 'tab-file-router',
  isSplitEditor: false,
  splitTabId: 'tab-file-project-service',
  cursorPosition: { line: 1, column: 1 },

  unsavedPromptTabId: null,
  overwriteConflictTabId: null,
  deleteConfirmNode: null,
  newFileTriggerCount: 0,

  editorFontSize: 13,
  editorMinimap: true,
  editorWordWrap: 'off',
  editorTabSize: 2,
  terminalFontSize: 12,
  terminalCursorStyle: 'block',
  autoSave: false,
  autoSaveDelayMs: 1500,
  formatOnSave: false,
  telemetryEnabled: false,

  settingsSection: 'appearance',

  isGitRepo: false,
  gitRepoName: SAMPLE_WORKSPACE_NAME,
  gitCurrentBranch: 'feat/workspace-sync',
  gitAhead: 0,
  gitBehind: 0,
  gitLoading: false,
  gitBranches: INITIAL_GIT_BRANCHES,
  gitChanges: INITIAL_GIT_CHANGES,
  gitRemotes: [],
  gitHistory: [],
  selectedCommitDetail: null,
  activeDiff: null,
  gitGraphOpen: false,
  branchDeleteConfirm: null,
  commitMessage: '',

  apiStudioSection: 'runner',
  apiMethod: 'GET',
  apiUrl: 'https://api.github.com/zen',
  apiActiveTab: 'params',
  apiParams: [
    { id: 'p-1', key: 'includeMetrics', value: 'true', enabled: false },
  ],
  apiHeaders: [
    { id: 'h-1', key: 'Accept', value: 'application/json', enabled: true },
  ],
  apiBody: '{\n  "branch": "main",\n  "force": false\n}',
  apiAuthType: 'none',
  apiAuthToken: '',
  apiAuthEnvVar: 'DEVFORGE_API_KEY',
  apiAuthHeaderName: 'X-API-Key',
  apiResponse: null,
  apiExecuting: false,
  apiActiveEndpointId: null,
  apiEndpoints: [],
  apiEnvironments: [],
  webhooks: [],
  webhookDeliveries: [],
  webhookListener: {
    running: false,
    url: null,
    port: null,
    receivedCount: 0,
    lastReceivedAt: null,
  },

  extensionSearch: '',
  extensions: INITIAL_EXTENSIONS,
  extensionManifests: [],
  selectedExtensionId: null,
  extensionUpdatesCount: 0,

  integrations: [],
  integrationLoadingId: null,
  securityStatus: null,

  phase5Initialized: false,
  workspaceProfiles: [],
  activeWorkspaceProfileId: 'ws-demo',
  recentFiles: [],
  activities: [],
  backups: [],
  outputLogs: [
    {
      id: 'out-init-1',
      timestamp: new Date().toLocaleTimeString(),
      source: 'Workbench',
      message: 'Initialized Electron renderer with contextIsolation & sandbox.',
      level: 'info',
    },
    {
      id: 'out-init-2',
      timestamp: new Date().toLocaleTimeString(),
      source: 'Ecosystem',
      message: 'Phase 5 Integration Center, Extension Marketplace & Webhooks ready.',
      level: 'success',
    },
  ],
  notifications: [],
  notificationCenterOpen: false,
  projectSwitcherOpen: false,
  keyboardShortcuts: loadSavedShortcuts(),
  advancedSearchResults: [],
  advancedSearchLoading: false,
  advancedSearchOpenRequest: 0,

  phase6Initialized: false,
  automationSection: 'dashboard',
  workflows: [],
  selectedWorkflowId: null,
  workflowRuns: [],
  selectedRunId: null,
  workflowTemplates: [],
  workflowSchedules: [],
  workflowQueue: {
    runningRunIds: [],
    queuedRunIds: [],
    maxConcurrentWorkflows: 3,
  },

  terminalSessions: [],
  activeTerminalId: null,
  splitTerminalId: null,
  isTerminalSplit: false,
  isTerminalMaximized: false,
  defaultTerminalProfile: 'powershell',
  terminalClearSignal: 0,
  terminalInitInFlight: false,

  toasts: [],

  proceedToLogin: () => set({ hasSeenIntro: true }),
  backToIntro: () => set({ hasSeenIntro: false }),

  signIn: (name, email) => {
    localStorage.setItem('devx.userName', name);
    localStorage.setItem('devx.userEmail', email);
    set({
      isAuthenticated: true,
      showWelcomePage: true,
      userName: name,
      userEmail: email,
    });
  },

  signOut: () => set({ isAuthenticated: false }),

  setShowWelcomePage: (show) => set({ showWelcomePage: show }),

  setActiveModule: (module) => {
    const current = get().activeModule;
    if (
      module === 'explorer' ||
      module === 'search' ||
      module === 'git' ||
      module === 'extensions'
    ) {
      if (current === module) {
        set((s) => ({ sidebarOpen: !s.sidebarOpen }));
      } else {
        set({ activeModule: module, sidebarOpen: true });
      }
      return;
    }
    set({ activeModule: module });
  },

  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleBottomPanel: () =>
    set((s) => ({ bottomPanelOpen: !s.bottomPanelOpen })),
  setBottomPanelHeight: (height) =>
    set({ bottomPanelHeight: Math.max(120, Math.min(480, height)) }),
  setActiveBottomTab: (tab) =>
    set({ activeBottomTab: tab, bottomPanelOpen: true }),
  toggleRightPanel: () => set((s) => ({ rightPanelOpen: !s.rightPanelOpen })),
  setCommandPaletteOpen: (open, quickFileOnly = false) =>
    set({ commandPaletteOpen: open, quickOpenMode: quickFileOnly }),

  setTheme: (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage error
    }
    set({ theme });
  },

  triggerNewFileInExplorer: () => {
    set((s) => ({
      activeModule: 'explorer',
      sidebarOpen: true,
      newFileTriggerCount: s.newFileTriggerCount + 1,
    }));
  },

  openWorkspaceDialog: async () => {
    const bridge = window.devforge;
    if (!bridge) return;
    try {
      const result = await bridge.workspace.openDialog();
      if (!result) return;
      localStorage.setItem(LAST_WORKSPACE_KEY, result.rootPath);
      set({
        workspaceRoot: result.rootPath,
        workspaceName: result.name,
        isRealWorkspace: true,
        fileTree: result.tree,
        expandedFolders: [],
        selectedNodeId: null,
        fileContents: {},
        fileMtimes: {},
        openTabs: [],
        activeTabId: null,
        isSplitEditor: false,
        splitTabId: null,
      });
      await get().refreshGitState();
      await get().refreshWorkspaces();
      const matched = get().workspaceProfiles.find(
        (p) =>
          p.rootPath &&
          p.rootPath.toLowerCase() === result.rootPath.toLowerCase()
      );
      if (matched) {
        set({
          activeWorkspaceProfileId: matched.id,
          editorFontSize: matched.settings.editorFontSize,
          editorTabSize: matched.settings.editorTabSize,
          editorWordWrap: matched.settings.editorWordWrap,
          editorMinimap: matched.settings.editorMinimap,
          defaultTerminalProfile: matched.settings.defaultTerminalProfile,
          autoSave: matched.settings.autoSave,
          autoSaveDelayMs: matched.settings.autoSaveDelayMs,
          formatOnSave: matched.settings.formatOnSave,
        });
      }
      await get().logActivity(
        'workspace',
        'Workspace Opened',
        result.rootPath,
        'success',
        {
          event: 'workspace.opened',
          data: { name: result.name, rootPath: result.rootPath },
        }
      );
      get().pushToast('Workspace Opened', result.rootPath, 'success');
    } catch (err) {
      get().pushToast(
        'Failed to Open Workspace',
        err instanceof Error ? err.message : 'Unknown error',
        'warning'
      );
    }
  },

  openWorkspaceByPath: async (folderPath, silent = false) => {
    const bridge = window.devforge;
    if (!bridge) return;
    try {
      const result = await bridge.workspace.openPath(folderPath);
      localStorage.setItem(LAST_WORKSPACE_KEY, result.rootPath);
      set({
        workspaceRoot: result.rootPath,
        workspaceName: result.name,
        isRealWorkspace: true,
        fileTree: result.tree,
        expandedFolders: [],
        selectedNodeId: null,
        fileContents: {},
        fileMtimes: {},
        openTabs: [],
        activeTabId: null,
        isSplitEditor: false,
        splitTabId: null,
      });
      await get().refreshGitState();
      await get().refreshWorkspaces();
      const matched = get().workspaceProfiles.find(
        (p) =>
          p.rootPath &&
          p.rootPath.toLowerCase() === result.rootPath.toLowerCase()
      );
      if (matched) {
        set({
          activeWorkspaceProfileId: matched.id,
          editorFontSize: matched.settings.editorFontSize,
          editorTabSize: matched.settings.editorTabSize,
          editorWordWrap: matched.settings.editorWordWrap,
          editorMinimap: matched.settings.editorMinimap,
          defaultTerminalProfile: matched.settings.defaultTerminalProfile,
          autoSave: matched.settings.autoSave,
          autoSaveDelayMs: matched.settings.autoSaveDelayMs,
          formatOnSave: matched.settings.formatOnSave,
        });
      }
      if (!silent) {
        await get().logActivity(
          'workspace',
          'Workspace Switched',
          result.rootPath,
          'success',
          {
            event: 'workspace.opened',
            data: { name: result.name, rootPath: result.rootPath },
          }
        );
        get().pushToast('Workspace Restored', result.rootPath, 'success');
      }
    } catch (err) {
      if (!silent) {
        get().pushToast(
          'Workspace Unavailable',
          err instanceof Error ? err.message : 'Could not open folder',
          'warning'
        );
      }
    }
  },

  restoreLastWorkspace: async () => {
    const saved = localStorage.getItem(LAST_WORKSPACE_KEY);
    if (saved && window.devforge) {
      await get().openWorkspaceByPath(saved, true);
    }
  },

  refreshWorkspaceTree: async () => {
    const state = get();
    if (!state.isRealWorkspace || !window.devforge) {
      state.pushToast('Workspace Refreshed', 'Demo tree synchronized.', 'success');
      return;
    }
    try {
      const tree = await window.devforge.workspace.getTree();
      set({ fileTree: tree });
    } catch (err) {
      state.pushToast(
        'Refresh Failed',
        err instanceof Error ? err.message : 'Could not refresh folder',
        'warning'
      );
    }
  },

  toggleFolder: (folderId) =>
    set((s) => ({
      expandedFolders: s.expandedFolders.includes(folderId)
        ? s.expandedFolders.filter((id) => id !== folderId)
        : [...s.expandedFolders, folderId],
    })),

  collapseAllFolders: () => set({ expandedFolders: [] }),
  expandAllFolders: () =>
    set((s) => ({ expandedFolders: collectFolderIds(s.fileTree) })),
  selectNode: (nodeId) => set({ selectedNodeId: nodeId }),

  openFile: async (fileId, toSplit = false) => {
    const state = get();
    const node = findNodeById(state.fileTree, fileId);
    if (!node || node.type !== 'file') return;

    if (state.isRealWorkspace && window.devforge) {
      if (state.fileContents[fileId] === undefined) {
        try {
          const { content, mtimeMs } = await window.devforge.fs.readFile(node.path);
          set((s) => ({
            fileContents: { ...s.fileContents, [fileId]: content },
            fileMtimes: { ...s.fileMtimes, [fileId]: mtimeMs },
          }));
        } catch (err) {
          state.pushToast(
            'Unable to Open File',
            err instanceof Error ? err.message : 'Read error',
            'warning'
          );
          return;
        }
      }
    }

    const latest = get();
    const existing = latest.openTabs.find((t) => t.fileId === fileId);
    const tabId = existing ? existing.id : `tab-${fileId}`;
    const nextTabs = existing
      ? latest.openTabs
      : [
          ...latest.openTabs,
          {
            id: tabId,
            fileId: node.id,
            name: node.name,
            path: node.path,
            language: node.language ?? detectLanguageFromFilename(node.name),
            isDirty: false,
          },
        ];

    if (toSplit) {
      set({
        openTabs: nextTabs,
        isSplitEditor: true,
        splitTabId: tabId,
        selectedNodeId: fileId,
      });
    } else {
      const fullViewModules: NavModule[] = [
        'api',
        'settings',
        'integrations',
        'marketplace',
        'workspaces',
        'timeline',
      ];
      set({
        openTabs: nextTabs,
        activeTabId: tabId,
        selectedNodeId: fileId,
        showWelcomePage: false,
        activeModule: fullViewModules.includes(latest.activeModule)
          ? 'explorer'
          : latest.activeModule,
      });
    }

    const recentEntry = {
      path: node.path,
      name: node.name,
      workspaceId: latest.activeWorkspaceProfileId,
      workspaceName: latest.workspaceName,
      language: node.language ?? detectLanguageFromFilename(node.name),
    };
    if (window.devforge?.workspaces) {
      void window.devforge.workspaces
        .recordRecentFile(recentEntry)
        .then((list) => set({ recentFiles: list }))
        .catch(() => undefined);
    } else {
      set((s) => ({
        recentFiles: [
          { ...recentEntry, openedAt: new Date().toISOString() },
          ...s.recentFiles.filter((r) => r.path !== recentEntry.path),
        ].slice(0, 30),
      }));
    }
  },

  requestCloseTab: (tabId) => {
    const tab = get().openTabs.find((t) => t.id === tabId);
    if (!tab) return;
    if (tab.isDirty) {
      set({ unsavedPromptTabId: tabId });
    } else {
      get().forceCloseTab(tabId);
    }
  },

  forceCloseTab: (tabId) => {
    set((s) => {
      const remaining = s.openTabs.filter((t) => t.id !== tabId);
      let nextActive = s.activeTabId;
      if (s.activeTabId === tabId) {
        const idx = s.openTabs.findIndex((t) => t.id === tabId);
        nextActive = remaining[idx]?.id ?? remaining[idx - 1]?.id ?? null;
      }
      const nextSplit =
        s.splitTabId === tabId ? remaining[0]?.id ?? null : s.splitTabId;
      return {
        openTabs: remaining,
        activeTabId: nextActive,
        splitTabId: nextSplit,
        isSplitEditor: remaining.length > 0 ? s.isSplitEditor : false,
        unsavedPromptTabId:
          s.unsavedPromptTabId === tabId ? null : s.unsavedPromptTabId,
      };
    });
  },

  cancelCloseTabPrompt: () => set({ unsavedPromptTabId: null }),

  setActiveTab: (tabId) => set({ activeTabId: tabId }),

  toggleSplitEditor: () =>
    set((s) => {
      if (s.isSplitEditor) {
        return { isSplitEditor: false };
      }
      const fallback =
        s.openTabs.find((t) => t.id !== s.activeTabId)?.id ?? s.activeTabId;
      return {
        isSplitEditor: true,
        splitTabId: s.splitTabId ?? fallback,
      };
    }),

  updateFileContent: (fileId, content) =>
    set((s) => ({
      fileContents: { ...s.fileContents, [fileId]: content },
      openTabs: s.openTabs.map((t) =>
        t.fileId === fileId ? { ...t, isDirty: true } : t
      ),
    })),

  saveFile: async (tabId, force = false) => {
    const state = get();
    const tab = state.openTabs.find((t) => t.id === tabId);
    if (!tab) return false;

    let content = state.fileContents[tab.fileId] ?? '';
    if (state.formatOnSave) {
      const fmt = formatCodeWithExtensions(
        content,
        tab.language,
        state.editorTabSize,
        state.extensionManifests
      );
      if (fmt.changed) {
        content = fmt.formatted;
        set((s) => ({
          fileContents: { ...s.fileContents, [tab.fileId]: content },
        }));
      }
    }

    if (!state.isRealWorkspace || !window.devforge) {
      set((s) => ({
        openTabs: s.openTabs.map((t) =>
          t.id === tabId ? { ...t, isDirty: false } : t
        ),
        overwriteConflictTabId: null,
      }));
      state.pushToast('Saved (Demo)', tab.name, 'success');
      void state.logActivity('editor', 'Saved File (Demo)', tab.path, 'success', {
        event: 'file.saved',
        data: { path: tab.path, name: tab.name, workspace: state.workspaceName },
      });
      return true;
    }

    try {
      const expectedMtime = state.fileMtimes[tab.fileId];
      const res = await window.devforge.fs.writeFile(
        tab.path,
        content,
        expectedMtime,
        force
      );
      if (res.conflict) {
        set({ overwriteConflictTabId: tabId });
        return false;
      }

      set((s) => ({
        fileMtimes: { ...s.fileMtimes, [tab.fileId]: res.mtimeMs },
        openTabs: s.openTabs.map((t) =>
          t.id === tabId ? { ...t, isDirty: false } : t
        ),
        overwriteConflictTabId: null,
      }));
      void get().logActivity('editor', 'Saved File', tab.name, 'success', {
        event: 'file.saved',
        data: { path: tab.path, name: tab.name, workspace: state.workspaceName },
      });
      return true;
    } catch (err) {
      state.pushToast(
        'Save Failed',
        err instanceof Error ? err.message : 'Unable to write file',
        'warning'
      );
      return false;
    }
  },

  saveActiveFile: async () => {
    const activeTabId = get().activeTabId;
    if (!activeTabId) return false;
    return get().saveFile(activeTabId);
  },

  saveFileAs: async (tabId) => {
    const state = get();
    const tab = state.openTabs.find((t) => t.id === tabId);
    if (!tab || !window.devforge) return;

    const content = state.fileContents[tab.fileId] ?? '';
    try {
      const res = await window.devforge.fs.saveAs(tab.path, content);
      if (res.canceled || !res.filePath) return;

      if (res.insideWorkspace) {
        await get().refreshWorkspaceTree();
        const newId = res.filePath;
        set((s) => ({
          fileContents: { ...s.fileContents, [newId]: content },
          fileMtimes: { ...s.fileMtimes, [newId]: res.mtimeMs ?? Date.now() },
          openTabs: s.openTabs.map((t) =>
            t.id === tabId
              ? {
                  ...t,
                  fileId: newId,
                  name: res.name ?? t.name,
                  path: res.filePath!,
                  language: res.language ?? t.language,
                  isDirty: false,
                }
              : t
          ),
        }));
      } else {
        set((s) => ({
          openTabs: s.openTabs.map((t) =>
            t.id === tabId ? { ...t, isDirty: false } : t
          ),
        }));
      }
      get().pushToast('File Saved As', res.name ?? res.filePath, 'success');
    } catch (err) {
      get().pushToast(
        'Save As Failed',
        err instanceof Error ? err.message : 'Unable to save file',
        'warning'
      );
    }
  },

  cancelOverwriteConflict: () => set({ overwriteConflictTabId: null }),

  setCursorPosition: (pos) => set({ cursorPosition: pos }),

  createTreeNode: async (name, type) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const state = get();
    const selected = state.selectedNodeId
      ? findNodeById(state.fileTree, state.selectedNodeId)
      : null;

    if (state.isRealWorkspace && window.devforge && state.workspaceRoot) {
      const parentDir = getParentDirectory(selected, state.workspaceRoot)!;
      try {
        if (type === 'file') {
          const created = await window.devforge.fs.createFile(parentDir, trimmed);
          const tree = await window.devforge.workspace.getTree();
          set((s) => ({
            fileTree: tree,
            expandedFolders: s.expandedFolders.includes(parentDir)
              ? s.expandedFolders
              : [...s.expandedFolders, parentDir],
            fileContents: { ...s.fileContents, [created.id]: '' },
            fileMtimes: { ...s.fileMtimes, [created.id]: created.mtimeMs },
            selectedNodeId: created.id,
          }));
          await get().openFile(created.id);
        } else {
          const created = await window.devforge.fs.createFolder(parentDir, trimmed);
          const tree = await window.devforge.workspace.getTree();
          set((s) => ({
            fileTree: tree,
            expandedFolders: [
              ...new Set([...s.expandedFolders, parentDir, created.id]),
            ],
            selectedNodeId: created.id,
          }));
        }
      } catch (err) {
        state.pushToast(
          `Create ${type} failed`,
          err instanceof Error ? err.message : 'Operation failed',
          'warning'
        );
      }
      return;
    }

    // Demo workspace fallback
    let parentFolder: FileNode | null = null;
    if (selected?.type === 'folder') {
      parentFolder = selected;
    } else if (selected?.type === 'file') {
      const parentPath = selected.path.split('/').slice(0, -1).join('/');
      if (parentPath) {
        const findByPath = (nodes: FileNode[]): FileNode | null => {
          for (const n of nodes) {
            if (n.path === parentPath && n.type === 'folder') return n;
            if (n.children) {
              const res = findByPath(n.children);
              if (res) return res;
            }
          }
          return null;
        };
        parentFolder = findByPath(state.fileTree);
      }
    }

    const id = `${type}-${Date.now()}`;
    const path = parentFolder ? `${parentFolder.path}/${trimmed}` : trimmed;
    const language =
      type === 'file' ? detectLanguageFromFilename(trimmed) : undefined;
    const newNode: FileNode =
      type === 'folder'
        ? { id, name: trimmed, path, type: 'folder', children: [] }
        : {
            id,
            name: trimmed,
            path,
            type: 'file',
            language,
            content: `// ${trimmed}\n`,
          };

    const nextTree = insertNodeInTree(
      state.fileTree,
      parentFolder?.id ?? null,
      newNode
    );

    set((s) => ({
      fileTree: nextTree,
      expandedFolders:
        parentFolder && !s.expandedFolders.includes(parentFolder.id)
          ? [...s.expandedFolders, parentFolder.id]
          : s.expandedFolders,
      fileContents:
        type === 'file'
          ? { ...s.fileContents, [id]: newNode.content ?? '' }
          : s.fileContents,
      selectedNodeId: id,
    }));

    if (type === 'file') {
      await get().openFile(id);
    }
  },

  renameTreeNode: async (node, newName) => {
    const trimmed = newName.trim();
    if (!trimmed || trimmed === node.name) return;
    const state = get();

    if (!state.isRealWorkspace || !window.devforge) {
      state.pushToast(
        'Demo Mode',
        'Open a real workspace folder to rename files on disk.',
        'info'
      );
      return;
    }

    try {
      const res = await window.devforge.fs.rename(node.path, trimmed);
      const tree = await window.devforge.workspace.getTree();

      set((s) => {
        const nextContents = { ...s.fileContents };
        const nextMtimes = { ...s.fileMtimes };
        if (nextContents[res.oldPath] !== undefined) {
          nextContents[res.newPath] = nextContents[res.oldPath];
          delete nextContents[res.oldPath];
        }
        if (nextMtimes[res.oldPath] !== undefined) {
          nextMtimes[res.newPath] = nextMtimes[res.oldPath];
          delete nextMtimes[res.oldPath];
        }

        const nextTabs = s.openTabs.map((t) =>
          t.fileId === res.oldPath
            ? {
                ...t,
                id: `tab-${res.newPath}`,
                fileId: res.newPath,
                name: res.newName,
                path: res.newPath,
                language: res.language,
              }
            : t
        );

        const nextActive =
          s.activeTabId === `tab-${res.oldPath}`
            ? `tab-${res.newPath}`
            : s.activeTabId;

        return {
          fileTree: tree,
          fileContents: nextContents,
          fileMtimes: nextMtimes,
          openTabs: nextTabs,
          activeTabId: nextActive,
          selectedNodeId: res.newPath,
        };
      });
    } catch (err) {
      state.pushToast(
        'Rename Failed',
        err instanceof Error ? err.message : 'Unable to rename item',
        'warning'
      );
    }
  },

  requestDeleteNode: (node) => set({ deleteConfirmNode: node }),
  cancelDeleteNode: () => set({ deleteConfirmNode: null }),

  confirmDeleteNode: async () => {
    const state = get();
    const node = state.deleteConfirmNode;
    if (!node) return;

    if (!state.isRealWorkspace || !window.devforge) {
      set({ deleteConfirmNode: null });
      state.pushToast(
        'Demo Mode',
        'Open a real workspace folder to delete files on disk.',
        'info'
      );
      return;
    }

    try {
      await window.devforge.fs.delete(node.path);
      const tree = await window.devforge.workspace.getTree();

      set((s) => {
        const remainingTabs = s.openTabs.filter(
          (t) =>
            t.path !== node.path &&
            !t.path.startsWith(`${node.path}\\`) &&
            !t.path.startsWith(`${node.path}/`)
        );
        const activeExists = remainingTabs.some((t) => t.id === s.activeTabId);
        return {
          fileTree: tree,
          openTabs: remainingTabs,
          activeTabId: activeExists
            ? s.activeTabId
            : remainingTabs[0]?.id ?? null,
          deleteConfirmNode: null,
          selectedNodeId:
            s.selectedNodeId === node.id ? null : s.selectedNodeId,
        };
      });

      state.pushToast('Deleted', node.name, 'success');
    } catch (err) {
      set({ deleteConfirmNode: null });
      state.pushToast(
        'Delete Failed',
        err instanceof Error ? err.message : 'Unable to delete item',
        'warning'
      );
    }
  },

  setSettingsSection: (section) => set({ settingsSection: section }),
  updatePreference: (key, value) =>
    set({ [key]: value } as Partial<WorkbenchState>),

  refreshGitState: async () => {
    const state = get();
    if (!state.isRealWorkspace || !window.devforge?.git) return;
    set({ gitLoading: true });
    try {
      const status = await window.devforge.git.status();
      if (!status.isRepo) {
        set({
          isGitRepo: false,
          gitRepoName: status.repoName,
          gitCurrentBranch: '',
          gitAhead: 0,
          gitBehind: 0,
          gitChanges: [],
          gitBranches: [],
          gitRemotes: [],
          gitHistory: [],
          gitLoading: false,
        });
        return;
      }

      const [branches, remotes, history] = await Promise.all([
        window.devforge.git.branches(),
        window.devforge.git.remotes(),
        window.devforge.git.history(50),
      ]);

      set({
        isGitRepo: true,
        gitRepoName: status.repoName,
        gitCurrentBranch: status.branch,
        gitAhead: status.ahead,
        gitBehind: status.behind,
        gitChanges: [...status.staged, ...status.unstaged],
        gitBranches: branches,
        gitRemotes: remotes,
        gitHistory: history,
        gitLoading: false,
      });
    } catch (err) {
      set({ gitLoading: false });
      state.pushToast(
        'Git Status Error',
        err instanceof Error ? err.message : 'Failed to read Git status',
        'warning'
      );
    }
  },

  initGitRepo: async () => {
    const state = get();
    if (!state.isRealWorkspace || !window.devforge?.git) return;
    try {
      await window.devforge.git.init();
      await get().refreshGitState();
      state.pushToast('Git Initialized', 'Created new Git repository.', 'success');
    } catch (err) {
      state.pushToast(
        'Git Init Failed',
        err instanceof Error ? err.message : 'Unable to initialize repository',
        'warning'
      );
    }
  },

  toggleStageChange: async (changeId) => {
    const state = get();
    const change = state.gitChanges.find((c) => c.id === changeId);
    if (!change) return;

    if (!state.isRealWorkspace || !window.devforge?.git) {
      set((s) => ({
        gitChanges: s.gitChanges.map((c) =>
          c.id === changeId ? { ...c, staged: !c.staged } : c
        ),
      }));
      return;
    }

    try {
      if (change.staged) {
        await window.devforge.git.unstage(change.path);
      } else {
        await window.devforge.git.stage(change.path);
      }
      await get().refreshGitState();
    } catch (err) {
      state.pushToast(
        'Stage Operation Failed',
        err instanceof Error ? err.message : 'Unable to update index',
        'warning'
      );
    }
  },

  stageAllChanges: async () => {
    const state = get();
    if (!state.isRealWorkspace || !window.devforge?.git) {
      set((s) => ({
        gitChanges: s.gitChanges.map((c) => ({ ...c, staged: true })),
      }));
      return;
    }
    try {
      await window.devforge.git.stageAll();
      await get().refreshGitState();
    } catch (err) {
      state.pushToast(
        'Stage All Failed',
        err instanceof Error ? err.message : 'Unable to stage changes',
        'warning'
      );
    }
  },

  unstageAllChanges: async () => {
    const state = get();
    if (!state.isRealWorkspace || !window.devforge?.git) {
      set((s) => ({
        gitChanges: s.gitChanges.map((c) => ({ ...c, staged: false })),
      }));
      return;
    }
    try {
      await window.devforge.git.unstageAll();
      await get().refreshGitState();
    } catch (err) {
      state.pushToast(
        'Unstage All Failed',
        err instanceof Error ? err.message : 'Unable to unstage changes',
        'warning'
      );
    }
  },

  setCommitMessage: (msg) => set({ commitMessage: msg }),

  commitStagedChanges: async () => {
    const state = get();
    const msg = state.commitMessage.trim();
    if (!msg) {
      state.pushToast(
        'Commit Message Required',
        'Please enter a commit message before committing.',
        'warning'
      );
      return;
    }
    if (!state.isRealWorkspace || !window.devforge?.git) {
      state.pushToast(
        'Demo Mode',
        'Open a local Git repository to create real commits.',
        'info'
      );
      return;
    }

    const stagedCount = state.gitChanges.filter((c) => c.staged).length;
    if (stagedCount === 0) {
      state.pushToast(
        'No Staged Changes',
        'Stage at least one file before committing.',
        'warning'
      );
      return;
    }

    try {
      await window.devforge.git.commit(msg);
      set({ commitMessage: '' });
      await get().refreshGitState();
      await get().logActivity('git', 'Git Commit', msg, 'success', {
        event: 'git.commit',
        data: { message: msg, branch: state.gitCurrentBranch, stagedCount },
      });
      state.pushToast('Commit Created', msg, 'success');
    } catch (err) {
      state.pushToast(
        'Commit Failed',
        err instanceof Error ? err.message : 'Unable to commit changes',
        'warning'
      );
    }
  },

  createGitBranch: async (name) => {
    const state = get();
    const trimmed = name.trim();
    if (!trimmed || !state.isRealWorkspace || !window.devforge?.git) return;
    try {
      await window.devforge.git.createBranch(trimmed);
      await get().refreshGitState();
      state.pushToast('Branch Created', `Switched to ${trimmed}`, 'success');
    } catch (err) {
      state.pushToast(
        'Create Branch Failed',
        err instanceof Error ? err.message : 'Unable to create branch',
        'warning'
      );
    }
  },

  switchBranch: async (branchName) => {
    const state = get();
    if (!state.isRealWorkspace || !window.devforge?.git) {
      set((s) => ({
        gitBranches: s.gitBranches.map((b) => ({
          ...b,
          isCurrent: b.name === branchName,
        })),
      }));
      return;
    }
    try {
      await window.devforge.git.switchBranch(branchName);
      await get().refreshGitState();
      await get().refreshWorkspaceTree();
      await get().logActivity('git', 'Switched Branch', branchName, 'info', {
        event: 'git.branch.switched',
        data: { branch: branchName, workspace: state.workspaceName },
      });
      state.pushToast('Switched Branch', branchName, 'success');
    } catch (err) {
      state.pushToast(
        'Checkout Failed',
        err instanceof Error ? err.message : 'Unable to switch branch',
        'warning'
      );
    }
  },

  requestDeleteBranch: (branchName) => set({ branchDeleteConfirm: branchName }),
  cancelDeleteBranch: () => set({ branchDeleteConfirm: null }),

  confirmDeleteBranch: async (force = false) => {
    const state = get();
    const name = state.branchDeleteConfirm;
    if (!name || !state.isRealWorkspace || !window.devforge?.git) {
      set({ branchDeleteConfirm: null });
      return;
    }
    try {
      await window.devforge.git.deleteBranch(name, force);
      set({ branchDeleteConfirm: null });
      await get().refreshGitState();
      state.pushToast('Branch Deleted', name, 'success');
    } catch (err) {
      set({ branchDeleteConfirm: null });
      state.pushToast(
        'Delete Branch Failed',
        err instanceof Error ? err.message : 'Unable to delete branch',
        'warning'
      );
    }
  },

  addGitRemote: async (name, url) => {
    const state = get();
    if (!state.isRealWorkspace || !window.devforge?.git) return;
    try {
      await window.devforge.git.addRemote(name, url);
      await get().refreshGitState();
      state.pushToast('Remote Added', `${name} → ${url}`, 'success');
    } catch (err) {
      state.pushToast(
        'Add Remote Failed',
        err instanceof Error ? err.message : 'Unable to add remote',
        'warning'
      );
    }
  },

  removeGitRemote: async (name) => {
    const state = get();
    if (!state.isRealWorkspace || !window.devforge?.git) return;
    try {
      await window.devforge.git.removeRemote(name);
      await get().refreshGitState();
      state.pushToast('Remote Removed', name, 'success');
    } catch (err) {
      state.pushToast(
        'Remove Remote Failed',
        err instanceof Error ? err.message : 'Unable to remove remote',
        'warning'
      );
    }
  },

  fetchGitRemote: async (remote = 'origin') => {
    const state = get();
    if (!state.isRealWorkspace || !window.devforge?.git) return;
    set({ gitLoading: true });
    try {
      const out = await window.devforge.git.fetch(remote);
      await get().refreshGitState();
      state.pushToast('Fetch Complete', out || remote, 'success');
    } catch (err) {
      set({ gitLoading: false });
      state.pushToast(
        'Fetch Failed',
        err instanceof Error ? err.message : 'Unable to fetch remote',
        'warning'
      );
    }
  },

  pullGitRemote: async (remote = 'origin') => {
    const state = get();
    if (!state.isRealWorkspace || !window.devforge?.git) return;
    set({ gitLoading: true });
    try {
      const out = await window.devforge.git.pull(remote, state.gitCurrentBranch);
      await get().refreshGitState();
      await get().refreshWorkspaceTree();
      state.pushToast('Pull Complete', out || remote, 'success');
    } catch (err) {
      set({ gitLoading: false });
      state.pushToast(
        'Pull Failed',
        err instanceof Error ? err.message : 'Unable to pull remote',
        'warning'
      );
    }
  },

  pushGitRemote: async (remote = 'origin') => {
    const state = get();
    if (!state.isRealWorkspace || !window.devforge?.git) return;
    set({ gitLoading: true });
    try {
      const out = await window.devforge.git.push(remote, state.gitCurrentBranch);
      await get().refreshGitState();
      state.pushToast('Push Complete', out || remote, 'success');
    } catch (err) {
      set({ gitLoading: false });
      state.pushToast(
        'Push Failed',
        err instanceof Error ? err.message : 'Unable to push to remote',
        'warning'
      );
    }
  },

  openFileDiff: async (filePath, staged) => {
    const state = get();
    if (!state.isRealWorkspace || !window.devforge?.git) return;
    try {
      const diff = await window.devforge.git.diff(filePath, staged);
      set({
        activeDiff: {
          ...diff,
          language: detectLanguageFromFilename(filePath),
        },
        gitGraphOpen: false,
      });
    } catch (err) {
      state.pushToast(
        'Diff Unavailable',
        err instanceof Error ? err.message : 'Unable to load file diff',
        'warning'
      );
    }
  },

  closeFileDiff: () => set({ activeDiff: null }),
  setGitGraphOpen: (open) =>
    set({ gitGraphOpen: open, activeDiff: open ? null : get().activeDiff }),

  selectCommitForDetail: async (hash) => {
    if (!hash) {
      set({ selectedCommitDetail: null });
      return;
    }
    const state = get();
    if (!state.isRealWorkspace || !window.devforge?.git) return;
    try {
      const detail = await window.devforge.git.commitDetails(hash);
      set({ selectedCommitDetail: detail });
    } catch (err) {
      state.pushToast(
        'Commit Details Failed',
        err instanceof Error ? err.message : 'Unable to load commit',
        'warning'
      );
    }
  },

  setApiStudioSection: (section) => set({ apiStudioSection: section }),
  setApiMethod: (method) => set({ apiMethod: method }),
  setApiUrl: (url) => set({ apiUrl: url }),
  setApiActiveTab: (tab) => set({ apiActiveTab: tab }),
  setApiBody: (body) => set({ apiBody: body }),
  setApiAuthType: (type) => set({ apiAuthType: type }),
  setApiAuthToken: (token) => set({ apiAuthToken: token }),
  setApiAuthEnvVar: (envVar) => set({ apiAuthEnvVar: envVar }),
  setApiAuthHeaderName: (headerName) => set({ apiAuthHeaderName: headerName }),

  toggleApiPair: (kind, id) =>
    set((s) => ({
      [kind === 'params' ? 'apiParams' : 'apiHeaders']: (kind === 'params'
        ? s.apiParams
        : s.apiHeaders
      ).map((item) =>
        item.id === id ? { ...item, enabled: !item.enabled } : item
      ),
    })),

  addApiPair: (kind) =>
    set((s) => {
      const next: KeyValuePair = {
        id: `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        key: '',
        value: '',
        enabled: true,
      };
      return kind === 'params'
        ? { apiParams: [...s.apiParams, next] }
        : { apiHeaders: [...s.apiHeaders, next] };
    }),

  updateApiPair: (kind, id, field, value) =>
    set((s) => ({
      [kind === 'params' ? 'apiParams' : 'apiHeaders']: (kind === 'params'
        ? s.apiParams
        : s.apiHeaders
      ).map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    })),

  removeApiPair: (kind, id) =>
    set((s) => ({
      [kind === 'params' ? 'apiParams' : 'apiHeaders']: (kind === 'params'
        ? s.apiParams
        : s.apiHeaders
      ).filter((item) => item.id !== id),
    })),

  loadApiEndpoint: (endpoint) =>
    set({
      apiStudioSection: 'runner',
      apiActiveEndpointId: endpoint.id,
      apiMethod: endpoint.method,
      apiUrl: endpoint.url,
      apiParams:
        endpoint.params.length > 0
          ? endpoint.params
          : [{ id: 'p-1', key: '', value: '', enabled: true }],
      apiHeaders:
        endpoint.headers.length > 0
          ? endpoint.headers
          : [{ id: 'h-1', key: 'Accept', value: 'application/json', enabled: true }],
      apiBody: endpoint.body,
      apiAuthType: endpoint.authType,
      apiAuthEnvVar: endpoint.authEnvVar ?? '',
      apiAuthToken: '',
    }),

  saveCurrentApiEndpoint: async (meta) => {
    const bridge = window.devforge?.apiStudio;
    if (!bridge) return;
    const s = get();
    try {
      const saved = await bridge.upsertEndpoint({
        id: meta.id || s.apiActiveEndpointId || undefined,
        name: meta.name.trim() || `${s.apiMethod} ${s.apiUrl}`,
        service: meta.service.trim() || 'Custom Service',
        method: s.apiMethod,
        url: s.apiUrl,
        description: meta.description.trim(),
        params: s.apiParams.filter((p) => p.key.trim().length > 0),
        headers: s.apiHeaders.filter((h) => h.key.trim().length > 0),
        body: s.apiBody,
        authType: s.apiAuthType,
        authEnvVar: s.apiAuthEnvVar.trim() || undefined,
        tags: meta.tags,
        responseSchema: meta.responseSchema || '{\n  "ok": "boolean"\n}',
        sampleResponse: s.apiResponse?.body || '{}',
      });
      const list = await bridge.listEndpoints();
      set({ apiEndpoints: list, apiActiveEndpointId: saved.id });
      await s.logActivity('api', 'Saved API Endpoint', `${saved.method} ${saved.name}`, 'success');
      s.pushToast('Endpoint Saved', saved.name, 'success');
    } catch (err) {
      s.pushToast(
        'Save Endpoint Failed',
        err instanceof Error ? err.message : 'Unable to save endpoint',
        'warning'
      );
    }
  },

  deleteApiEndpoint: async (id) => {
    const bridge = window.devforge?.apiStudio;
    if (!bridge) return;
    await bridge.deleteEndpoint(id);
    const list = await bridge.listEndpoints();
    set((s) => ({
      apiEndpoints: list,
      apiActiveEndpointId: s.apiActiveEndpointId === id ? null : s.apiActiveEndpointId,
    }));
    get().pushToast('Endpoint Deleted', 'Removed from API registry.', 'info');
  },

  setActiveApiEnvironment: async (id) => {
    const bridge = window.devforge?.apiStudio;
    if (!bridge) return;
    const envs = await bridge.setActiveEnvironment(id);
    const activeEnv = envs.find((e) => e.id === id);
    set({
      apiEnvironments: envs,
      apiAuthEnvVar: activeEnv?.authEnvVar ?? get().apiAuthEnvVar,
    });
    if (activeEnv) {
      get().pushToast('API Environment Active', activeEnv.name, 'success');
    }
  },

  upsertApiEnvironment: async (env) => {
    const bridge = window.devforge?.apiStudio;
    if (!bridge) return;
    const envs = await bridge.upsertEnvironment(env);
    set({ apiEnvironments: envs });
    get().pushToast('API Environment Saved', env.name, 'success');
  },

  executeCurrentApiRequest: async () => {
    const bridge = window.devforge?.apiStudio;
    const s = get();
    if (!bridge) {
      s.pushToast('Electron Required', 'Live HTTP execution runs through Electron Main IPC.', 'warning');
      return;
    }
    const activeEnv = s.apiEnvironments.find((e) => e.isActive);
    let finalUrl = s.apiUrl.trim();
    if (finalUrl.startsWith('/') && activeEnv?.baseUrl) {
      finalUrl = `${activeEnv.baseUrl.replace(/\/+$/, '')}${finalUrl}`;
    }
    set({ apiExecuting: true });
    try {
      const req: ApiExecutionRequest = {
        method: s.apiMethod,
        url: finalUrl,
        params: s.apiParams,
        headers: s.apiHeaders,
        body: s.apiBody,
        authType: s.apiAuthType,
        authToken: s.apiAuthToken || undefined,
        authEnvVar: s.apiAuthEnvVar || undefined,
        authHeaderName: s.apiAuthHeaderName || undefined,
        timeoutMs: activeEnv?.timeoutMs ?? 15000,
        endpointId: s.apiActiveEndpointId ?? undefined,
      };
      const res = await bridge.execute(req);
      const endpoints = await bridge.listEndpoints();
      set({ apiResponse: res, apiExecuting: false, apiEndpoints: endpoints });
      await s.logActivity(
        'api',
        `${s.apiMethod} ${res.status || 'ERR'}`,
        `${finalUrl} (${res.durationMs} ms)`,
        res.ok ? 'success' : 'warning',
        {
          event: 'api.request.executed',
          data: {
            method: s.apiMethod,
            url: res.resolvedUrl,
            status: res.status,
            durationMs: res.durationMs,
          },
        }
      );
      if (res.error) {
        s.pushToast('API Request Error', res.error, 'warning');
      }
    } catch (err) {
      set({ apiExecuting: false });
      s.pushToast(
        'API Request Failed',
        err instanceof Error ? err.message : 'Request failed',
        'warning'
      );
    }
  },

  refreshWebhooks: async () => {
    const bridge = window.devforge?.webhooks;
    if (!bridge) return;
    const [webhooks, webhookDeliveries, webhookListener] = await Promise.all([
      bridge.list(),
      bridge.deliveries(),
      bridge.listenerStatus(),
    ]);
    set({ webhooks, webhookDeliveries, webhookListener });
  },

  upsertWebhook: async (payload) => {
    const bridge = window.devforge?.webhooks;
    if (!bridge) return;
    try {
      const saved = await bridge.upsert(payload);
      await get().refreshWebhooks();
      await get().refreshIntegrations();
      await get().logActivity('webhook', 'Saved Webhook', `${saved.name} -> ${saved.targetUrl}`, 'success');
      get().pushToast('Webhook Saved', saved.name, 'success');
    } catch (err) {
      get().pushToast(
        'Webhook Error',
        err instanceof Error ? err.message : 'Invalid webhook configuration',
        'warning'
      );
    }
  },

  toggleWebhook: async (id, enabled) => {
    const bridge = window.devforge?.webhooks;
    if (!bridge) return;
    await bridge.toggle(id, enabled);
    await get().refreshWebhooks();
    await get().refreshIntegrations();
  },

  deleteWebhook: async (id) => {
    const bridge = window.devforge?.webhooks;
    if (!bridge) return;
    await bridge.delete(id);
    await get().refreshWebhooks();
    await get().refreshIntegrations();
    get().pushToast('Webhook Deleted', 'Webhook configuration removed.', 'info');
  },

  dispatchWebhookTest: async (event, specificWebhookId) => {
    const bridge = window.devforge?.webhooks;
    if (!bridge) return;
    const logs = await bridge.dispatch(
      event,
      {
        workspace: get().workspaceName,
        user: get().userName,
        trigger: 'manual-test',
      },
      specificWebhookId
    );
    await get().refreshWebhooks();
    if (logs.length === 0) {
      get().pushToast('No Matching Webhooks', `No enabled webhooks subscribed to ${event}.`, 'warning');
      return;
    }
    const okCount = logs.filter((l) => l.status === 'success').length;
    const failCount = logs.length - okCount;
    await get().logActivity(
      'webhook',
      `Dispatched ${event}`,
      `${okCount} succeeded, ${failCount} failed`,
      failCount > 0 ? 'warning' : 'success'
    );
    if (failCount > 0) {
      get().pushNotification(
        'Webhook Delivery Failed',
        `${failCount} webhook delivery failed for ${event}. Inspect delivery logs to retry.`,
        'webhook',
        'warning',
        'Open Webhooks',
        'api'
      );
    }
    get().pushToast(
      'Webhook Dispatched',
      `${okCount} succeeded, ${failCount} failed`,
      failCount > 0 ? 'warning' : 'success'
    );
  },

  retryWebhookDelivery: async (deliveryId) => {
    const bridge = window.devforge?.webhooks;
    if (!bridge) return;
    try {
      const log = await bridge.retry(deliveryId);
      await get().refreshWebhooks();
      await get().logActivity(
        'webhook',
        `Retried Webhook (#${log.attempt})`,
        `${log.webhookName} -> ${log.statusCode ?? 'ERR'}`,
        log.status === 'success' ? 'success' : 'warning'
      );
      get().pushToast(
        log.status === 'success' ? 'Retry Succeeded' : 'Retry Failed',
        `${log.webhookName} (Attempt #${log.attempt})`,
        log.status === 'success' ? 'success' : 'warning'
      );
    } catch (err) {
      get().pushToast(
        'Retry Error',
        err instanceof Error ? err.message : 'Unable to retry delivery',
        'warning'
      );
    }
  },

  clearWebhookDeliveries: async () => {
    const bridge = window.devforge?.webhooks;
    if (!bridge) return;
    await bridge.clearDeliveries();
    await get().refreshWebhooks();
  },

  toggleLocalWebhookListener: async () => {
    const bridge = window.devforge?.webhooks;
    if (!bridge) return;
    const current = get().webhookListener;
    const next = current.running
      ? await bridge.listenerStop()
      : await bridge.listenerStart();
    set({ webhookListener: next });
    get().pushToast(
      next.running ? 'Local Echo Listener Started' : 'Local Echo Listener Stopped',
      next.url ?? 'Stopped local test receiver',
      'info'
    );
  },

  setExtensionSearch: (query) => set({ extensionSearch: query }),

  initializePhase5: async () => {
    if (get().phase5Initialized) return;
    const bridge = window.devforge;
    if (!bridge) return;
    set({ phase5Initialized: true });
    try {
      const [
        integrations,
        securityStatus,
        extensionManifests,
        workspaceProfiles,
        recentFiles,
        activities,
        backups,
        apiEndpoints,
        apiEnvironments,
        webhooks,
        webhookDeliveries,
        webhookListener,
      ] = await Promise.all([
        bridge.integrations.list(),
        bridge.integrations.securityStatus(),
        bridge.extensions.list(),
        bridge.workspaces.listProfiles(),
        bridge.workspaces.listRecentFiles(),
        bridge.workspaces.listActivities({ limit: 150 }),
        bridge.workspaces.listBackups(),
        bridge.apiStudio.listEndpoints(),
        bridge.apiStudio.listEnvironments(),
        bridge.webhooks.list(),
        bridge.webhooks.deliveries(),
        bridge.webhooks.listenerStatus(),
      ]);

      const updatesCount = extensionManifests.filter(
        (e) => e.installed && e.updateAvailable
      ).length;

      set({
        integrations,
        securityStatus,
        extensionManifests,
        extensions: extensionManifests.map(mapManifestToExtensionItem),
        extensionUpdatesCount: updatesCount,
        workspaceProfiles,
        recentFiles,
        activities,
        backups,
        apiEndpoints,
        apiEnvironments,
        webhooks,
        webhookDeliveries,
        webhookListener,
      });

      if (updatesCount > 0) {
        get().pushNotification(
          `${updatesCount} Extension Update${updatesCount > 1 ? 's' : ''} Available`,
          'Updates are ready for your installed extensions in Extension Marketplace.',
          'extension',
          'info',
          'View Updates',
          'marketplace'
        );
      }
      await get().initializePhase6();
    } catch (err) {
      get().appendOutputLog(
        'Ecosystem',
        `Phase 5 hydration warning: ${err instanceof Error ? err.message : 'Unknown error'}`,
        'warning'
      );
    }
  },

  initializePhase6: async () => {
    if (get().phase6Initialized) return;
    const bridge = window.devforge?.automation;
    if (!bridge) return;
    set({ phase6Initialized: true });
    try {
      bridge.onRunUpdated((run) => {
        set((s) => {
          const exists = s.workflowRuns.some((r) => r.id === run.id);
          const nextRuns = exists
            ? s.workflowRuns.map((r) => (r.id === run.id ? run : r))
            : [run, ...s.workflowRuns].slice(0, 150);
          return { workflowRuns: nextRuns };
        });
        void bridge.getQueueStatus().then((q) => set({ workflowQueue: q })).catch(() => undefined);
      });

      bridge.onWorkflowUpdated((wf) => {
        set((s) => {
          const exists = s.workflows.some((w) => w.id === wf.id);
          const nextWfs = exists
            ? s.workflows.map((w) => (w.id === wf.id ? wf : w))
            : [wf, ...s.workflows];
          return { workflows: nextWfs };
        });
      });

      bridge.onScheduleUpdated((sch) => {
        set((s) => {
          const exists = s.workflowSchedules.some((item) => item.id === sch.id);
          const next = exists
            ? s.workflowSchedules.map((item) => (item.id === sch.id ? sch : item))
            : [sch, ...s.workflowSchedules];
          return { workflowSchedules: next };
        });
      });

      bridge.onNotification((ev) => {
        get().pushNotification(
          ev.title,
          ev.message,
          'system',
          ev.severity,
          'View Monitor',
          'automation'
        );
        get().appendOutputLog(
          'AUTOMATION',
          `${ev.title}: ${ev.message}`,
          ev.severity === 'error'
            ? 'error'
            : ev.severity === 'warning'
              ? 'warning'
              : ev.severity === 'success'
                ? 'success'
                : 'info'
        );
        get().pushToast(
          ev.title,
          ev.message,
          ev.severity === 'error' || ev.severity === 'warning'
            ? 'warning'
            : ev.severity === 'success'
              ? 'success'
              : 'info'
        );
      });

      await get().refreshAutomationState();
    } catch (err) {
      get().appendOutputLog(
        'AUTOMATION',
        `Phase 6 initialization warning: ${err instanceof Error ? err.message : 'Unknown error'}`,
        'warning'
      );
    }
  },

  setAutomationSection: (section) => set({ automationSection: section }),
  selectWorkflowForBuilder: (workflowId) =>
    set({ selectedWorkflowId: workflowId, automationSection: 'builder' }),
  selectRunForMonitor: (runId) =>
    set({ selectedRunId: runId, automationSection: 'monitor' }),

  refreshAutomationState: async () => {
    const bridge = window.devforge?.automation;
    if (!bridge) return;
    const [
      workflows,
      workflowRuns,
      workflowTemplates,
      workflowSchedules,
      workflowQueue,
    ] = await Promise.all([
      bridge.listWorkflows(),
      bridge.listRuns(),
      bridge.listTemplates(),
      bridge.listSchedules(),
      bridge.getQueueStatus(),
    ]);
    set((s) => ({
      workflows,
      selectedWorkflowId:
        s.selectedWorkflowId && workflows.some((w) => w.id === s.selectedWorkflowId)
          ? s.selectedWorkflowId
          : workflows[0]?.id ?? null,
      workflowRuns,
      selectedRunId:
        s.selectedRunId && workflowRuns.some((r) => r.id === s.selectedRunId)
          ? s.selectedRunId
          : workflowRuns[0]?.id ?? null,
      workflowTemplates,
      workflowSchedules,
      workflowQueue,
    }));
  },

  saveWorkflow: async (workflow) => {
    const bridge = window.devforge?.automation;
    if (!bridge) return null;
    try {
      const saved = await bridge.saveWorkflow(workflow);
      await get().refreshAutomationState();
      set({ selectedWorkflowId: saved.id });
      get().pushToast('Workflow Saved', saved.name, 'success');
      return saved;
    } catch (err) {
      get().pushToast(
        'Save Workflow Failed',
        err instanceof Error ? err.message : 'Unable to save workflow',
        'warning'
      );
      return null;
    }
  },

  setWorkflowStatus: async (id, status) => {
    const bridge = window.devforge?.automation;
    if (!bridge) return;
    const updated = await bridge.setWorkflowStatus(id, status);
    await get().refreshAutomationState();
    get().pushToast(
      `Workflow ${status === 'active' ? 'Activated' : status === 'paused' ? 'Paused' : 'Draft'}`,
      updated.name,
      'info'
    );
  },

  deleteWorkflow: async (id) => {
    const bridge = window.devforge?.automation;
    if (!bridge) return;
    await bridge.deleteWorkflow(id);
    await get().refreshAutomationState();
    get().pushToast('Workflow Deleted', 'Automation workflow removed.', 'info');
  },

  runWorkflow: async (id, triggerDetail, vars) => {
    const bridge = window.devforge?.automation;
    if (!bridge) return null;
    try {
      const run = await bridge.runWorkflow(id, triggerDetail, vars);
      set({ selectedRunId: run.id });
      await get().refreshAutomationState();
      get().pushToast('Workflow Queued', run.workflowName, 'info');
      return run;
    } catch (err) {
      get().pushToast(
        'Workflow Launch Failed',
        err instanceof Error ? err.message : 'Unable to start workflow',
        'warning'
      );
      return null;
    }
  },

  cancelWorkflowRun: async (runId) => {
    const bridge = window.devforge?.automation;
    if (!bridge) return;
    await bridge.cancelRun(runId);
    await get().refreshAutomationState();
    get().pushToast('Workflow Cancelled', 'Requested cancellation.', 'warning');
  },

  retryWorkflowRun: async (runId) => {
    const bridge = window.devforge?.automation;
    if (!bridge) return;
    const run = await bridge.retryRun(runId);
    set({ selectedRunId: run.id, automationSection: 'monitor' });
    await get().refreshAutomationState();
    get().pushToast('Retrying Workflow', run.workflowName, 'info');
  },

  clearWorkflowRuns: async () => {
    const bridge = window.devforge?.automation;
    if (!bridge) return;
    await bridge.clearRuns();
    await get().refreshAutomationState();
  },

  createWorkflowFromTemplate: async (templateId, customName) => {
    const bridge = window.devforge?.automation;
    if (!bridge) return null;
    const created = await bridge.createFromTemplate(templateId, customName);
    await get().refreshAutomationState();
    set({ selectedWorkflowId: created.id, automationSection: 'builder' });
    get().pushToast('Workflow Created from Template', created.name, 'success');
    return created;
  },

  saveWorkflowAsTemplate: async (workflowId, templateName) => {
    const bridge = window.devforge?.automation;
    if (!bridge) return;
    const tpl = await bridge.saveAsTemplate(workflowId, templateName);
    await get().refreshAutomationState();
    get().pushToast('Template Saved', tpl.name, 'success');
  },

  deleteCustomTemplate: async (templateId) => {
    const bridge = window.devforge?.automation;
    if (!bridge) return;
    await bridge.deleteCustomTemplate(templateId);
    await get().refreshAutomationState();
    get().pushToast('Template Deleted', 'Custom template removed.', 'info');
  },

  upsertWorkflowSchedule: async (input) => {
    const bridge = window.devforge?.automation;
    if (!bridge) return;
    const saved = await bridge.upsertSchedule(input);
    await get().refreshAutomationState();
    get().pushToast('Schedule Saved', `${saved.workflowName} (${saved.frequency})`, 'success');
  },

  toggleWorkflowSchedule: async (id, enabled) => {
    const bridge = window.devforge?.automation;
    if (!bridge) return;
    await bridge.toggleSchedule(id, enabled);
    await get().refreshAutomationState();
  },

  deleteWorkflowSchedule: async (id) => {
    const bridge = window.devforge?.automation;
    if (!bridge) return;
    await bridge.deleteSchedule(id);
    await get().refreshAutomationState();
    get().pushToast('Schedule Removed', 'Recurring schedule deleted.', 'info');
  },

  evaluateDueSchedules: async () => {
    const bridge = window.devforge?.automation;
    if (!bridge) return;
    const fired = await bridge.evaluateSchedules();
    await get().refreshAutomationState();
    get().pushToast(
      'Schedule Check Complete',
      fired.length > 0
        ? `Triggered ${fired.length} due schedule(s).`
        : 'No schedules currently due.',
      'info'
    );
  },

  appendOutputLog: (source, message, level = 'info') =>
    set((s) => ({
      outputLogs: [
        ...s.outputLogs.slice(-149),
        {
          id: `out-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          timestamp: new Date().toLocaleTimeString(),
          source,
          message,
          level,
        },
      ],
    })),

  logActivity: async (category, action, detail, status = 'info', webhookEvent) => {
    const s = get();
    s.appendOutputLog(
      category.toUpperCase(),
      `${action}: ${detail}`,
      status === 'error'
        ? 'error'
        : status === 'warning'
          ? 'warning'
          : status === 'success'
            ? 'success'
            : 'info'
    );

    if (window.devforge?.workspaces) {
      try {
        const created = await window.devforge.workspaces.recordActivity({
          category,
          action,
          detail,
          workspaceId: s.activeWorkspaceProfileId,
          workspaceName: s.workspaceName,
          status,
        });
        set((curr) => ({
          activities: [created, ...curr.activities].slice(0, 150),
        }));
      } catch {
        // Ignore persistence failure
      }
    } else {
      const localItem: ActivityEvent = {
        id: `act-${Date.now()}`,
        timestamp: new Date().toISOString(),
        category,
        action,
        detail,
        workspaceId: s.activeWorkspaceProfileId,
        workspaceName: s.workspaceName,
        status,
      };
      set((curr) => ({
        activities: [localItem, ...curr.activities].slice(0, 150),
      }));
    }

    if (webhookEvent && window.devforge?.webhooks) {
      try {
        const logs = await window.devforge.webhooks.dispatch(
          webhookEvent.event,
          webhookEvent.data
        );
        if (logs.length > 0) {
          await get().refreshWebhooks();
        }
      } catch {
        // Do not break primary action if webhook fails
      }
    }

    if (webhookEvent && window.devforge?.automation) {
      const evName = webhookEvent.event;
      const kind =
        evName === 'workspace.opened' || evName === 'file.saved'
          ? 'project-lifecycle'
          : evName === 'git.commit'
            ? 'git-commit'
            : 'app-event';
      void window.devforge.automation
        .notifyEvent({
          kind,
          eventName: evName,
          detail,
          data: webhookEvent.data,
        })
        .catch(() => undefined);
    }
  },

  pushNotification: (
    title,
    message,
    category,
    severity = 'info',
    actionLabel,
    actionModule
  ) =>
    set((s) => ({
      notifications: [
        {
          id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          title,
          message,
          category,
          severity,
          timestamp: new Date().toISOString(),
          read: false,
          actionLabel,
          actionModule,
        },
        ...s.notifications,
      ].slice(0, 50),
    })),

  markNotificationRead: (id) =>
    set((s) => ({
      notifications: s.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      ),
    })),

  markAllNotificationsRead: () =>
    set((s) => ({
      notifications: s.notifications.map((n) => ({ ...n, read: true })),
    })),

  clearNotifications: () => set({ notifications: [] }),
  setNotificationCenterOpen: (open) => set({ notificationCenterOpen: open }),
  setProjectSwitcherOpen: (open) => set({ projectSwitcherOpen: open }),

  updateShortcutBinding: (id, keys) => {
    set((s) => {
      const next = s.keyboardShortcuts.map((item) =>
        item.id === id ? { ...item, keys } : item
      );
      try {
        localStorage.setItem(
          SHORTCUTS_STORAGE_KEY,
          JSON.stringify(next.map((k) => ({ id: k.id, keys: k.keys })))
        );
      } catch {
        // Ignore storage errors
      }
      return { keyboardShortcuts: next };
    });
    get().pushToast('Shortcut Updated', keys, 'success');
  },

  resetShortcutBindings: () => {
    try {
      localStorage.removeItem(SHORTCUTS_STORAGE_KEY);
    } catch {
      // Ignore
    }
    set({ keyboardShortcuts: DEFAULT_SHORTCUTS });
    get().pushToast('Shortcuts Reset', 'Restored default keyboard shortcuts.', 'info');
  },

  formatActiveDocument: () => {
    const s = get();
    const tab = s.openTabs.find((t) => t.id === s.activeTabId);
    if (!tab) return false;
    const current = s.fileContents[tab.fileId] ?? '';
    const result = formatCodeWithExtensions(
      current,
      tab.language,
      s.editorTabSize,
      s.extensionManifests
    );
    if (result.error) {
      s.pushToast('Format Document', result.error, 'warning');
      return false;
    }
    if (result.changed) {
      s.updateFileContent(tab.fileId, result.formatted);
      s.pushToast('Formatted Document', `${tab.name} formatted via Prettier.`, 'success');
    } else {
      s.pushToast('Document Clean', `${tab.name} is already formatted.`, 'info');
    }
    return true;
  },

  openFileAtLocation: async (filePath) => {
    const s = get();
    const findByPath = (nodes: FileNode[]): FileNode | null => {
      for (const n of nodes) {
        if (
          n.type === 'file' &&
          n.path.toLowerCase() === filePath.toLowerCase()
        ) {
          return n;
        }
        if (n.children) {
          const hit = findByPath(n.children);
          if (hit) return hit;
        }
      }
      return null;
    };
    const match = findByPath(s.fileTree);
    if (match) {
      await s.openFile(match.id);
    } else if (s.isRealWorkspace && window.devforge?.fs) {
      try {
        const { content, mtimeMs } = await window.devforge.fs.readFile(filePath);
        const name = filePath.split(/[\\/]/).pop() || filePath;
        const tabId = `tab-${filePath}`;
        set((curr) => ({
          fileContents: { ...curr.fileContents, [filePath]: content },
          fileMtimes: { ...curr.fileMtimes, [filePath]: mtimeMs },
          openTabs: curr.openTabs.some((t) => t.fileId === filePath)
            ? curr.openTabs
            : [
                ...curr.openTabs,
                {
                  id: tabId,
                  fileId: filePath,
                  name,
                  path: filePath,
                  language: detectLanguageFromFilename(name),
                  isDirty: false,
                },
              ],
          activeTabId: tabId,
          showWelcomePage: false,
          activeModule: 'explorer',
        }));
      } catch (err) {
        s.pushToast(
          'Open File Failed',
          err instanceof Error ? err.message : 'Unable to open file',
          'warning'
        );
      }
    }
  },

  refreshIntegrations: async () => {
    const bridge = window.devforge?.integrations;
    if (!bridge) return;
    const list = await bridge.list();
    set({ integrations: list });
  },

  connectIntegration: async (payload) => {
    const bridge = window.devforge?.integrations;
    if (!bridge) return null;
    set({ integrationLoadingId: payload.id });
    try {
      const updated = await bridge.connect(payload);
      await get().refreshIntegrations();
      set({ integrationLoadingId: null });
      const ok = updated.status === 'connected';
      await get().logActivity(
        'integration',
        ok ? `Connected ${updated.name}` : `${updated.name} Connection Issue`,
        updated.lastError || updated.accountSummary?.login || updated.subtitle,
        ok ? 'success' : 'error',
        ok
          ? {
              event: 'integration.connected',
              data: { provider: updated.id, name: updated.name },
            }
          : undefined
      );
      if (!ok && updated.lastError) {
        get().pushNotification(
          `${updated.name} Connection Error`,
          updated.lastError,
          'integration',
          'warning',
          'Review Config',
          'integrations'
        );
      }
      get().pushToast(
        ok ? `${updated.name} Connected` : `${updated.name} Verification Failed`,
        ok ? 'Connection verified cleanly.' : updated.lastError || 'Check configuration',
        ok ? 'success' : 'warning'
      );
      return updated;
    } catch (err) {
      set({ integrationLoadingId: null });
      get().pushToast(
        'Integration Error',
        err instanceof Error ? err.message : 'Unable to connect',
        'warning'
      );
      return null;
    }
  },

  updateIntegrationConfig: async (payload) => {
    const bridge = window.devforge?.integrations;
    if (!bridge) return null;
    const updated = await bridge.updateConfig(payload);
    await get().refreshIntegrations();
    get().pushToast('Configuration Saved', `${updated.name} settings updated.`, 'success');
    return updated;
  },

  testIntegration: async (id) => {
    const bridge = window.devforge?.integrations;
    if (!bridge) return null;
    set({ integrationLoadingId: id });
    try {
      const updated = await bridge.test(id);
      await get().refreshIntegrations();
      set({ integrationLoadingId: null });
      get().pushToast(
        updated.status === 'connected'
          ? `${updated.name} Healthy`
          : `${updated.name} Check Failed`,
        updated.lastError || 'Connectivity verified.',
        updated.status === 'connected' ? 'success' : 'warning'
      );
      return updated;
    } catch (err) {
      set({ integrationLoadingId: null });
      get().pushToast(
        'Test Failed',
        err instanceof Error ? err.message : 'Unable to verify integration',
        'warning'
      );
      return null;
    }
  },

  disconnectIntegration: async (id, clearSecret = false) => {
    const bridge = window.devforge?.integrations;
    if (!bridge) return;
    const updated = await bridge.disconnect(id, clearSecret);
    await get().refreshIntegrations();
    await get().logActivity(
      'integration',
      `Disconnected ${updated.name}`,
      clearSecret ? 'Disconnected and cleared stored token' : 'Disconnected',
      'info',
      {
        event: 'integration.disconnected',
        data: { provider: updated.id, name: updated.name },
      }
    );
    get().pushToast(`${updated.name} Disconnected`, 'Integration status reset.', 'info');
  },

  openInVsCode: async (targetPath, line) => {
    const bridge = window.devforge?.integrations;
    if (!bridge) return;
    try {
      const res = await bridge.openInVsCode(targetPath, line);
      get().pushToast('VS Code Launched', res.message, 'success');
      await get().logActivity('integration', 'Opened in VS Code', res.message, 'info');
    } catch (err) {
      get().pushToast(
        'VS Code Launch Failed',
        err instanceof Error ? err.message : 'Unable to launch VS Code',
        'warning'
      );
    }
  },

  syncVsCodeSettings: async () => {
    const bridge = window.devforge?.integrations;
    if (!bridge) return;
    const res = await bridge.readVsCodeSettings();
    if (!res.found) {
      get().pushToast(
        'No .vscode/settings.json',
        'Open a workspace containing .vscode/settings.json to sync settings.',
        'info'
      );
      return;
    }
    set((s) => ({
      editorFontSize: res.settings.editorFontSize ?? s.editorFontSize,
      editorTabSize: res.settings.editorTabSize ?? s.editorTabSize,
      editorWordWrap: res.settings.editorWordWrap ?? s.editorWordWrap,
      editorMinimap: res.settings.editorMinimap ?? s.editorMinimap,
    }));
    await get().logActivity(
      'integration',
      'Synced VS Code Settings',
      `Applied ${Object.keys(res.settings).length} editor preferences`,
      'success'
    );
    get().pushToast(
      'VS Code Settings Synced',
      `Imported settings from .vscode/settings.json (${res.rawKeys.length} keys inspected).`,
      'success'
    );
  },

  refreshExtensions: async () => {
    const bridge = window.devforge?.extensions;
    if (!bridge) return;
    const manifests = await bridge.list();
    set({
      extensionManifests: manifests,
      extensions: manifests.map(mapManifestToExtensionItem),
      extensionUpdatesCount: manifests.filter((e) => e.installed && e.updateAvailable).length,
    });
  },

  installExtension: async (id, version) => {
    const bridge = window.devforge?.extensions;
    if (!bridge) return;
    const ext = await bridge.install(id, version);
    await get().refreshExtensions();
    await get().logActivity(
      'extension',
      'Installed Extension',
      `${ext.name} v${ext.version}`,
      'success',
      {
        event: 'extension.installed',
        data: { id: ext.id, name: ext.name, version: ext.version },
      }
    );
    get().pushToast('Extension Installed', `${ext.name} v${ext.version}`, 'success');
  },

  uninstallExtension: async (id) => {
    const bridge = window.devforge?.extensions;
    if (!bridge) return;
    const ext = await bridge.uninstall(id);
    await get().refreshExtensions();
    await get().logActivity('extension', 'Uninstalled Extension', ext.name, 'info');
    get().pushToast('Extension Uninstalled', ext.name, 'info');
  },

  setExtensionEnabled: async (id, enabled) => {
    const bridge = window.devforge?.extensions;
    if (!bridge) return;
    const ext = await bridge.setEnabled(id, enabled);
    await get().refreshExtensions();
    await get().logActivity(
      'extension',
      enabled ? 'Enabled Extension' : 'Disabled Extension',
      ext.name,
      'info'
    );
    get().pushToast(
      enabled ? 'Extension Enabled' : 'Extension Disabled',
      ext.name,
      'info'
    );
  },

  changeExtensionVersion: async (id, version) => {
    const bridge = window.devforge?.extensions;
    if (!bridge) return;
    const ext = await bridge.changeVersion(id, version);
    await get().refreshExtensions();
    await get().logActivity(
      'extension',
      'Updated Extension Version',
      `${ext.name} -> v${ext.version}`,
      'success',
      {
        event: 'extension.updated',
        data: { id: ext.id, name: ext.name, version: ext.version },
      }
    );
    get().pushToast('Version Updated', `${ext.name} v${ext.version}`, 'success');
  },

  checkForExtensionUpdates: async (silent = false) => {
    const bridge = window.devforge?.extensions;
    if (!bridge) return;
    const res = await bridge.checkUpdates();
    await get().refreshExtensions();
    if (!silent) {
      get().pushToast(
        'Extension Updates Checked',
        res.updates.length > 0
          ? `${res.updates.length} update(s) available.`
          : 'All installed extensions are up to date.',
        res.updates.length > 0 ? 'info' : 'success'
      );
    }
  },

  updateAllExtensions: async () => {
    const bridge = window.devforge?.extensions;
    if (!bridge) return;
    await bridge.updateAll();
    await get().refreshExtensions();
    await get().logActivity(
      'extension',
      'Updated All Extensions',
      'Applied all pending extension updates',
      'success',
      { event: 'extension.updated', data: { scope: 'all' } }
    );
    get().pushToast('Extensions Updated', 'All extensions are now at latest versions.', 'success');
  },

  openExtensionDetails: (id) =>
    set({ selectedExtensionId: id, activeModule: 'marketplace' }),

  refreshWorkspaces: async () => {
    const bridge = window.devforge?.workspaces;
    if (!bridge) return;
    const [workspaceProfiles, recentFiles, backups] = await Promise.all([
      bridge.listProfiles(),
      bridge.listRecentFiles(),
      bridge.listBackups(),
    ]);
    set({ workspaceProfiles, recentFiles, backups });
  },

  switchWorkspace: async (profileId) => {
    const s = get();
    const target = s.workspaceProfiles.find((p) => p.id === profileId);
    if (!target) return;

    if (target.isDemo || !target.rootPath) {
      localStorage.removeItem(LAST_WORKSPACE_KEY);
      set({
        activeWorkspaceProfileId: target.id,
        workspaceRoot: null,
        workspaceName: target.name,
        isRealWorkspace: false,
        fileTree: SAMPLE_FILE_TREE,
        expandedFolders: ['folder-src', 'folder-src-api', 'folder-src-services'],
        selectedNodeId: 'file-router',
        fileContents: collectFileContents(SAMPLE_FILE_TREE),
        fileMtimes: {},
        openTabs: [],
        activeTabId: null,
        isSplitEditor: false,
        splitTabId: null,
        isGitRepo: false,
        gitBranches: INITIAL_GIT_BRANCHES,
        gitChanges: INITIAL_GIT_CHANGES,
        editorFontSize: target.settings.editorFontSize,
        editorTabSize: target.settings.editorTabSize,
        editorWordWrap: target.settings.editorWordWrap,
        editorMinimap: target.settings.editorMinimap,
        defaultTerminalProfile: target.settings.defaultTerminalProfile,
        autoSave: target.settings.autoSave,
        autoSaveDelayMs: target.settings.autoSaveDelayMs,
        formatOnSave: target.settings.formatOnSave,
        projectSwitcherOpen: false,
      });
      await s.logActivity('workspace', 'Switched to Demo Workspace', target.name, 'info');
      s.pushToast('Switched Workspace', target.name, 'success');
      return;
    }

    await s.openWorkspaceByPath(target.rootPath, false);
    set({ projectSwitcherOpen: false });
  },

  createWorkspaceProfile: async (input) => {
    const bridge = window.devforge?.workspaces;
    if (!bridge) return null;
    try {
      const created = await bridge.createProfile(input);
      await get().refreshWorkspaces();
      await get().logActivity('workspace', 'Created Workspace Profile', created.name, 'success');
      get().pushToast('Workspace Profile Created', created.name, 'success');
      return created;
    } catch (err) {
      get().pushToast(
        'Create Workspace Failed',
        err instanceof Error ? err.message : 'Unable to register workspace',
        'warning'
      );
      return null;
    }
  },

  updateWorkspaceProfile: async (id, updates) => {
    const bridge = window.devforge?.workspaces;
    if (!bridge) return;
    const updated = await bridge.updateProfile(id, updates);
    await get().refreshWorkspaces();
    if (id === get().activeWorkspaceProfileId && updates.settings) {
      set({
        editorFontSize: updated.settings.editorFontSize,
        editorTabSize: updated.settings.editorTabSize,
        editorWordWrap: updated.settings.editorWordWrap,
        editorMinimap: updated.settings.editorMinimap,
        defaultTerminalProfile: updated.settings.defaultTerminalProfile,
        autoSave: updated.settings.autoSave,
        autoSaveDelayMs: updated.settings.autoSaveDelayMs,
        formatOnSave: updated.settings.formatOnSave,
      });
    }
    get().pushToast('Workspace Updated', updated.name, 'success');
  },

  removeWorkspaceProfile: async (id) => {
    const bridge = window.devforge?.workspaces;
    if (!bridge) return;
    await bridge.removeProfile(id);
    await get().refreshWorkspaces();
    get().pushToast('Workspace Removed', 'Profile removed from workspace list.', 'info');
  },

  toggleFavoriteFile: async (filePath) => {
    const bridge = window.devforge?.workspaces;
    const wsId = get().activeWorkspaceProfileId;
    if (!bridge) return;
    await bridge.toggleFavoriteFile(wsId, filePath);
    await get().refreshWorkspaces();
  },

  runWorkspaceBackup: async (workspaceId) => {
    const bridge = window.devforge?.workspaces;
    if (!bridge) return;
    const s = get();
    const targetId = workspaceId || s.activeWorkspaceProfileId;
    const demoFiles = collectDemoSearchFiles(s.fileTree, s.fileContents);
    try {
      const record = await bridge.runBackup(targetId, demoFiles);
      await s.refreshWorkspaces();
      await s.logActivity(
        'backup',
        'Backup Completed',
        `${record.workspaceName}: ${record.fileCount} files -> ${record.backupPath}`,
        'success',
        {
          event: 'backup.completed',
          data: {
            workspaceName: record.workspaceName,
            fileCount: record.fileCount,
            totalBytes: record.totalBytes,
            backupPath: record.backupPath,
          },
        }
      );
      s.pushNotification(
        'Project Backup Created',
        `${record.fileCount} files archived to ${record.backupPath}`,
        'workspace',
        'success'
      );
      s.pushToast('Backup Complete', `${record.fileCount} files backed up.`, 'success');
    } catch (err) {
      await s.refreshWorkspaces();
      s.pushToast(
        'Backup Failed',
        err instanceof Error ? err.message : 'Unable to create backup',
        'warning'
      );
    }
  },

  refreshActivities: async (options) => {
    const bridge = window.devforge?.workspaces;
    if (!bridge) return;
    const activities = await bridge.listActivities(options);
    set({ activities });
  },

  clearActivities: async () => {
    const bridge = window.devforge?.workspaces;
    if (!bridge) return;
    await bridge.clearActivities();
    set({ activities: [] });
  },

  clearRecentFiles: async () => {
    const bridge = window.devforge?.workspaces;
    if (!bridge) return;
    await bridge.clearRecentFiles();
    set({ recentFiles: [] });
  },

  searchWorkspace: async (options) => {
    const s = get();
    const bridge = window.devforge?.workspaces;
    if (!options.query.trim()) {
      set({ advancedSearchResults: [] });
      return;
    }
    set({ advancedSearchLoading: true });
    try {
      const demoFiles = s.isRealWorkspace
        ? []
        : collectDemoSearchFiles(s.fileTree, s.fileContents);
      if (bridge) {
        const results = await bridge.search(options, demoFiles);
        set({ advancedSearchResults: results, advancedSearchLoading: false });
      } else {
        set({ advancedSearchLoading: false });
      }
    } catch (err) {
      set({ advancedSearchLoading: false });
      s.pushToast(
        'Search Error',
        err instanceof Error ? err.message : 'Invalid search pattern',
        'warning'
      );
    }
  },

  triggerAdvancedSearch: () =>
    set((s) => ({
      activeModule: 'search',
      sidebarOpen: true,
      advancedSearchOpenRequest: s.advancedSearchOpenRequest + 1,
    })),

  createTerminalSession: async (profile, toSplit = false) => {
    const bridge = window.devforge;
    if (!bridge) return;
    const state = get();
    if (!toSplit && state.terminalInitInFlight) return;
    const chosenProfile = profile ?? state.defaultTerminalProfile;
    if (!toSplit) {
      set({ terminalInitInFlight: true });
    }
    try {
      const created = await bridge.terminal.create(
        chosenProfile,
        state.workspaceRoot ?? undefined,
        80,
        24
      );
      const nextIndex = get().terminalSessions.length + 1;
      const newSession: TerminalSession = {
        id: created.id,
        title: `Terminal ${nextIndex}`,
        profile: created.profile,
        shellName: created.shellName,
        cwd: created.cwd,
        exited: false,
      };
      set((s) => ({
        terminalSessions: [...s.terminalSessions, newSession],
        activeTerminalId: toSplit ? s.activeTerminalId : newSession.id,
        splitTerminalId: toSplit ? newSession.id : s.splitTerminalId,
        isTerminalSplit: toSplit ? true : s.isTerminalSplit,
        bottomPanelOpen: true,
        activeBottomTab: 'terminal',
        terminalInitInFlight: false,
      }));
    } catch (err) {
      set({ terminalInitInFlight: false });
      state.pushToast(
        'Terminal Launch Failed',
        err instanceof Error ? err.message : 'Unable to start shell',
        'warning'
      );
    }
  },

  killTerminalSession: async (sessionId) => {
    const bridge = window.devforge;
    if (bridge) {
      try {
        await bridge.terminal.kill(sessionId);
      } catch {
        // Session may already be exited
      }
    }
    set((s) => {
      const remaining = s.terminalSessions.filter((t) => t.id !== sessionId);
      const nextActive =
        s.activeTerminalId === sessionId
          ? remaining[remaining.length - 1]?.id ?? null
          : s.activeTerminalId;
      const nextSplit =
        s.splitTerminalId === sessionId ? null : s.splitTerminalId;
      return {
        terminalSessions: remaining,
        activeTerminalId: nextActive,
        splitTerminalId: nextSplit,
        isTerminalSplit: nextSplit !== null && remaining.length > 1,
      };
    });
  },

  setActiveTerminal: (sessionId) => set({ activeTerminalId: sessionId }),

  markTerminalExited: (sessionId, exitCode) =>
    set((s) => ({
      terminalSessions: s.terminalSessions.map((t) =>
        t.id === sessionId ? { ...t, exited: true, exitCode } : t
      ),
    })),

  toggleTerminalSplit: async () => {
    const state = get();
    if (state.isTerminalSplit) {
      set({ isTerminalSplit: false, splitTerminalId: null });
      return;
    }
    const other = state.terminalSessions.find(
      (t) => t.id !== state.activeTerminalId
    );
    if (other) {
      set({ isTerminalSplit: true, splitTerminalId: other.id });
    } else {
      await state.createTerminalSession(state.defaultTerminalProfile, true);
    }
  },

  toggleTerminalMaximized: () =>
    set((s) => ({
      isTerminalMaximized: !s.isTerminalMaximized,
      bottomPanelOpen: true,
    })),

  setDefaultTerminalProfile: (profile) =>
    set({ defaultTerminalProfile: profile }),

  clearActiveTerminal: () =>
    set((s) => ({ terminalClearSignal: s.terminalClearSignal + 1 })),

  pushToast: (title, description, variant = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({
      toasts: [...s.toasts.slice(-2), { id, title, description, variant }],
    }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 3500);
  },

  dismissToast: (id) =>
    set((s) => ({
      toasts: s.toasts.filter((t) => t.id !== id),
    })),
}));
