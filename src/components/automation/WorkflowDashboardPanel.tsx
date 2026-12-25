import React, { useMemo, useState } from 'react';
import {
  Activity,
  BookmarkPlus,
  CheckCircle2,
  Clock,
  Copy,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  Workflow,
  XCircle,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { WorkflowDefinition, WorkflowStatus } from '@/types/ide';

export const WorkflowDashboardPanel: React.FC = () => {
  const workflows = useWorkbenchStore((s) => s.workflows);
  const workflowRuns = useWorkbenchStore((s) => s.workflowRuns);
  const workflowQueue = useWorkbenchStore((s) => s.workflowQueue);

  const saveWorkflow = useWorkbenchStore((s) => s.saveWorkflow);
  const setWorkflowStatus = useWorkbenchStore((s) => s.setWorkflowStatus);
  const deleteWorkflow = useWorkbenchStore((s) => s.deleteWorkflow);
  const runWorkflow = useWorkbenchStore((s) => s.runWorkflow);
  const selectWorkflowForBuilder = useWorkbenchStore(
    (s) => s.selectWorkflowForBuilder
  );
  const selectRunForMonitor = useWorkbenchStore((s) => s.selectRunForMonitor);
  const saveWorkflowAsTemplate = useWorkbenchStore(
    (s) => s.saveWorkflowAsTemplate
  );
  const setAutomationSection = useWorkbenchStore((s) => s.setAutomationSection);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | WorkflowStatus>(
    'all'
  );
  const [categoryFilter, setCategoryFilter] = useState('All');

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const wf of workflows) {
      if (wf.category) set.add(wf.category);
    }
    return Array.from(set);
  }, [workflows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return workflows.filter((wf) => {
      if (statusFilter !== 'all' && wf.status !== statusFilter) return false;
      if (categoryFilter !== 'All' && wf.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        wf.name.toLowerCase().includes(q) ||
        wf.description.toLowerCase().includes(q) ||
        wf.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [workflows, query, statusFilter, categoryFilter]);

  const activeCount = workflows.filter((w) => w.status === 'active').length;
  const pausedCount = workflows.filter((w) => w.status === 'paused').length;
  const failedWorkflowsCount = workflows.filter(
    (w) => w.stats.lastRunStatus === 'failed' || w.stats.failedRuns > 0
  ).length;
  const successfulRunsCount = workflowRuns.filter(
    (r) => r.status === 'completed'
  ).length;
  const failedRunsCount = workflowRuns.filter(
    (r) => r.status === 'failed'
  ).length;
  const totalMeasuredRuns = successfulRunsCount + failedRunsCount;
  const successRate =
    totalMeasuredRuns > 0
      ? Math.round((successfulRunsCount / totalMeasuredRuns) * 100)
      : 100;

  const createBlankWorkflow = async () => {
    const created = await saveWorkflow({
      name: `New Workflow ${workflows.length + 1}`,
      description: 'Custom automation workflow',
      status: 'active',
      category: 'Custom',
      tags: ['custom'],
      nodes: [
        {
          id: 'n-start',
          type: 'start',
          label: 'Start',
          position: { x: 80, y: 150 },
          config: {},
        },
        {
          id: 'n-action',
          type: 'action',
          label: 'Health Snapshot',
          position: { x: 320, y: 150 },
          config: { actionKind: 'health-snapshot' },
        },
        {
          id: 'n-end',
          type: 'end',
          label: 'End',
          position: { x: 560, y: 150 },
          config: {},
        },
      ],
      edges: [
        { id: 'e-1', source: 'n-start', target: 'n-action', condition: 'always' },
        { id: 'e-2', source: 'n-action', target: 'n-end', condition: 'always' },
      ],
    });
    if (created) {
      selectWorkflowForBuilder(created.id);
    }
  };

  const duplicateWorkflow = async (wf: WorkflowDefinition) => {
    await saveWorkflow({
      name: `${wf.name} (Copy)`,
      description: wf.description,
      status: 'draft',
      category: wf.category,
      tags: [...wf.tags],
      workspaceScope: wf.workspaceScope,
      nodes: JSON.parse(JSON.stringify(wf.nodes)),
      edges: JSON.parse(JSON.stringify(wf.edges)),
      triggers: JSON.parse(JSON.stringify(wf.triggers)),
      variables: { ...wf.variables },
      executionConfig: { ...wf.executionConfig },
    });
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* KPI Metrics Row */}
      <div className="p-4 border-b border-border-subtle bg-panel/40 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <div className="p-3 rounded-md border border-border-subtle bg-panel">
          <p className="text-[10px] uppercase tracking-wider text-text-muted font-semibold">
            Total Workflows
          </p>
          <p className="text-lg font-semibold font-mono text-text-primary mt-0.5">
            {workflows.length}
          </p>
        </div>
        <div className="p-3 rounded-md border border-border-subtle bg-panel">
          <p className="text-[10px] uppercase tracking-wider text-text-muted font-semibold">
            Active
          </p>
          <p className="text-lg font-semibold font-mono text-status-success mt-0.5">
            {activeCount}
          </p>
        </div>
        <div className="p-3 rounded-md border border-border-subtle bg-panel">
          <p className="text-[10px] uppercase tracking-wider text-text-muted font-semibold">
            Paused
          </p>
          <p className="text-lg font-semibold font-mono text-status-warning mt-0.5">
            {pausedCount}
          </p>
        </div>
        <div className="p-3 rounded-md border border-border-subtle bg-panel">
          <p className="text-[10px] uppercase tracking-wider text-text-muted font-semibold">
            Failed Workflows
          </p>
          <p className="text-lg font-semibold font-mono text-status-error mt-0.5">
            {failedWorkflowsCount}
          </p>
        </div>
        <div className="p-3 rounded-md border border-border-subtle bg-panel">
          <p className="text-[10px] uppercase tracking-wider text-text-muted font-semibold">
            Successful Runs
          </p>
          <p className="text-lg font-semibold font-mono text-accent-primary mt-0.5">
            {successfulRunsCount}
          </p>
        </div>
        <div className="p-3 rounded-md border border-border-subtle bg-panel">
          <p className="text-[10px] uppercase tracking-wider text-text-muted font-semibold">
            Success Rate / Queue
          </p>
          <p className="text-sm font-semibold font-mono text-text-primary mt-1">
            {successRate}% · {workflowQueue.runningRunIds.length}/
            {workflowQueue.maxConcurrentWorkflows} active
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="px-4 py-3 border-b border-border-subtle bg-panel/20 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="flex items-center gap-2 px-2.5 h-8 rounded border border-border-subtle bg-app focus-within:border-accent-primary min-w-[220px] flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-text-muted shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search workflows by name or tag..."
              className="w-full bg-transparent text-xs text-text-primary placeholder:text-text-muted focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | WorkflowStatus)
            }
            className="h-8 px-2.5 rounded border border-border-subtle bg-panel text-xs text-text-primary"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="draft">Draft</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-8 px-2.5 rounded border border-border-subtle bg-panel text-xs text-text-primary"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAutomationSection('templates')}
            className="px-3 h-8 rounded text-xs border border-border-subtle bg-panel hover:bg-hover text-text-primary"
          >
            From Template
          </button>
          <button
            type="button"
            onClick={() => void createBlankWorkflow()}
            className="inline-flex items-center gap-1.5 px-3 h-8 rounded text-xs font-semibold bg-accent-primary text-[#0D1117] hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Workflow</span>
          </button>
        </div>
      </div>

      {/* Main Split: Workflows List | Recent Workflow Activity */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border-subtle overflow-hidden">
        {/* Left Workflows List */}
        <div className="lg:col-span-8 overflow-y-auto p-4 space-y-3">
          {filtered.length === 0 ? (
            <div className="p-10 text-center text-xs text-text-muted">
              No workflows match the current filter.
            </div>
          ) : (
            filtered.map((wf) => (
              <div
                key={wf.id}
                className="p-4 rounded-lg border border-border-subtle bg-panel hover:border-border-strong transition-colors space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Workflow className="w-4 h-4 text-accent-primary shrink-0" />
                      <h3 className="text-sm font-semibold text-text-primary truncate">
                        {wf.name}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-medium uppercase ${
                          wf.status === 'active'
                            ? 'bg-status-success/15 text-status-success'
                            : wf.status === 'paused'
                              ? 'bg-status-warning/15 text-status-warning'
                              : 'bg-app text-text-muted'
                        }`}
                      >
                        {wf.status}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-app border border-border-subtle text-text-secondary">
                        {wf.category}
                      </span>
                    </div>
                    <p className="text-xs text-text-secondary mt-1">
                      {wf.description || 'No description'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void runWorkflow(wf.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-semibold bg-accent-primary text-[#0D1117] hover:opacity-90"
                    >
                      <Play className="w-3 h-3" />
                      <span>Run</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void setWorkflowStatus(
                          wf.id,
                          wf.status === 'active' ? 'paused' : 'active'
                        )
                      }
                      title={
                        wf.status === 'active'
                          ? 'Pause Workflow'
                          : 'Activate Workflow'
                      }
                      className="p-1.5 rounded border border-border-subtle bg-app hover:bg-hover text-text-secondary hover:text-text-primary"
                    >
                      {wf.status === 'active' ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5 text-status-success" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => selectWorkflowForBuilder(wf.id)}
                      title="Edit in Visual Builder"
                      className="p-1.5 rounded border border-border-subtle bg-app hover:bg-hover text-text-secondary hover:text-text-primary"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => void saveWorkflowAsTemplate(wf.id)}
                      title="Save as Custom Template"
                      className="p-1.5 rounded border border-border-subtle bg-app hover:bg-hover text-text-secondary hover:text-accent-primary"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => void duplicateWorkflow(wf)}
                      title="Duplicate Workflow"
                      className="p-1.5 rounded border border-border-subtle bg-app hover:bg-hover text-text-secondary hover:text-text-primary"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => void deleteWorkflow(wf.id)}
                      title="Delete Workflow"
                      className="p-1.5 rounded border border-border-subtle bg-app hover:bg-hover text-text-secondary hover:text-status-error"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Stats & Triggers Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border-subtle/70 text-[11px] text-text-muted">
                  <div className="flex items-center gap-3 font-mono">
                    <span>{wf.nodes.length} nodes</span>
                    <span>{wf.edges.length} edges</span>
                    <span>
                      Triggers:{' '}
                      {wf.triggers
                        .filter((t) => t.enabled)
                        .map((t) => t.type)
                        .join(', ') || 'none'}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 font-mono">
                    <span>Runs: {wf.stats.totalRuns}</span>
                    <span className="text-status-success">
                      OK: {wf.stats.successfulRuns}
                    </span>
                    <span className="text-status-error">
                      Fail: {wf.stats.failedRuns}
                    </span>
                    <span>Avg: {wf.stats.avgDurationMs} ms</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Right: Recent Workflow Activity & Stats */}
        <div className="lg:col-span-4 overflow-y-auto p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-accent-primary" />
              <span>Recent Workflow Activity</span>
            </h3>
            <button
              type="button"
              onClick={() => setAutomationSection('monitor')}
              className="text-[11px] text-accent-primary hover:underline"
            >
              Open Monitor
            </button>
          </div>

          {workflowRuns.length === 0 ? (
            <div className="p-6 rounded-lg border border-border-subtle bg-panel text-center text-xs text-text-muted">
              No workflow runs recorded yet. Click <strong>Run</strong> on any
              workflow to execute it.
            </div>
          ) : (
            <div className="space-y-2">
              {workflowRuns.slice(0, 12).map((run) => (
                <button
                  key={run.id}
                  type="button"
                  onClick={() => selectRunForMonitor(run.id)}
                  className="w-full text-left p-2.5 rounded-lg border border-border-subtle bg-panel hover:border-border-strong transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-text-primary truncate">
                      {run.status === 'completed' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-status-success shrink-0" />
                      ) : run.status === 'failed' ? (
                        <XCircle className="w-3.5 h-3.5 text-status-error shrink-0" />
                      ) : (
                        <Clock className="w-3.5 h-3.5 text-accent-primary shrink-0" />
                      )}
                      <span className="truncate">{run.workflowName}</span>
                    </span>
                    <span className="text-[10px] font-mono text-text-muted shrink-0">
                      {run.durationMs} ms
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-text-secondary">
                    <span className="truncate">{run.triggerDetail}</span>
                    <span>
                      {new Date(run.queuedAt).toLocaleTimeString()}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
