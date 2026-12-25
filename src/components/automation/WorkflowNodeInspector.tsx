import React from 'react';
import { Trash2 } from 'lucide-react';
import {
  HttpMethod,
  WorkflowActionKind,
  WorkflowConditionOperator,
  WorkflowEdge,
  WorkflowEdgeCondition,
  WorkflowFileOperation,
  WorkflowGitOperation,
  WorkflowNode,
  WorkflowScriptMode,
} from '@/types/ide';

interface WorkflowNodeInspectorProps {
  node: WorkflowNode | null;
  edge: WorkflowEdge | null;
  allNodes: WorkflowNode[];
  onChangeNode: (updated: WorkflowNode) => void;
  onDeleteNode: (nodeId: string) => void;
  onChangeEdge: (updated: WorkflowEdge) => void;
  onDeleteEdge: (edgeId: string) => void;
  onAddEdge: (source: string, target: string) => void;
}

export const WorkflowNodeInspector: React.FC<WorkflowNodeInspectorProps> = ({
  node,
  edge,
  allNodes,
  onChangeNode,
  onDeleteNode,
  onChangeEdge,
  onDeleteEdge,
  onAddEdge,
}) => {
  const [connectTargetId, setConnectTargetId] = React.useState('');

  if (edge) {
    const srcNode = allNodes.find((n) => n.id === edge.source);
    const dstNode = allNodes.find((n) => n.id === edge.target);

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-text-primary">
              Edge Configuration
            </p>
            <p className="text-[11px] font-mono text-text-muted">
              {srcNode?.label ?? edge.source} → {dstNode?.label ?? edge.target}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onDeleteEdge(edge.id)}
            className="p-1.5 rounded border border-status-error/40 text-status-error hover:bg-status-error/10"
            title="Delete Edge"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div>
          <label className="block text-[11px] text-text-secondary mb-1">
            Routing Condition
          </label>
          <select
            value={edge.condition}
            onChange={(e) =>
              onChangeEdge({
                ...edge,
                condition: e.target.value as WorkflowEdgeCondition,
              })
            }
            className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
          >
            <option value="always">Always (Sequential / Parallel)</option>
            <option value="true">Condition True</option>
            <option value="false">Condition False</option>
            <option value="branch">Decision Branch Match</option>
          </select>
        </div>

        {edge.condition === 'branch' && (
          <div>
            <label className="block text-[11px] text-text-secondary mb-1">
              Branch Value (e.g. staging, production, default)
            </label>
            <input
              type="text"
              value={edge.branchValue ?? ''}
              onChange={(e) =>
                onChangeEdge({ ...edge, branchValue: e.target.value })
              }
              className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
            />
          </div>
        )}

        <div>
          <label className="block text-[11px] text-text-secondary mb-1">
            Edge Label
          </label>
          <input
            type="text"
            value={edge.label ?? ''}
            onChange={(e) => onChangeEdge({ ...edge, label: e.target.value })}
            placeholder="Optional edge label"
            className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
          />
        </div>
      </div>
    );
  }

  if (!node) {
    return (
      <div className="p-4 text-center text-xs text-text-muted">
        Select a node or edge on the canvas to configure its properties, retries,
        and timeout.
      </div>
    );
  }

  const updateCfg = (patch: Partial<WorkflowNode['config']>) =>
    onChangeNode({
      ...node,
      config: { ...node.config, ...patch },
    });

  const retry = node.retryPolicy ?? {
    maxRetries: 0,
    retryDelayMs: 400,
    backoffMultiplier: 2,
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-active text-accent-primary">
            {node.type}
          </span>
          <p className="text-xs font-semibold text-text-primary mt-1">
            {node.label}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onDeleteNode(node.id)}
          className="p-1.5 rounded border border-status-error/40 text-status-error hover:bg-status-error/10"
          title="Delete Node"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      <div>
        <label className="block text-[11px] text-text-secondary mb-1">
          Node Label
        </label>
        <input
          type="text"
          value={node.label}
          onChange={(e) => onChangeNode({ ...node, label: e.target.value })}
          className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
        />
      </div>

      {/* Connect Outgoing Edge Helper */}
      <div className="p-2.5 rounded border border-border-subtle bg-app space-y-1.5">
        <label className="block text-[10px] uppercase tracking-wider text-text-muted font-semibold">
          Connect To Target Node
        </label>
        <div className="flex gap-1.5">
          <select
            value={connectTargetId}
            onChange={(e) => setConnectTargetId(e.target.value)}
            className="flex-1 h-7 px-2 rounded border border-border-subtle bg-panel text-xs text-text-primary"
          >
            <option value="">Select target node...</option>
            {allNodes
              .filter((n) => n.id !== node.id)
              .map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label} ({n.type})
                </option>
              ))}
          </select>
          <button
            type="button"
            disabled={!connectTargetId}
            onClick={() => {
              if (connectTargetId) {
                onAddEdge(node.id, connectTargetId);
                setConnectTargetId('');
              }
            }}
            className="px-2.5 h-7 rounded text-[11px] font-semibold bg-accent-primary text-[#0D1117] disabled:opacity-40"
          >
            Link
          </button>
        </div>
      </div>

      {/* Node-Type Specific Fields */}
      {node.type === 'action' && (
        <div>
          <label className="block text-[11px] text-text-secondary mb-1">
            Built-in Action
          </label>
          <select
            value={node.config.actionKind ?? 'health-snapshot'}
            onChange={(e) =>
              updateCfg({ actionKind: e.target.value as WorkflowActionKind })
            }
            className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
          >
            <option value="health-snapshot">System Health Snapshot</option>
            <option value="backup-workspace">Backup Active Workspace</option>
            <option value="refresh-git">Refresh Git Status</option>
            <option value="check-extension-updates">
              Check Extension Updates
            </option>
            <option value="sync-vscode-settings">
              Read .vscode/settings.json
            </option>
          </select>
        </div>
      )}

      {node.type === 'condition' && (
        <div className="space-y-2">
          <div>
            <label className="block text-[11px] text-text-secondary mb-1">
              Left Operand (supports {'{{lastOutput.x}}'} or {'{{vars.x}}'})
            </label>
            <input
              type="text"
              value={node.config.leftOperand ?? ''}
              onChange={(e) => updateCfg({ leftOperand: e.target.value })}
              placeholder="{{lastOutput.status}}"
              className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
            />
          </div>
          <div>
            <label className="block text-[11px] text-text-secondary mb-1">
              Operator
            </label>
            <select
              value={node.config.operator ?? 'truthy'}
              onChange={(e) =>
                updateCfg({
                  operator: e.target.value as WorkflowConditionOperator,
                })
              }
              className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
            >
              <option value="truthy">Is Truthy</option>
              <option value="equals">Equals</option>
              <option value="not_equals">Not Equals</option>
              <option value="contains">Contains</option>
              <option value="gt">Greater Than (&gt;)</option>
              <option value="lt">Less Than (&lt;)</option>
            </select>
          </div>
          {node.config.operator !== 'truthy' && (
            <div>
              <label className="block text-[11px] text-text-secondary mb-1">
                Right Operand
              </label>
              <input
                type="text"
                value={node.config.rightOperand ?? ''}
                onChange={(e) => updateCfg({ rightOperand: e.target.value })}
                placeholder="200"
                className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
              />
            </div>
          )}
        </div>
      )}

      {node.type === 'decision' && (
        <div className="space-y-2">
          <div>
            <label className="block text-[11px] text-text-secondary mb-1">
              Decision Expression
            </label>
            <input
              type="text"
              value={node.config.decisionExpression ?? ''}
              onChange={(e) =>
                updateCfg({ decisionExpression: e.target.value })
              }
              placeholder="{{vars.targetEnv}}"
              className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
            />
          </div>
          <div>
            <label className="block text-[11px] text-text-secondary mb-1">
              Expected Branches (comma-separated)
            </label>
            <input
              type="text"
              value={(node.config.decisionBranches ?? ['default']).join(', ')}
              onChange={(e) =>
                updateCfg({
                  decisionBranches: e.target.value
                    .split(',')
                    .map((b) => b.trim())
                    .filter(Boolean),
                })
              }
              className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
            />
          </div>
        </div>
      )}

      {node.type === 'delay' && (
        <div>
          <label className="block text-[11px] text-text-secondary mb-1">
            Delay Duration (ms, 0–300000)
          </label>
          <input
            type="number"
            min={0}
            max={300000}
            value={node.config.delayMs ?? 500}
            onChange={(e) =>
              updateCfg({ delayMs: Math.max(0, Number(e.target.value) || 0) })
            }
            className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
          />
        </div>
      )}

      {node.type === 'http' && (
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-2">
            <select
              value={node.config.httpMethod ?? 'GET'}
              onChange={(e) =>
                updateCfg({ httpMethod: e.target.value as HttpMethod })
              }
              className="h-8 px-2 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
            >
              {(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as HttpMethod[]).map(
                (m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                )
              )}
            </select>
            <input
              type="text"
              value={node.config.httpUrl ?? ''}
              onChange={(e) => updateCfg({ httpUrl: e.target.value })}
              placeholder="https://api.github.com/zen"
              className="col-span-2 h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
            />
          </div>
          <div>
            <label className="block text-[11px] text-text-secondary mb-1">
              Bearer Auth Env Var (optional)
            </label>
            <input
              type="text"
              value={node.config.httpAuthEnvVar ?? ''}
              onChange={(e) => updateCfg({ httpAuthEnvVar: e.target.value })}
              placeholder="GITHUB_TOKEN"
              className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
            />
          </div>
          <div>
            <label className="block text-[11px] text-text-secondary mb-1">
              Request Body (JSON)
            </label>
            <textarea
              rows={3}
              value={node.config.httpBody ?? ''}
              onChange={(e) => updateCfg({ httpBody: e.target.value })}
              className="w-full p-2 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary resize-none"
            />
          </div>
        </div>
      )}

      {node.type === 'script' && (
        <div className="space-y-2">
          <div>
            <label className="block text-[11px] text-text-secondary mb-1">
              Execution Sandbox Mode
            </label>
            <select
              value={node.config.scriptMode ?? 'sandbox-js'}
              onChange={(e) =>
                updateCfg({ scriptMode: e.target.value as WorkflowScriptMode })
              }
              className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
            >
              <option value="sandbox-js">
                Isolated JS Sandbox (node:vm, no FS/network)
              </option>
              <option value="approved-npm-script">
                Approved Workspace package.json Script
              </option>
            </select>
          </div>

          {(node.config.scriptMode ?? 'sandbox-js') === 'approved-npm-script' ? (
            <div>
              <label className="block text-[11px] text-text-secondary mb-1">
                package.json Script Name
              </label>
              <input
                type="text"
                value={node.config.npmScriptName ?? ''}
                onChange={(e) => updateCfg({ npmScriptName: e.target.value })}
                placeholder="build or typecheck"
                className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
              />
            </div>
          ) : (
            <div>
              <label className="block text-[11px] text-text-secondary mb-1">
                Sandboxed JS Code (return output value)
              </label>
              <textarea
                rows={4}
                value={node.config.scriptCode ?? ''}
                onChange={(e) => updateCfg({ scriptCode: e.target.value })}
                placeholder='log("Running", workspaceName); return { ok: true };'
                className="w-full p-2 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary resize-none"
              />
            </div>
          )}
        </div>
      )}

      {node.type === 'notification' && (
        <div className="space-y-2">
          <input
            type="text"
            value={node.config.notificationTitle ?? ''}
            onChange={(e) => updateCfg({ notificationTitle: e.target.value })}
            placeholder="Notification Title"
            className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
          />
          <textarea
            rows={2}
            value={node.config.notificationMessage ?? ''}
            onChange={(e) =>
              updateCfg({ notificationMessage: e.target.value })
            }
            placeholder="Notification message..."
            className="w-full p-2 rounded border border-border-subtle bg-app text-xs text-text-primary resize-none"
          />
          <select
            value={node.config.notificationSeverity ?? 'info'}
            onChange={(e) =>
              updateCfg({
                notificationSeverity: e.target.value as
                  | 'info'
                  | 'success'
                  | 'warning'
                  | 'error',
              })
            }
            className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
          >
            <option value="info">Info</option>
            <option value="success">Success</option>
            <option value="warning">Warning</option>
            <option value="error">Error</option>
          </select>
          <label className="flex items-center justify-between text-xs text-text-secondary cursor-pointer">
            <span>Forward to Webhooks</span>
            <input
              type="checkbox"
              checked={Boolean(node.config.notificationDispatchWebhook)}
              onChange={(e) =>
                updateCfg({ notificationDispatchWebhook: e.target.checked })
              }
              className="accent-accent-primary"
            />
          </label>
        </div>
      )}

      {node.type === 'git' && (
        <div className="space-y-2">
          <select
            value={node.config.gitOperation ?? 'status'}
            onChange={(e) =>
              updateCfg({ gitOperation: e.target.value as WorkflowGitOperation })
            }
            className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
          >
            <option value="status">Git Status</option>
            <option value="stage-all">Stage All Changes</option>
            <option value="commit">Commit Staged</option>
            <option value="fetch">Fetch Remote</option>
            <option value="create-branch">Create Branch</option>
          </select>
          {node.config.gitOperation === 'commit' && (
            <input
              type="text"
              value={node.config.gitCommitMessage ?? ''}
              onChange={(e) => updateCfg({ gitCommitMessage: e.target.value })}
              placeholder="Commit message"
              className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
            />
          )}
          {node.config.gitOperation === 'create-branch' && (
            <input
              type="text"
              value={node.config.gitBranchName ?? ''}
              onChange={(e) => updateCfg({ gitBranchName: e.target.value })}
              placeholder="feature/automated-branch"
              className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
            />
          )}
        </div>
      )}

      {node.type === 'file' && (
        <div className="space-y-2">
          <select
            value={node.config.fileOperation ?? 'exists'}
            onChange={(e) =>
              updateCfg({
                fileOperation: e.target.value as WorkflowFileOperation,
              })
            }
            className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
          >
            <option value="exists">Check File Exists</option>
            <option value="read">Read File</option>
            <option value="write">Write File</option>
            <option value="append">Append to File</option>
            <option value="list">List Directory</option>
            <option value="copy">Copy File</option>
          </select>
          <input
            type="text"
            value={node.config.filePath ?? ''}
            onChange={(e) => updateCfg({ filePath: e.target.value })}
            placeholder="Relative workspace path (e.g. package.json)"
            className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
          />
          {node.config.fileOperation === 'copy' && (
            <input
              type="text"
              value={node.config.fileTargetPath ?? ''}
              onChange={(e) => updateCfg({ fileTargetPath: e.target.value })}
              placeholder="Target relative path"
              className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
            />
          )}
          {(node.config.fileOperation === 'write' ||
            node.config.fileOperation === 'append') && (
            <textarea
              rows={3}
              value={node.config.fileContent ?? ''}
              onChange={(e) => updateCfg({ fileContent: e.target.value })}
              placeholder="File content..."
              className="w-full p-2 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary resize-none"
            />
          )}
        </div>
      )}

      {/* Resilience: Timeout, Retries & Continue on Error */}
      <div className="pt-3 border-t border-border-subtle space-y-2">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
          Timeout &amp; Retry Policy
        </p>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[10px] text-text-muted mb-0.5">
              Timeout (ms)
            </label>
            <input
              type="number"
              min={500}
              max={300000}
              value={node.timeoutMs ?? 30000}
              onChange={(e) =>
                onChangeNode({
                  ...node,
                  timeoutMs: Number(e.target.value) || 30000,
                })
              }
              className="w-full h-7 px-2 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
            />
          </div>
          <div>
            <label className="block text-[10px] text-text-muted mb-0.5">
              Max Retries
            </label>
            <input
              type="number"
              min={0}
              max={5}
              value={retry.maxRetries}
              onChange={(e) =>
                onChangeNode({
                  ...node,
                  retryPolicy: {
                    ...retry,
                    maxRetries: Math.max(0, Number(e.target.value) || 0),
                  },
                })
              }
              className="w-full h-7 px-2 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
            />
          </div>
        </div>
        <label className="flex items-center justify-between text-xs text-text-secondary cursor-pointer pt-1">
          <span>Continue on Node Error</span>
          <input
            type="checkbox"
            checked={Boolean(node.continueOnError)}
            onChange={(e) =>
              onChangeNode({ ...node, continueOnError: e.target.checked })
            }
            className="accent-accent-primary"
          />
        </label>
      </div>
    </div>
  );
};
