import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookmarkPlus,
  CheckCircle2,
  Clock,
  Code2,
  FileText,
  GitBranch,
  GitFork,
  Globe,
  Maximize2,
  Play,
  Plus,
  Redo2,
  Save,
  ShieldCheck,
  Sliders,
  Split,
  Square,
  Trash2,
  Undo2,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { WorkflowNodeInspector } from '@/components/automation/WorkflowNodeInspector';
import {
  WorkflowDefinition,
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeType,
  WorkflowTriggerConfig,
  WorkflowTriggerType,
  WorkflowValidationResult,
} from '@/types/ide';

const NODE_WIDTH = 190;
const NODE_HEIGHT = 64;

const NODE_PALETTE: Array<{
  type: WorkflowNodeType;
  label: string;
  accent: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { type: 'start', label: 'Start Node', accent: '#3FB950', icon: Play },
  { type: 'end', label: 'End Node', accent: '#F85149', icon: Square },
  { type: 'action', label: 'Action Node', accent: '#38BDF8', icon: Zap },
  { type: 'condition', label: 'Condition Node', accent: '#D29922', icon: GitFork },
  { type: 'decision', label: 'Decision Node', accent: '#8B5CF6', icon: Split },
  { type: 'delay', label: 'Delay Node', accent: '#6E7681', icon: Clock },
  { type: 'http', label: 'HTTP Request', accent: '#38BDF8', icon: Globe },
  { type: 'script', label: 'Safe Script', accent: '#A78BFA', icon: Code2 },
  { type: 'notification', label: 'Notification', accent: '#3FB950', icon: Bell },
  { type: 'git', label: 'Git Operation', accent: '#F97316', icon: GitBranch },
  { type: 'file', label: 'File Operation', accent: '#38BDF8', icon: FileText },
];

const TRIGGER_TYPES: Array<{ type: WorkflowTriggerType; label: string }> = [
  { type: 'manual', label: 'Manual Execution' },
  { type: 'scheduled', label: 'Scheduled Execution' },
  { type: 'interval', label: 'Time-Based Interval' },
  { type: 'file-change', label: 'File-Change Watcher' },
  { type: 'git-commit', label: 'Git Commit Event' },
  { type: 'webhook', label: 'Webhook Trigger' },
  { type: 'app-event', label: 'Application Event' },
  { type: 'project-lifecycle', label: 'Project Lifecycle Event' },
];

function createDefaultNode(
  type: WorkflowNodeType,
  x: number,
  y: number
): WorkflowNode {
  const id = `n-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const meta = NODE_PALETTE.find((p) => p.type === type)!;
  const defaults: Record<WorkflowNodeType, WorkflowNode['config']> = {
    start: {},
    end: {},
    action: { actionKind: 'health-snapshot' },
    condition: {
      leftOperand: '{{lastOutput.ok}}',
      operator: 'truthy',
      rightOperand: '',
    },
    decision: {
      decisionExpression: '{{vars.env}}',
      decisionBranches: ['staging', 'production', 'default'],
    },
    delay: { delayMs: 500 },
    http: {
      httpMethod: 'GET',
      httpUrl: 'https://api.github.com/zen',
      httpTimeoutMs: 10000,
    },
    script: {
      scriptMode: 'sandbox-js',
      scriptCode: 'log("Hello from", workspaceName);\nreturn { ok: true };',
    },
    notification: {
      notificationTitle: 'Workflow Notification',
      notificationMessage: 'Automated workflow step reached.',
      notificationSeverity: 'info',
    },
    git: { gitOperation: 'status' },
    file: { fileOperation: 'exists', filePath: 'package.json' },
  };
  return {
    id,
    type,
    label: meta.label,
    position: { x: Math.round(x), y: Math.round(y) },
    config: defaults[type],
    timeoutMs: 30000,
    retryPolicy: { maxRetries: 0, retryDelayMs: 400, backoffMultiplier: 2 },
  };
}

export const WorkflowBuilderPanel: React.FC = () => {
  const workflows = useWorkbenchStore((s) => s.workflows);
  const selectedWorkflowId = useWorkbenchStore((s) => s.selectedWorkflowId);
  const selectWorkflowForBuilder = useWorkbenchStore(
    (s) => s.selectWorkflowForBuilder
  );
  const saveWorkflow = useWorkbenchStore((s) => s.saveWorkflow);
  const runWorkflow = useWorkbenchStore((s) => s.runWorkflow);
  const saveWorkflowAsTemplate = useWorkbenchStore(
    (s) => s.saveWorkflowAsTemplate
  );

  const sourceWorkflow =
    workflows.find((w) => w.id === selectedWorkflowId) ?? workflows[0] ?? null;

  const [draft, setDraft] = useState<WorkflowDefinition | null>(null);
  const [undoStack, setUndoStack] = useState<WorkflowDefinition[]>([]);
  const [redoStack, setRedoStack] = useState<WorkflowDefinition[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<
    'node' | 'triggers' | 'settings'
  >('node');

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 20, y: 20 });
  const [connectingFromId, setConnectingFromId] = useState<string | null>(null);
  const [validation, setValidation] =
    useState<WorkflowValidationResult | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);
  const dragNodeRef = useRef<{
    nodeId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    beforeSnapshot: WorkflowDefinition;
  } | null>(null);
  const panDragRef = useRef<{
    startClientX: number;
    startClientY: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);

  useEffect(() => {
    if (sourceWorkflow) {
      setDraft(JSON.parse(JSON.stringify(sourceWorkflow)) as WorkflowDefinition);
      setUndoStack([]);
      setRedoStack([]);
      setSelectedNodeId(sourceWorkflow.nodes[0]?.id ?? null);
      setSelectedEdgeId(null);
      setValidation(null);
    }
  }, [sourceWorkflow?.id]);

  const commitDraftChange = (next: WorkflowDefinition, recordUndo = true) => {
    if (draft && recordUndo) {
      setUndoStack((u) => [...u.slice(-29), draft]);
      setRedoStack([]);
    }
    setDraft(next);
  };

  const handleUndo = () => {
    if (!draft || undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, draft]);
    setDraft(prev);
  };

  const handleRedo = () => {
    if (!draft || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, draft]);
    setDraft(next);
  };

  const runValidation = async (wf: WorkflowDefinition) => {
    if (!window.devforge?.automation) return null;
    const res = await window.devforge.automation.validateWorkflow({
      name: wf.name,
      nodes: wf.nodes,
      edges: wf.edges,
      triggers: wf.triggers,
    });
    setValidation(res);
    return res;
  };

  const handleSave = async () => {
    if (!draft) return;
    await runValidation(draft);
    const saved = await saveWorkflow(draft);
    if (saved) {
      setDraft(JSON.parse(JSON.stringify(saved)) as WorkflowDefinition);
    }
  };

  const handleSaveAndRun = async () => {
    if (!draft) return;
    const res = await runValidation(draft);
    if (res && !res.valid) return;
    const saved = await saveWorkflow(draft);
    if (saved) {
      await runWorkflow(saved.id, 'Builder manual run');
    }
  };

  const addNodeAt = (type: WorkflowNodeType, x: number, y: number) => {
    if (!draft) return;
    const created = createDefaultNode(type, x, y);
    commitDraftChange({
      ...draft,
      nodes: [...draft.nodes, created],
    });
    setSelectedNodeId(created.id);
    setSelectedEdgeId(null);
    setInspectorTab('node');
  };

  const connectNodes = (sourceId: string, targetId: string) => {
    if (!draft || sourceId === targetId) return;
    const duplicate = draft.edges.some(
      (e) => e.source === sourceId && e.target === targetId
    );
    if (duplicate) return;
    const srcNode = draft.nodes.find((n) => n.id === sourceId);
    const existingFromSrc = draft.edges.filter((e) => e.source === sourceId);
    let condition: WorkflowEdge['condition'] = 'always';
    let label: string | undefined;
    if (srcNode?.type === 'condition') {
      condition = existingFromSrc.some((e) => e.condition === 'true')
        ? 'false'
        : 'true';
      label = condition === 'true' ? 'True' : 'False';
    } else if (srcNode?.type === 'decision') {
      condition = 'branch';
      label = srcNode.config.decisionBranches?.[existingFromSrc.length] || 'default';
    }
    const newEdge: WorkflowEdge = {
      id: `e-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      source: sourceId,
      target: targetId,
      condition,
      branchValue: condition === 'branch' ? label : undefined,
      label,
    };
    commitDraftChange({
      ...draft,
      edges: [...draft.edges, newEdge],
    });
    setSelectedEdgeId(newEdge.id);
    setSelectedNodeId(null);
    setInspectorTab('node');
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (dragNodeRef.current && draft) {
      const { nodeId, startClientX, startClientY, origX, origY } =
        dragNodeRef.current;
      const dx = (e.clientX - startClientX) / zoom;
      const dy = (e.clientY - startClientY) / zoom;
      setDraft({
        ...draft,
        nodes: draft.nodes.map((n) =>
          n.id === nodeId
            ? {
                ...n,
                position: {
                  x: Math.max(10, Math.round(origX + dx)),
                  y: Math.max(10, Math.round(origY + dy)),
                },
              }
            : n
        ),
      });
    } else if (panDragRef.current) {
      const { startClientX, startClientY, origPanX, origPanY } =
        panDragRef.current;
      setPan({
        x: origPanX + (e.clientX - startClientX),
        y: origPanY + (e.clientY - startClientY),
      });
    }
  };

  const handleCanvasMouseUp = () => {
    if (dragNodeRef.current && draft) {
      const { beforeSnapshot, nodeId } = dragNodeRef.current;
      const beforeNode = beforeSnapshot.nodes.find((n) => n.id === nodeId);
      const afterNode = draft.nodes.find((n) => n.id === nodeId);
      if (
        beforeNode &&
        afterNode &&
        (beforeNode.position.x !== afterNode.position.x ||
          beforeNode.position.y !== afterNode.position.y)
      ) {
        setUndoStack((u) => [...u.slice(-29), beforeSnapshot]);
        setRedoStack([]);
      }
      dragNodeRef.current = null;
    }
    panDragRef.current = null;
  };

  const selectedNode = useMemo(
    () => draft?.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [draft, selectedNodeId]
  );
  const selectedEdge = useMemo(
    () => draft?.edges.find((e) => e.id === selectedEdgeId) ?? null,
    [draft, selectedEdgeId]
  );

  if (!draft) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 text-xs text-text-muted p-6">
        <p>Select or create a workflow to edit it in the Visual Builder.</p>
        <button
          type="button"
          onClick={() =>
            void saveWorkflow({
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
                  id: 'n-end',
                  type: 'end',
                  label: 'End',
                  position: { x: 380, y: 150 },
                  config: {},
                },
              ],
              edges: [
                {
                  id: 'e-1',
                  source: 'n-start',
                  target: 'n-end',
                  condition: 'always',
                },
              ],
            }).then((created) => {
              if (created) selectWorkflowForBuilder(created.id);
            })
          }
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-accent-primary text-[#0D1117] hover:opacity-90"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create Workflow</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Builder Top Toolbar */}
      <div className="px-3 py-2 border-b border-border-subtle bg-panel/60 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <select
            value={draft.id}
            onChange={(e) => selectWorkflowForBuilder(e.target.value)}
            className="h-8 px-2.5 rounded border border-border-subtle bg-app text-xs font-semibold text-text-primary max-w-[220px]"
          >
            {workflows.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={draft.name}
            onChange={(e) =>
              commitDraftChange({ ...draft, name: e.target.value })
            }
            className="h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary w-48"
          />

          <div className="flex items-center gap-1 border-l border-border-subtle pl-2">
            <button
              type="button"
              disabled={undoStack.length === 0}
              onClick={handleUndo}
              title="Undo"
              className="p-1.5 rounded border border-border-subtle bg-app hover:bg-hover text-text-primary disabled:opacity-35"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={redoStack.length === 0}
              onClick={handleRedo}
              title="Redo"
              className="p-1.5 rounded border border-border-subtle bg-app hover:bg-hover text-text-primary disabled:opacity-35"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1 border-l border-border-subtle pl-2">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
              title="Zoom Out"
              className="p-1.5 rounded border border-border-subtle bg-app hover:bg-hover text-text-secondary"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono text-text-secondary w-11 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.75, Number((z + 0.1).toFixed(2))))}
              title="Zoom In"
              className="p-1.5 rounded border border-border-subtle bg-app hover:bg-hover text-text-secondary"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 20, y: 20 });
              }}
              title="Reset Canvas View"
              className="p-1.5 rounded border border-border-subtle bg-app hover:bg-hover text-text-secondary"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void runValidation(draft)}
            className="inline-flex items-center gap-1 px-2.5 h-8 rounded text-xs border border-border-subtle bg-app hover:bg-hover text-text-primary"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-accent-primary" />
            <span>Validate</span>
          </button>
          <button
            type="button"
            onClick={() => void saveWorkflowAsTemplate(draft.id)}
            title="Save as Custom Template"
            className="inline-flex items-center gap-1 px-2.5 h-8 rounded text-xs border border-border-subtle bg-app hover:bg-hover text-text-primary"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Template</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1 px-3 h-8 rounded text-xs font-medium border border-accent-primary/40 bg-active text-accent-primary hover:opacity-90"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSaveAndRun()}
            className="inline-flex items-center gap-1 px-3 h-8 rounded text-xs font-semibold bg-accent-primary text-[#0D1117] hover:opacity-90"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run</span>
          </button>
        </div>
      </div>

      {/* Validation Status Strip */}
      {validation && (
        <div
          className={`px-4 py-1.5 border-b border-border-subtle text-xs flex flex-wrap items-center gap-3 ${
            validation.valid
              ? 'bg-status-success/10 text-status-success'
              : 'bg-status-error/10 text-status-error'
          }`}
        >
          {validation.valid ? (
            <span className="flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                Workflow graph valid ({validation.warnings.length} warning
                {validation.warnings.length === 1 ? '' : 's'}).
              </span>
            </span>
          ) : (
            <span className="flex items-center gap-1.5 font-medium">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>
                {validation.errors[0]?.message} (
                {validation.errors.length} error
                {validation.errors.length === 1 ? '' : 's'})
              </span>
            </span>
          )}
        </div>
      )}

      {/* Main 3-Column Builder Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Node Palette */}
        <aside className="w-48 shrink-0 border-r border-border-subtle bg-sidebar overflow-y-auto p-2.5 space-y-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-text-muted px-1 mb-2">
            Drag or Click Node
          </p>
          {NODE_PALETTE.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.type}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('application/devforge-node', item.type);
                }}
                onClick={() =>
                  addNodeAt(
                    item.type,
                    140 + (draft.nodes.length % 5) * 45,
                    90 + (draft.nodes.length % 4) * 55
                  )
                }
                className="flex items-center gap-2 px-2.5 py-2 rounded border border-border-subtle bg-panel hover:border-accent-primary/60 cursor-grab active:cursor-grabbing text-xs text-text-primary transition-colors"
              >
                <span
                  className="w-5 h-5 rounded flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: `${item.accent}22`,
                    color: item.accent,
                  }}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <span className="truncate font-medium">{item.label}</span>
              </div>
            );
          })}
          {connectingFromId && (
            <div className="mt-2 p-2 rounded border border-accent-primary bg-active text-[11px] text-accent-primary space-y-1">
              <p>Click any node input port to connect.</p>
              <button
                type="button"
                onClick={() => setConnectingFromId(null)}
                className="underline text-[10px]"
              >
                Cancel Link
              </button>
            </div>
          )}
        </aside>

        {/* Center Interactive SVG/HTML Canvas */}
        <div
          ref={canvasRef}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const type = e.dataTransfer.getData(
              'application/devforge-node'
            ) as WorkflowNodeType;
            if (!type || !canvasRef.current) return;
            const rect = canvasRef.current.getBoundingClientRect();
            const x = (e.clientX - rect.left - pan.x) / zoom - NODE_WIDTH / 2;
            const y = (e.clientY - rect.top - pan.y) / zoom - NODE_HEIGHT / 2;
            addNodeAt(type, Math.max(10, x), Math.max(10, y));
          }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedNodeId(null);
              setSelectedEdgeId(null);
              panDragRef.current = {
                startClientX: e.clientX,
                startClientY: e.clientY,
                origPanX: pan.x,
                origPanY: pan.y,
              };
            }
          }}
          onMouseMove={handleCanvasMouseMove}
          onMouseUp={handleCanvasMouseUp}
          className="flex-1 min-w-0 relative overflow-hidden bg-editor cursor-grab active:cursor-grabbing select-none"
          style={{
            backgroundImage:
              'radial-gradient(var(--border-subtle) 1px, transparent 1px)',
            backgroundSize: `${Math.round(20 * zoom)}px ${Math.round(20 * zoom)}px`,
            backgroundPosition: `${pan.x}px ${pan.y}px`,
          }}
        >
          <div
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: '0 0',
            }}
            className="absolute inset-0 pointer-events-none"
          >
            {/* SVG Edges Layer */}
            <svg
              width={3200}
              height={2000}
              className="overflow-visible pointer-events-auto"
            >
              <defs>
                <marker
                  id="df-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent-primary)" />
                </marker>
              </defs>
              {draft.edges.map((edge) => {
                const src = draft.nodes.find((n) => n.id === edge.source);
                const dst = draft.nodes.find((n) => n.id === edge.target);
                if (!src || !dst) return null;
                const x1 = src.position.x + NODE_WIDTH;
                const y1 = src.position.y + NODE_HEIGHT / 2;
                const x2 = dst.position.x;
                const y2 = dst.position.y + NODE_HEIGHT / 2;
                const dx = Math.max(50, Math.abs(x2 - x1) * 0.45);
                const pathD = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
                const isSelected = edge.id === selectedEdgeId;
                const midX = (x1 + x2) / 2;
                const midY = (y1 + y2) / 2;

                return (
                  <g
                    key={edge.id}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      setSelectedEdgeId(edge.id);
                      setSelectedNodeId(null);
                      setInspectorTab('node');
                    }}
                    className="cursor-pointer"
                  >
                    <path
                      d={pathD}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={14}
                    />
                    <path
                      d={pathD}
                      fill="none"
                      stroke={
                        isSelected
                          ? 'var(--accent-secondary)'
                          : edge.condition === 'false'
                            ? 'var(--status-error)'
                            : 'var(--accent-primary)'
                      }
                      strokeWidth={isSelected ? 2.8 : 2}
                      markerEnd="url(#df-arrow)"
                    />
                    {(edge.label || edge.condition !== 'always') && (
                      <text
                        x={midX}
                        y={midY - 6}
                        textAnchor="middle"
                        className="fill-text-secondary text-[10px] font-mono"
                      >
                        {edge.label || edge.branchValue || edge.condition}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Nodes Layer */}
            {draft.nodes.map((node) => {
              const palette =
                NODE_PALETTE.find((p) => p.type === node.type) ??
                NODE_PALETTE[2];
              const Icon = palette.icon;
              const isSelected = node.id === selectedNodeId;
              const hasError = validation?.errors.some(
                (err) => err.nodeId === node.id
              );

              return (
                <div
                  key={node.id}
                  style={{
                    left: `${node.position.x}px`,
                    top: `${node.position.y}px`,
                    width: `${NODE_WIDTH}px`,
                    height: `${NODE_HEIGHT}px`,
                  }}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    setSelectedNodeId(node.id);
                    setSelectedEdgeId(null);
                    setInspectorTab('node');
                    dragNodeRef.current = {
                      nodeId: node.id,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      origX: node.position.x,
                      origY: node.position.y,
                      beforeSnapshot: JSON.parse(
                        JSON.stringify(draft)
                      ) as WorkflowDefinition,
                    };
                  }}
                  className={`pointer-events-auto absolute rounded-lg border bg-panel shadow-lg px-3 py-2 flex items-center gap-2.5 cursor-move transition-shadow ${
                    hasError
                      ? 'border-status-error ring-1 ring-status-error/40'
                      : isSelected
                        ? 'border-accent-primary ring-2 ring-accent-primary/30'
                        : 'border-border-subtle hover:border-border-strong'
                  }`}
                >
                  {/* Input Port */}
                  {node.type !== 'start' && (
                    <button
                      type="button"
                      title="Connect to Input Port"
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (connectingFromId) {
                          connectNodes(connectingFromId, node.id);
                          setConnectingFromId(null);
                        }
                      }}
                      className={`absolute -left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-panel transition-transform hover:scale-125 ${
                        connectingFromId && connectingFromId !== node.id
                          ? 'bg-status-success animate-pulse'
                          : 'bg-border-strong'
                      }`}
                    />
                  )}

                  <div
                    className="w-7 h-7 rounded-md flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${palette.accent}22`,
                      color: palette.accent,
                    }}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-mono uppercase text-text-muted leading-none">
                      {node.type}
                    </p>
                    <p className="text-xs font-semibold text-text-primary truncate mt-1">
                      {node.label}
                    </p>
                  </div>

                  {/* Output Port */}
                  {node.type !== 'end' && (
                    <button
                      type="button"
                      title="Start Edge Connection from Output Port"
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setConnectingFromId((curr) =>
                          curr === node.id ? null : node.id
                        );
                      }}
                      className={`absolute -right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-panel transition-transform hover:scale-125 ${
                        connectingFromId === node.id
                          ? 'bg-accent-secondary scale-125'
                          : 'bg-accent-primary'
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Configuration Inspector */}
        <aside className="w-80 shrink-0 border-l border-border-subtle bg-sidebar flex flex-col overflow-hidden">
          <div className="h-9 shrink-0 flex items-center border-b border-border-subtle bg-panel px-2 gap-1">
            {(
              [
                { id: 'node', label: 'Node / Edge' },
                { id: 'triggers', label: `Triggers (${draft.triggers.length})` },
                { id: 'settings', label: 'Workflow' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setInspectorTab(tab.id)}
                className={`flex-1 h-7 rounded text-[11px] font-medium transition-colors ${
                  inspectorTab === tab.id
                    ? 'bg-active text-text-primary'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3.5">
            {inspectorTab === 'node' && (
              <WorkflowNodeInspector
                node={selectedNode}
                edge={selectedEdge}
                allNodes={draft.nodes}
                onChangeNode={(updated) =>
                  commitDraftChange({
                    ...draft,
                    nodes: draft.nodes.map((n) =>
                      n.id === updated.id ? updated : n
                    ),
                  })
                }
                onDeleteNode={(nodeId) => {
                  commitDraftChange({
                    ...draft,
                    nodes: draft.nodes.filter((n) => n.id !== nodeId),
                    edges: draft.edges.filter(
                      (e) => e.source !== nodeId && e.target !== nodeId
                    ),
                  });
                  setSelectedNodeId(null);
                }}
                onChangeEdge={(updated) =>
                  commitDraftChange({
                    ...draft,
                    edges: draft.edges.map((e) =>
                      e.id === updated.id ? updated : e
                    ),
                  })
                }
                onDeleteEdge={(edgeId) => {
                  commitDraftChange({
                    ...draft,
                    edges: draft.edges.filter((e) => e.id !== edgeId),
                  });
                  setSelectedEdgeId(null);
                }}
                onAddEdge={connectNodes}
              />
            )}

            {inspectorTab === 'triggers' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-text-primary">
                    Automation Triggers
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const newTrg: WorkflowTriggerConfig = {
                        id: `trg-${Date.now()}`,
                        type: 'manual',
                        name: `Trigger ${draft.triggers.length + 1}`,
                        enabled: true,
                        config: {},
                      };
                      commitDraftChange({
                        ...draft,
                        triggers: [...draft.triggers, newTrg],
                      });
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold bg-accent-primary text-[#0D1117]"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add</span>
                  </button>
                </div>

                {draft.triggers.map((trg) => (
                  <div
                    key={trg.id}
                    className="p-2.5 rounded border border-border-subtle bg-panel space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <select
                        value={trg.type}
                        onChange={(e) => {
                          const nextType = e.target.value as WorkflowTriggerType;
                          commitDraftChange({
                            ...draft,
                            triggers: draft.triggers.map((t) =>
                              t.id === trg.id
                                ? {
                                    ...t,
                                    type: nextType,
                                    name:
                                      TRIGGER_TYPES.find((x) => x.type === nextType)
                                        ?.label || nextType,
                                  }
                                : t
                            ),
                          });
                        }}
                        className="flex-1 h-7 px-2 rounded border border-border-subtle bg-app text-xs text-text-primary"
                      >
                        {TRIGGER_TYPES.map((tt) => (
                          <option key={tt.type} value={tt.type}>
                            {tt.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="checkbox"
                        checked={trg.enabled}
                        onChange={(e) =>
                          commitDraftChange({
                            ...draft,
                            triggers: draft.triggers.map((t) =>
                              t.id === trg.id
                                ? { ...t, enabled: e.target.checked }
                                : t
                            ),
                          })
                        }
                        className="accent-accent-primary"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          commitDraftChange({
                            ...draft,
                            triggers: draft.triggers.filter(
                              (t) => t.id !== trg.id
                            ),
                          })
                        }
                        className="p-1 text-text-muted hover:text-status-error"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>

                    {trg.type === 'interval' && (
                      <div>
                        <label className="block text-[10px] text-text-muted mb-0.5">
                          Interval Seconds (min 10)
                        </label>
                        <input
                          type="number"
                          min={10}
                          value={trg.config.intervalSeconds ?? 60}
                          onChange={(e) =>
                            commitDraftChange({
                              ...draft,
                              triggers: draft.triggers.map((t) =>
                                t.id === trg.id
                                  ? {
                                      ...t,
                                      config: {
                                        ...t.config,
                                        intervalSeconds: Number(e.target.value),
                                      },
                                    }
                                  : t
                              ),
                            })
                          }
                          className="w-full h-7 px-2 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
                        />
                      </div>
                    )}

                    {trg.type === 'file-change' && (
                      <div>
                        <label className="block text-[10px] text-text-muted mb-0.5">
                          File Path Filter (e.g. .ts, src/)
                        </label>
                        <input
                          type="text"
                          value={trg.config.fileWatchPattern ?? ''}
                          onChange={(e) =>
                            commitDraftChange({
                              ...draft,
                              triggers: draft.triggers.map((t) =>
                                t.id === trg.id
                                  ? {
                                      ...t,
                                      config: {
                                        ...t.config,
                                        fileWatchPattern: e.target.value,
                                      },
                                    }
                                  : t
                              ),
                            })
                          }
                          className="w-full h-7 px-2 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
                        />
                      </div>
                    )}

                    {trg.type === 'app-event' && (
                      <select
                        value={trg.config.appEventName ?? 'integration.connected'}
                        onChange={(e) =>
                          commitDraftChange({
                            ...draft,
                            triggers: draft.triggers.map((t) =>
                              t.id === trg.id
                                ? {
                                    ...t,
                                    config: {
                                      ...t.config,
                                      appEventName: e.target.value as WorkflowTriggerConfig['config']['appEventName'],
                                    },
                                  }
                                : t
                            ),
                          })
                        }
                        className="w-full h-7 px-2 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
                      >
                        <option value="integration.connected">
                          integration.connected
                        </option>
                        <option value="integration.disconnected">
                          integration.disconnected
                        </option>
                        <option value="extension.installed">
                          extension.installed
                        </option>
                        <option value="extension.updated">
                          extension.updated
                        </option>
                        <option value="api.request.executed">
                          api.request.executed
                        </option>
                        <option value="backup.completed">
                          backup.completed
                        </option>
                      </select>
                    )}

                    {trg.type === 'project-lifecycle' && (
                      <select
                        value={trg.config.lifecycleEvent ?? 'workspace.opened'}
                        onChange={(e) =>
                          commitDraftChange({
                            ...draft,
                            triggers: draft.triggers.map((t) =>
                              t.id === trg.id
                                ? {
                                    ...t,
                                    config: {
                                      ...t.config,
                                      lifecycleEvent: e.target.value as WorkflowTriggerConfig['config']['lifecycleEvent'],
                                    },
                                  }
                                : t
                            ),
                          })
                        }
                        className="w-full h-7 px-2 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
                      >
                        <option value="workspace.opened">
                          workspace.opened
                        </option>
                        <option value="workspace.switched">
                          workspace.switched
                        </option>
                        <option value="file.saved">file.saved</option>
                        <option value="app.ready">app.ready</option>
                      </select>
                    )}
                  </div>
                ))}
              </div>
            )}

            {inspectorTab === 'settings' && (
              <div className="space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
                  <Sliders className="w-3.5 h-3.5 text-accent-primary" />
                  <span>Execution &amp; Recovery</span>
                </div>

                <div>
                  <label className="block text-[11px] text-text-secondary mb-1">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={draft.description}
                    onChange={(e) =>
                      commitDraftChange({
                        ...draft,
                        description: e.target.value,
                      })
                    }
                    className="w-full p-2 rounded border border-border-subtle bg-app text-xs text-text-primary resize-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-text-secondary mb-1">
                      Status
                    </label>
                    <select
                      value={draft.status}
                      onChange={(e) =>
                        commitDraftChange({
                          ...draft,
                          status: e.target.value as WorkflowDefinition['status'],
                        })
                      }
                      className="w-full h-8 px-2 rounded border border-border-subtle bg-app text-xs text-text-primary"
                    >
                      <option value="active">Active</option>
                      <option value="paused">Paused</option>
                      <option value="draft">Draft</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-text-secondary mb-1">
                      Parallel Limit
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={draft.executionConfig.maxConcurrency}
                      onChange={(e) =>
                        commitDraftChange({
                          ...draft,
                          executionConfig: {
                            ...draft.executionConfig,
                            maxConcurrency: Math.max(
                              1,
                              Math.min(8, Number(e.target.value) || 3)
                            ),
                          },
                        })
                      }
                      className="w-full h-8 px-2 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-text-secondary mb-1">
                    Failure Recovery Mode
                  </label>
                  <select
                    value={draft.executionConfig.failureRecovery}
                    onChange={(e) =>
                      commitDraftChange({
                        ...draft,
                        executionConfig: {
                          ...draft.executionConfig,
                          failureRecovery: e.target.value as WorkflowDefinition['executionConfig']['failureRecovery'],
                        },
                      })
                    }
                    className="w-full h-8 px-2 rounded border border-border-subtle bg-app text-xs text-text-primary"
                  >
                    <option value="stop">Stop Immediately on Error</option>
                    <option value="continue-branches">
                      Continue Independent Branches
                    </option>
                    <option value="notify-and-halt">Notify &amp; Halt</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
