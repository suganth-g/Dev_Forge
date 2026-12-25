import { app, BrowserWindow, dialog, ipcMain, Menu } from 'electron';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as pty from 'node-pty';
import {
  addRemote,
  commitChanges,
  createBranch,
  deleteBranch,
  detectGitRepo,
  fetchRemote,
  getCommitDetails,
  getCommitHistory,
  getFileDiff,
  getGitStatus,
  initGitRepo,
  listBranches,
  listRemotes,
  pullRemote,
  pushRemote,
  removeRemote,
  stageAll,
  stageFile,
  switchBranch,
  unstageAll,
  unstageFile,
} from './gitService';
import {
  checkEnvironmentVariables,
  connectIntegration,
  disconnectIntegration,
  listIntegrations,
  openInVsCode,
  readVsCodeWorkspaceSettings,
  testIntegration,
  updateIntegrationConfig,
} from './integrationService';
import {
  changeExtensionVersion,
  checkForExtensionUpdates,
  installExtension,
  listExtensions,
  setExtensionEnabled,
  uninstallExtension,
  updateAllExtensions,
} from './extensionService';
import {
  clearActivities,
  clearRecentFiles,
  createWorkspaceProfile,
  listActivities,
  listBackups,
  listRecentFiles,
  listWorkspaces,
  recordActivity,
  recordRecentFile,
  registerOrTouchWorkspace,
  removeWorkspaceProfile,
  runWorkspaceBackup,
  searchWorkspaceFiles,
  toggleWorkspaceFavoriteFile,
  updateWorkspaceProfile,
} from './workspaceService';
import {
  clearWebhookDeliveries,
  deleteApiEndpoint,
  deleteWebhook,
  dispatchWebhookEvent,
  executeApiRequest,
  getActiveWebhookCount,
  getLocalWebhookListenerStatus,
  listApiEndpoints,
  listApiEnvironments,
  listWebhookDeliveries,
  listWebhooks,
  retryWebhookDelivery,
  setActiveApiEnvironment,
  startLocalWebhookListener,
  stopLocalWebhookListener,
  toggleWebhook,
  upsertApiEndpoint,
  upsertApiEnvironment,
  upsertWebhook,
} from './apiWebhookService';
import { getSafeStorageStatus } from './storageService';
import type {
  ActivityCategory,
  ActivityEvent,
  ApiEndpointRecord,
  ApiEnvironmentConfig,
  ApiExecutionRequest,
  IntegrationConnectPayload,
  IntegrationProviderId,
  RecentFileEntry,
  WebhookCreatePayload,
  WebhookEventType,
  WorkspaceBackupConfig,
  WorkspaceProjectSettings,
  WorkspaceSearchOptions,
} from './phase5Types';
import {
  cancelWorkflowRun,
  clearWorkflowRuns,
  createWorkflowFromTemplate,
  deleteCustomTemplate,
  deleteWorkflow,
  enqueueWorkflowRun,
  getWorkflowQueueSnapshot,
  initializeWorkflowEngine,
  listWorkflowRuns,
  listWorkflowTemplates,
  listWorkflows,
  notifyAutomationEvent,
  refreshWorkspaceFileWatcher,
  retryWorkflowRun,
  saveWorkflow,
  saveWorkflowAsCustomTemplate,
  setWorkflowStatus,
  shutdownWorkflowEngine,
} from './workflowEngine';
import {
  deleteSchedule,
  evaluateDueSchedules,
  listSchedules,
  startWorkflowScheduler,
  stopWorkflowScheduler,
  toggleSchedule,
  upsertSchedule,
} from './workflowScheduler';
import { validateWorkflowGraph } from './workflowValidation';
import type {
  ScheduleFrequency,
  WorkflowDefinition,
  WorkflowStatus,
} from './phase6Types';

export type TerminalProfile = 'powershell' | 'cmd';

interface TerminalSessionEntry {
  ptyProcess: pty.IPty;
  profile: TerminalProfile;
  cwd: string;
  exited: boolean;
}

const APPROVED_SHELLS: Record<
  TerminalProfile,
  { file: string; args: string[]; label: string }
> = {
  powershell: {
    file: 'powershell.exe',
    args: ['-NoLogo'],
    label: 'PowerShell',
  },
  cmd: {
    file: 'cmd.exe',
    args: [],
    label: 'Command Prompt',
  },
};

const terminalSessions = new Map<string, TerminalSessionEntry>();
let terminalCounter = 0;

export interface FsTreeNode {
  id: string;
  name: string;
  path: string;
  type: 'file' | 'folder';
  language?: string;
  children?: FsTreeNode[];
}

let mainWindow: BrowserWindow | null = null;
let activeWorkspaceRoot: string | null = null;
let isCompletingQuit = false;
let lastPtyKillTimestamp = 0;

const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL'];

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'dist-electron',
  '.next',
  '.turbo',
  '__pycache__',
]);

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB safety limit

function detectLanguage(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  switch (ext) {
    case '.java':
      return 'java';
    case '.js':
    case '.jsx':
    case '.mjs':
    case '.cjs':
      return 'javascript';
    case '.ts':
    case '.tsx':
      return 'typescript';
    case '.py':
      return 'python';
    case '.html':
    case '.htm':
      return 'html';
    case '.css':
    case '.scss':
      return 'css';
    case '.json':
      return 'json';
    case '.md':
    case '.markdown':
      return 'markdown';
    case '.c':
    case '.h':
      return 'c';
    case '.cpp':
    case '.cc':
    case '.cxx':
    case '.hpp':
      return 'cpp';
    default:
      return 'plaintext';
  }
}

function assertValidEntryName(name: string): string {
  const trimmed = name.trim();
  if (
    !trimmed ||
    trimmed === '.' ||
    trimmed === '..' ||
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    /[<>:"|?*\x00-\x1f]/.test(trimmed)
  ) {
    throw new Error('Invalid file or folder name.');
  }
  return trimmed;
}

function resolveInsideWorkspace(targetPath: string): string {
  if (!activeWorkspaceRoot) {
    throw new Error('No workspace folder is currently open.');
  }
  const root = path.resolve(activeWorkspaceRoot);
  const resolved = path.resolve(root, targetPath);
  const relative = path.relative(root, resolved);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('Access denied: Path is outside the active workspace.');
  }
  return resolved;
}

async function readDirectoryTree(dirPath: string): Promise<FsTreeNode[]> {
  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  const sorted = entries.sort((a, b) => {
    if (a.isDirectory() && !b.isDirectory()) return -1;
    if (!a.isDirectory() && b.isDirectory()) return 1;
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  });

  const nodes: FsTreeNode[] = [];
  for (const entry of sorted) {
    if (entry.isDirectory() && IGNORED_DIRS.has(entry.name)) {
      continue;
    }
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const children = await readDirectoryTree(fullPath);
      nodes.push({
        id: fullPath,
        name: entry.name,
        path: fullPath,
        type: 'folder',
        children,
      });
    } else if (entry.isFile()) {
      nodes.push({
        id: fullPath,
        name: entry.name,
        path: fullPath,
        type: 'file',
        language: detectLanguage(entry.name),
      });
    }
  }
  return nodes;
}

function createMainWindow(): void {
  // Remove default Electron menu so Ctrl+W / Ctrl+R don't close/reload the window
  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    frame: false,
    backgroundColor: '#0D1117',
    show: false,
    title: 'DevX tool',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window:maximize-changed', true);
  });

  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window:maximize-changed', false);
  });

  mainWindow.on('closed', () => {
    cleanupAllTerminals();
    mainWindow = null;
  });

  if (VITE_DEV_SERVER_URL) {
    void mainWindow.loadURL(VITE_DEV_SERVER_URL);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

function cleanupAllTerminals(): number {
  let killedCount = 0;
  for (const [id, entry] of terminalSessions.entries()) {
    terminalSessions.delete(id);
    if (entry.exited) continue;
    entry.exited = true;
    killedCount += 1;
    try {
      entry.ptyProcess.kill();
    } catch {
      // Ignore already exited processes
    }
  }
  if (killedCount > 0) {
    lastPtyKillTimestamp = Date.now();
  }
  return killedCount;
}

function resolveTerminalCwd(requestedCwd?: string): string {
  const candidates = [
    requestedCwd,
    activeWorkspaceRoot ?? undefined,
    os.homedir(),
  ];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const resolved = path.resolve(candidate);
      if (fsSync.statSync(resolved).isDirectory()) {
        return resolved;
      }
    } catch {
      // Try next fallback
    }
  }
  return process.cwd();
}

function registerIpcHandlers(): void {
  // Window controls
  ipcMain.handle('window:minimize', () => {
    mainWindow?.minimize();
  });

  ipcMain.handle('window:toggle-maximize', () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
      return false;
    }
    mainWindow.maximize();
    return true;
  });

  ipcMain.handle('window:close', () => {
    mainWindow?.close();
  });

  ipcMain.handle('window:is-maximized', () => {
    return mainWindow?.isMaximized() ?? false;
  });

  ipcMain.handle('app:get-info', () => {
    return {
      name: 'DevX tool',
      version: app.getVersion(),
      platform: process.platform,
      electronVersion: process.versions.electron,
    };
  });

  // Workspace operations
  ipcMain.handle('workspace:open-dialog', async () => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Open Workspace Folder',
      properties: ['openDirectory'],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
      const rootPath = path.resolve(result.filePaths[0]);
      activeWorkspaceRoot = rootPath;
      const tree = await readDirectoryTree(rootPath);
      await registerOrTouchWorkspace(rootPath);
      refreshWorkspaceFileWatcher();
      void notifyAutomationEvent({
        kind: 'project-lifecycle',
        eventName: 'workspace.opened',
        detail: rootPath,
        data: { rootPath, name: path.basename(rootPath) },
      });
      return {
        rootPath,
        name: path.basename(rootPath),
        tree,
      };
    });

  ipcMain.handle('workspace:open-path', async (_event, folderPath: string) => {
    const resolved = path.resolve(folderPath);
    const stat = await fs.stat(resolved);
    if (!stat.isDirectory()) {
      throw new Error('Selected path is not a directory.');
    }
    activeWorkspaceRoot = resolved;
    const tree = await readDirectoryTree(resolved);
    await registerOrTouchWorkspace(resolved);
    refreshWorkspaceFileWatcher();
    void notifyAutomationEvent({
      kind: 'project-lifecycle',
      eventName: 'workspace.opened',
      detail: resolved,
      data: { rootPath: resolved, name: path.basename(resolved) },
    });
    return {
      rootPath: resolved,
      name: path.basename(resolved),
      tree,
    };
  });

  ipcMain.handle('workspace:get-tree', async () => {
    if (!activeWorkspaceRoot) {
      throw new Error('No workspace folder is currently open.');
    }
    return readDirectoryTree(activeWorkspaceRoot);
  });

  // File system operations (strictly scoped to activeWorkspaceRoot)
  ipcMain.handle('fs:read-file', async (_event, filePath: string) => {
    const resolved = resolveInsideWorkspace(filePath);
    const stat = await fs.stat(resolved);
    if (!stat.isFile()) {
      throw new Error('Target is not a file.');
    }
    if (stat.size > MAX_FILE_BYTES) {
      throw new Error('File exceeds the 5 MB editor limit.');
    }
    const content = await fs.readFile(resolved, 'utf8');
    return {
      content,
      mtimeMs: stat.mtimeMs,
    };
  });

  ipcMain.handle(
    'fs:write-file',
    async (
      _event,
      filePath: string,
      content: string,
      expectedMtimeMs?: number,
      force?: boolean
    ) => {
      const resolved = resolveInsideWorkspace(filePath);
      if (!force && typeof expectedMtimeMs === 'number') {
        try {
          const stat = await fs.stat(resolved);
          if (Math.abs(stat.mtimeMs - expectedMtimeMs) > 50) {
            return {
              conflict: true,
              mtimeMs: stat.mtimeMs,
            };
          }
        } catch {
          // File may not exist yet; proceed to write
        }
      }

      await fs.writeFile(resolved, content, 'utf8');
      const updatedStat = await fs.stat(resolved);
      return {
        conflict: false,
        mtimeMs: updatedStat.mtimeMs,
      };
    }
  );

  ipcMain.handle(
    'fs:save-as',
    async (_event, defaultFilePath: string, content: string) => {
      if (!mainWindow) return { canceled: true };
      const initialPath = activeWorkspaceRoot
        ? path.resolve(activeWorkspaceRoot, path.basename(defaultFilePath))
        : defaultFilePath;

      const result = await dialog.showSaveDialog(mainWindow, {
        title: 'Save File As',
        defaultPath: initialPath,
      });

      if (result.canceled || !result.filePath) {
        return { canceled: true };
      }

      const targetPath = path.resolve(result.filePath);
      await fs.writeFile(targetPath, content, 'utf8');
      const stat = await fs.stat(targetPath);

      const insideWorkspace =
        activeWorkspaceRoot !== null &&
        !path.relative(activeWorkspaceRoot, targetPath).startsWith('..') &&
        !path.isAbsolute(path.relative(activeWorkspaceRoot, targetPath));

      return {
        canceled: false,
        filePath: targetPath,
        name: path.basename(targetPath),
        language: detectLanguage(targetPath),
        mtimeMs: stat.mtimeMs,
        insideWorkspace,
      };
    }
  );

  ipcMain.handle(
    'fs:create-file',
    async (_event, parentDir: string, name: string) => {
      const safeName = assertValidEntryName(name);
      const resolvedParent = resolveInsideWorkspace(parentDir);
      const targetPath = path.join(resolvedParent, safeName);
      resolveInsideWorkspace(targetPath);

      await fs.writeFile(targetPath, '', { encoding: 'utf8', flag: 'wx' });
      const stat = await fs.stat(targetPath);
      return {
        id: targetPath,
        name: safeName,
        path: targetPath,
        type: 'file' as const,
        language: detectLanguage(safeName),
        mtimeMs: stat.mtimeMs,
      };
    }
  );

  ipcMain.handle(
    'fs:create-folder',
    async (_event, parentDir: string, name: string) => {
      const safeName = assertValidEntryName(name);
      const resolvedParent = resolveInsideWorkspace(parentDir);
      const targetPath = path.join(resolvedParent, safeName);
      resolveInsideWorkspace(targetPath);

      await fs.mkdir(targetPath, { recursive: false });
      return {
        id: targetPath,
        name: safeName,
        path: targetPath,
        type: 'folder' as const,
        children: [],
      };
    }
  );

  ipcMain.handle(
    'fs:rename',
    async (_event, oldPath: string, newName: string) => {
      const safeName = assertValidEntryName(newName);
      const resolvedOld = resolveInsideWorkspace(oldPath);
      if (resolvedOld === path.resolve(activeWorkspaceRoot!)) {
        throw new Error('Cannot rename the workspace root folder.');
      }
      const parentDir = path.dirname(resolvedOld);
      const newPath = path.join(parentDir, safeName);
      resolveInsideWorkspace(newPath);

      try {
        await fs.access(newPath);
        throw new Error(`"${safeName}" already exists.`);
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
          throw err;
        }
      }

      await fs.rename(resolvedOld, newPath);
      return {
        oldPath: resolvedOld,
        newPath,
        newName: safeName,
        language: detectLanguage(safeName),
      };
    }
  );

  ipcMain.handle('fs:delete', async (_event, targetPath: string) => {
    const resolved = resolveInsideWorkspace(targetPath);
    if (resolved === path.resolve(activeWorkspaceRoot!)) {
      throw new Error('Cannot delete the workspace root folder.');
    }
    await fs.rm(resolved, { recursive: true, force: false });
    return { deletedPath: resolved };
  });

  // Terminal PTY operations (restricted to approved local shell profiles)
  ipcMain.handle(
    'terminal:create',
    (
      _event,
      profile: TerminalProfile = 'powershell',
      requestedCwd?: string,
      cols = 80,
      rows = 24
    ) => {
      if (!Object.prototype.hasOwnProperty.call(APPROVED_SHELLS, profile)) {
        throw new Error(`Unsupported shell profile: ${String(profile)}`);
      }

      const shellConfig = APPROVED_SHELLS[profile];
      const cwd = resolveTerminalCwd(requestedCwd);
      const safeCols = Math.max(10, Math.min(500, Math.floor(cols || 80)));
      const safeRows = Math.max(4, Math.min(200, Math.floor(rows || 24)));

      terminalCounter += 1;
      const sessionId = `term-${terminalCounter}`;

      const cleanEnv: Record<string, string> = {};
      for (const [k, v] of Object.entries(process.env)) {
        if (typeof v === 'string' && k !== 'ELECTRON_RUN_AS_NODE') {
          cleanEnv[k] = v;
        }
      }

      const ptyOptions: pty.IWindowsPtyForkOptions = {
        name: 'xterm-256color',
        cols: safeCols,
        rows: safeRows,
        cwd,
        env: cleanEnv,
        useConptyDll: process.platform === 'win32',
      };

      const ptyProcess = pty.spawn(
        shellConfig.file,
        shellConfig.args,
        ptyOptions
      );

      terminalSessions.set(sessionId, {
        ptyProcess,
        profile,
        cwd,
        exited: false,
      });

      ptyProcess.onData((data) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('terminal:data', { sessionId, data });
        }
      });

      ptyProcess.onExit(({ exitCode, signal }) => {
        const entry = terminalSessions.get(sessionId);
        if (entry) {
          entry.exited = true;
        }
        terminalSessions.delete(sessionId);
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('terminal:exit', {
            sessionId,
            exitCode,
            signal,
          });
        }
      });

      return {
        id: sessionId,
        profile,
        shellName: shellConfig.label,
        cwd,
      };
    }
  );

  ipcMain.handle(
    'terminal:write',
    (_event, sessionId: string, data: string) => {
      const session = terminalSessions.get(sessionId);
      if (!session) return false;
      session.ptyProcess.write(data);
      return true;
    }
  );

  ipcMain.handle(
    'terminal:resize',
    (_event, sessionId: string, cols: number, rows: number) => {
      const session = terminalSessions.get(sessionId);
      if (!session) return false;
      const safeCols = Math.max(10, Math.min(500, Math.floor(cols)));
      const safeRows = Math.max(4, Math.min(200, Math.floor(rows)));
      session.ptyProcess.resize(safeCols, safeRows);
      return true;
    }
  );

  ipcMain.handle('terminal:kill', (_event, sessionId: string) => {
    const session = terminalSessions.get(sessionId);
    if (!session) return false;
    terminalSessions.delete(sessionId);
    if (session.exited) return true;
    session.exited = true;
    try {
      session.ptyProcess.kill();
    } catch {
      // Ignore already exited PTY
    }
    return true;
  });

  // Git CLI operations (scoped to activeWorkspaceRoot)
  const requireWorkspaceRoot = (): string => {
    if (!activeWorkspaceRoot) {
      throw new Error('No workspace folder is currently open.');
    }
    return activeWorkspaceRoot;
  };

  ipcMain.handle('git:detect', () => detectGitRepo(requireWorkspaceRoot()));
  ipcMain.handle('git:init', () => initGitRepo(requireWorkspaceRoot()));
  ipcMain.handle('git:status', () => getGitStatus(requireWorkspaceRoot()));
  ipcMain.handle('git:stage', (_e, filePath: string) =>
    stageFile(requireWorkspaceRoot(), filePath)
  );
  ipcMain.handle('git:unstage', (_e, filePath: string) =>
    unstageFile(requireWorkspaceRoot(), filePath)
  );
  ipcMain.handle('git:stage-all', () => stageAll(requireWorkspaceRoot()));
  ipcMain.handle('git:unstage-all', () => unstageAll(requireWorkspaceRoot()));
  ipcMain.handle('git:commit', async (_e, message: string) => {
    const root = requireWorkspaceRoot();
    const res = await commitChanges(root, message);
    void notifyAutomationEvent({
      kind: 'git-commit',
      eventName: 'git.commit',
      detail: message,
      data: { message, rootPath: root },
    });
    return res;
  });
  ipcMain.handle('git:branches', () => listBranches(requireWorkspaceRoot()));
  ipcMain.handle('git:create-branch', (_e, name: string) =>
    createBranch(requireWorkspaceRoot(), name)
  );
  ipcMain.handle('git:switch-branch', (_e, name: string) =>
    switchBranch(requireWorkspaceRoot(), name)
  );
  ipcMain.handle('git:delete-branch', (_e, name: string, force?: boolean) =>
    deleteBranch(requireWorkspaceRoot(), name, force)
  );
  ipcMain.handle('git:remotes', () => listRemotes(requireWorkspaceRoot()));
  ipcMain.handle('git:add-remote', (_e, name: string, url: string) =>
    addRemote(requireWorkspaceRoot(), name, url)
  );
  ipcMain.handle('git:remove-remote', (_e, name: string) =>
    removeRemote(requireWorkspaceRoot(), name)
  );
  ipcMain.handle('git:fetch', (_e, remote?: string) =>
    fetchRemote(requireWorkspaceRoot(), remote)
  );
  ipcMain.handle('git:pull', (_e, remote?: string, branch?: string) =>
    pullRemote(requireWorkspaceRoot(), remote, branch)
  );
  ipcMain.handle('git:push', (_e, remote?: string, branch?: string) =>
    pushRemote(requireWorkspaceRoot(), remote, branch)
  );
  ipcMain.handle('git:history', (_e, limit?: number) =>
    getCommitHistory(requireWorkspaceRoot(), limit)
  );
  ipcMain.handle('git:commit-details', (_e, hash: string) =>
    getCommitDetails(requireWorkspaceRoot(), hash)
  );
  ipcMain.handle('git:diff', (_e, filePath: string, staged: boolean) =>
    getFileDiff(requireWorkspaceRoot(), filePath, staged)
  );

  // Phase 5: Integration Center
  ipcMain.handle('integration:list', async () => {
    const activeWebhooks = await getActiveWebhookCount();
    return listIntegrations(activeWorkspaceRoot, activeWebhooks);
  });
  ipcMain.handle(
    'integration:update-config',
    (_e, payload: IntegrationConnectPayload) =>
      updateIntegrationConfig(payload, activeWorkspaceRoot)
  );
  ipcMain.handle(
    'integration:connect',
    async (_e, payload: IntegrationConnectPayload) => {
      const activeWebhooks = await getActiveWebhookCount();
      return connectIntegration(payload, activeWorkspaceRoot, activeWebhooks);
    }
  );
  ipcMain.handle('integration:test', async (_e, id: IntegrationProviderId) => {
    const activeWebhooks = await getActiveWebhookCount();
    return testIntegration(id, activeWorkspaceRoot, activeWebhooks);
  });
  ipcMain.handle(
    'integration:disconnect',
    (_e, id: IntegrationProviderId, clearSecret?: boolean) =>
      disconnectIntegration(id, clearSecret, activeWorkspaceRoot)
  );
  ipcMain.handle(
    'integration:open-vscode',
    (_e, targetPath?: string, line?: number) => {
      const resolved = targetPath
        ? resolveInsideWorkspace(targetPath)
        : requireWorkspaceRoot();
      return openInVsCode(resolved, line);
    }
  );
  ipcMain.handle('integration:read-vscode-settings', () =>
    readVsCodeWorkspaceSettings(activeWorkspaceRoot)
  );
  ipcMain.handle('integration:check-env', (_e, names: string[]) =>
    checkEnvironmentVariables(names)
  );
  ipcMain.handle('integration:security-status', () => getSafeStorageStatus());

  // Phase 5: Extension Marketplace
  ipcMain.handle('extension:list', () => listExtensions());
  ipcMain.handle('extension:install', (_e, id: string, version?: string) =>
    installExtension(id, version)
  );
  ipcMain.handle('extension:uninstall', (_e, id: string) =>
    uninstallExtension(id)
  );
  ipcMain.handle('extension:set-enabled', (_e, id: string, enabled: boolean) =>
    setExtensionEnabled(id, enabled)
  );
  ipcMain.handle(
    'extension:change-version',
    (_e, id: string, version: string) => changeExtensionVersion(id, version)
  );
  ipcMain.handle('extension:check-updates', () => checkForExtensionUpdates());
  ipcMain.handle('extension:update-all', () => updateAllExtensions());

  // Phase 5: Developer Workspaces, Search, Recent Files, Activity & Backups
  ipcMain.handle('workspace:list-profiles', () => listWorkspaces());
  ipcMain.handle(
    'workspace:create-profile',
    (
      _e,
      input: {
        name?: string;
        rootPath: string;
        description?: string;
        color?: string;
        tags?: string[];
      }
    ) => createWorkspaceProfile(input)
  );
  ipcMain.handle(
    'workspace:update-profile',
    (
      _e,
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
    ) => updateWorkspaceProfile(id, updates)
  );
  ipcMain.handle('workspace:remove-profile', (_e, id: string) =>
    removeWorkspaceProfile(id)
  );
  ipcMain.handle(
    'workspace:toggle-favorite-file',
    (_e, workspaceId: string, filePath: string) =>
      toggleWorkspaceFavoriteFile(workspaceId, filePath)
  );
  ipcMain.handle('workspace:recent-files', () => listRecentFiles());
  ipcMain.handle(
    'workspace:record-recent-file',
    (_e, entry: Omit<RecentFileEntry, 'openedAt'>) => recordRecentFile(entry)
  );
  ipcMain.handle('workspace:clear-recent-files', () => clearRecentFiles());
  ipcMain.handle(
    'workspace:activities',
    (
      _e,
      options?: {
        workspaceId?: string;
        category?: ActivityCategory;
        limit?: number;
      }
    ) => listActivities(options)
  );
  ipcMain.handle(
    'workspace:record-activity',
    (_e, event: Omit<ActivityEvent, 'id' | 'timestamp'>) => recordActivity(event)
  );
  ipcMain.handle('workspace:clear-activities', () => clearActivities());
  ipcMain.handle(
    'workspace:search',
    (
      _e,
      options: WorkspaceSearchOptions,
      demoFiles: Array<{ path: string; content: string }> = []
    ) => searchWorkspaceFiles(activeWorkspaceRoot, demoFiles, options)
  );
  ipcMain.handle('workspace:select-backup-dir', async () => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Backup Destination Folder',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    return path.resolve(result.filePaths[0]);
  });
  ipcMain.handle(
    'workspace:run-backup',
    (
      _e,
      workspaceId: string,
      demoFiles?: Array<{ path: string; content: string }>
    ) => runWorkspaceBackup(workspaceId, demoFiles)
  );
  ipcMain.handle('workspace:list-backups', (_e, workspaceId?: string) =>
    listBackups(workspaceId)
  );

  // Phase 5: API & Webhook Management
  ipcMain.handle('api:list-endpoints', () => listApiEndpoints());
  ipcMain.handle(
    'api:upsert-endpoint',
    (
      _e,
      endpoint: Omit<ApiEndpointRecord, 'createdAt' | 'updatedAt'> & {
        id?: string;
        createdAt?: string;
      }
    ) => upsertApiEndpoint(endpoint)
  );
  ipcMain.handle('api:delete-endpoint', (_e, id: string) =>
    deleteApiEndpoint(id)
  );
  ipcMain.handle('api:list-environments', () => listApiEnvironments());
  ipcMain.handle(
    'api:upsert-environment',
    (_e, env: ApiEnvironmentConfig) => upsertApiEnvironment(env)
  );
  ipcMain.handle('api:set-active-environment', (_e, id: string) =>
    setActiveApiEnvironment(id)
  );
  ipcMain.handle('api:execute', (_e, req: ApiExecutionRequest) =>
    executeApiRequest(req)
  );

  ipcMain.handle('webhook:list', () => listWebhooks());
  ipcMain.handle('webhook:upsert', (_e, payload: WebhookCreatePayload) =>
    upsertWebhook(payload)
  );
  ipcMain.handle('webhook:toggle', (_e, id: string, enabled: boolean) =>
    toggleWebhook(id, enabled)
  );
  ipcMain.handle('webhook:delete', (_e, id: string) => deleteWebhook(id));
  ipcMain.handle(
    'webhook:dispatch',
    (
      _e,
      event: WebhookEventType,
      dataPayload: Record<string, unknown>,
      specificWebhookId?: string
    ) => dispatchWebhookEvent(event, dataPayload, specificWebhookId)
  );
  ipcMain.handle('webhook:retry', (_e, deliveryId: string) =>
    retryWebhookDelivery(deliveryId)
  );
  ipcMain.handle('webhook:deliveries', (_e, webhookId?: string) =>
    listWebhookDeliveries(webhookId)
  );
  ipcMain.handle('webhook:clear-deliveries', () => clearWebhookDeliveries());
  ipcMain.handle('webhook:listener-status', () =>
    getLocalWebhookListenerStatus()
  );
  ipcMain.handle('webhook:listener-start', () => startLocalWebhookListener());
  ipcMain.handle('webhook:listener-stop', () => stopLocalWebhookListener());

  // Phase 6: Advanced Automation & Workflow Engine
  ipcMain.handle('automation:list-workflows', () => listWorkflows());
  ipcMain.handle(
    'automation:save-workflow',
    (
      _e,
      workflow: Partial<WorkflowDefinition> & { id?: string; name: string }
    ) => saveWorkflow(workflow)
  );
  ipcMain.handle(
    'automation:set-workflow-status',
    (_e, id: string, status: WorkflowStatus) => setWorkflowStatus(id, status)
  );
  ipcMain.handle('automation:delete-workflow', (_e, id: string) =>
    deleteWorkflow(id)
  );
  ipcMain.handle(
    'automation:validate-workflow',
    (
      _e,
      workflow: Pick<WorkflowDefinition, 'name' | 'nodes' | 'edges' | 'triggers'>
    ) => validateWorkflowGraph(workflow)
  );
  ipcMain.handle(
    'automation:run-workflow',
    (
      _e,
      id: string,
      triggerDetail?: string,
      vars?: Record<string, unknown>
    ) => enqueueWorkflowRun(id, 'manual', triggerDetail || 'Manual run', vars)
  );
  ipcMain.handle('automation:cancel-run', (_e, runId: string) =>
    cancelWorkflowRun(runId)
  );
  ipcMain.handle('automation:retry-run', (_e, runId: string) =>
    retryWorkflowRun(runId)
  );
  ipcMain.handle('automation:list-runs', (_e, workflowId?: string) =>
    listWorkflowRuns(workflowId)
  );
  ipcMain.handle('automation:clear-runs', () => clearWorkflowRuns());
  ipcMain.handle('automation:queue-status', () => getWorkflowQueueSnapshot());
  ipcMain.handle('automation:list-templates', () => listWorkflowTemplates());
  ipcMain.handle(
    'automation:create-from-template',
    (_e, templateId: string, customName?: string) =>
      createWorkflowFromTemplate(templateId, customName)
  );
  ipcMain.handle(
    'automation:save-as-template',
    (_e, workflowId: string, templateName?: string) =>
      saveWorkflowAsCustomTemplate(workflowId, templateName)
  );
  ipcMain.handle('automation:delete-custom-template', (_e, templateId: string) =>
    deleteCustomTemplate(templateId)
  );
  ipcMain.handle('automation:list-schedules', () => listSchedules());
  ipcMain.handle(
    'automation:upsert-schedule',
    (
      _e,
      input: {
        id?: string;
        workflowId: string;
        enabled: boolean;
        frequency: ScheduleFrequency;
        intervalMinutes?: number;
        timeOfDay: string;
        dayOfWeek?: number;
        dayOfMonth?: number;
        timezone: string;
      }
    ) => upsertSchedule(input)
  );
  ipcMain.handle(
    'automation:toggle-schedule',
    (_e, id: string, enabled: boolean) => toggleSchedule(id, enabled)
  );
  ipcMain.handle('automation:delete-schedule', (_e, id: string) =>
    deleteSchedule(id)
  );
  ipcMain.handle('automation:evaluate-schedules', () =>
    evaluateDueSchedules(new Date())
  );
  ipcMain.handle(
    'automation:notify-event',
    (
      _e,
      input: {
        kind: 'app-event' | 'project-lifecycle' | 'git-commit' | 'webhook';
        eventName: string;
        detail: string;
        data?: Record<string, unknown>;
      }
    ) => notifyAutomationEvent(input)
  );
}

app.whenReady().then(() => {
  registerIpcHandlers();
  createMainWindow();

  const sendToRenderer = (channel: string, payload: unknown) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(channel, payload);
    }
  };

  void initializeWorkflowEngine({
    getWorkspaceRoot: () => activeWorkspaceRoot,
    onRunUpdated: (run) => sendToRenderer('automation:run-updated', run),
    onWorkflowUpdated: (wf) =>
      sendToRenderer('automation:workflow-updated', wf),
    onNotification: (ev) => sendToRenderer('automation:notification', ev),
  }).then(() => {
    startWorkflowScheduler({
      onScheduleUpdated: (sch) =>
        sendToRenderer('automation:schedule-updated', sch),
      onNotification: (ev) => sendToRenderer('automation:notification', ev),
    });
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('before-quit', (event) => {
  if (isCompletingQuit) return;
  stopWorkflowScheduler();
  const killed = cleanupAllTerminals();
  const msSinceLastKill = Date.now() - lastPtyKillTimestamp;
  const remainingDrainMs =
    killed > 0 ? 400 : lastPtyKillTimestamp > 0 && msSinceLastKill < 400 ? 400 - msSinceLastKill : 0;

  if (remainingDrainMs > 0) {
    event.preventDefault();
    isCompletingQuit = true;
    void Promise.allSettled([
      stopLocalWebhookListener(),
      shutdownWorkflowEngine(),
    ]).finally(() => {
      setTimeout(() => {
        app.quit();
      }, remainingDrainMs);
    });
    return;
  }

  void stopLocalWebhookListener();
  void shutdownWorkflowEngine();
});

app.on('window-all-closed', () => {
  stopWorkflowScheduler();
  cleanupAllTerminals();
  void stopLocalWebhookListener();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
