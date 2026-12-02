export type NavModule =
  | 'explorer'
  | 'search'
  | 'git'
  | 'api'
  | 'extensions'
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
  | 'preferences';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type ApiRequestTab = 'params' | 'headers' | 'body' | 'auth';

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

export interface KeyValuePair {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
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
}

export interface NotificationToast {
  id: string;
  title: string;
  description?: string;
  variant?: 'info' | 'warning' | 'success';
}
