import { contextBridge, ipcRenderer } from 'electron';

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
};

contextBridge.exposeInMainWorld('devforge', api);
