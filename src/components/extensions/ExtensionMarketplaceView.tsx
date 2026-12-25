import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpCircle,
  Blocks,
  CheckCircle2,
  Download,
  History,
  Lock,
  Power,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import {
  ExtensionCategory,
  ExtensionManifest,
  ExtensionPermission,
} from '@/types/ide';

const CATEGORIES: Array<'All' | ExtensionCategory> = [
  'All',
  'Linters',
  'Formatters',
  'SCM',
  'Languages',
  'API Tools',
  'DevOps',
  'Themes',
  'Productivity',
];

const PERMISSION_LABELS: Record<ExtensionPermission, string> = {
  'workspace:read': 'Read active workspace file metadata & open tabs',
  'editor:diagnostics': 'Report lint & security warnings in Problems panel',
  'editor:format': 'Format active editor buffers on demand or save',
  'git:read': 'Inspect repository branch and commit history metadata',
  'api:validate': 'Validate JSON payloads & webhook signatures in API Studio',
  'notifications:send': 'Send developer alerts to Notification Center',
  'theme:apply': 'Switch DevForge workbench color themes',
};

export const ExtensionMarketplaceView: React.FC = () => {
  const extensionManifests = useWorkbenchStore((s) => s.extensionManifests);
  const selectedExtensionId = useWorkbenchStore((s) => s.selectedExtensionId);
  const extensionUpdatesCount = useWorkbenchStore(
    (s) => s.extensionUpdatesCount
  );

  const refreshExtensions = useWorkbenchStore((s) => s.refreshExtensions);
  const installExtension = useWorkbenchStore((s) => s.installExtension);
  const uninstallExtension = useWorkbenchStore((s) => s.uninstallExtension);
  const setExtensionEnabled = useWorkbenchStore((s) => s.setExtensionEnabled);
  const changeExtensionVersion = useWorkbenchStore(
    (s) => s.changeExtensionVersion
  );
  const checkForExtensionUpdates = useWorkbenchStore(
    (s) => s.checkForExtensionUpdates
  );
  const updateAllExtensions = useWorkbenchStore((s) => s.updateAllExtensions);
  const openExtensionDetails = useWorkbenchStore(
    (s) => s.openExtensionDetails
  );
  const setTheme = useWorkbenchStore((s) => s.setTheme);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | ExtensionCategory>('All');
  const [filterMode, setFilterMode] = useState<
    'all' | 'installed' | 'updates'
  >('all');
  const [pendingInstallExt, setPendingInstallExt] =
    useState<ExtensionManifest | null>(null);

  useEffect(() => {
    void refreshExtensions();
  }, [refreshExtensions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return extensionManifests.filter((ext) => {
      if (category !== 'All' && ext.category !== category) return false;
      if (filterMode === 'installed' && !ext.installed) return false;
      if (filterMode === 'updates' && !ext.updateAvailable) return false;
      if (!q) return true;
      return (
        ext.name.toLowerCase().includes(q) ||
        ext.publisher.toLowerCase().includes(q) ||
        ext.description.toLowerCase().includes(q) ||
        ext.category.toLowerCase().includes(q)
      );
    });
  }, [extensionManifests, query, category, filterMode]);

  const selected =
    extensionManifests.find((e) => e.id === selectedExtensionId) ??
    filtered[0] ??
    extensionManifests[0] ??
    null;

  const installedCount = extensionManifests.filter((e) => e.installed).length;
  const enabledCount = extensionManifests.filter(
    (e) => e.installed && e.enabled
  ).length;

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-app">
      {/* Header */}
      <div className="h-9 shrink-0 flex items-center justify-between px-4 border-b border-border-subtle bg-panel">
        <div className="flex items-center gap-2">
          <Blocks className="w-4 h-4 text-accent-primary" />
          <span className="text-xs font-semibold text-text-primary">
            Extension Marketplace &amp; Manager
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-status-success/15 text-status-success font-medium">
            Controlled Manifest Sandbox
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void checkForExtensionUpdates(false)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs border border-border-subtle bg-app hover:bg-hover text-text-secondary hover:text-text-primary"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Check Updates</span>
          </button>

          {extensionUpdatesCount > 0 && (
            <button
              type="button"
              onClick={() => void updateAllExtensions()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-accent-primary text-[#0D1117] hover:opacity-90"
            >
              <ArrowUpCircle className="w-3.5 h-3.5" />
              <span>Update All ({extensionUpdatesCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* Installed Summary + Search & Filter Bar */}
      <div className="p-4 border-b border-border-subtle bg-panel/40 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-2.5 rounded border border-border-subtle bg-panel">
            <p className="text-[10px] uppercase tracking-wider text-text-muted font-semibold">
              Catalog
            </p>
            <p className="text-base font-semibold font-mono text-text-primary">
              {extensionManifests.length}
            </p>
          </div>
          <div className="p-2.5 rounded border border-border-subtle bg-panel">
            <p className="text-[10px] uppercase tracking-wider text-text-muted font-semibold">
              Installed
            </p>
            <p className="text-base font-semibold font-mono text-text-primary">
              {installedCount}
            </p>
          </div>
          <div className="p-2.5 rounded border border-border-subtle bg-panel">
            <p className="text-[10px] uppercase tracking-wider text-text-muted font-semibold">
              Active / Enabled
            </p>
            <p className="text-base font-semibold font-mono text-status-success">
              {enabledCount}
            </p>
          </div>
          <div className="p-2.5 rounded border border-border-subtle bg-panel">
            <p className="text-[10px] uppercase tracking-wider text-text-muted font-semibold">
              Updates Available
            </p>
            <p className="text-base font-semibold font-mono text-accent-primary">
              {extensionUpdatesCount}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[200px] flex items-center gap-2 px-2.5 h-8 rounded border border-border-subtle bg-app focus-within:border-accent-primary">
            <Search className="w-3.5 h-3.5 text-text-muted shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search extensions by name, publisher, or capability..."
              className="w-full bg-transparent text-xs text-text-primary placeholder:text-text-muted focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'installed', label: `Installed (${installedCount})` },
                { id: 'updates', label: `Updates (${extensionUpdatesCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`px-2.5 h-8 rounded text-xs font-medium border transition-colors ${
                  filterMode === tab.id
                    ? 'border-accent-primary bg-active text-text-primary'
                    : 'border-border-subtle bg-panel text-text-secondary hover:text-text-primary'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 border transition-colors ${
                category === cat
                  ? 'border-accent-primary bg-active text-accent-primary'
                  : 'border-border-subtle bg-panel text-text-secondary hover:text-text-primary'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: Marketplace Catalog + Extension Details */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border-subtle overflow-hidden">
        {/* Left List */}
        <div className="lg:col-span-5 overflow-y-auto p-4 space-y-2.5">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-text-muted">
              No extensions match the current filter.
            </div>
          ) : (
            filtered.map((ext) => {
              const isSelected = selected?.id === ext.id;
              return (
                <div
                  key={ext.id}
                  onClick={() => openExtensionDetails(ext.id)}
                  className={`p-3 rounded-lg border cursor-pointer transition-colors space-y-2 ${
                    isSelected
                      ? 'border-accent-primary bg-active'
                      : 'border-border-subtle bg-panel hover:border-border-strong'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-8 h-8 rounded-md flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${ext.badgeColor}22`,
                          color: ext.badgeColor,
                        }}
                      >
                        <Blocks className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-semibold text-text-primary truncate">
                            {ext.name}
                          </p>
                          {ext.verified && (
                            <ShieldCheck
                              className="w-3.5 h-3.5 text-accent-primary shrink-0"
                              aria-label="Verified Extension"
                            />
                          )}
                        </div>
                        <p className="text-[10px] text-text-muted truncate">
                          {ext.publisher} · v{ext.version} · {ext.category}
                        </p>
                      </div>
                    </div>

                    {ext.updateAvailable && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-accent-primary/20 text-accent-primary shrink-0">
                        v{ext.latestVersion}
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-text-secondary line-clamp-2">
                    {ext.description}
                  </p>

                  <div className="flex items-center justify-between pt-0.5">
                    <div className="flex items-center gap-3 text-[10px] text-text-muted">
                      <span className="flex items-center gap-1">
                        <Download className="w-3 h-3" />
                        {ext.downloads}
                      </span>
                      <span className="flex items-center gap-0.5">
                        <Star className="w-3 h-3 text-status-warning" />
                        {ext.rating}
                      </span>
                    </div>

                    <div
                      className="flex items-center gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {ext.installed ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              void setExtensionEnabled(ext.id, !ext.enabled)
                            }
                            className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
                              ext.enabled
                                ? 'border-status-success/40 bg-status-success/15 text-status-success'
                                : 'border-border-subtle bg-app text-text-muted'
                            }`}
                          >
                            {ext.enabled ? 'Enabled' : 'Disabled'}
                          </button>
                          {ext.updateAvailable && (
                            <button
                              type="button"
                              onClick={() =>
                                void changeExtensionVersion(
                                  ext.id,
                                  ext.latestVersion
                                )
                              }
                              className="px-2 py-0.5 rounded text-[10px] font-semibold bg-accent-primary text-[#0D1117]"
                            >
                              Update
                            </button>
                          )}
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPendingInstallExt(ext)}
                          className="px-2.5 py-0.5 rounded text-[11px] font-medium bg-accent-primary/20 text-accent-primary hover:bg-accent-primary/30"
                        >
                          Install
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Details */}
        <div className="lg:col-span-7 overflow-y-auto p-5">
          {selected ? (
            <div className="max-w-2xl space-y-5">
              {/* Permission Review Banner */}
              {pendingInstallExt && pendingInstallExt.id === selected.id && (
                <div className="p-4 rounded-lg border border-accent-primary bg-active space-y-3">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="w-4 h-4 text-accent-primary shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p className="text-xs font-semibold text-text-primary">
                        Review Extension Permissions — {pendingInstallExt.name}
                      </p>
                      <p className="text-[11px] text-text-secondary mt-0.5">
                        DevForge uses declarative extension manifests and never
                        executes untrusted code. Grant these capabilities to
                        install v{pendingInstallExt.latestVersion}:
                      </p>
                      <ul className="mt-2 space-y-1">
                        {pendingInstallExt.permissions.map((perm) => (
                          <li
                            key={perm}
                            className="text-[11px] font-mono text-text-primary flex items-center gap-1.5"
                          >
                            <Lock className="w-3 h-3 text-accent-primary shrink-0" />
                            <span>{perm}</span>
                            <span className="font-sans text-text-muted">
                              — {PERMISSION_LABELS[perm]}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setPendingInstallExt(null)}
                      className="px-3 py-1 rounded text-xs border border-border-subtle bg-panel text-text-secondary hover:text-text-primary"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await installExtension(
                          pendingInstallExt.id,
                          pendingInstallExt.latestVersion
                        );
                        setPendingInstallExt(null);
                      }}
                      className="px-3 py-1 rounded text-xs font-semibold bg-accent-primary text-[#0D1117]"
                    >
                      Approve &amp; Install
                    </button>
                  </div>
                </div>
              )}

              {/* Header Card */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-border-subtle">
                <div className="flex items-center gap-3">
                  <div
                    className="w-12 h-12 rounded-lg flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${selected.badgeColor}22`,
                      color: selected.badgeColor,
                    }}
                  >
                    <Blocks className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold text-text-primary">
                        {selected.name}
                      </h2>
                      {selected.verified && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-accent-primary/15 text-accent-primary font-medium">
                          Verified
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-text-secondary">
                      {selected.publisher} · {selected.category} ·{' '}
                      {selected.size}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {selected.installed ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          void setExtensionEnabled(
                            selected.id,
                            !selected.enabled
                          )
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium border ${
                          selected.enabled
                            ? 'border-status-success/40 bg-status-success/15 text-status-success'
                            : 'border-border-subtle bg-panel text-text-secondary'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        <span>{selected.enabled ? 'Enabled' : 'Disabled'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void uninstallExtension(selected.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium border border-status-error/40 text-status-error hover:bg-status-error/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Uninstall</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPendingInstallExt(selected)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded text-xs font-semibold bg-accent-primary text-[#0D1117] hover:opacity-90"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Install v{selected.latestVersion}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Overview & Capabilities */}
              <div className="p-4 rounded-lg border border-border-subtle bg-panel space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                  Overview &amp; Capabilities
                </h3>
                <p className="text-xs text-text-primary leading-relaxed">
                  {selected.longDescription}
                </p>
                <div className="space-y-1.5 pt-1">
                  {selected.capabilities.map((cap) => (
                    <div
                      key={cap}
                      className="flex items-center gap-2 text-xs text-text-secondary"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-status-success shrink-0" />
                      <span>{cap}</span>
                    </div>
                  ))}
                </div>

                {selected.id === 'ext-theme-switcher' &&
                  selected.installed &&
                  selected.enabled && (
                    <div className="pt-2 border-t border-border-subtle flex items-center gap-2">
                      <span className="text-[11px] text-text-muted">
                        Quick Theme Action:
                      </span>
                      {(['dark', 'midnight', 'light'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setTheme(mode)}
                          className="px-2 py-0.5 rounded text-[11px] border border-border-subtle bg-app hover:bg-hover text-text-primary capitalize"
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  )}
              </div>

              {/* Permissions */}
              <div className="p-4 rounded-lg border border-border-subtle bg-panel space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                    Declared Permissions
                  </h3>
                  <span className="text-[10px] text-text-muted font-mono">
                    {selected.installed
                      ? `${selected.grantedPermissions.length} granted`
                      : `${selected.permissions.length} required`}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {selected.permissions.map((perm) => (
                    <div
                      key={perm}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded border border-border-subtle bg-app text-xs"
                    >
                      <div>
                        <span className="font-mono text-accent-primary">
                          {perm}
                        </span>
                        <p className="text-[11px] text-text-secondary">
                          {PERMISSION_LABELS[perm]}
                        </p>
                      </div>
                      <span className="text-[10px] font-medium text-text-muted shrink-0 ml-2">
                        {selected.grantedPermissions.includes(perm)
                          ? 'Granted'
                          : 'On Install'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Version Management */}
              <div className="p-4 rounded-lg border border-border-subtle bg-panel space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-accent-primary" />
                    <span>Version Management</span>
                  </h3>
                  {selected.updateAvailable && (
                    <button
                      type="button"
                      onClick={() =>
                        void changeExtensionVersion(
                          selected.id,
                          selected.latestVersion
                        )
                      }
                      className="px-2.5 py-1 rounded text-[11px] font-semibold bg-accent-primary text-[#0D1117]"
                    >
                      Update to v{selected.latestVersion}
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {selected.versions.map((ver) => {
                    const isCurrent =
                      selected.installed &&
                      selected.installedVersion === ver.version;
                    return (
                      <div
                        key={ver.version}
                        className="flex items-start justify-between gap-3 p-2.5 rounded border border-border-subtle bg-app"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-semibold text-text-primary">
                              v{ver.version}
                            </span>
                            <span className="text-[10px] text-text-muted font-mono">
                              {ver.releasedAt}
                            </span>
                            {isCurrent && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-status-success/15 text-status-success font-medium">
                                Installed
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-text-secondary mt-0.5">
                            {ver.notes}
                          </p>
                        </div>

                        {selected.installed && !isCurrent && (
                          <button
                            type="button"
                            onClick={() =>
                              void changeExtensionVersion(
                                selected.id,
                                ver.version
                              )
                            }
                            className="px-2 py-1 rounded text-[11px] border border-border-subtle bg-panel hover:bg-hover text-text-primary shrink-0"
                          >
                            Switch to v{ver.version}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
