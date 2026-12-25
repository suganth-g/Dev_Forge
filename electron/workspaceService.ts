import { app } from 'electron';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import {
  ActivityCategory,
  ActivityEvent,
  RecentFileEntry,
  WorkspaceBackupConfig,
  WorkspaceBackupRecord,
  WorkspaceProfile,
  WorkspaceProjectSettings,
  WorkspaceSearchMatch,
  WorkspaceSearchOptions,
} from './phase5Types';
import { readJsonFile, withJsonFileLock, writeJsonFile } from './storageService';

const WORKSPACES_FILE = 'workspaces.json';

interface StoredWorkspaceData {
  workspaces: WorkspaceProfile[];
  recentFiles: RecentFileEntry[];
  activities: ActivityEvent[];
  backups: WorkspaceBackupRecord[];
}

const DEFAULT_SETTINGS: WorkspaceProjectSettings = {
  editorFontSize: 13,
  editorTabSize: 2,
  editorWordWrap: 'off',
  editorMinimap: true,
  defaultTerminalProfile: 'powershell',
  autoSave: false,
  autoSaveDelayMs: 1500,
  formatOnSave: false,
  excludePatterns: ['node_modules', '.git', 'dist', 'dist-electron', 'release'],
};

function defaultBackupConfig(slug: string): WorkspaceBackupConfig {
  return {
    enabled: false,
    destinationPath: path.join(
      app.getPath('userData'),
      'devforge-backups',
      slug
    ),
    intervalMinutes: 60,
    includeGit: false,
    maxSnapshots: 5,
    lastBackupAt: null,
    lastBackupStatus: 'idle',
    lastBackupMessage: null,
  };
}

function slugifyName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'workspace'
  );
}

function defaultDemoWorkspace(): WorkspaceProfile {
  const now = new Date().toISOString();
  return {
    id: 'ws-demo',
    name: 'devforge-cloud-api',
    rootPath: null,
    isDemo: true,
    description: 'Built-in TypeScript API sample workspace',
    color: '#38BDF8',
    tags: ['typescript', 'demo', 'api'],
    isFavorite: true,
    favoriteFiles: ['src/api/router.ts'],
    lastOpenedAt: now,
    createdAt: now,
    gitBranch: 'feat/workspace-sync',
    settings: { ...DEFAULT_SETTINGS },
    backupConfig: defaultBackupConfig('devforge-cloud-api'),
  };
}

async function loadData(): Promise<StoredWorkspaceData> {
  const demo = defaultDemoWorkspace();
  const data = await readJsonFile<StoredWorkspaceData>(WORKSPACES_FILE, {
    workspaces: [demo],
    recentFiles: [],
    activities: [],
    backups: [],
  });
  if (!data.workspaces.some((w) => w.id === 'ws-demo')) {
    data.workspaces.unshift(demo);
  }
  return {
    workspaces: data.workspaces.map((w) => ({
      ...w,
      settings: { ...DEFAULT_SETTINGS, ...w.settings },
      backupConfig: {
        ...defaultBackupConfig(slugifyName(w.name)),
        ...w.backupConfig,
      },
      favoriteFiles: w.favoriteFiles ?? [],
      tags: w.tags ?? [],
    })),
    recentFiles: data.recentFiles ?? [],
    activities: data.activities ?? [],
    backups: data.backups ?? [],
  };
}

async function saveData(data: StoredWorkspaceData): Promise<void> {
  await writeJsonFile(WORKSPACES_FILE, data);
}

export async function listWorkspaces(): Promise<WorkspaceProfile[]> {
  const data = await loadData();
  return [...data.workspaces].sort((a, b) => {
    if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
    return b.lastOpenedAt.localeCompare(a.lastOpenedAt);
  });
}

async function registerOrTouchWorkspaceUnlocked(
  data: StoredWorkspaceData,
  rootPath: string,
  gitBranch?: string
): Promise<WorkspaceProfile> {
  const resolved = path.resolve(rootPath);
  const now = new Date().toISOString();
  const existingIdx = data.workspaces.findIndex(
    (w) =>
      w.rootPath &&
      w.rootPath.toLowerCase() === resolved.toLowerCase()
  );

  if (existingIdx >= 0) {
    data.workspaces[existingIdx] = {
      ...data.workspaces[existingIdx],
      lastOpenedAt: now,
      gitBranch: gitBranch ?? data.workspaces[existingIdx].gitBranch,
    };
    await saveData(data);
    return data.workspaces[existingIdx];
  }

  const name = path.basename(resolved) || resolved;
  const slug = slugifyName(name);
  const palette = ['#38BDF8', '#8B5CF6', '#3FB950', '#D29922', '#F85149'];
  const color = palette[data.workspaces.length % palette.length];

  const created: WorkspaceProfile = {
    id: `ws-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    rootPath: resolved,
    isDemo: false,
    description: `Local project at ${resolved}`,
    color,
    tags: ['local'],
    isFavorite: false,
    favoriteFiles: [],
    lastOpenedAt: now,
    createdAt: now,
    gitBranch,
    settings: { ...DEFAULT_SETTINGS },
    backupConfig: defaultBackupConfig(slug),
  };
  data.workspaces.unshift(created);
  await saveData(data);
  return created;
}

export async function registerOrTouchWorkspace(
  rootPath: string,
  gitBranch?: string
): Promise<WorkspaceProfile> {
  return withJsonFileLock(WORKSPACES_FILE, async () => {
    const data = await loadData();
    return registerOrTouchWorkspaceUnlocked(data, rootPath, gitBranch);
  });
}

function updateWorkspaceProfileInData(
  data: StoredWorkspaceData,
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
): WorkspaceProfile {
  const idx = data.workspaces.findIndex((w) => w.id === id);
  if (idx === -1) {
    throw new Error(`Workspace "${id}" not found.`);
  }
  const current = data.workspaces[idx];
  const updated: WorkspaceProfile = {
    ...current,
    name: updates.name !== undefined ? updates.name : current.name,
    description:
      updates.description !== undefined
        ? updates.description
        : current.description,
    color: updates.color !== undefined ? updates.color : current.color,
    tags: updates.tags !== undefined ? updates.tags : current.tags,
    isFavorite:
      updates.isFavorite !== undefined
        ? updates.isFavorite
        : current.isFavorite,
    favoriteFiles:
      updates.favoriteFiles !== undefined
        ? updates.favoriteFiles
        : current.favoriteFiles,
    gitBranch:
      updates.gitBranch !== undefined ? updates.gitBranch : current.gitBranch,
    settings: updates.settings
      ? { ...current.settings, ...updates.settings }
      : current.settings,
    backupConfig: updates.backupConfig
      ? { ...current.backupConfig, ...updates.backupConfig }
      : current.backupConfig,
  };
  data.workspaces[idx] = updated;
  return updated;
}

export async function createWorkspaceProfile(input: {
  name?: string;
  rootPath: string;
  description?: string;
  color?: string;
  tags?: string[];
}): Promise<WorkspaceProfile> {
  const resolved = path.resolve(input.rootPath);
  const stat = await fs.stat(resolved);
  if (!stat.isDirectory()) {
    throw new Error('Workspace path must be an existing directory.');
  }
  return withJsonFileLock(WORKSPACES_FILE, async () => {
    const data = await loadData();
    const profile = await registerOrTouchWorkspaceUnlocked(data, resolved);
    const updated = updateWorkspaceProfileInData(data, profile.id, {
      name: input.name?.trim() || profile.name,
      description: input.description?.trim() || profile.description,
      color: input.color || profile.color,
      tags: input.tags ?? profile.tags,
    });
    await saveData(data);
    return updated;
  });
}

export async function updateWorkspaceProfile(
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
): Promise<WorkspaceProfile> {
  return withJsonFileLock(WORKSPACES_FILE, async () => {
    const data = await loadData();
    const updated = updateWorkspaceProfileInData(data, id, updates);
    await saveData(data);
    return updated;
  });
}

export async function removeWorkspaceProfile(id: string): Promise<void> {
  if (id === 'ws-demo') {
    throw new Error('Cannot remove the built-in demo workspace.');
  }
  await withJsonFileLock(WORKSPACES_FILE, async () => {
    const data = await loadData();
    data.workspaces = data.workspaces.filter((w) => w.id !== id);
    await saveData(data);
  });
}

export async function toggleWorkspaceFavoriteFile(
  workspaceId: string,
  filePath: string
): Promise<WorkspaceProfile> {
  return withJsonFileLock(WORKSPACES_FILE, async () => {
    const data = await loadData();
    const idx = data.workspaces.findIndex((w) => w.id === workspaceId);
    if (idx === -1) {
      throw new Error(`Workspace "${workspaceId}" not found.`);
    }
    const current = data.workspaces[idx];
    const exists = current.favoriteFiles.includes(filePath);
    current.favoriteFiles = exists
      ? current.favoriteFiles.filter((p) => p !== filePath)
      : [filePath, ...current.favoriteFiles].slice(0, 30);
    data.workspaces[idx] = current;
    await saveData(data);
    return current;
  });
}

export async function recordRecentFile(
  entry: Omit<RecentFileEntry, 'openedAt'>
): Promise<RecentFileEntry[]> {
  return withJsonFileLock(WORKSPACES_FILE, async () => {
    const data = await loadData();
    const now = new Date().toISOString();
    const filtered = data.recentFiles.filter(
      (f) => !(f.path === entry.path && f.workspaceId === entry.workspaceId)
    );
    data.recentFiles = [{ ...entry, openedAt: now }, ...filtered].slice(0, 30);
    await saveData(data);
    return data.recentFiles;
  });
}

export async function listRecentFiles(): Promise<RecentFileEntry[]> {
  const data = await loadData();
  return data.recentFiles;
}

export async function clearRecentFiles(): Promise<void> {
  await withJsonFileLock(WORKSPACES_FILE, async () => {
    const data = await loadData();
    data.recentFiles = [];
    await saveData(data);
  });
}

export async function recordActivity(
  event: Omit<ActivityEvent, 'id' | 'timestamp'>
): Promise<ActivityEvent> {
  return withJsonFileLock(WORKSPACES_FILE, async () => {
    const data = await loadData();
    const item: ActivityEvent = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      ...event,
    };
    data.activities = [item, ...data.activities].slice(0, 300);
    await saveData(data);
    return item;
  });
}

export async function listActivities(options?: {
  workspaceId?: string;
  category?: ActivityCategory;
  limit?: number;
}): Promise<ActivityEvent[]> {
  const data = await loadData();
  let items = data.activities;
  if (options?.workspaceId) {
    items = items.filter((a) => a.workspaceId === options.workspaceId);
  }
  if (options?.category) {
    items = items.filter((a) => a.category === options.category);
  }
  return items.slice(0, options?.limit ?? 150);
}

export async function clearActivities(): Promise<void> {
  await withJsonFileLock(WORKSPACES_FILE, async () => {
    const data = await loadData();
    data.activities = [];
    await saveData(data);
  });
}

const BINARY_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.ico',
  '.bmp',
  '.exe',
  '.dll',
  '.node',
  '.pdb',
  '.zip',
  '.tar',
  '.gz',
  '.7z',
  '.pdf',
  '.woff',
  '.woff2',
  '.ttf',
  '.eot',
  '.mp3',
  '.mp4',
  '.lockb',
]);

const DEFAULT_IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'dist-electron',
  'release',
  '.next',
  '.turbo',
  '__pycache__',
]);

function compileSearchMatcher(options: WorkspaceSearchOptions): (line: string) => number {
  const raw = options.query;
  if (!raw) return () => -1;

  if (options.isRegex) {
    const flags = options.caseSensitive ? '' : 'i';
    let re: RegExp;
    try {
      re = new RegExp(raw, flags);
    } catch (err) {
      throw new Error(
        `Invalid regular expression: ${err instanceof Error ? err.message : 'syntax error'}`
      );
    }
    return (line: string) => {
      const m = re.exec(line);
      return m ? m.index : -1;
    };
  }

  if (options.wholeWord) {
    const escaped = raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(
      `\\b${escaped}\\b`,
      options.caseSensitive ? '' : 'i'
    );
    return (line: string) => {
      const m = re.exec(line);
      return m ? m.index : -1;
    };
  }

  const needle = options.caseSensitive ? raw : raw.toLowerCase();
  return (line: string) => {
    const hay = options.caseSensitive ? line : line.toLowerCase();
    return hay.indexOf(needle);
  };
}

function matchesFilterPattern(relativePath: string, pattern?: string): boolean {
  if (!pattern || !pattern.trim()) return true;
  const parts = pattern
    .split(',')
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  if (parts.length === 0) return true;
  const lower = relativePath.toLowerCase().replace(/\\/g, '/');
  return parts.some((p) => {
    const clean = p.replace(/^\*\*\/?/, '').replace(/^\*/, '');
    return lower.includes(clean);
  });
}

export async function searchWorkspaceFiles(
  rootPath: string | null,
  demoFiles: Array<{ path: string; content: string }>,
  options: WorkspaceSearchOptions
): Promise<WorkspaceSearchMatch[]> {
  const query = options.query.trim();
  if (!query) return [];

  const maxResults = Math.max(10, Math.min(500, options.maxResults ?? 200));
  const findCol = compileSearchMatcher(options);
  const matches: WorkspaceSearchMatch[] = [];

  const scanLines = (filePath: string, relativePath: string, content: string) => {
    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const col = findCol(lines[i]);
      if (col >= 0) {
        matches.push({
          filePath,
          relativePath,
          line: i + 1,
          column: col + 1,
          lineText: lines[i].trim().slice(0, 220),
        });
        if (matches.length >= maxResults) return true;
      }
    }
    return false;
  };

  if (!rootPath) {
    for (const file of demoFiles) {
      if (
        options.includePattern &&
        !matchesFilterPattern(file.path, options.includePattern)
      ) {
        continue;
      }
      if (
        options.excludePattern &&
        matchesFilterPattern(file.path, options.excludePattern)
      ) {
        continue;
      }
      const stop = scanLines(file.path, file.path, file.content);
      if (stop) break;
    }
    return matches;
  }

  const resolvedRoot = path.resolve(rootPath);
  const walk = async (dir: string): Promise<boolean> => {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return false;
    }
    for (const entry of entries) {
      if (matches.length >= maxResults) return true;
      if (entry.isDirectory()) {
        if (DEFAULT_IGNORED_DIRS.has(entry.name)) continue;
        const stop = await walk(path.join(dir, entry.name));
        if (stop) return true;
        continue;
      }
      if (!entry.isFile()) continue;

      const ext = path.extname(entry.name).toLowerCase();
      if (BINARY_EXTENSIONS.has(ext)) continue;

      const fullPath = path.join(dir, entry.name);
      const relPath = path.relative(resolvedRoot, fullPath).replace(/\\/g, '/');

      if (
        options.includePattern &&
        !matchesFilterPattern(relPath, options.includePattern)
      ) {
        continue;
      }
      if (
        options.excludePattern &&
        matchesFilterPattern(relPath, options.excludePattern)
      ) {
        continue;
      }

      try {
        const stat = await fs.stat(fullPath);
        if (stat.size > 1024 * 1024) continue;
        const content = await fs.readFile(fullPath, 'utf8');
        if (content.includes('\u0000')) continue;
        const stop = scanLines(fullPath, relPath, content);
        if (stop) return true;
      } catch {
        // Skip unreadable files
      }
    }
    return false;
  };

  await walk(resolvedRoot);
  return matches;
}

async function copyWorkspaceSnapshot(
  sourceDir: string,
  targetDir: string,
  includeGit: boolean,
  excludePatterns: string[]
): Promise<{ fileCount: number; totalBytes: number }> {
  const excluded = new Set([
    'node_modules',
    'dist',
    'dist-electron',
    'release',
    '.next',
    '.turbo',
    '__pycache__',
    ...excludePatterns.map((p) => p.trim()).filter(Boolean),
  ]);
  if (!includeGit) {
    excluded.add('.git');
  }

  let fileCount = 0;
  let totalBytes = 0;

  const copyDir = async (src: string, dst: string) => {
    await fs.mkdir(dst, { recursive: true });
    const entries = await fs.readdir(src, { withFileTypes: true });
    for (const entry of entries) {
      if (excluded.has(entry.name)) continue;
      const srcPath = path.join(src, entry.name);
      const dstPath = path.join(dst, entry.name);
      if (entry.isDirectory()) {
        await copyDir(srcPath, dstPath);
      } else if (entry.isFile()) {
        const stat = await fs.stat(srcPath);
        await fs.copyFile(srcPath, dstPath);
        fileCount += 1;
        totalBytes += stat.size;
      }
    }
  };

  await copyDir(sourceDir, targetDir);
  return { fileCount, totalBytes };
}

export async function runWorkspaceBackup(
  workspaceId: string,
  demoFiles?: Array<{ path: string; content: string }>
): Promise<WorkspaceBackupRecord> {
  const data = await loadData();
  const idx = data.workspaces.findIndex((w) => w.id === workspaceId);
  if (idx === -1) {
    throw new Error(`Workspace "${workspaceId}" not found.`);
  }

  const ws = data.workspaces[idx];
  const slug = slugifyName(ws.name);
  const destRoot = path.resolve(
    ws.backupConfig.destinationPath.trim() ||
      path.join(app.getPath('userData'), 'devforge-backups', slug)
  );

  if (ws.rootPath) {
    const resolvedSource = path.resolve(ws.rootPath);
    const rel = path.relative(resolvedSource, destRoot);
    if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) {
      throw new Error(
        'Backup destination cannot be inside the workspace directory being backed up.'
      );
    }
  }

  const stamp = new Date()
    .toISOString()
    .replace(/[:.]/g, '-')
    .replace('T', '_')
    .slice(0, 19);
  const snapshotDir = path.join(destRoot, `snapshot-${stamp}`);
  const now = new Date().toISOString();

  try {
    let fileCount = 0;
    let totalBytes = 0;

    if (ws.rootPath && fsSync.existsSync(ws.rootPath)) {
      const copied = await copyWorkspaceSnapshot(
        ws.rootPath,
        snapshotDir,
        ws.backupConfig.includeGit,
        ws.settings.excludePatterns
      );
      fileCount = copied.fileCount;
      totalBytes = copied.totalBytes;
    } else if (demoFiles && demoFiles.length > 0) {
      await fs.mkdir(snapshotDir, { recursive: true });
      for (const file of demoFiles) {
        const safeRel = file.path.replace(/^[/\\]+/, '');
        const dst = path.join(snapshotDir, safeRel);
        await fs.mkdir(path.dirname(dst), { recursive: true });
        await fs.writeFile(dst, file.content, 'utf8');
        fileCount += 1;
        totalBytes += Buffer.byteLength(file.content, 'utf8');
      }
    } else {
      throw new Error('Workspace folder does not exist on disk.');
    }

    await fs.writeFile(
      path.join(snapshotDir, 'devforge-backup-manifest.json'),
      JSON.stringify(
        {
          workspaceId: ws.id,
          workspaceName: ws.name,
          rootPath: ws.rootPath,
          createdAt: now,
          fileCount,
          totalBytes,
          includeGit: ws.backupConfig.includeGit,
        },
        null,
        2
      ),
      'utf8'
    );

    // Prune older snapshots beyond maxSnapshots
    const maxKeep = Math.max(1, Math.min(50, ws.backupConfig.maxSnapshots || 5));
    try {
      const entries = await fs.readdir(destRoot, { withFileTypes: true });
      const snapshotDirs = entries
        .filter((e) => e.isDirectory() && e.name.startsWith('snapshot-'))
        .map((e) => e.name)
        .sort()
        .reverse();
      for (const oldDir of snapshotDirs.slice(maxKeep)) {
        await fs.rm(path.join(destRoot, oldDir), {
          recursive: true,
          force: true,
        });
      }
    } catch {
      // Ignore pruning errors
    }

    const record: WorkspaceBackupRecord = {
      id: `bkp-${Date.now()}`,
      workspaceId: ws.id,
      workspaceName: ws.name,
      createdAt: now,
      backupPath: snapshotDir,
      fileCount,
      totalBytes,
      status: 'success',
    };

    await withJsonFileLock(WORKSPACES_FILE, async () => {
      const latest = await loadData();
      const targetIdx = latest.workspaces.findIndex((w) => w.id === workspaceId);
      if (targetIdx >= 0) {
        latest.workspaces[targetIdx].backupConfig = {
          ...latest.workspaces[targetIdx].backupConfig,
          destinationPath: destRoot,
          lastBackupAt: now,
          lastBackupStatus: 'success',
          lastBackupMessage: `Backed up ${fileCount} files (${Math.round(totalBytes / 1024)} KB)`,
        };
      }
      latest.backups = [record, ...latest.backups].slice(0, 100);
      await saveData(latest);
    });
    return record;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Backup failed';
    const record: WorkspaceBackupRecord = {
      id: `bkp-${Date.now()}`,
      workspaceId: ws.id,
      workspaceName: ws.name,
      createdAt: now,
      backupPath: snapshotDir,
      fileCount: 0,
      totalBytes: 0,
      status: 'error',
      error: message,
    };
    await withJsonFileLock(WORKSPACES_FILE, async () => {
      const latest = await loadData();
      const targetIdx = latest.workspaces.findIndex((w) => w.id === workspaceId);
      if (targetIdx >= 0) {
        latest.workspaces[targetIdx].backupConfig = {
          ...latest.workspaces[targetIdx].backupConfig,
          lastBackupAt: now,
          lastBackupStatus: 'error',
          lastBackupMessage: message,
        };
      }
      latest.backups = [record, ...latest.backups].slice(0, 100);
      await saveData(latest);
    });
    throw err;
  }
}

export async function listBackups(
  workspaceId?: string
): Promise<WorkspaceBackupRecord[]> {
  const data = await loadData();
  if (!workspaceId) return data.backups;
  return data.backups.filter((b) => b.workspaceId === workspaceId);
}
