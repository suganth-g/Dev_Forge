import React, { useMemo, useState } from 'react';
import {
  Activity,
  Ban,
  CheckCircle2,
  Clock,
  Loader2,
  RotateCw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { WorkflowRunStatus } from '@/types/ide';

const STATUS_BADGE: Record<WorkflowRunStatus, string> = {
  queued: 'bg-elevated text-text-secondary',
  running: 'bg-accent-primary/20 text-accent-primary',
  completed: 'bg-status-success/15 text-status-success',
  failed: 'bg-status-error/15 text-status-error',
  cancelled: 'bg-status-warning/15 text-status-warning',
};

export const ExecutionMonitorPanel: React.FC = () => {
  const workflowRuns = useWorkbenchStore((s) => s.workflowRuns);
  const workflows = useWorkbenchStore((s) => s.workflows);
  const selectedRunId = useWorkbenchStore((s) => s.selectedRunId);
  const selectRunForMonitor = useWorkbenchStore((s) => s.selectRunForMonitor);
  const cancelWorkflowRun = useWorkbenchStore((s) => s.cancelWorkflowRun);
  const retryWorkflowRun = useWorkbenchStore((s) => s.retryWorkflowRun);
  const clearWorkflowRuns = useWorkbenchStore((s) => s.clearWorkflowRuns);

  const [statusFilter, setStatusFilter] = useState<'all' | WorkflowRunStatus>(
    'all'
  );
  const [workflowFilter, setWorkflowFilter] = useState('all');

  const filtered = useMemo(() => {
    return workflowRuns.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (workflowFilter !== 'all' && r.workflowId !== workflowFilter) {
        return false;
      }
      return true;
    });
  }, [workflowRuns, statusFilter, workflowFilter]);

  const selectedRun =
    workflowRuns.find((r) => r.id === selectedRunId) ?? filtered[0] ?? null;

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Filter Toolbar */}
      <div className="px-4 py-2.5 border-b border-border-subtle bg-panel/40 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | WorkflowRunStatus)
            }
            className="h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
          >
            <option value="all">All Statuses</option>
            <option value="running">Running</option>
            <option value="queued">Queued</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <select
            value={workflowFilter}
            onChange={(e) => setWorkflowFilter(e.target.value)}
            className="h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary max-w-[200px]"
          >
            <option value="all">All Workflows</option>
            {workflows.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => void clearWorkflowRuns()}
          className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded text-xs border border-border-subtle bg-app hover:bg-hover text-text-secondary hover:text-status-error"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear History</span>
        </button>
      </div>

      {/* Main Split: Executions List | Run Inspector */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border-subtle overflow-hidden">
        {/* Left List */}
        <div className="lg:col-span-4 overflow-y-auto p-3 space-y-2">
          {filtered.length === 0 ? (
            <p className="p-8 text-center text-xs text-text-muted">
              No workflow executions match the filter.
            </p>
          ) : (
            filtered.map((run) => {
              const active = selectedRun?.id === run.id;
              return (
                <div
                  key={run.id}
                  onClick={() => selectRunForMonitor(run.id)}
                  className={`p-3 rounded-lg border cursor-pointer transition-colors space-y-1.5 ${
                    active
                      ? 'border-accent-primary bg-active'
                      : 'border-border-subtle bg-panel hover:border-border-strong'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-text-primary truncate">
                      {run.status === 'running' ? (
                        <Loader2 className="w-3.5 h-3.5 text-accent-primary animate-spin shrink-0" />
                      ) : run.status === 'completed' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-status-success shrink-0" />
                      ) : run.status === 'failed' ? (
                        <XCircle className="w-3.5 h-3.5 text-status-error shrink-0" />
                      ) : (
                        <Clock className="w-3.5 h-3.5 text-text-muted shrink-0" />
                      )}
                      <span className="truncate">{run.workflowName}</span>
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium uppercase ${STATUS_BADGE[run.status]}`}
                    >
                      {run.status}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[10px] font-mono text-text-muted">
                    <span className="truncate">{run.triggerType}</span>
                    <span>
                      {run.durationMs} ms ·{' '}
                      {new Date(run.queuedAt).toLocaleTimeString()}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Detailed Inspection */}
        <div className="lg:col-span-8 overflow-y-auto p-5">
          {selectedRun ? (
            <div className="space-y-5">
              {/* Summary Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-border-subtle">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold text-text-primary">
                      {selectedRun.workflowName}
                    </h2>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${STATUS_BADGE[selectedRun.status]}`}
                    >
                      {selectedRun.status}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-text-secondary mt-1">
                    Trigger: {selectedRun.triggerDetail} · Duration:{' '}
                    {selectedRun.durationMs} ms · Run ID: {selectedRun.id}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {(selectedRun.status === 'running' ||
                    selectedRun.status === 'queued') && (
                    <button
                      type="button"
                      onClick={() => void cancelWorkflowRun(selectedRun.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold border border-status-error/40 text-status-error hover:bg-status-error/10"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Cancel Run</span>
                    </button>
                  )}

                  {(selectedRun.status === 'failed' ||
                    selectedRun.status === 'cancelled' ||
                    selectedRun.status === 'completed') && (
                    <button
                      type="button"
                      onClick={() => void retryWorkflowRun(selectedRun.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-accent-primary text-[#0D1117] hover:opacity-90"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>
                        {selectedRun.status === 'failed'
                          ? 'Retry Failed Run'
                          : 'Re-run'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {selectedRun.error && (
                <div className="p-3 rounded-md border border-status-error/40 bg-status-error/10 text-xs font-mono text-status-error">
                  {selectedRun.error}
                </div>
              )}

              {/* Node-level Execution Details */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-accent-primary" />
                  <span>Node-Level Execution Details</span>
                </h3>

                <div className="space-y-2">
                  {Object.values(selectedRun.nodeResults).map((nr) => (
                    <div
                      key={nr.nodeId}
                      className="p-3 rounded-lg border border-border-subtle bg-panel space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono uppercase bg-app border border-border-subtle text-text-muted">
                            {nr.nodeType}
                          </span>
                          <span className="text-xs font-semibold text-text-primary truncate">
                            {nr.nodeLabel}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 text-[11px] font-mono shrink-0">
                          <span className="text-text-muted">
                            Attempt #{nr.attempt}
                          </span>
                          <span className="text-text-secondary">
                            {nr.durationMs} ms
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] uppercase ${
                              nr.status === 'completed'
                                ? 'bg-status-success/15 text-status-success'
                                : nr.status === 'failed'
                                  ? 'bg-status-error/15 text-status-error'
                                  : nr.status === 'running' ||
                                      nr.status === 'retrying'
                                    ? 'bg-accent-primary/20 text-accent-primary'
                                    : 'bg-app text-text-muted'
                            }`}
                          >
                            {nr.status}
                          </span>
                        </div>
                      </div>

                      {nr.error && (
                        <p className="text-[11px] font-mono text-status-error">
                          Error: {nr.error}
                        </p>
                      )}

                      {nr.output !== undefined && nr.output !== null && (
                        <pre className="p-2 rounded border border-border-subtle bg-app font-mono text-[11px] text-text-secondary overflow-x-auto max-h-36">
                          {JSON.stringify(nr.output, null, 2)}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Execution Logs */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                  Execution Logs ({selectedRun.logs.length})
                </h3>
                <div className="p-3 rounded-lg border border-border-subtle bg-panel font-mono text-[11px] space-y-1 max-h-64 overflow-y-auto">
                  {selectedRun.logs.map((log) => (
                    <p
                      key={log.id}
                      className={
                        log.level === 'error'
                          ? 'text-status-error'
                          : log.level === 'warning'
                            ? 'text-status-warning'
                            : log.level === 'success'
                              ? 'text-status-success'
                              : 'text-text-secondary'
                      }
                    >
                      [{new Date(log.timestamp).toLocaleTimeString()}]{' '}
                      {log.nodeLabel ? `[${log.nodeLabel}] ` : ''}
                      {log.message}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-text-muted">
              Select a workflow run to inspect logs and node execution details.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
