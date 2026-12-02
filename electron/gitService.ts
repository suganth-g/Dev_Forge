import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const LOCAL_TIMEOUT_MS = 15_000;
const REMOTE_TIMEOUT_MS = 30_000;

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

function assertValidRefName(name: string): string {
  const trimmed = name.trim();
  if (
    !trimmed ||
    trimmed.startsWith('-') ||
    /[\s~^:?*[\]\\]/.test(trimmed) ||
    trimmed.includes('..')
  ) {
    throw new Error('Invalid Git branch or remote name.');
  }
  return trimmed;
}

function assertSafeRemoteUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed || /[\r\n\0]/.test(trimmed)) {
    throw new Error('Invalid remote URL.');
  }
  return trimmed;
}

function resolveInsideRepo(repoRoot: string, targetPath: string): string {
  const root = path.resolve(repoRoot);
  const resolved = path.resolve(root, targetPath);
  const rel = path.relative(root, resolved);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error('Access denied: File path is outside the repository.');
  }
  return rel.replace(/\\/g, '/');
}

async function runGit(
  cwd: string,
  args: string[],
  timeoutMs = LOCAL_TIMEOUT_MS
): Promise<{ stdout: string; stderr: string }> {
  try {
    const res = await execFileAsync('git', args, {
      cwd,
      timeout: timeoutMs,
      windowsHide: true,
      maxBuffer: 10 * 1024 * 1024,
      env: {
        ...process.env,
        GIT_TERMINAL_PROMPT: '0',
      },
    });
    return {
      stdout: res.stdout ?? '',
      stderr: res.stderr ?? '',
    };
  } catch (err) {
    const e = err as Error & { stderr?: string; stdout?: string; killed?: boolean };
    if (e.killed) {
      throw new Error(`Git command timed out after ${timeoutMs / 1000}s.`);
    }
    const detail = (e.stderr || e.stdout || e.message || 'Git command failed').trim();
    throw new Error(detail);
  }
}

export async function detectGitRepo(workspaceRoot: string): Promise<{
  isRepo: boolean;
  rootPath: string;
  repoName: string;
}> {
  try {
    const { stdout } = await runGit(workspaceRoot, [
      'rev-parse',
      '--show-toplevel',
    ]);
    const rootPath = path.resolve(stdout.trim());
    return {
      isRepo: true,
      rootPath,
      repoName: path.basename(rootPath),
    };
  } catch {
    return {
      isRepo: false,
      rootPath: path.resolve(workspaceRoot),
      repoName: path.basename(workspaceRoot),
    };
  }
}

export async function initGitRepo(workspaceRoot: string): Promise<void> {
  await runGit(workspaceRoot, ['init']);
}

export async function getGitStatus(workspaceRoot: string): Promise<GitStatusResult> {
  const detected = await detectGitRepo(workspaceRoot);
  if (!detected.isRepo) {
    return {
      isRepo: false,
      repoName: detected.repoName,
      rootPath: detected.rootPath,
      branch: '',
      ahead: 0,
      behind: 0,
      staged: [],
      unstaged: [],
    };
  }

  const { stdout } = await runGit(detected.rootPath, [
    'status',
    '--porcelain=v1',
    '-b',
  ]);

  const lines = stdout.split(/\r?\n/).filter((l) => l.length > 0);
  let branch = 'HEAD';
  let ahead = 0;
  let behind = 0;
  const staged: GitFileStatus[] = [];
  const unstaged: GitFileStatus[] = [];

  for (const line of lines) {
    if (line.startsWith('## ')) {
      const header = line.slice(3);
      const branchPart = header.split('...')[0] ?? 'HEAD';
      branch = branchPart.replace(/^No commits yet on /, '').trim() || 'main';
      const aheadMatch = header.match(/ahead (\d+)/);
      const behindMatch = header.match(/behind (\d+)/);
      ahead = aheadMatch ? Number(aheadMatch[1]) : 0;
      behind = behindMatch ? Number(behindMatch[1]) : 0;
      continue;
    }

    const x = line[0] ?? ' ';
    const y = line[1] ?? ' ';
    let filePath = line.slice(3).trim();
    if (filePath.includes(' -> ')) {
      filePath = filePath.split(' -> ').pop()!.trim();
    }
    if (filePath.startsWith('"') && filePath.endsWith('"')) {
      filePath = filePath.slice(1, -1);
    }

    if (x === '?' && y === '?') {
      unstaged.push({
        id: `unstaged-${filePath}`,
        path: filePath,
        status: 'U',
        staged: false,
      });
      continue;
    }

    if (x !== ' ' && x !== '?') {
      const mapped: GitFileStatus['status'] =
        x === 'A' ? 'A' : x === 'D' ? 'D' : x === 'R' ? 'R' : 'M';
      staged.push({
        id: `staged-${filePath}`,
        path: filePath,
        status: mapped,
        staged: true,
      });
    }

    if (y !== ' ' && y !== '?') {
      const mapped: GitFileStatus['status'] =
        y === 'A' ? 'A' : y === 'D' ? 'D' : y === 'R' ? 'R' : 'M';
      unstaged.push({
        id: `unstaged-${filePath}`,
        path: filePath,
        status: mapped,
        staged: false,
      });
    }
  }

  return {
    isRepo: true,
    repoName: detected.repoName,
    rootPath: detected.rootPath,
    branch,
    ahead,
    behind,
    staged,
    unstaged,
  };
}

export async function stageFile(
  repoRoot: string,
  filePath: string
): Promise<void> {
  const rel = resolveInsideRepo(repoRoot, filePath);
  await runGit(repoRoot, ['add', '--', rel]);
}

export async function unstageFile(
  repoRoot: string,
  filePath: string
): Promise<void> {
  const rel = resolveInsideRepo(repoRoot, filePath);
  try {
    await runGit(repoRoot, ['reset', 'HEAD', '--', rel]);
  } catch {
    // Fallback for repositories with no initial commit yet
    await runGit(repoRoot, ['rm', '--cached', '--', rel]);
  }
}

export async function stageAll(repoRoot: string): Promise<void> {
  await runGit(repoRoot, ['add', '-A']);
}

export async function unstageAll(repoRoot: string): Promise<void> {
  try {
    await runGit(repoRoot, ['reset', 'HEAD']);
  } catch {
    await runGit(repoRoot, ['rm', '-r', '--cached', '.']);
  }
}

export async function commitChanges(
  repoRoot: string,
  message: string
): Promise<{ output: string }> {
  const trimmed = message.trim();
  if (!trimmed) {
    throw new Error('Commit message cannot be empty.');
  }
  const { stdout } = await runGit(repoRoot, ['commit', '-m', trimmed]);
  return { output: stdout.trim() };
}

export async function listBranches(repoRoot: string): Promise<GitBranchInfo[]> {
  try {
    const { stdout } = await runGit(repoRoot, [
      'branch',
      '--format=%(HEAD)|%(refname:short)|%(subject)',
    ]);
    return stdout
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0)
      .map((line) => {
        const [head, name, ...rest] = line.split('|');
        return {
          isCurrent: head.trim() === '*',
          name: name.trim(),
          lastCommit: rest.join('|').trim(),
        };
      });
  } catch {
    return [];
  }
}

export async function createBranch(
  repoRoot: string,
  branchName: string
): Promise<void> {
  const safeName = assertValidRefName(branchName);
  await runGit(repoRoot, ['checkout', '-b', safeName]);
}

export async function switchBranch(
  repoRoot: string,
  branchName: string
): Promise<void> {
  const safeName = assertValidRefName(branchName);
  await runGit(repoRoot, ['checkout', safeName]);
}

export async function deleteBranch(
  repoRoot: string,
  branchName: string,
  force = false
): Promise<void> {
  const safeName = assertValidRefName(branchName);
  await runGit(repoRoot, ['branch', force ? '-D' : '-d', safeName]);
}

export async function listRemotes(repoRoot: string): Promise<GitRemoteInfo[]> {
  const { stdout } = await runGit(repoRoot, ['remote', '-v']);
  const map = new Map<string, string>();
  for (const line of stdout.split(/\r?\n/)) {
    const match = line.match(/^(\S+)\s+(\S+)\s+\(fetch\)$/);
    if (match) {
      map.set(match[1], match[2]);
    }
  }
  return Array.from(map.entries()).map(([name, url]) => ({ name, url }));
}

export async function addRemote(
  repoRoot: string,
  name: string,
  url: string
): Promise<void> {
  const safeName = assertValidRefName(name);
  const safeUrl = assertSafeRemoteUrl(url);
  await runGit(repoRoot, ['remote', 'add', safeName, safeUrl]);
}

export async function removeRemote(
  repoRoot: string,
  name: string
): Promise<void> {
  const safeName = assertValidRefName(name);
  await runGit(repoRoot, ['remote', 'remove', safeName]);
}

export async function fetchRemote(
  repoRoot: string,
  remote = 'origin'
): Promise<string> {
  const safeRemote = assertValidRefName(remote);
  const { stdout, stderr } = await runGit(
    repoRoot,
    ['fetch', safeRemote],
    REMOTE_TIMEOUT_MS
  );
  return (stdout || stderr || 'Fetch completed').trim();
}

export async function pullRemote(
  repoRoot: string,
  remote = 'origin',
  branch?: string
): Promise<string> {
  const safeRemote = assertValidRefName(remote);
  const args = ['pull', safeRemote];
  if (branch) {
    args.push(assertValidRefName(branch));
  }
  const { stdout, stderr } = await runGit(repoRoot, args, REMOTE_TIMEOUT_MS);
  return (stdout || stderr || 'Pull completed').trim();
}

export async function pushRemote(
  repoRoot: string,
  remote = 'origin',
  branch?: string
): Promise<string> {
  const safeRemote = assertValidRefName(remote);
  const args = ['push', '-u', safeRemote];
  if (branch) {
    args.push(assertValidRefName(branch));
  }
  const { stdout, stderr } = await runGit(repoRoot, args, REMOTE_TIMEOUT_MS);
  return (stdout || stderr || 'Push completed').trim();
}

export async function getCommitHistory(
  repoRoot: string,
  limit = 40
): Promise<GitCommitNode[]> {
  try {
    const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
    const { stdout } = await runGit(repoRoot, [
      'log',
      `-n`,
      String(safeLimit),
      '--all',
      '--topo-order',
      '--date=short',
      '--pretty=format:%H%x1f%h%x1f%P%x1f%an%x1f%ae%x1f%ad%x1f%D%x1f%s',
    ]);

    return stdout
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0)
      .map((line) => {
        const [hash, shortHash, parentsRaw, author, email, date, refsRaw, message] =
          line.split('\x1f');
        return {
          hash: hash ?? '',
          shortHash: shortHash ?? '',
          parents: parentsRaw ? parentsRaw.trim().split(' ').filter(Boolean) : [],
          author: author ?? '',
          email: email ?? '',
          date: date ?? '',
          refs: refsRaw
            ? refsRaw
                .split(',')
                .map((r) => r.trim())
                .filter(Boolean)
            : [],
          message: message ?? '',
        };
      });
  } catch {
    return [];
  }
}

export async function getCommitDetails(
  repoRoot: string,
  hash: string
): Promise<GitCommitDetail> {
  if (!/^[a-fA-F0-9]{4,40}$/.test(hash.trim())) {
    throw new Error('Invalid commit hash.');
  }
  const { stdout } = await runGit(repoRoot, [
    'show',
    '--name-status',
    '--date=iso-strict',
    '--pretty=format:%H%x1f%an%x1f%ad%x1f%s',
    hash.trim(),
  ]);
  const [metaLine, ...fileLines] = stdout.split(/\r?\n/);
  const [fullHash, author, date, message] = (metaLine ?? '').split('\x1f');
  return {
    hash: fullHash ?? hash,
    author: author ?? '',
    date: date ?? '',
    message: message ?? '',
    files: fileLines.map((l) => l.trim()).filter(Boolean),
  };
}

export async function getFileDiff(
  repoRoot: string,
  filePath: string,
  staged: boolean
): Promise<GitDiffPayload> {
  const rel = resolveInsideRepo(repoRoot, filePath);

  const readGitObject = async (spec: string): Promise<string> => {
    try {
      const { stdout } = await runGit(repoRoot, ['show', spec]);
      return stdout;
    } catch {
      return '';
    }
  };

  if (staged) {
    const original = await readGitObject(`HEAD:${rel}`);
    const modified = await readGitObject(`:${rel}`);
    return { filePath: rel, staged: true, original, modified };
  }

  // Unstaged: compare index (or HEAD if not in index) vs working tree
  let original = await readGitObject(`:${rel}`);
  if (!original) {
    original = await readGitObject(`HEAD:${rel}`);
  }

  let modified = '';
  try {
    const fullPath = path.resolve(repoRoot, rel);
    modified = await fs.readFile(fullPath, 'utf8');
  } catch {
    modified = '';
  }

  return { filePath: rel, staged: false, original, modified };
}
