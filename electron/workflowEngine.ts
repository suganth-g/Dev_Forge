import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import vm from 'node:vm';
import {
  WorkflowDefinition,
  WorkflowEdge,
  WorkflowLogEntry,
  WorkflowNode,
  WorkflowNodeExecutionDetail,
  WorkflowNotificationEvent,
  WorkflowQueueSnapshot,
  WorkflowRunRecord,
  WorkflowTemplate,
  WorkflowTriggerType,
} from './phase6Types';
import { readJsonFile, writeJsonFile } from './storageService';
import {
  BUILTIN_WORKFLOW_TEMPLATES,
  createDefaultSeedWorkflows,
  instantiateTemplateAsWorkflow,
} from './workflowTemplates';
import { validateWorkflowGraph } from './workflowValidation';
import { executeApiRequest, dispatchWebhookEvent } from './apiWebhookService';
import {
  commitChanges,
  createBranch,
  fetchRemote,
  getGitStatus,
  stageAll,
} from './gitService';
import {
  listWorkspaces,
  recordActivity,
  runWorkspaceBackup,
} from './workspaceService';
import { checkForExtensionUpdates } from './extensionService';
import { readVsCodeWorkspaceSettings } from './integrationService';

const execFileAsync = promisify(execFile);

const WORKFLOWS_FILE = 'workflows.json';
const MAX_STORED_RUNS = 150;
const MAX_CONCURRENT_WORKFLOWS = 3;

interface StoredWorkflowState {
  workflows: WorkflowDefinition[];
  runs: WorkflowRunRecord[];
  customTemplates: WorkflowTemplate[];
}

export interface WorkflowEngineCallbacks {
  getWorkspaceRoot: () => string | null;
  onRunUpdated: (run: WorkflowRunRecord) => void;
  onWorkflowUpdated: (workflow: WorkflowDefinition) => void;
  onNotification: (event: WorkflowNotificationEvent) => void;
}

let callbacks: WorkflowEngineCallbacks = {
  getWorkspaceRoot: () => null,
  onRunUpdated: () => undefined,
  onWorkflowUpdated: () => undefined,
  onNotification: () => undefined,
};

let initialized = false;
let shuttingDown = false;

const activeRunControllers = new Map<string, AbortController>();
const runningRunIds = new Set<string>();
const pendingQueue: Array<{
  runId: string;
  workflowId: string;
}> = [];
const intervalTriggerTimers = new Map<string, NodeJS.Timeout>();
let workspaceWatcher: fsSync.FSWatcher | null = null;
let watchedRootPath: string | null = null;
const fileDebounceTimers = new Map<string, NodeJS.Timeout>();

async function loadState(): Promise<StoredWorkflowState> {
  const data = await readJsonFile<StoredWorkflowState>(WORKFLOWS_FILE, {
    workflows: createDefaultSeedWorkflows(),
    runs: [],
    customTemplates: [],
  });
  return {
    workflows: data.workflows ?? createDefaultSeedWorkflows(),
    runs: data.runs ?? [],
    customTemplates: data.customTemplates ?? [],
  };
}

let stateWriteChain: Promise<void> = Promise.resolve();
async function saveState(state: StoredWorkflowState): Promise<void> {
  stateWriteChain = stateWriteChain.then(() =>
    writeJsonFile(WORKFLOWS_FILE, state)
  );
  await stateWriteChain;
}

async function mutateState<T>(
  mutator: (state: StoredWorkflowState) => Promise<T> | T
): Promise<T> {
  let result!: T;
  stateWriteChain = stateWriteChain.then(async () => {
    const state = await loadState();
    result = await mutator(state);
    await writeJsonFile(WORKFLOWS_FILE, state);
  });
  await stateWriteChain;
  return result;
}

function resolveTemplateValue(
  input: string | undefined,
  ctx: {
    vars: Record<string, unknown>;
    lastOutput: unknown;
    stepOutputs: Record<string, unknown>;
  }
): string {
  if (!input) return '';
  return input.replace(/\{\{([^}]+)\}\}/g, (_m, exprRaw: string) => {
    const expr = exprRaw.trim();
    const parts = expr.split('.');
    let cursor: unknown;
    if (parts[0] === 'vars') {
      cursor = ctx.vars;
      parts.shift();
    } else if (parts[0] === 'lastOutput') {
      cursor = ctx.lastOutput;
      parts.shift();
    } else if (parts[0] === 'steps') {
      cursor = ctx.stepOutputs;
      parts.shift();
    } else {
      cursor = ctx.vars;
    }

    for (const part of parts) {
      if (cursor && typeof cursor === 'object' && part in (cursor as Record<string, unknown>)) {
        cursor = (cursor as Record<string, unknown>)[part];
      } else {
        return '';
      }
    }
    return cursor === undefined || cursor === null ? '' : String(cursor);
  });
}

function resolveInsideActiveWorkspace(
  workspaceRoot: string | null,
  targetPath: string
): string {
  if (!workspaceRoot) {
    throw new Error('No local workspace folder is open for file operations.');
  }
  const root = path.resolve(workspaceRoot);
  const resolved = path.resolve(root, targetPath);
  const rel = path.relative(root, resolved);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Access denied: "${targetPath}" is outside active workspace.`);
  }
  return resolved;
}

function sleepAbortable(ms: number, signal: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error('Execution cancelled'));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('Execution cancelled'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  signal: AbortSignal
): Promise<T> {
  if (signal.aborted) {
    return Promise.reject(new Error('Execution cancelled'));
  }
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      reject(new Error(`Node timed out after ${timeoutMs} ms`));
    }, timeoutMs);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('Execution cancelled'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (val) => {
        clearTimeout(timer);
        signal.removeEventListener('abort', onAbort);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

function evaluateCondition(
  node: WorkflowNode,
  ctx: {
    vars: Record<string, unknown>;
    lastOutput: unknown;
    stepOutputs: Record<string, unknown>;
  }
): boolean {
  const left = resolveTemplateValue(node.config.leftOperand, ctx);
  const right = resolveTemplateValue(node.config.rightOperand, ctx);
  const op = node.config.operator ?? 'truthy';

  switch (op) {
    case 'equals':
      return left.trim() === right.trim();
    case 'not_equals':
      return left.trim() !== right.trim();
    case 'contains':
      return left.toLowerCase().includes(right.toLowerCase());
    case 'gt':
      return Number(left) > Number(right);
    case 'lt':
      return Number(left) < Number(right);
    case 'truthy':
    default: {
      const lower = left.trim().toLowerCase();
      return Boolean(lower && lower !== 'false' && lower !== '0' && lower !== 'null' && lower !== 'undefined');
    }
  }
}

async function executeSingleNode(
  node: WorkflowNode,
  ctx: {
    workflowId: string;
    workflowName: string;
    runId: string;
    vars: Record<string, unknown>;
    lastOutput: unknown;
    stepOutputs: Record<string, unknown>;
    signal: AbortSignal;
    log: (level: WorkflowLogEntry['level'], msg: string) => void;
  }
): Promise<unknown> {
  const workspaceRoot = callbacks.getWorkspaceRoot();

  switch (node.type) {
    case 'start':
      return { startedAt: new Date().toISOString(), vars: ctx.vars };

    case 'end':
      return { completedAt: new Date().toISOString(), lastOutput: ctx.lastOutput };

    case 'delay': {
      const ms = Math.max(0, Math.min(300_000, node.config.delayMs ?? 500));
      ctx.log('info', `Waiting ${ms} ms...`);
      await sleepAbortable(ms, ctx.signal);
      return { delayedMs: ms };
    }

    case 'condition': {
      const matched = evaluateCondition(node, ctx);
      ctx.log('info', `Condition evaluated to ${String(matched)}`);
      return { matched };
    }

    case 'decision': {
      const branch = resolveTemplateValue(node.config.decisionExpression, ctx).trim();
      ctx.log('info', `Decision resolved branch: "${branch || 'default'}"`);
      return { branch: branch || 'default' };
    }

    case 'http': {
      const url = resolveTemplateValue(node.config.httpUrl, ctx);
      const body = resolveTemplateValue(node.config.httpBody, ctx);
      const res = await executeApiRequest({
        method: node.config.httpMethod ?? 'GET',
        url,
        params: [],
        headers: node.config.httpHeaders ?? [],
        body,
        authType: node.config.httpAuthEnvVar ? 'bearer' : 'none',
        authEnvVar: node.config.httpAuthEnvVar,
        timeoutMs: node.config.httpTimeoutMs ?? node.timeoutMs ?? 15000,
      });
      if (res.error) {
        throw new Error(res.error);
      }
      if (!res.ok && !node.continueOnError) {
        ctx.log('warning', `HTTP ${res.status} ${res.statusText}`);
      }
      return {
        ok: res.ok,
        status: res.status,
        statusText: res.statusText,
        durationMs: res.durationMs,
        body: res.body,
      };
    }

    case 'script': {
      const mode = node.config.scriptMode ?? 'sandbox-js';
      if (mode === 'approved-npm-script') {
        if (!workspaceRoot) {
          throw new Error('Open a local workspace folder to run npm scripts.');
        }
        const scriptName = (node.config.npmScriptName ?? '').trim();
        if (!scriptName || !/^[a-zA-Z0-9:_-]+$/.test(scriptName)) {
          throw new Error('Invalid npm script name.');
        }
        const pkgPath = path.join(workspaceRoot, 'package.json');
        const pkgRaw = await fs.readFile(pkgPath, 'utf8');
        const pkg = JSON.parse(pkgRaw) as { scripts?: Record<string, string> };
        if (
          !pkg.scripts ||
          !Object.prototype.hasOwnProperty.call(pkg.scripts, scriptName)
        ) {
          throw new Error(
            `Script "${scriptName}" is not defined in package.json scripts.`
          );
        }
        ctx.log('info', `Executing approved package.json script: npm run ${scriptName}`);
        const timeout = Math.min(node.timeoutMs ?? 60_000, 120_000);
        const { stdout, stderr } =
          process.platform === 'win32'
            ? await execFileAsync('cmd.exe', ['/d', '/c', 'npm.cmd', 'run', scriptName], {
                cwd: workspaceRoot,
                timeout,
                windowsHide: true,
                maxBuffer: 4 * 1024 * 1024,
              })
            : await execFileAsync('npm', ['run', scriptName], {
                cwd: workspaceRoot,
                timeout,
                maxBuffer: 4 * 1024 * 1024,
              });
        return {
          script: scriptName,
          stdout: stdout.slice(0, 4000),
          stderr: stderr.slice(0, 2000),
        };
      }

      // Sandboxed JavaScript via node:vm (isolated context, no Node APIs)
      const code = node.config.scriptCode ?? '';
      const vmLogs: string[] = [];
      const sandbox = {
        vars: JSON.parse(JSON.stringify(ctx.vars)),
        lastOutput:
          ctx.lastOutput !== undefined
            ? JSON.parse(JSON.stringify(ctx.lastOutput))
            : null,
        steps: JSON.parse(JSON.stringify(ctx.stepOutputs)),
        workspaceName: workspaceRoot ? path.basename(workspaceRoot) : 'demo-workspace',
        log: (...args: unknown[]) => {
          const line = args.map((a) => String(a)).join(' ');
          vmLogs.push(line);
          ctx.log('info', `[sandbox] ${line}`);
        },
      };
      const vmContext = vm.createContext(sandbox, {
        codeGeneration: { strings: false, wasm: false },
      });
      const wrapped = `(function() {\n${code}\n})()`;
      const output = vm.runInContext(wrapped, vmContext, {
        timeout: Math.min(node.timeoutMs ?? 2000, 5000),
      });
      return {
        output: output ?? null,
        logs: vmLogs,
      };
    }

    case 'notification': {
      const title =
        resolveTemplateValue(node.config.notificationTitle, ctx) ||
        node.label;
      const message = resolveTemplateValue(
        node.config.notificationMessage,
        ctx
      );
      const severity = node.config.notificationSeverity ?? 'info';
      callbacks.onNotification({
        title,
        message,
        severity,
        workflowId: ctx.workflowId,
        runId: ctx.runId,
        dispatchWebhook: node.config.notificationDispatchWebhook,
      });
      if (node.config.notificationDispatchWebhook) {
        await dispatchWebhookEvent('webhook.test', {
          workflowId: ctx.workflowId,
          workflowName: ctx.workflowName,
          title,
          message,
          severity,
        });
      }
      return { notified: true, title, message, severity };
    }

    case 'git': {
      if (!workspaceRoot) {
        throw new Error('Open a local Git workspace to run Git workflow nodes.');
      }
      const op = node.config.gitOperation ?? 'status';
      if (op === 'status') {
        const st = await getGitStatus(workspaceRoot);
        return {
          ...st,
          totalChanges: st.staged.length + st.unstaged.length,
        };
      }
      if (op === 'stage-all') {
        await stageAll(workspaceRoot);
        return { stagedAll: true };
      }
      if (op === 'commit') {
        const msg =
          resolveTemplateValue(node.config.gitCommitMessage, ctx) ||
          'chore: automated workflow commit';
        const res = await commitChanges(workspaceRoot, msg);
        return { committed: true, message: msg, output: res.output };
      }
      if (op === 'fetch') {
        const out = await fetchRemote(
          workspaceRoot,
          node.config.gitRemote || 'origin'
        );
        return { fetched: true, output: out };
      }
      if (op === 'create-branch') {
        const branch = resolveTemplateValue(node.config.gitBranchName, ctx);
        await createBranch(workspaceRoot, branch);
        return { createdBranch: branch };
      }
      throw new Error(`Unsupported Git operation: ${String(op)}`);
    }

    case 'file': {
      const op = node.config.fileOperation ?? 'exists';
      const rel = resolveTemplateValue(node.config.filePath, ctx);
      if (op === 'list') {
        const target = rel
          ? resolveInsideActiveWorkspace(workspaceRoot, rel)
          : resolveInsideActiveWorkspace(workspaceRoot, '.');
        const entries = await fs.readdir(target, { withFileTypes: true });
        return {
          directory: target,
          entries: entries.slice(0, 100).map((e) => ({
            name: e.name,
            type: e.isDirectory() ? 'folder' : 'file',
          })),
        };
      }

      const targetPath = resolveInsideActiveWorkspace(workspaceRoot, rel);
      if (op === 'exists') {
        const exists = fsSync.existsSync(targetPath);
        return { path: rel, exists };
      }
      if (op === 'read') {
        const content = await fs.readFile(targetPath, 'utf8');
        return { path: rel, content: content.slice(0, 32_000) };
      }
      if (op === 'write') {
        const content = resolveTemplateValue(node.config.fileContent, ctx);
        await fs.mkdir(path.dirname(targetPath), { recursive: true });
        await fs.writeFile(targetPath, content, 'utf8');
        return { path: rel, writtenBytes: Buffer.byteLength(content, 'utf8') };
      }
      if (op === 'append') {
        const content = resolveTemplateValue(node.config.fileContent, ctx);
        await fs.mkdir(path.dirname(targetPath), { recursive: true });
        await fs.appendFile(targetPath, content, 'utf8');
        return { path: rel, appendedBytes: Buffer.byteLength(content, 'utf8') };
      }
      if (op === 'copy') {
        const dstRel = resolveTemplateValue(node.config.fileTargetPath, ctx);
        const dstPath = resolveInsideActiveWorkspace(workspaceRoot, dstRel);
        await fs.mkdir(path.dirname(dstPath), { recursive: true });
        await fs.copyFile(targetPath, dstPath);
        return { from: rel, to: dstRel, copied: true };
      }
      throw new Error(`Unsupported File operation: ${String(op)}`);
    }

    case 'action': {
      const kind = node.config.actionKind ?? 'health-snapshot';
      if (kind === 'backup-workspace') {
        const profiles = await listWorkspaces();
        const active = workspaceRoot
          ? profiles.find(
              (p) =>
                p.rootPath &&
                p.rootPath.toLowerCase() === workspaceRoot.toLowerCase()
            )
          : profiles.find((p) => p.isDemo);
        if (!active) {
          throw new Error('No matching workspace profile found for backup.');
        }
        const record = await runWorkspaceBackup(active.id, [
          { path: 'README.md', content: '# Demo Snapshot\n' },
        ]);
        return record;
      }
      if (kind === 'refresh-git') {
        if (!workspaceRoot) {
          return { isRepo: false, totalChanges: 0 };
        }
        const st = await getGitStatus(workspaceRoot);
        return {
          ...st,
          totalChanges: st.staged.length + st.unstaged.length,
        };
      }
      if (kind === 'check-extension-updates') {
        const res = await checkForExtensionUpdates();
        return {
          checkedAt: res.checkedAt,
          updateCount: res.updates.length,
          updates: res.updates.map((u) => ({
            id: u.id,
            name: u.name,
            latestVersion: u.latestVersion,
          })),
        };
      }
      if (kind === 'sync-vscode-settings') {
        return readVsCodeWorkspaceSettings(workspaceRoot);
      }
      return {
        timestamp: new Date().toISOString(),
        workspaceOpen: Boolean(workspaceRoot),
        platform: process.platform,
        uptimeSeconds: Math.round(process.uptime()),
      };
    }

    default:
      return null;
  }
}

function selectOutgoingEdges(
  node: WorkflowNode,
  outgoing: WorkflowEdge[],
  output: unknown
): { activated: WorkflowEdge[]; skipped: WorkflowEdge[] } {
  if (node.type === 'condition') {
    const matched = Boolean(
      (output as { matched?: boolean } | null)?.matched
    );
    const activated: WorkflowEdge[] = [];
    const skipped: WorkflowEdge[] = [];
    for (const e of outgoing) {
      if (
        e.condition === 'always' ||
        (matched && e.condition === 'true') ||
        (!matched && e.condition === 'false')
      ) {
        activated.push(e);
      } else {
        skipped.push(e);
      }
    }
    return { activated, skipped };
  }

  if (node.type === 'decision') {
    const branch = String(
      (output as { branch?: string } | null)?.branch ?? 'default'
    ).toLowerCase();
    const explicit = outgoing.filter(
      (e) =>
        e.condition === 'branch' &&
        (e.branchValue ?? '').trim().toLowerCase() === branch
    );
    const chosen =
      explicit.length > 0
        ? explicit
        : outgoing.filter(
            (e) =>
              e.condition === 'always' ||
              (e.branchValue ?? '').trim().toLowerCase() === 'default'
          );
    const chosenIds = new Set(chosen.map((e) => e.id));
    return {
      activated: chosen,
      skipped: outgoing.filter((e) => !chosenIds.has(e.id)),
    };
  }

  return { activated: outgoing, skipped: [] };
}

async function executeWorkflowRun(
  workflow: WorkflowDefinition,
  run: WorkflowRunRecord
): Promise<void> {
  const controller = new AbortController();
  activeRunControllers.set(run.id, controller);
  runningRunIds.add(run.id);

  const startedAtMs = Date.now();
  run.status = 'running';
  run.startedAt = new Date().toISOString();

  const pushLog = (
    level: WorkflowLogEntry['level'],
    message: string,
    node?: WorkflowNode
  ) => {
    run.logs.push({
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      level,
      nodeId: node?.id,
      nodeLabel: node?.label,
      message,
    });
  };

  pushLog('info', `Started "${workflow.name}" (${run.triggerType})`);
  await persistAndEmitRun(run);

  const validation = validateWorkflowGraph(workflow);
  if (!validation.valid) {
    run.status = 'failed';
    run.error = validation.errors.map((e) => e.message).join(' ');
    run.finishedAt = new Date().toISOString();
    run.durationMs = Date.now() - startedAtMs;
    pushLog('error', `Validation failed: ${run.error}`);
    await finalizeRun(workflow, run);
    return;
  }

  const nodeMap = new Map(workflow.nodes.map((n) => [n.id, n]));
  const incomingEdges = new Map<string, WorkflowEdge[]>();
  const outgoingEdges = new Map<string, WorkflowEdge[]>();
  const edgeState = new Map<string, 'pending' | 'activated' | 'skipped'>();

  for (const n of workflow.nodes) {
    incomingEdges.set(n.id, []);
    outgoingEdges.set(n.id, []);
  }
  for (const e of workflow.edges) {
    edgeState.set(e.id, 'pending');
    outgoingEdges.get(e.source)?.push(e);
    incomingEdges.get(e.target)?.push(e);
  }

  const stepOutputs: Record<string, unknown> = {};
  let lastOutput: unknown = null;
  let hadFatalFailure = false;
  let failureMessage = '';

  const completedOrSkipped = new Set<string>();
  const activePromises = new Set<Promise<void>>();
  const maxConc = Math.max(1, Math.min(8, workflow.executionConfig.maxConcurrency || 4));

  const markNodeSkipped = (nodeId: string) => {
    if (completedOrSkipped.has(nodeId)) return;
    completedOrSkipped.add(nodeId);
    const detail = run.nodeResults[nodeId];
    if (detail) {
      detail.status = 'skipped';
    }
    for (const outEdge of outgoingEdges.get(nodeId) ?? []) {
      edgeState.set(outEdge.id, 'skipped');
    }
  };

  const runNodeWithRetries = async (node: WorkflowNode): Promise<void> => {
    const detail = run.nodeResults[node.id];
    const maxRetries =
      node.retryPolicy?.maxRetries ?? workflow.executionConfig.defaultRetries ?? 0;
    const baseDelay = node.retryPolicy?.retryDelayMs ?? 400;
    const backoff = node.retryPolicy?.backoffMultiplier ?? 2;
    const timeoutMs =
      node.timeoutMs ?? workflow.executionConfig.defaultTimeoutMs ?? 30_000;

    detail.startedAt = new Date().toISOString();
    const nodeStartMs = Date.now();

    for (let attempt = 1; attempt <= maxRetries + 1; attempt += 1) {
      if (controller.signal.aborted) {
        detail.status = 'cancelled';
        detail.finishedAt = new Date().toISOString();
        detail.durationMs = Date.now() - nodeStartMs;
        return;
      }

      detail.attempt = attempt;
      detail.status = attempt > 1 ? 'retrying' : 'running';
      await persistAndEmitRun(run);

      try {
        const out = await withTimeout(
          executeSingleNode(node, {
            workflowId: workflow.id,
            workflowName: workflow.name,
            runId: run.id,
            vars: run.variables,
            lastOutput,
            stepOutputs,
            signal: controller.signal,
            log: (lvl, msg) => pushLog(lvl, msg, node),
          }),
          timeoutMs,
          controller.signal
        );

        detail.status = 'completed';
        detail.output = out;
        detail.finishedAt = new Date().toISOString();
        detail.durationMs = Date.now() - nodeStartMs;
        stepOutputs[node.id] = out;
        lastOutput = out;
        pushLog('success', `Completed (${detail.durationMs} ms)`, node);

        const { activated, skipped } = selectOutgoingEdges(
          node,
          outgoingEdges.get(node.id) ?? [],
          out
        );
        for (const e of activated) edgeState.set(e.id, 'activated');
        for (const e of skipped) edgeState.set(e.id, 'skipped');
        completedOrSkipped.add(node.id);
        await persistAndEmitRun(run);
        return;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Node execution failed';
        if (controller.signal.aborted) {
          detail.status = 'cancelled';
          detail.error = 'Cancelled';
          detail.finishedAt = new Date().toISOString();
          detail.durationMs = Date.now() - nodeStartMs;
          completedOrSkipped.add(node.id);
          await persistAndEmitRun(run);
          return;
        }

        if (attempt <= maxRetries) {
          const waitMs = Math.round(baseDelay * Math.pow(backoff, attempt - 1));
          pushLog(
            'warning',
            `Attempt ${attempt} failed (${msg}); retrying in ${waitMs} ms...`,
            node
          );
          callbacks.onNotification({
            title: `Retrying Node: ${node.label}`,
            message: `Attempt ${attempt} failed: ${msg}`,
            severity: 'warning',
            workflowId: workflow.id,
            runId: run.id,
          });
          await persistAndEmitRun(run);
          await sleepAbortable(waitMs, controller.signal);
          continue;
        }

        detail.status = 'failed';
        detail.error = msg;
        detail.finishedAt = new Date().toISOString();
        detail.durationMs = Date.now() - nodeStartMs;
        pushLog('error', `Failed after ${attempt} attempt(s): ${msg}`, node);
        completedOrSkipped.add(node.id);

        if (node.continueOnError) {
          for (const e of outgoingEdges.get(node.id) ?? []) {
            edgeState.set(e.id, 'activated');
          }
          await persistAndEmitRun(run);
          return;
        }

        hadFatalFailure = true;
        failureMessage = `${node.label}: ${msg}`;
        for (const e of outgoingEdges.get(node.id) ?? []) {
          edgeState.set(e.id, 'skipped');
        }
        if (workflow.executionConfig.failureRecovery !== 'continue-branches') {
          controller.abort();
        }
        await persistAndEmitRun(run);
        return;
      }
    }
  };

  // Seed non-start root nodes with no incoming edges as skipped unless type === 'start'
  for (const n of workflow.nodes) {
    if ((incomingEdges.get(n.id)?.length ?? 0) === 0 && n.type !== 'start') {
      markNodeSkipped(n.id);
    }
  }

  const launched = new Set<string>();
  const startNodeIds = workflow.nodes
    .filter((n) => n.type === 'start')
    .map((n) => n.id);

  const scheduleReady = () => {
    for (const node of workflow.nodes) {
      if (completedOrSkipped.has(node.id) || launched.has(node.id)) continue;
      if (activePromises.size >= maxConc) break;

      const inc = incomingEdges.get(node.id) ?? [];
      const isStart = startNodeIds.includes(node.id);
      if (!isStart) {
        const allResolved = inc.every((e) => edgeState.get(e.id) !== 'pending');
        if (!allResolved) continue;
        const anyActivated = inc.some(
          (e) => edgeState.get(e.id) === 'activated'
        );
        if (!anyActivated) {
          markNodeSkipped(node.id);
          continue;
        }
      }

      if (controller.signal.aborted) continue;

      launched.add(node.id);
      const p = runNodeWithRetries(node).finally(() => {
        activePromises.delete(p);
      });
      activePromises.add(p);
    }
  };

  // Loop until all nodes are processed or run aborted
  while (!controller.signal.aborted) {
    scheduleReady();
    if (activePromises.size === 0) {
      // One more sweep in case skipping propagated readiness
      scheduleReady();
      if (activePromises.size === 0) break;
    }
    await Promise.race(activePromises);
  }

  if (activePromises.size > 0) {
    await Promise.allSettled(activePromises);
  }

  for (const n of workflow.nodes) {
    const detail = run.nodeResults[n.id];
    if (detail && (detail.status === 'pending' || detail.status === 'running')) {
      detail.status = controller.signal.aborted && !hadFatalFailure ? 'cancelled' : 'skipped';
    }
  }

  if (controller.signal.aborted && !hadFatalFailure) {
    run.status = 'cancelled';
    pushLog('warning', 'Workflow execution cancelled.');
  } else if (hadFatalFailure) {
    run.status = 'failed';
    run.error = failureMessage;
    pushLog('error', `Workflow failed: ${failureMessage}`);
  } else {
    run.status = 'completed';
    pushLog('success', 'Workflow completed successfully.');
  }

  run.finishedAt = new Date().toISOString();
  run.durationMs = Date.now() - startedAtMs;
  await finalizeRun(workflow, run);
}

async function persistAndEmitRun(run: WorkflowRunRecord): Promise<void> {
  const snapshot = JSON.parse(JSON.stringify(run)) as WorkflowRunRecord;
  await mutateState((state) => {
    const idx = state.runs.findIndex((r) => r.id === snapshot.id);
    if (idx >= 0) {
      state.runs[idx] = snapshot;
    } else {
      state.runs.unshift(snapshot);
    }
    state.runs = state.runs.slice(0, MAX_STORED_RUNS);
  });
  callbacks.onRunUpdated(snapshot);
}

async function finalizeRun(
  workflow: WorkflowDefinition,
  run: WorkflowRunRecord
): Promise<void> {
  activeRunControllers.delete(run.id);
  runningRunIds.delete(run.id);

  let updatedWf: WorkflowDefinition | null = null;
  await mutateState((state) => {
    const rIdx = state.runs.findIndex((r) => r.id === run.id);
    if (rIdx >= 0) {
      state.runs[rIdx] = JSON.parse(JSON.stringify(run));
    }
    const wIdx = state.workflows.findIndex((w) => w.id === workflow.id);
    if (wIdx >= 0) {
      const wf = state.workflows[wIdx];
      const prevTotal = wf.stats.totalRuns;
      const nextTotal = prevTotal + 1;
      const nextAvg = Math.round(
        (wf.stats.avgDurationMs * prevTotal + run.durationMs) / nextTotal
      );
      wf.stats = {
        totalRuns: nextTotal,
        successfulRuns:
          wf.stats.successfulRuns + (run.status === 'completed' ? 1 : 0),
        failedRuns: wf.stats.failedRuns + (run.status === 'failed' ? 1 : 0),
        cancelledRuns:
          wf.stats.cancelledRuns + (run.status === 'cancelled' ? 1 : 0),
        avgDurationMs: nextAvg,
        lastRunAt: run.finishedAt,
        lastRunStatus: run.status,
      };
      state.workflows[wIdx] = wf;
      updatedWf = wf;
    }
  });

  callbacks.onRunUpdated(run);
  if (updatedWf) {
    callbacks.onWorkflowUpdated(updatedWf);
  }

  await recordActivity({
    category: 'workspace',
    action: `Workflow ${run.status}: ${workflow.name}`,
    detail: run.error || `${run.durationMs} ms (${run.triggerType})`,
    status:
      run.status === 'completed'
        ? 'success'
        : run.status === 'failed'
          ? 'error'
          : 'warning',
  });

  if (run.status === 'completed') {
    callbacks.onNotification({
      title: `Workflow Completed: ${workflow.name}`,
      message: `Finished in ${run.durationMs} ms.`,
      severity: 'success',
      workflowId: workflow.id,
      runId: run.id,
    });
  } else if (run.status === 'failed') {
    callbacks.onNotification({
      title: `Workflow Failed: ${workflow.name}`,
      message: run.error || 'Workflow execution failed.',
      severity: 'error',
      workflowId: workflow.id,
      runId: run.id,
    });
  }

  void processExecutionQueue();
}

async function processExecutionQueue(): Promise<void> {
  if (shuttingDown) return;
  while (
    runningRunIds.size < MAX_CONCURRENT_WORKFLOWS &&
    pendingQueue.length > 0
  ) {
    const next = pendingQueue.shift()!;
    const state = await loadState();
    const wf = state.workflows.find((w) => w.id === next.workflowId);
    const run = state.runs.find((r) => r.id === next.runId);
    if (!wf || !run || run.status === 'cancelled') continue;
    void executeWorkflowRun(
      JSON.parse(JSON.stringify(wf)),
      JSON.parse(JSON.stringify(run))
    );
  }
}

export async function initializeWorkflowEngine(
  cb: WorkflowEngineCallbacks
): Promise<void> {
  callbacks = cb;
  shuttingDown = false;
  if (!initialized) {
    initialized = true;
    // Recover any stale queued/running runs left from previous unclean shutdown
    await mutateState((state) => {
      const now = new Date().toISOString();
      for (const run of state.runs) {
        if (run.status === 'running' || run.status === 'queued') {
          run.status = 'failed';
          run.finishedAt = now;
          run.error = 'Interrupted by previous application shutdown.';
          run.logs.push({
            id: `log-recover-${Date.now()}`,
            timestamp: now,
            level: 'error',
            message: 'Recovered interrupted execution after application restart.',
          });
        }
      }
    });
  }
  await syncAutomationTriggers();
}

export async function syncAutomationTriggers(): Promise<void> {
  // Clear existing interval timers
  for (const timer of intervalTriggerTimers.values()) {
    clearInterval(timer);
  }
  intervalTriggerTimers.clear();

  const state = await loadState();
  for (const wf of state.workflows) {
    if (wf.status !== 'active') continue;
    for (const trg of wf.triggers) {
      if (!trg.enabled) continue;
      if (trg.type === 'interval') {
        const secs = Math.max(10, trg.config.intervalSeconds ?? 60);
        const key = `${wf.id}:${trg.id}`;
        const timer = setInterval(() => {
          void enqueueWorkflowRun(wf.id, 'interval', `Interval (${secs}s)`);
        }, secs * 1000);
        intervalTriggerTimers.set(key, timer);
      }
    }
  }

  refreshWorkspaceFileWatcher(state.workflows);
}

export function refreshWorkspaceFileWatcher(
  workflows?: WorkflowDefinition[]
): void {
  const root = callbacks.getWorkspaceRoot();
  if (watchedRootPath === root && workspaceWatcher && !workflows) {
    return;
  }

  if (workspaceWatcher) {
    workspaceWatcher.close();
    workspaceWatcher = null;
    watchedRootPath = null;
  }

  if (!root || !fsSync.existsSync(root) || shuttingDown) return;

  const checkWatchers = async () => {
    const list = workflows ?? (await loadState()).workflows;
    const activeWatchTriggers = list
      .filter((w) => w.status === 'active')
      .flatMap((w) =>
        w.triggers
          .filter((t) => t.enabled && t.type === 'file-change')
          .map((t) => ({ workflow: w, trigger: t }))
      );

    if (activeWatchTriggers.length === 0) return;

    try {
      watchedRootPath = root;
      workspaceWatcher = fsSync.watch(
        root,
        { recursive: process.platform === 'win32' },
        (_eventType, filename) => {
          if (!filename || shuttingDown) return;
          const normalized = String(filename).replace(/\\/g, '/');
          if (
            normalized.includes('node_modules/') ||
            normalized.includes('.git/') ||
            normalized.startsWith('dist/') ||
            normalized.startsWith('dist-electron/')
          ) {
            return;
          }

          for (const { workflow, trigger } of activeWatchTriggers) {
            const pattern = trigger.config.fileWatchPattern?.trim().toLowerCase();
            if (pattern && !normalized.toLowerCase().includes(pattern)) {
              continue;
            }
            const debounceKey = `${workflow.id}:${trigger.id}`;
            const existingTimer = fileDebounceTimers.get(debounceKey);
            if (existingTimer) clearTimeout(existingTimer);
            const delay = Math.max(200, trigger.config.debounceMs ?? 700);
            fileDebounceTimers.set(
              debounceKey,
              setTimeout(() => {
                fileDebounceTimers.delete(debounceKey);
                void enqueueWorkflowRun(
                  workflow.id,
                  'file-change',
                  `Changed: ${normalized}`,
                  { changedFile: normalized }
                );
              }, delay)
            );
          }
        }
      );
      workspaceWatcher.on('error', () => {
        // Prevent uncaught watcher errors from crashing Main
      });
    } catch {
      workspaceWatcher = null;
      watchedRootPath = null;
    }
  };

  void checkWatchers();
}

export async function listWorkflows(): Promise<WorkflowDefinition[]> {
  const state = await loadState();
  return state.workflows;
}

export async function saveWorkflow(
  workflow: Partial<WorkflowDefinition> & { id?: string; name: string }
): Promise<WorkflowDefinition> {
  const now = new Date().toISOString();
  let saved!: WorkflowDefinition;

  await mutateState((state) => {
    const idx = workflow.id
      ? state.workflows.findIndex((w) => w.id === workflow.id)
      : -1;
    if (idx >= 0) {
      const existing = state.workflows[idx];
      saved = {
        ...existing,
        ...workflow,
        id: existing.id,
        updatedAt: now,
      };
      state.workflows[idx] = saved;
    } else {
      saved = {
        id: workflow.id || `wf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: workflow.name,
        description: workflow.description ?? '',
        status: workflow.status ?? 'active',
        category: workflow.category ?? 'Custom',
        tags: workflow.tags ?? [],
        workspaceScope: workflow.workspaceScope ?? 'active',
        nodes: workflow.nodes ?? [],
        edges: workflow.edges ?? [],
        triggers: workflow.triggers ?? [
          {
            id: `trg-${Date.now()}`,
            type: 'manual',
            name: 'Manual Execution',
            enabled: true,
            config: {},
          },
        ],
        variables: workflow.variables ?? {},
        executionConfig: workflow.executionConfig ?? {
          maxConcurrency: 3,
          defaultTimeoutMs: 30000,
          defaultRetries: 1,
          failureRecovery: 'stop',
        },
        stats: workflow.stats ?? {
          totalRuns: 0,
          successfulRuns: 0,
          failedRuns: 0,
          cancelledRuns: 0,
          avgDurationMs: 0,
          lastRunAt: null,
          lastRunStatus: null,
        },
        createdAt: now,
        updatedAt: now,
      };
      state.workflows.unshift(saved);
    }
  });

  await syncAutomationTriggers();
  callbacks.onWorkflowUpdated(saved);
  return saved;
}

export async function setWorkflowStatus(
  workflowId: string,
  status: WorkflowDefinition['status']
): Promise<WorkflowDefinition> {
  let updated!: WorkflowDefinition;
  await mutateState((state) => {
    const idx = state.workflows.findIndex((w) => w.id === workflowId);
    if (idx === -1) throw new Error(`Workflow "${workflowId}" not found.`);
    state.workflows[idx].status = status;
    state.workflows[idx].updatedAt = new Date().toISOString();
    updated = state.workflows[idx];
  });
  await syncAutomationTriggers();
  callbacks.onWorkflowUpdated(updated);
  if (status === 'paused') {
    callbacks.onNotification({
      title: `Workflow Paused: ${updated.name}`,
      message: 'Automated triggers and schedules for this workflow are paused.',
      severity: 'info',
      workflowId: updated.id,
    });
  }
  return updated;
}

export async function deleteWorkflow(workflowId: string): Promise<void> {
  await mutateState((state) => {
    state.workflows = state.workflows.filter((w) => w.id !== workflowId);
  });
  await syncAutomationTriggers();
}

export async function enqueueWorkflowRun(
  workflowId: string,
  triggerType: WorkflowTriggerType = 'manual',
  triggerDetail = 'Manual execution',
  extraVars: Record<string, unknown> = {},
  retriedFromRunId?: string
): Promise<WorkflowRunRecord> {
  const state = await loadState();
  const wf = state.workflows.find((w) => w.id === workflowId);
  if (!wf) {
    throw new Error(`Workflow "${workflowId}" not found.`);
  }
  if (wf.status === 'paused' && triggerType !== 'manual') {
    throw new Error(`Workflow "${wf.name}" is paused.`);
  }

  const now = new Date().toISOString();
  const nodeResults: Record<string, WorkflowNodeExecutionDetail> = {};
  for (const n of wf.nodes) {
    nodeResults[n.id] = {
      nodeId: n.id,
      nodeLabel: n.label,
      nodeType: n.type,
      status: 'pending',
      attempt: 0,
      startedAt: null,
      finishedAt: null,
      durationMs: 0,
    };
  }

  const run: WorkflowRunRecord = {
    id: `run-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    workflowId: wf.id,
    workflowName: wf.name,
    triggerType,
    triggerDetail,
    status: 'queued',
    queuedAt: now,
    startedAt: null,
    finishedAt: null,
    durationMs: 0,
    nodeResults,
    logs: [
      {
        id: `log-q-${Date.now()}`,
        timestamp: now,
        level: 'info',
        message: `Queued execution (${triggerDetail})`,
      },
    ],
    variables: { ...wf.variables, ...extraVars },
    retriedFromRunId,
  };

  await persistAndEmitRun(run);
  pendingQueue.push({ runId: run.id, workflowId: wf.id });
  void processExecutionQueue();
  return run;
}

export async function cancelWorkflowRun(runId: string): Promise<WorkflowRunRecord | null> {
  const controller = activeRunControllers.get(runId);
  if (controller) {
    controller.abort();
  }

  const queueIdx = pendingQueue.findIndex((q) => q.runId === runId);
  if (queueIdx >= 0) {
    pendingQueue.splice(queueIdx, 1);
  }

  let updated: WorkflowRunRecord | null = null;
  await mutateState((state) => {
    const run = state.runs.find((r) => r.id === runId);
    if (!run) return;
    if (run.status === 'queued' || run.status === 'running') {
      run.status = 'cancelled';
      run.finishedAt = new Date().toISOString();
      run.logs.push({
        id: `log-cancel-${Date.now()}`,
        timestamp: run.finishedAt,
        level: 'warning',
        message: 'Cancellation requested by user.',
      });
      updated = run;
    }
  });
  if (updated) {
    callbacks.onRunUpdated(updated);
  }
  return updated;
}

export async function retryWorkflowRun(runId: string): Promise<WorkflowRunRecord> {
  const state = await loadState();
  const prev = state.runs.find((r) => r.id === runId);
  if (!prev) {
    throw new Error('Workflow run not found.');
  }
  return enqueueWorkflowRun(
    prev.workflowId,
    'manual',
    `Retry of ${prev.id}`,
    prev.variables,
    prev.id
  );
}

export async function listWorkflowRuns(
  workflowId?: string
): Promise<WorkflowRunRecord[]> {
  const state = await loadState();
  if (!workflowId) return state.runs;
  return state.runs.filter((r) => r.workflowId === workflowId);
}

export async function clearWorkflowRuns(): Promise<void> {
  await mutateState((state) => {
    state.runs = state.runs.filter(
      (r) => r.status === 'running' || r.status === 'queued'
    );
  });
}

export async function listWorkflowTemplates(): Promise<WorkflowTemplate[]> {
  const state = await loadState();
  return [...BUILTIN_WORKFLOW_TEMPLATES, ...state.customTemplates];
}

export async function createWorkflowFromTemplate(
  templateId: string,
  customName?: string
): Promise<WorkflowDefinition> {
  const templates = await listWorkflowTemplates();
  const tpl = templates.find((t) => t.id === templateId);
  if (!tpl) {
    throw new Error(`Template "${templateId}" not found.`);
  }
  const wf = instantiateTemplateAsWorkflow(tpl, customName);
  return saveWorkflow(wf);
}

export async function saveWorkflowAsCustomTemplate(
  workflowId: string,
  templateName?: string
): Promise<WorkflowTemplate> {
  const state = await loadState();
  const wf = state.workflows.find((w) => w.id === workflowId);
  if (!wf) {
    throw new Error(`Workflow "${workflowId}" not found.`);
  }
  const tpl: WorkflowTemplate = {
    id: `tpl-custom-${Date.now()}`,
    name: templateName?.trim() || `${wf.name} Template`,
    description: wf.description || 'Custom saved workflow template',
    category: wf.category || 'Custom',
    tags: [...wf.tags],
    isCustom: true,
    nodes: JSON.parse(JSON.stringify(wf.nodes)),
    edges: JSON.parse(JSON.stringify(wf.edges)),
    triggers: JSON.parse(JSON.stringify(wf.triggers)),
    variables: { ...wf.variables },
    executionConfig: { ...wf.executionConfig },
  };
  await mutateState((curr) => {
    curr.customTemplates.unshift(tpl);
  });
  return tpl;
}

export async function deleteCustomTemplate(templateId: string): Promise<void> {
  await mutateState((state) => {
    state.customTemplates = state.customTemplates.filter(
      (t) => t.id !== templateId
    );
  });
}

export function getWorkflowQueueSnapshot(): WorkflowQueueSnapshot {
  return {
    runningRunIds: Array.from(runningRunIds),
    queuedRunIds: pendingQueue.map((q) => q.runId),
    maxConcurrentWorkflows: MAX_CONCURRENT_WORKFLOWS,
  };
}

export async function notifyAutomationEvent(input: {
  kind: 'app-event' | 'project-lifecycle' | 'git-commit' | 'webhook';
  eventName: string;
  detail: string;
  data?: Record<string, unknown>;
}): Promise<WorkflowRunRecord[]> {
  if (shuttingDown) return [];
  const state = await loadState();
  const launched: WorkflowRunRecord[] = [];

  for (const wf of state.workflows) {
    if (wf.status !== 'active') continue;
    const match = wf.triggers.find((t) => {
      if (!t.enabled || t.type !== input.kind) return false;
      if (input.kind === 'app-event') {
        return t.config.appEventName === input.eventName;
      }
      if (input.kind === 'project-lifecycle') {
        return t.config.lifecycleEvent === input.eventName;
      }
      if (input.kind === 'git-commit') {
        const branchFilter = t.config.gitBranchFilter?.trim();
        if (!branchFilter) return true;
        return String(input.data?.branch ?? '') === branchFilter;
      }
      return true;
    });

    if (match) {
      const run = await enqueueWorkflowRun(
        wf.id,
        input.kind,
        `${input.eventName}: ${input.detail}`,
        input.data ?? {}
      );
      launched.push(run);
    }
  }
  return launched;
}

export async function shutdownWorkflowEngine(): Promise<void> {
  shuttingDown = true;
  for (const timer of intervalTriggerTimers.values()) {
    clearInterval(timer);
  }
  intervalTriggerTimers.clear();
  for (const timer of fileDebounceTimers.values()) {
    clearTimeout(timer);
  }
  fileDebounceTimers.clear();
  if (workspaceWatcher) {
    workspaceWatcher.close();
    workspaceWatcher = null;
  }
  for (const controller of activeRunControllers.values()) {
    controller.abort();
  }
  activeRunControllers.clear();
  pendingQueue.length = 0;
  await mutateState((state) => {
    const now = new Date().toISOString();
    for (const run of state.runs) {
      if (run.status === 'running' || run.status === 'queued') {
        run.status = 'cancelled';
        run.finishedAt = now;
        run.error = 'Cancelled on application shutdown.';
      }
    }
  });
}
