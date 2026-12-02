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

export type TerminalProfile = 'powershell' | 'cmd';

interface TerminalSessionEntry {
  ptyProcess: pty.IPty;
  profile: TerminalProfile;
  cwd: string;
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

function cleanupAllTerminals(): void {
  for (const [id, entry] of terminalSessions.entries()) {
    try {
      entry.ptyProcess.kill();
    } catch {
      // Ignore already exited processes
    }
    terminalSessions.delete(id);
  }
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

      const ptyProcess = pty.spawn(shellConfig.file, shellConfig.args, {
        name: 'xterm-256color',
        cols: safeCols,
        rows: safeRows,
        cwd,
        env: cleanEnv,
      });

      terminalSessions.set(sessionId, {
        ptyProcess,
        profile,
        cwd,
      });

      ptyProcess.onData((data) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('terminal:data', { sessionId, data });
        }
      });

      ptyProcess.onExit(({ exitCode, signal }) => {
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
    try {
      session.ptyProcess.kill();
    } finally {
      terminalSessions.delete(sessionId);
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
  ipcMain.handle('git:commit', (_e, message: string) =>
    commitChanges(requireWorkspaceRoot(), message)
  );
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
}

app.whenReady().then(() => {
  registerIpcHandlers();
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('before-quit', () => {
  cleanupAllTerminals();
});

app.on('window-all-closed', () => {
  cleanupAllTerminals();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
