import { create } from 'zustand';
import {
  ActiveDiffView,
  ApiRequestTab,
  BottomTab,
  CursorPosition,
  EditorTab,
  ExtensionItem,
  FileNode,
  GitBranch,
  GitChange,
  GitCommitDetail,
  GitCommitNode,
  GitRemote,
  HttpMethod,
  KeyValuePair,
  NavModule,
  NotificationToast,
  SettingsSection,
  TerminalProfile,
  TerminalSession,
  ThemeMode,
} from '@/types/ide';
import {
  INITIAL_EXTENSIONS,
  INITIAL_GIT_BRANCHES,
  INITIAL_GIT_CHANGES,
  SAMPLE_FILE_TREE,
  SAMPLE_WORKSPACE_NAME,
} from '@/services/sampleWorkspace';
import { detectLanguageFromFilename } from '@/services/languageSupport';

const LAST_WORKSPACE_KEY = 'devforge.lastWorkspaceRoot';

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

  // API Studio
  apiMethod: HttpMethod;
  apiUrl: string;
  apiActiveTab: ApiRequestTab;
  apiParams: KeyValuePair[];
  apiHeaders: KeyValuePair[];
  apiBody: string;
  apiAuthToken: string;

  // Extensions
  extensionSearch: string;
  extensions: ExtensionItem[];

  // Terminal Sessions
  terminalSessions: TerminalSession[];
  activeTerminalId: string | null;
  splitTerminalId: string | null;
  isTerminalSplit: boolean;
  isTerminalMaximized: boolean;
  defaultTerminalProfile: TerminalProfile;
  terminalClearSignal: number;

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
      | 'telemetryEnabled'
    >,
  >(
    key: K,
    value: WorkbenchState[K]
  ) => void;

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

  setApiMethod: (method: HttpMethod) => void;
  setApiUrl: (url: string) => void;
  setApiActiveTab: (tab: ApiRequestTab) => void;
  setApiBody: (body: string) => void;
  setApiAuthToken: (token: string) => void;
  toggleApiPair: (kind: 'params' | 'headers', id: string) => void;

  setExtensionSearch: (query: string) => void;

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
  theme: 'dark',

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

  apiMethod: 'GET',
  apiUrl: 'https://api.devforge.local/v1/workspaces',
  apiActiveTab: 'params',
  apiParams: [
    { id: 'p-1', key: 'includeMetrics', value: 'true', enabled: true },
    { id: 'p-2', key: 'limit', value: '25', enabled: true },
  ],
  apiHeaders: [
    { id: 'h-1', key: 'Accept', value: 'application/json', enabled: true },
    { id: 'h-2', key: 'X-Workspace-Id', value: 'ws_01', enabled: true },
  ],
  apiBody: '{\n  "branch": "main",\n  "force": false\n}',
  apiAuthToken: 'df_live_demo_token_98a7f2',

  extensionSearch: '',
  extensions: INITIAL_EXTENSIONS,

  terminalSessions: [],
  activeTerminalId: null,
  splitTerminalId: null,
  isTerminalSplit: false,
  isTerminalMaximized: false,
  defaultTerminalProfile: 'powershell',
  terminalClearSignal: 0,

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
      if (!silent) {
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
      set({
        openTabs: nextTabs,
        activeTabId: tabId,
        selectedNodeId: fileId,
        showWelcomePage: false,
        activeModule:
          latest.activeModule === 'api' || latest.activeModule === 'settings'
            ? 'explorer'
            : latest.activeModule,
      });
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

    const content = state.fileContents[tab.fileId] ?? '';

    if (!state.isRealWorkspace || !window.devforge) {
      set((s) => ({
        openTabs: s.openTabs.map((t) =>
          t.id === tabId ? { ...t, isDirty: false } : t
        ),
        overwriteConflictTabId: null,
      }));
      state.pushToast('Saved (Demo)', tab.name, 'success');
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

  setApiMethod: (method) => set({ apiMethod: method }),
  setApiUrl: (url) => set({ apiUrl: url }),
  setApiActiveTab: (tab) => set({ apiActiveTab: tab }),
  setApiBody: (body) => set({ apiBody: body }),
  setApiAuthToken: (token) => set({ apiAuthToken: token }),

  toggleApiPair: (kind, id) =>
    set((s) => ({
      [kind === 'params' ? 'apiParams' : 'apiHeaders']: (kind === 'params'
        ? s.apiParams
        : s.apiHeaders
      ).map((item) =>
        item.id === id ? { ...item, enabled: !item.enabled } : item
      ),
    })),

  setExtensionSearch: (query) => set({ extensionSearch: query }),

  createTerminalSession: async (profile, toSplit = false) => {
    const bridge = window.devforge;
    if (!bridge) return;
    const state = get();
    const chosenProfile = profile ?? state.defaultTerminalProfile;
    try {
      const created = await bridge.terminal.create(
        chosenProfile,
        state.workspaceRoot ?? undefined,
        80,
        24
      );
      const nextIndex = state.terminalSessions.length + 1;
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
      }));
    } catch (err) {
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
