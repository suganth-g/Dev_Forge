import {
  WorkflowDefinition,
  WorkflowNode,
  WorkflowValidationIssue,
  WorkflowValidationResult,
} from './phase6Types';

function hasCycle(nodes: WorkflowNode[], edges: WorkflowDefinition['edges']): boolean {
  const adj = new Map<string, string[]>();
  for (const n of nodes) adj.set(n.id, []);
  for (const e of edges) {
    if (adj.has(e.source)) {
      adj.get(e.source)!.push(e.target);
    }
  }

  const state = new Map<string, 0 | 1 | 2>(); // 0=unvisited, 1=visiting, 2=visited
  const dfs = (id: string): boolean => {
    state.set(id, 1);
    for (const next of adj.get(id) ?? []) {
      const st = state.get(next) ?? 0;
      if (st === 1) return true;
      if (st === 0 && dfs(next)) return true;
    }
    state.set(id, 2);
    return false;
  };

  for (const n of nodes) {
    if ((state.get(n.id) ?? 0) === 0 && dfs(n.id)) {
      return true;
    }
  }
  return false;
}

export function validateWorkflowGraph(
  workflow: Pick<WorkflowDefinition, 'name' | 'nodes' | 'edges' | 'triggers'>
): WorkflowValidationResult {
  const errors: WorkflowValidationIssue[] = [];
  const warnings: WorkflowValidationIssue[] = [];

  if (!workflow.name.trim()) {
    errors.push({ message: 'Workflow name is required.' });
  }

  if (workflow.nodes.length === 0) {
    errors.push({ message: 'Workflow must contain at least a Start and End node.' });
    return { valid: false, errors, warnings };
  }

  const nodeIds = new Set(workflow.nodes.map((n) => n.id));
  const startNodes = workflow.nodes.filter((n) => n.type === 'start');
  const endNodes = workflow.nodes.filter((n) => n.type === 'end');

  if (startNodes.length === 0) {
    errors.push({ message: 'Workflow requires at least one Start node.' });
  } else if (startNodes.length > 1) {
    warnings.push({
      message: 'Multiple Start nodes found; all Start nodes will execute on run.',
    });
  }

  if (endNodes.length === 0) {
    errors.push({ message: 'Workflow requires at least one End node.' });
  }

  for (const edge of workflow.edges) {
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
      errors.push({
        edgeId: edge.id,
        message: 'Edge references a non-existent source or target node.',
      });
    }
    if (edge.source === edge.target) {
      errors.push({
        edgeId: edge.id,
        nodeId: edge.source,
        message: 'Self-loop edges are not allowed.',
      });
    }
  }

  if (hasCycle(workflow.nodes, workflow.edges)) {
    errors.push({
      message:
        'Workflow graph contains a cycle. Execution graphs must be acyclic (DAG).',
    });
  }

  // Reachability from Start nodes
  if (startNodes.length > 0) {
    const visited = new Set<string>();
    const queue = startNodes.map((n) => n.id);
    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (visited.has(curr)) continue;
      visited.add(curr);
      for (const e of workflow.edges) {
        if (e.source === curr && !visited.has(e.target)) {
          queue.push(e.target);
        }
      }
    }

    for (const node of workflow.nodes) {
      if (!visited.has(node.id)) {
        warnings.push({
          nodeId: node.id,
          message: `Node "${node.label}" is unreachable from any Start node.`,
        });
      }
    }

    const reachableEnd = endNodes.some((n) => visited.has(n.id));
    if (endNodes.length > 0 && !reachableEnd) {
      errors.push({
        message: 'No End node is reachable from a Start node.',
      });
    }
  }

  // Per-node config validation
  for (const node of workflow.nodes) {
    if (!node.label.trim()) {
      errors.push({
        nodeId: node.id,
        message: `Node (${node.type}) must have a non-empty label.`,
      });
    }

    const outgoing = workflow.edges.filter((e) => e.source === node.id);

    if (node.type === 'condition') {
      if (!node.config.leftOperand?.trim()) {
        errors.push({
          nodeId: node.id,
          message: `Condition node "${node.label}" requires a left operand expression.`,
        });
      }
      if (outgoing.length === 0) {
        warnings.push({
          nodeId: node.id,
          message: `Condition node "${node.label}" has no outgoing branches.`,
        });
      }
    }

    if (node.type === 'decision') {
      if (!node.config.decisionExpression?.trim()) {
        errors.push({
          nodeId: node.id,
          message: `Decision node "${node.label}" requires a decision expression.`,
        });
      }
      if (outgoing.length === 0) {
        warnings.push({
          nodeId: node.id,
          message: `Decision node "${node.label}" has no outgoing branch edges.`,
        });
      }
    }

    if (node.type === 'delay') {
      const ms = node.config.delayMs ?? 0;
      if (ms < 0 || ms > 300_000) {
        errors.push({
          nodeId: node.id,
          message: `Delay node "${node.label}" must be between 0 and 300000 ms.`,
        });
      }
    }

    if (node.type === 'http') {
      const rawUrl = node.config.httpUrl?.trim() ?? '';
      if (!rawUrl) {
        errors.push({
          nodeId: node.id,
          message: `HTTP Request node "${node.label}" requires a target URL.`,
        });
      } else {
        try {
          const parsed = new URL(rawUrl);
          if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            errors.push({
              nodeId: node.id,
              message: `HTTP node "${node.label}" only allows http:// or https:// URLs.`,
            });
          }
        } catch {
          if (!rawUrl.startsWith('{{')) {
            errors.push({
              nodeId: node.id,
              message: `HTTP node "${node.label}" has an invalid URL.`,
            });
          }
        }
      }
    }

    if (node.type === 'script') {
      const mode = node.config.scriptMode ?? 'sandbox-js';
      if (mode === 'approved-npm-script') {
        const sName = node.config.npmScriptName?.trim() ?? '';
        if (!sName || !/^[a-zA-Z0-9:_-]+$/.test(sName)) {
          errors.push({
            nodeId: node.id,
            message: `Script node "${node.label}" requires a valid package.json script name.`,
          });
        }
      } else if (!node.config.scriptCode?.trim()) {
        errors.push({
          nodeId: node.id,
          message: `Script node "${node.label}" requires sandbox JS code.`,
        });
      }
    }

    if (node.type === 'git' && node.config.gitOperation === 'commit') {
      if (!node.config.gitCommitMessage?.trim()) {
        errors.push({
          nodeId: node.id,
          message: `Git commit node "${node.label}" requires a commit message.`,
        });
      }
    }

    if (node.type === 'git' && node.config.gitOperation === 'create-branch') {
      if (!node.config.gitBranchName?.trim()) {
        errors.push({
          nodeId: node.id,
          message: `Git branch node "${node.label}" requires a branch name.`,
        });
      }
    }

    if (node.type === 'file') {
      const op = node.config.fileOperation ?? 'exists';
      if (op !== 'list' && !node.config.filePath?.trim()) {
        errors.push({
          nodeId: node.id,
          message: `File node "${node.label}" requires a workspace file path.`,
        });
      }
      if (op === 'copy' && !node.config.fileTargetPath?.trim()) {
        errors.push({
          nodeId: node.id,
          message: `File copy node "${node.label}" requires a target path.`,
        });
      }
    }

    if (node.type === 'notification' && !node.config.notificationTitle?.trim()) {
      errors.push({
        nodeId: node.id,
        message: `Notification node "${node.label}" requires a title.`,
      });
    }
  }

  // Trigger validation
  for (const trigger of workflow.triggers) {
    if (trigger.type === 'interval') {
      const secs = trigger.config.intervalSeconds ?? 0;
      if (secs < 10) {
        errors.push({
          message: `Interval trigger "${trigger.name}" must be at least 10 seconds.`,
        });
      }
    }
    if (trigger.type === 'file-change' && !trigger.config.fileWatchPattern?.trim()) {
      warnings.push({
        message: `File-change trigger "${trigger.name}" has no filter pattern and will watch all workspace files.`,
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
