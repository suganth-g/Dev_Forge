import React, { useEffect, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Clock,
  FolderGit2,
  FolderInput,
  FolderKanban,
  HardDrive,
  History,
  Play,
  Plus,
  Settings2,
  Star,
  Trash2,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { WorkspaceProfile } from '@/types/ide';

type WorkspaceTab = 'projects' | 'settings' | 'backups' | 'history';

export const WorkspacesView: React.FC = () => {
  const workspaceProfiles = useWorkbenchStore((s) => s.workspaceProfiles);
  const activeWorkspaceProfileId = useWorkbenchStore(
    (s) => s.activeWorkspaceProfileId
  );
  const recentFiles = useWorkbenchStore((s) => s.recentFiles);
  const activities = useWorkbenchStore((s) => s.activities);
  const backups = useWorkbenchStore((s) => s.backups);

  const refreshWorkspaces = useWorkbenchStore((s) => s.refreshWorkspaces);
  const openWorkspaceDialog = useWorkbenchStore((s) => s.openWorkspaceDialog);
  const switchWorkspace = useWorkbenchStore((s) => s.switchWorkspace);
  const createWorkspaceProfile = useWorkbenchStore(
    (s) => s.createWorkspaceProfile
  );
  const updateWorkspaceProfile = useWorkbenchStore(
    (s) => s.updateWorkspaceProfile
  );
  const removeWorkspaceProfile = useWorkbenchStore(
    (s) => s.removeWorkspaceProfile
  );
  const runWorkspaceBackup = useWorkbenchStore((s) => s.runWorkspaceBackup);
  const openFileAtLocation = useWorkbenchStore((s) => s.openFileAtLocation);
  const toggleFavoriteFile = useWorkbenchStore((s) => s.toggleFavoriteFile);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('projects');
  const [selectedId, setSelectedId] = useState<string>(
    activeWorkspaceProfileId
  );
  const [showNewForm, setShowNewForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPath, setNewPath] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [runningBackup, setRunningBackup] = useState(false);

  const [draft, setDraft] = useState<WorkspaceProfile | null>(null);
  const [tagsInput, setTagsInput] = useState('');
  const [excludesInput, setExcludesInput] = useState('');

  useEffect(() => {
    void refreshWorkspaces();
  }, [refreshWorkspaces]);

  useEffect(() => {
    setSelectedId(activeWorkspaceProfileId);
  }, [activeWorkspaceProfileId]);

  const selected =
    workspaceProfiles.find((w) => w.id === selectedId) ??
    workspaceProfiles[0] ??
    null;

  useEffect(() => {
    if (selected) {
      setDraft(JSON.parse(JSON.stringify(selected)) as WorkspaceProfile);
      setTagsInput(selected.tags.join(', '));
      setExcludesInput(selected.settings.excludePatterns.join(', '));
    }
  }, [selected]);

  const selectedBackups = backups.filter(
    (b) => !selected || b.workspaceId === selected.id
  );
  const selectedActivities = activities.filter(
    (a) => !selected || a.workspaceId === selected.id
  );

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    await updateWorkspaceProfile(draft.id, {
      name: draft.name,
      description: draft.description,
      color: draft.color,
      tags: tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      settings: {
        ...draft.settings,
        excludePatterns: excludesInput
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean),
      },
      backupConfig: draft.backupConfig,
    });
  };

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPath.trim()) return;
    const created = await createWorkspaceProfile({
      name: newName.trim() || undefined,
      rootPath: newPath.trim(),
      description: newDesc.trim() || undefined,
    });
    if (created) {
      setShowNewForm(false);
      setNewName('');
      setNewPath('');
      setNewDesc('');
      setSelectedId(created.id);
    }
  };

  const handlePickBackupDir = async () => {
    const dir = await window.devforge?.workspaces.selectBackupDir();
    if (dir && draft) {
      setDraft({
        ...draft,
        backupConfig: { ...draft.backupConfig, destinationPath: dir },
      });
    }
  };

  const handleRunBackup = async () => {
    if (!selected) return;
    if (draft) {
      await updateWorkspaceProfile(selected.id, {
        backupConfig: draft.backupConfig,
      });
    }
    setRunningBackup(true);
    try {
      await runWorkspaceBackup(selected.id);
    } finally {
      setRunningBackup(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-app">
      {/* Header */}
      <div className="h-9 shrink-0 flex items-center justify-between px-4 border-b border-border-subtle bg-panel">
        <div className="flex items-center gap-2">
          <FolderKanban className="w-4 h-4 text-accent-primary" />
          <span className="text-xs font-semibold text-text-primary">
            Developer Workspaces &amp; Backups
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowNewForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs border border-border-subtle bg-app hover:bg-hover text-text-primary"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Register Folder</span>
          </button>

          <button
            type="button"
            onClick={() => void openWorkspaceDialog()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-accent-primary text-[#0D1117] hover:opacity-90"
          >
            <FolderInput className="w-3.5 h-3.5" />
            <span>Browse &amp; Open</span>
          </button>
        </div>
      </div>

      {/* Optional Register Workspace Form */}
      {showNewForm && (
        <form
          onSubmit={handleCreateProfile}
          className="p-4 border-b border-border-subtle bg-elevated grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-[11px] text-text-secondary mb-1">
              Project Name
            </label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="my-service"
              className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
            />
          </div>
          <div>
            <label className="block text-[11px] text-text-secondary mb-1">
              Folder Path *
            </label>
            <input
              type="text"
              required
              value={newPath}
              onChange={(e) => setNewPath(e.target.value)}
              placeholder="C:\Projects\my-service"
              className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
            />
          </div>
          <div>
            <label className="block text-[11px] text-text-secondary mb-1">
              Description
            </label>
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Backend microservice"
              className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-3 h-8 rounded text-xs font-semibold bg-accent-primary text-[#0D1117]"
            >
              Add Workspace
            </button>
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="px-3 h-8 rounded text-xs border border-border-subtle bg-panel text-text-secondary"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Navigation Tabs */}
      <div className="h-9 shrink-0 flex items-center gap-5 px-4 border-b border-border-subtle bg-panel/50">
        {(
          [
            { id: 'projects', label: 'Workspaces & Recent', icon: FolderGit2 },
            { id: 'settings', label: 'Project Configuration', icon: Settings2 },
            { id: 'backups', label: 'Backup & Snapshots', icon: Archive },
            { id: 'history', label: 'Project Activity', icon: History },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`h-9 inline-flex items-center gap-1.5 text-xs font-medium border-b-2 transition-colors ${
                activeTab === t.id
                  ? 'border-accent-primary text-text-primary'
                  : 'border-transparent text-text-secondary hover:text-text-primary'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Content */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border-subtle overflow-hidden">
        {/* Left: Workspace Profiles List */}
        <div className="lg:col-span-4 overflow-y-auto p-4 space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
            Workspaces ({workspaceProfiles.length})
          </p>

          {workspaceProfiles.map((ws) => {
            const isCurrent = ws.id === activeWorkspaceProfileId;
            const isSelected = selected?.id === ws.id;

            return (
              <div
                key={ws.id}
                onClick={() => setSelectedId(ws.id)}
                className={`p-3 rounded-lg border cursor-pointer transition-colors space-y-2 ${
                  isSelected
                    ? 'border-accent-primary bg-active'
                    : 'border-border-subtle bg-panel hover:border-border-strong'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: ws.color }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-semibold text-text-primary truncate">
                          {ws.name}
                        </p>
                        {isCurrent && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-status-success/15 text-status-success">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] font-mono text-text-muted truncate">
                        {ws.rootPath ?? 'Built-in Demo Workspace'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void updateWorkspaceProfile(ws.id, {
                        isFavorite: !ws.isFavorite,
                      });
                    }}
                    title="Toggle Favorite"
                    className="p-1 rounded hover:bg-elevated"
                  >
                    <Star
                      className={`w-3.5 h-3.5 ${
                        ws.isFavorite
                          ? 'text-status-warning fill-status-warning'
                          : 'text-text-muted'
                      }`}
                    />
                  </button>
                </div>

                <div
                  className="flex items-center justify-between pt-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className="text-[10px] text-text-muted flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(ws.lastOpenedAt).toLocaleDateString()}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {!isCurrent && (
                      <button
                        type="button"
                        onClick={() => void switchWorkspace(ws.id)}
                        className="px-2 py-0.5 rounded text-[11px] font-medium bg-accent-primary/20 text-accent-primary hover:bg-accent-primary/30"
                      >
                        Switch
                      </button>
                    )}
                    {!ws.isDemo && (
                      <button
                        type="button"
                        onClick={() => void removeWorkspaceProfile(ws.id)}
                        title="Remove from workspace list"
                        className="p-1 rounded text-text-muted hover:text-status-error hover:bg-elevated"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right: Selected Tab Panel */}
        <div className="lg:col-span-8 overflow-y-auto p-5">
          {selected && draft ? (
            <div className="max-w-3xl space-y-5">
              {activeTab === 'projects' && (
                <div className="space-y-5">
                  <div className="p-4 rounded-lg border border-border-subtle bg-panel flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-base font-semibold text-text-primary">
                        {selected.name}
                      </h2>
                      <p className="text-xs text-text-secondary mt-0.5">
                        {selected.description}
                      </p>
                      <p className="text-[11px] font-mono text-text-muted mt-1">
                        {selected.rootPath ?? 'Built-in Demo Workspace'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {selected.id !== activeWorkspaceProfileId && (
                        <button
                          type="button"
                          onClick={() => void switchWorkspace(selected.id)}
                          className="px-3.5 py-1.5 rounded text-xs font-semibold bg-accent-primary text-[#0D1117]"
                        >
                          Switch to Workspace
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveTab('backups')}
                        className="px-3 py-1.5 rounded text-xs border border-border-subtle bg-app hover:bg-hover text-text-primary"
                      >
                        Configure Backup
                      </button>
                    </div>
                  </div>

                  {/* Favorite Files */}
                  <div className="p-4 rounded-lg border border-border-subtle bg-panel space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                      Favorite Files ({selected.favoriteFiles.length})
                    </h3>
                    {selected.favoriteFiles.length === 0 ? (
                      <p className="text-xs text-text-muted">
                        Star files in Explorer or Recent Files to pin them here.
                      </p>
                    ) : (
                      <div className="space-y-1">
                        {selected.favoriteFiles.map((filePath) => (
                          <div
                            key={filePath}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded border border-border-subtle bg-app text-xs"
                          >
                            <button
                              type="button"
                              onClick={() => void openFileAtLocation(filePath)}
                              className="font-mono text-text-primary hover:text-accent-primary truncate text-left flex-1"
                            >
                              {filePath}
                            </button>
                            <button
                              type="button"
                              onClick={() => void toggleFavoriteFile(filePath)}
                              className="p-1 text-status-warning hover:opacity-80"
                              title="Unstar file"
                            >
                              <Star className="w-3.5 h-3.5 fill-status-warning" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Recent Files */}
                  <div className="p-4 rounded-lg border border-border-subtle bg-panel space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                      Recent Files ({recentFiles.length})
                    </h3>
                    {recentFiles.length === 0 ? (
                      <p className="text-xs text-text-muted">
                        Open files in the editor to populate recent file history.
                      </p>
                    ) : (
                      <div className="space-y-1 max-h-60 overflow-y-auto">
                        {recentFiles.slice(0, 12).map((rf) => (
                          <div
                            key={`${rf.workspaceId}-${rf.path}`}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded border border-border-subtle bg-app text-xs"
                          >
                            <button
                              type="button"
                              onClick={() => void openFileAtLocation(rf.path)}
                              className="flex items-center gap-2 min-w-0 flex-1 text-left hover:text-accent-primary"
                            >
                              <span className="font-mono text-text-primary truncate">
                                {rf.name}
                              </span>
                              <span className="text-[10px] font-mono text-text-muted truncate">
                                {rf.path}
                              </span>
                            </button>
                            <span className="text-[10px] text-text-muted shrink-0 ml-2">
                              {rf.workspaceName}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'settings' && (
                <form onSubmit={handleSaveConfig} className="space-y-4">
                  <div className="p-4 rounded-lg border border-border-subtle bg-panel space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                      Project Metadata
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-text-secondary mb-1">
                          Display Name
                        </label>
                        <input
                          type="text"
                          value={draft.name}
                          onChange={(e) =>
                            setDraft({ ...draft, name: e.target.value })
                          }
                          className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-text-secondary mb-1">
                          Tags (comma-separated)
                        </label>
                        <input
                          type="text"
                          value={tagsInput}
                          onChange={(e) => setTagsInput(e.target.value)}
                          className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] text-text-secondary mb-1">
                        Description
                      </label>
                      <input
                        type="text"
                        value={draft.description}
                        onChange={(e) =>
                          setDraft({ ...draft, description: e.target.value })
                        }
                        className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
                      />
                    </div>
                  </div>

                  <div className="p-4 rounded-lg border border-border-subtle bg-panel space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                      Workspace Preferences
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] text-text-secondary mb-1">
                          Editor Font Size
                        </label>
                        <select
                          value={draft.settings.editorFontSize}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              settings: {
                                ...draft.settings,
                                editorFontSize: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full h-8 px-2 rounded border border-border-subtle bg-app text-xs text-text-primary"
                        >
                          {[12, 13, 14, 15, 16].map((n) => (
                            <option key={n} value={n}>
                              {n}px
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] text-text-secondary mb-1">
                          Tab Size
                        </label>
                        <select
                          value={draft.settings.editorTabSize}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              settings: {
                                ...draft.settings,
                                editorTabSize: Number(e.target.value) as 2 | 4,
                              },
                            })
                          }
                          className="w-full h-8 px-2 rounded border border-border-subtle bg-app text-xs text-text-primary"
                        >
                          <option value={2}>2 spaces</option>
                          <option value={4}>4 spaces</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] text-text-secondary mb-1">
                          Terminal Profile
                        </label>
                        <select
                          value={draft.settings.defaultTerminalProfile}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              settings: {
                                ...draft.settings,
                                defaultTerminalProfile: e.target.value as
                                  | 'powershell'
                                  | 'cmd',
                              },
                            })
                          }
                          className="w-full h-8 px-2 rounded border border-border-subtle bg-app text-xs text-text-primary"
                        >
                          <option value="powershell">PowerShell</option>
                          <option value="cmd">Command Prompt</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <label className="flex items-center justify-between p-2.5 rounded border border-border-subtle bg-app text-xs cursor-pointer">
                        <span>Auto Save</span>
                        <input
                          type="checkbox"
                          checked={draft.settings.autoSave}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              settings: {
                                ...draft.settings,
                                autoSave: e.target.checked,
                              },
                            })
                          }
                          className="accent-accent-primary"
                        />
                      </label>

                      <label className="flex items-center justify-between p-2.5 rounded border border-border-subtle bg-app text-xs cursor-pointer">
                        <span>Format on Save (Prettier)</span>
                        <input
                          type="checkbox"
                          checked={draft.settings.formatOnSave}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              settings: {
                                ...draft.settings,
                                formatOnSave: e.target.checked,
                              },
                            })
                          }
                          className="accent-accent-primary"
                        />
                      </label>
                    </div>

                    <div>
                      <label className="block text-[11px] text-text-secondary mb-1">
                        Excluded Directories (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={excludesInput}
                        onChange={(e) => setExcludesInput(e.target.value)}
                        className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="px-4 py-2 rounded text-xs font-semibold bg-accent-primary text-[#0D1117]"
                  >
                    Save Project Configuration
                  </button>
                </form>
              )}

              {activeTab === 'backups' && (
                <div className="space-y-4">
                  <form
                    onSubmit={handleSaveConfig}
                    className="p-4 rounded-lg border border-border-subtle bg-panel space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                        Backup Configuration — {selected.name}
                      </h3>
                      <button
                        type="button"
                        disabled={runningBackup}
                        onClick={() => void handleRunBackup()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-accent-primary text-[#0D1117] hover:opacity-90 disabled:opacity-50"
                      >
                        <Play className="w-3 h-3" />
                        <span>
                          {runningBackup ? 'Backing up...' : 'Run Backup Now'}
                        </span>
                      </button>
                    </div>

                    <div>
                      <label className="block text-[11px] text-text-secondary mb-1">
                        Destination Folder
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={draft.backupConfig.destinationPath}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              backupConfig: {
                                ...draft.backupConfig,
                                destinationPath: e.target.value,
                              },
                            })
                          }
                          className="flex-1 h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
                        />
                        <button
                          type="button"
                          onClick={() => void handlePickBackupDir()}
                          className="px-3 h-8 rounded text-xs border border-border-subtle bg-app hover:bg-hover text-text-primary"
                        >
                          Browse...
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] text-text-secondary mb-1">
                          Max Snapshots Retained
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={50}
                          value={draft.backupConfig.maxSnapshots}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              backupConfig: {
                                ...draft.backupConfig,
                                maxSnapshots: Number(e.target.value) || 5,
                              },
                            })
                          }
                          className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-text-secondary mb-1">
                          Interval (Minutes)
                        </label>
                        <input
                          type="number"
                          min={5}
                          max={1440}
                          value={draft.backupConfig.intervalMinutes}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              backupConfig: {
                                ...draft.backupConfig,
                                intervalMinutes: Number(e.target.value) || 60,
                              },
                            })
                          }
                          className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
                        />
                      </div>

                      <label className="flex items-center justify-between px-3 h-8 mt-5 rounded border border-border-subtle bg-app text-xs cursor-pointer">
                        <span>Include .git</span>
                        <input
                          type="checkbox"
                          checked={draft.backupConfig.includeGit}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              backupConfig: {
                                ...draft.backupConfig,
                                includeGit: e.target.checked,
                              },
                            })
                          }
                          className="accent-accent-primary"
                        />
                      </label>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <label className="flex items-center gap-2 text-xs text-text-secondary cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.backupConfig.enabled}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              backupConfig: {
                                ...draft.backupConfig,
                                enabled: e.target.checked,
                              },
                            })
                          }
                          className="accent-accent-primary"
                        />
                        <span>Enable scheduled workspace backups</span>
                      </label>

                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded text-xs font-medium border border-border-subtle bg-app hover:bg-hover text-text-primary"
                      >
                        Save Backup Policy
                      </button>
                    </div>
                  </form>

                  <div className="p-4 rounded-lg border border-border-subtle bg-panel space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                      Snapshot History ({selectedBackups.length})
                    </h3>
                    {selectedBackups.length === 0 ? (
                      <p className="text-xs text-text-muted">
                        No backup snapshots created for this workspace yet.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {selectedBackups.map((b) => (
                          <div
                            key={b.id}
                            className="p-2.5 rounded border border-border-subtle bg-app flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <HardDrive className="w-3.5 h-3.5 text-accent-primary shrink-0" />
                                <span className="font-mono text-text-primary truncate">
                                  {b.backupPath}
                                </span>
                              </div>
                              <p className="text-[11px] text-text-muted mt-0.5">
                                {new Date(b.createdAt).toLocaleString()} ·{' '}
                                {b.fileCount} files ·{' '}
                                {Math.max(1, Math.round(b.totalBytes / 1024))} KB
                              </p>
                            </div>
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-status-success shrink-0">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {b.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'history' && (
                <div className="p-4 rounded-lg border border-border-subtle bg-panel space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                    Project Activity History ({selectedActivities.length})
                  </h3>
                  {selectedActivities.length === 0 ? (
                    <p className="text-xs text-text-muted">
                      No recorded events for this workspace yet.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-[420px] overflow-y-auto">
                      {selectedActivities.map((act) => (
                        <div
                          key={act.id}
                          className="p-2.5 rounded border border-border-subtle bg-app text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-text-primary">
                              {act.action}
                            </span>
                            <span className="text-[10px] font-mono text-text-muted">
                              {new Date(act.timestamp).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-[11px] font-mono text-text-secondary mt-0.5 truncate">
                            {act.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
