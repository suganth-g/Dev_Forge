import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  IntegrationConnectPayload,
  IntegrationProviderId,
  IntegrationRecord,
  IntegrationRepoSummary,
  VsCodeIntegrationInfo,
} from './phase5Types';
import {
  deleteStoredSecret,
  getSecretInfo,
  readJsonFile,
  resolveAuthCredential,
  resolveEnvSecret,
  setStoredSecret,
  writeJsonFile,
} from './storageService';

const execFileAsync = promisify(execFile);

const INTEGRATIONS_FILE = 'integrations.json';

interface StoredIntegrationState {
  integrations: IntegrationRecord[];
}

function defaultIntegrations(): IntegrationRecord[] {
  return [
    {
      id: 'github',
      name: 'GitHub',
      subtitle: 'Repositories, pull requests & user profile sync',
      category: 'vcs',
      status: 'disconnected',
      config: {
        baseUrl: 'https://api.github.com',
        username: '',
        organization: '',
        authMode: 'env',
        envVarName: 'GITHUB_TOKEN',
        syncGitRemotes: true,
        timeoutMs: 10000,
      },
      hasSecret: false,
      secretMask: null,
      envVarSet: false,
      lastCheckedAt: null,
      lastConnectedAt: null,
      lastError: null,
    },
    {
      id: 'gitlab',
      name: 'GitLab',
      subtitle: 'Projects, merge requests & self-hosted instances',
      category: 'vcs',
      status: 'disconnected',
      config: {
        baseUrl: 'https://gitlab.com/api/v4',
        username: '',
        organization: '',
        authMode: 'env',
        envVarName: 'GITLAB_TOKEN',
        syncGitRemotes: true,
        timeoutMs: 10000,
      },
      hasSecret: false,
      secretMask: null,
      envVarSet: false,
      lastCheckedAt: null,
      lastConnectedAt: null,
      lastError: null,
    },
    {
      id: 'bitbucket',
      name: 'Bitbucket',
      subtitle: 'Cloud workspaces, repositories & app password auth',
      category: 'vcs',
      status: 'disconnected',
      config: {
        baseUrl: 'https://api.bitbucket.org/2.0',
        username: '',
        organization: '',
        authMode: 'env',
        envVarName: 'BITBUCKET_TOKEN',
        syncGitRemotes: true,
        timeoutMs: 10000,
      },
      hasSecret: false,
      secretMask: null,
      envVarSet: false,
      lastCheckedAt: null,
      lastConnectedAt: null,
      lastError: null,
    },
    {
      id: 'vscode',
      name: 'Visual Studio Code',
      subtitle: 'Launch files, detect extensions & sync workspace settings',
      category: 'ide',
      status: 'disconnected',
      config: {
        authMode: 'local',
        vscodeAutoSyncSettings: false,
      },
      hasSecret: false,
      secretMask: null,
      envVarSet: false,
      lastCheckedAt: null,
      lastConnectedAt: null,
      lastError: null,
    },
    {
      id: 'external-api',
      name: 'External API Connector',
      subtitle: 'Connect custom REST services with health checks & token auth',
      category: 'api',
      status: 'disconnected',
      config: {
        serviceName: 'Custom Backend API',
        baseUrl: '',
        healthEndpoint: '/health',
        authHeaderName: 'Authorization',
        authScheme: 'Bearer',
        authMode: 'env',
        envVarName: 'DEVFORGE_API_KEY',
        timeoutMs: 8000,
      },
      hasSecret: false,
      secretMask: null,
      envVarSet: false,
      lastCheckedAt: null,
      lastConnectedAt: null,
      lastError: null,
    },
    {
      id: 'webhooks',
      name: 'Webhooks Engine',
      subtitle: 'Event-driven HTTP delivery pipeline with HMAC signing',
      category: 'automation',
      status: 'disconnected',
      config: {
        authMode: 'local',
      },
      hasSecret: false,
      secretMask: null,
      envVarSet: false,
      lastCheckedAt: null,
      lastConnectedAt: null,
      lastError: null,
    },
  ];
}

function secretKeyForProvider(id: IntegrationProviderId): string {
  return `integration:${id}`;
}

function assertSafeHttpUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid URL format. Expected https:// or http:// URL.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are supported.');
  }
  return trimmed;
}

async function hydrateRecord(
  record: IntegrationRecord,
  activeWorkspaceRoot: string | null
): Promise<IntegrationRecord> {
  const secretInfo = await getSecretInfo(secretKeyForProvider(record.id));
  const envVarSet = resolveEnvSecret(record.config.envVarName).isSet;

  const hydrated: IntegrationRecord = {
    ...record,
    hasSecret: secretInfo.hasSecret,
    secretMask: secretInfo.mask,
    envVarSet,
  };

  if (record.id === 'vscode' && activeWorkspaceRoot) {
    const vscodeDirExists = fsSync.existsSync(
      path.join(activeWorkspaceRoot, '.vscode')
    );
    if (hydrated.vscodeInfo) {
      hydrated.vscodeInfo = {
        ...hydrated.vscodeInfo,
        workspaceConfigExists: vscodeDirExists,
      };
    }
  }

  return hydrated;
}

async function loadState(): Promise<StoredIntegrationState> {
  const defaults = defaultIntegrations();
  const stored = await readJsonFile<StoredIntegrationState>(INTEGRATIONS_FILE, {
    integrations: defaults,
  });
  const byId = new Map(stored.integrations.map((i) => [i.id, i]));
  const merged = defaults.map((def) => {
    const existing = byId.get(def.id);
    if (!existing) return def;
    return {
      ...def,
      ...existing,
      config: { ...def.config, ...existing.config },
    };
  });
  return { integrations: merged };
}

async function saveState(state: StoredIntegrationState): Promise<void> {
  await writeJsonFile(INTEGRATIONS_FILE, state);
}

async function findVsCodeExecutable(): Promise<string | null> {
  const candidates: string[] = [];

  if (process.platform === 'win32') {
    const localAppData = process.env['LOCALAPPDATA'] || '';
    const programFiles = process.env['ProgramFiles'] || 'C:\\Program Files';
    const programFilesX86 =
      process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';

    if (localAppData) {
      candidates.push(
        path.join(localAppData, 'Programs', 'Microsoft VS Code', 'bin', 'code.cmd'),
        path.join(
          localAppData,
          'Programs',
          'Microsoft VS Code Insiders',
          'bin',
          'code-insiders.cmd'
        )
      );
    }
    candidates.push(
      path.join(programFiles, 'Microsoft VS Code', 'bin', 'code.cmd'),
      path.join(programFilesX86, 'Microsoft VS Code', 'bin', 'code.cmd')
    );

    try {
      const { stdout } = await execFileAsync('where.exe', ['code'], {
        timeout: 4000,
        windowsHide: true,
      });
      const first = stdout
        .split(/\r?\n/)
        .map((s) => s.trim())
        .find(Boolean);
      if (first) candidates.unshift(first);
    } catch {
      // Fallback to standard install paths
    }
  } else {
    try {
      const { stdout } = await execFileAsync('which', ['code'], { timeout: 4000 });
      const first = stdout.trim();
      if (first) candidates.unshift(first);
    } catch {
      // Ignore
    }
  }

  for (const candidate of candidates) {
    if (candidate && fsSync.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

async function runVsCodeCommand(
  executable: string,
  args: string[],
  timeout = 8000
): Promise<string> {
  const isCmd = executable.toLowerCase().endsWith('.cmd');
  if (process.platform === 'win32' && isCmd) {
    const { stdout } = await execFileAsync(
      'cmd.exe',
      ['/d', '/c', executable, ...args],
      { timeout, windowsHide: true }
    );
    return stdout;
  }
  const { stdout } = await execFileAsync(executable, args, {
    timeout,
    windowsHide: true,
  });
  return stdout;
}

export async function detectVsCode(
  activeWorkspaceRoot: string | null
): Promise<VsCodeIntegrationInfo> {
  const executablePath = await findVsCodeExecutable();
  const workspaceConfigExists = activeWorkspaceRoot
    ? fsSync.existsSync(path.join(activeWorkspaceRoot, '.vscode'))
    : false;

  if (!executablePath) {
    return {
      installed: false,
      executablePath: null,
      version: null,
      extensionsCount: 0,
      extensions: [],
      workspaceConfigExists,
    };
  }

  let version: string | null = null;
  let extensions: string[] = [];

  try {
    const verOut = await runVsCodeCommand(executablePath, ['--version'], 6000);
    version = verOut.split(/\r?\n/)[0]?.trim() || null;
  } catch {
    // Ignore version failure
  }

  try {
    const extOut = await runVsCodeCommand(
      executablePath,
      ['--list-extensions'],
      8000
    );
    extensions = extOut
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  } catch {
    // Ignore list extensions failure
  }

  return {
    installed: true,
    executablePath,
    version,
    extensionsCount: extensions.length,
    extensions: extensions.slice(0, 40),
    workspaceConfigExists,
  };
}

async function verifyGitHub(record: IntegrationRecord): Promise<{
  accountSummary: IntegrationRecord['accountSummary'];
}> {
  const baseUrl = assertSafeHttpUrl(
    record.config.baseUrl || 'https://api.github.com'
  );
  const token = await resolveAuthCredential({
    authMode: record.config.authMode,
    envVarName: record.config.envVarName,
    secretKey: secretKeyForProvider('github'),
  });

  if (!token) {
    const hint =
      record.config.authMode === 'env'
        ? `Environment variable "${record.config.envVarName || 'GITHUB_TOKEN'}" is not set.`
        : 'No GitHub Personal Access Token configured.';
    throw new Error(hint);
  }

  const timeout = record.config.timeoutMs ?? 10000;
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'User-Agent': 'DevForge-Desktop',
  };

  const userRes = await fetch(`${baseUrl}/user`, {
    headers,
    signal: AbortSignal.timeout(timeout),
  });
  if (!userRes.ok) {
    const body = await userRes.text();
    throw new Error(
      `GitHub API ${userRes.status}: ${body.slice(0, 180) || userRes.statusText}`
    );
  }
  const userJson = (await userRes.json()) as {
    login?: string;
    name?: string;
    avatar_url?: string;
    public_repos?: number;
    total_private_repos?: number;
  };

  let repos: IntegrationRepoSummary[] = [];
  try {
    const reposRes = await fetch(`${baseUrl}/user/repos?per_page=8&sort=updated`, {
      headers,
      signal: AbortSignal.timeout(timeout),
    });
    if (reposRes.ok) {
      const reposJson = (await reposRes.json()) as Array<{
        name: string;
        full_name: string;
        html_url: string;
        private: boolean;
        updated_at?: string;
      }>;
      repos = reposJson.map((r) => ({
        name: r.name,
        fullName: r.full_name,
        url: r.html_url,
        private: Boolean(r.private),
        updatedAt: r.updated_at,
      }));
    }
  } catch {
    // Non-fatal if repos scope isn't granted
  }

  return {
    accountSummary: {
      login: userJson.login,
      name: userJson.name || userJson.login,
      avatarUrl: userJson.avatar_url,
      repoCount:
        (userJson.public_repos ?? 0) + (userJson.total_private_repos ?? 0),
      repos,
    },
  };
}

async function verifyGitLab(record: IntegrationRecord): Promise<{
  accountSummary: IntegrationRecord['accountSummary'];
}> {
  const baseUrl = assertSafeHttpUrl(
    record.config.baseUrl || 'https://gitlab.com/api/v4'
  );
  const token = await resolveAuthCredential({
    authMode: record.config.authMode,
    envVarName: record.config.envVarName,
    secretKey: secretKeyForProvider('gitlab'),
  });

  if (!token) {
    const hint =
      record.config.authMode === 'env'
        ? `Environment variable "${record.config.envVarName || 'GITLAB_TOKEN'}" is not set.`
        : 'No GitLab Personal Access Token configured.';
    throw new Error(hint);
  }

  const timeout = record.config.timeoutMs ?? 10000;
  const headers = {
    Accept: 'application/json',
    'PRIVATE-TOKEN': token,
    'User-Agent': 'DevForge-Desktop',
  };

  const userRes = await fetch(`${baseUrl}/user`, {
    headers,
    signal: AbortSignal.timeout(timeout),
  });
  if (!userRes.ok) {
    const body = await userRes.text();
    throw new Error(
      `GitLab API ${userRes.status}: ${body.slice(0, 180) || userRes.statusText}`
    );
  }
  const userJson = (await userRes.json()) as {
    username?: string;
    name?: string;
    avatar_url?: string;
  };

  let repos: IntegrationRepoSummary[] = [];
  try {
    const projRes = await fetch(
      `${baseUrl}/projects?membership=true&per_page=8&order_by=last_activity_at`,
      { headers, signal: AbortSignal.timeout(timeout) }
    );
    if (projRes.ok) {
      const projJson = (await projRes.json()) as Array<{
        name: string;
        path_with_namespace: string;
        web_url: string;
        visibility?: string;
        last_activity_at?: string;
      }>;
      repos = projJson.map((p) => ({
        name: p.name,
        fullName: p.path_with_namespace,
        url: p.web_url,
        private: p.visibility !== 'public',
        updatedAt: p.last_activity_at,
      }));
    }
  } catch {
    // Non-fatal
  }

  return {
    accountSummary: {
      login: userJson.username,
      name: userJson.name || userJson.username,
      avatarUrl: userJson.avatar_url,
      repoCount: repos.length,
      repos,
    },
  };
}

async function verifyBitbucket(record: IntegrationRecord): Promise<{
  accountSummary: IntegrationRecord['accountSummary'];
}> {
  const baseUrl = assertSafeHttpUrl(
    record.config.baseUrl || 'https://api.bitbucket.org/2.0'
  );
  const token = await resolveAuthCredential({
    authMode: record.config.authMode,
    envVarName: record.config.envVarName,
    secretKey: secretKeyForProvider('bitbucket'),
  });

  if (!token) {
    const hint =
      record.config.authMode === 'env'
        ? `Environment variable "${record.config.envVarName || 'BITBUCKET_TOKEN'}" is not set.`
        : 'No Bitbucket token or App Password configured.';
    throw new Error(hint);
  }

  const timeout = record.config.timeoutMs ?? 10000;
  const authHeader =
    record.config.username && !token.includes('.')
      ? `Basic ${Buffer.from(`${record.config.username}:${token}`).toString('base64')}`
      : `Bearer ${token}`;

  const headers = {
    Accept: 'application/json',
    Authorization: authHeader,
    'User-Agent': 'DevForge-Desktop',
  };

  const userRes = await fetch(`${baseUrl}/user`, {
    headers,
    signal: AbortSignal.timeout(timeout),
  });
  if (!userRes.ok) {
    const body = await userRes.text();
    throw new Error(
      `Bitbucket API ${userRes.status}: ${body.slice(0, 180) || userRes.statusText}`
    );
  }
  const userJson = (await userRes.json()) as {
    username?: string;
    display_name?: string;
    links?: { avatar?: { href?: string } };
  };

  let repos: IntegrationRepoSummary[] = [];
  const workspaceSlug =
    record.config.organization?.trim() || userJson.username || '';
  if (workspaceSlug) {
    try {
      const repoRes = await fetch(
        `${baseUrl}/repositories/${encodeURIComponent(workspaceSlug)}?pagelen=8`,
        { headers, signal: AbortSignal.timeout(timeout) }
      );
      if (repoRes.ok) {
        const repoJson = (await repoRes.json()) as {
          values?: Array<{
            name: string;
            full_name: string;
            is_private: boolean;
            updated_on?: string;
            links?: { html?: { href?: string } };
          }>;
        };
        repos = (repoJson.values ?? []).map((r) => ({
          name: r.name,
          fullName: r.full_name,
          url: r.links?.html?.href || '',
          private: Boolean(r.is_private),
          updatedAt: r.updated_on,
        }));
      }
    } catch {
      // Non-fatal
    }
  }

  return {
    accountSummary: {
      login: userJson.username,
      name: userJson.display_name || userJson.username,
      avatarUrl: userJson.links?.avatar?.href,
      repoCount: repos.length,
      repos,
    },
  };
}

async function verifyExternalApi(record: IntegrationRecord): Promise<{
  accountSummary: IntegrationRecord['accountSummary'];
}> {
  const baseUrl = assertSafeHttpUrl(record.config.baseUrl || '');
  const endpoint = record.config.healthEndpoint?.trim() || '';
  const targetUrl = endpoint
    ? `${baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`
    : baseUrl;

  const token = await resolveAuthCredential({
    authMode: record.config.authMode,
    envVarName: record.config.envVarName,
    secretKey: secretKeyForProvider('external-api'),
  });

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': 'DevForge-Desktop',
  };

  if (record.config.authScheme && record.config.authScheme !== 'None') {
    if (!token) {
      throw new Error(
        record.config.authMode === 'env'
          ? `Environment variable "${record.config.envVarName || 'DEVFORGE_API_KEY'}" is not set.`
          : 'Authentication credential is required for the selected auth scheme.'
      );
    }
    const headerName = record.config.authHeaderName?.trim() || 'Authorization';
    const value =
      record.config.authScheme === 'Bearer'
        ? `Bearer ${token}`
        : record.config.authScheme === 'Basic'
          ? `Basic ${token}`
          : token;
    headers[headerName] = value;
  }

  const timeout = record.config.timeoutMs ?? 8000;
  const started = performance.now();
  const res = await fetch(targetUrl, {
    method: 'GET',
    headers,
    signal: AbortSignal.timeout(timeout),
  });
  const latency = Math.round(performance.now() - started);

  if (!res.ok) {
    throw new Error(
      `Health check returned HTTP ${res.status} (${res.statusText}) in ${latency}ms`
    );
  }

  return {
    accountSummary: {
      name: record.config.serviceName || baseUrl,
      login: `HTTP ${res.status} · ${latency} ms`,
    },
  };
}

export async function listIntegrations(
  activeWorkspaceRoot: string | null,
  activeWebhookCount?: number
): Promise<IntegrationRecord[]> {
  const state = await loadState();
  const results: IntegrationRecord[] = [];
  for (const item of state.integrations) {
    if (item.id === 'webhooks' && typeof activeWebhookCount === 'number') {
      item.status = activeWebhookCount > 0 ? 'connected' : 'disconnected';
      item.accountSummary = {
        name: `${activeWebhookCount} active webhook${activeWebhookCount === 1 ? '' : 's'}`,
      };
    }
    results.push(await hydrateRecord(item, activeWorkspaceRoot));
  }
  return results;
}

export async function updateIntegrationConfig(
  payload: IntegrationConnectPayload,
  activeWorkspaceRoot: string | null
): Promise<IntegrationRecord> {
  const state = await loadState();
  const idx = state.integrations.findIndex((i) => i.id === payload.id);
  if (idx === -1) {
    throw new Error(`Unknown integration provider: ${payload.id}`);
  }

  if (payload.clearSecret) {
    await deleteStoredSecret(secretKeyForProvider(payload.id));
  } else if (payload.secret && payload.secret.trim().length > 0) {
    await setStoredSecret(secretKeyForProvider(payload.id), payload.secret);
  }

  state.integrations[idx] = {
    ...state.integrations[idx],
    config: {
      ...state.integrations[idx].config,
      ...payload.config,
    },
  };
  await saveState(state);
  return hydrateRecord(state.integrations[idx], activeWorkspaceRoot);
}

export async function connectIntegration(
  payload: IntegrationConnectPayload,
  activeWorkspaceRoot: string | null,
  activeWebhookCount = 0
): Promise<IntegrationRecord> {
  await updateIntegrationConfig(payload, activeWorkspaceRoot);
  return testIntegration(payload.id, activeWorkspaceRoot, activeWebhookCount);
}

export async function testIntegration(
  id: IntegrationProviderId,
  activeWorkspaceRoot: string | null,
  activeWebhookCount = 0
): Promise<IntegrationRecord> {
  const state = await loadState();
  const idx = state.integrations.findIndex((i) => i.id === id);
  if (idx === -1) {
    throw new Error(`Unknown integration provider: ${id}`);
  }

  const target = state.integrations[idx];
  const now = new Date().toISOString();

  try {
    if (id === 'github') {
      const { accountSummary } = await verifyGitHub(target);
      target.status = 'connected';
      target.lastCheckedAt = now;
      target.lastConnectedAt = now;
      target.lastError = null;
      target.accountSummary = accountSummary;
    } else if (id === 'gitlab') {
      const { accountSummary } = await verifyGitLab(target);
      target.status = 'connected';
      target.lastCheckedAt = now;
      target.lastConnectedAt = now;
      target.lastError = null;
      target.accountSummary = accountSummary;
    } else if (id === 'bitbucket') {
      const { accountSummary } = await verifyBitbucket(target);
      target.status = 'connected';
      target.lastCheckedAt = now;
      target.lastConnectedAt = now;
      target.lastError = null;
      target.accountSummary = accountSummary;
    } else if (id === 'vscode') {
      const vscodeInfo = await detectVsCode(activeWorkspaceRoot);
      target.vscodeInfo = vscodeInfo;
      target.lastCheckedAt = now;
      if (vscodeInfo.installed) {
        target.status = 'connected';
        target.lastConnectedAt = now;
        target.lastError = null;
      } else {
        target.status = 'error';
        target.lastError =
          'VS Code CLI ("code") was not found in PATH or standard installation folders.';
      }
    } else if (id === 'external-api') {
      const { accountSummary } = await verifyExternalApi(target);
      target.status = 'connected';
      target.lastCheckedAt = now;
      target.lastConnectedAt = now;
      target.lastError = null;
      target.accountSummary = accountSummary;
    } else if (id === 'webhooks') {
      target.status = activeWebhookCount > 0 ? 'connected' : 'disconnected';
      target.lastCheckedAt = now;
      target.lastConnectedAt = activeWebhookCount > 0 ? now : target.lastConnectedAt;
      target.lastError = null;
      target.accountSummary = {
        name: `${activeWebhookCount} active webhook${activeWebhookCount === 1 ? '' : 's'}`,
      };
    }
  } catch (err) {
    target.status = 'error';
    target.lastCheckedAt = now;
    target.lastError =
      err instanceof Error ? err.message : 'Integration verification failed.';
  }

  state.integrations[idx] = target;
  await saveState(state);
  return hydrateRecord(target, activeWorkspaceRoot);
}

export async function disconnectIntegration(
  id: IntegrationProviderId,
  clearSecret = false,
  activeWorkspaceRoot: string | null
): Promise<IntegrationRecord> {
  const state = await loadState();
  const idx = state.integrations.findIndex((i) => i.id === id);
  if (idx === -1) {
    throw new Error(`Unknown integration provider: ${id}`);
  }

  if (clearSecret) {
    await deleteStoredSecret(secretKeyForProvider(id));
  }

  const target = state.integrations[idx];
  target.status = 'disconnected';
  target.lastError = null;
  target.accountSummary = undefined;
  state.integrations[idx] = target;
  await saveState(state);
  return hydrateRecord(target, activeWorkspaceRoot);
}

export async function openInVsCode(
  targetPath: string,
  line?: number
): Promise<{ launched: boolean; message: string }> {
  const executable = await findVsCodeExecutable();
  if (!executable) {
    throw new Error('Visual Studio Code executable not found on this system.');
  }
  const resolved = path.resolve(targetPath);
  const args =
    typeof line === 'number' && line > 0
      ? ['--goto', `${resolved}:${Math.floor(line)}`]
      : [resolved];

  await runVsCodeCommand(executable, args, 8000);
  return {
    launched: true,
    message: `Opened ${path.basename(resolved)} in Visual Studio Code.`,
  };
}

export async function readVsCodeWorkspaceSettings(
  activeWorkspaceRoot: string | null
): Promise<{
  found: boolean;
  settings: Partial<{
    editorFontSize: number;
    editorTabSize: 2 | 4;
    editorWordWrap: 'on' | 'off';
    editorMinimap: boolean;
  }>;
  rawKeys: string[];
}> {
  if (!activeWorkspaceRoot) {
    return { found: false, settings: {}, rawKeys: [] };
  }
  const settingsPath = path.join(activeWorkspaceRoot, '.vscode', 'settings.json');
  try {
    const raw = await fs.readFile(settingsPath, 'utf8');
    // Strip simple line comments before JSON.parse
    const cleaned = raw
      .replace(/^\s*\/\/.*$/gm, '')
      .replace(/,\s*([}\]])/g, '$1');
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    const mapped: Partial<{
      editorFontSize: number;
      editorTabSize: 2 | 4;
      editorWordWrap: 'on' | 'off';
      editorMinimap: boolean;
    }> = {};

    if (typeof parsed['editor.fontSize'] === 'number') {
      mapped.editorFontSize = Math.min(
        18,
        Math.max(11, Math.round(parsed['editor.fontSize']))
      );
    }
    if (parsed['editor.tabSize'] === 2 || parsed['editor.tabSize'] === 4) {
      mapped.editorTabSize = parsed['editor.tabSize'];
    }
    if (
      parsed['editor.wordWrap'] === 'on' ||
      parsed['editor.wordWrap'] === 'off'
    ) {
      mapped.editorWordWrap = parsed['editor.wordWrap'];
    }
    if (typeof parsed['editor.minimap.enabled'] === 'boolean') {
      mapped.editorMinimap = parsed['editor.minimap.enabled'];
    }
    return {
      found: true,
      settings: mapped,
      rawKeys: Object.keys(parsed),
    };
  } catch {
    return { found: false, settings: {}, rawKeys: [] };
  }
}

export function checkEnvironmentVariables(
  names: string[]
): Array<{ name: string; isSet: boolean }> {
  return names.map((name) => ({
    name,
    isSet: resolveEnvSecret(name).isSet,
  }));
}
