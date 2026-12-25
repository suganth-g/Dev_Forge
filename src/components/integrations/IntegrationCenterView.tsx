import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  ExternalLink,
  GitBranch,
  Globe,
  KeyRound,
  Link2,
  Lock,
  Plug,
  RefreshCw,
  ShieldCheck,
  Unplug,
  Webhook,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import {
  IntegrationAuthMode,
  IntegrationConfig,
  IntegrationProviderId,
  IntegrationRecord,
} from '@/types/ide';

const PROVIDER_ICONS: Record<
  IntegrationProviderId,
  React.ComponentType<{ className?: string }>
> = {
  github: GitBranch,
  gitlab: GitBranch,
  bitbucket: GitBranch,
  vscode: Code2,
  'external-api': Globe,
  webhooks: Webhook,
};

const STATUS_STYLES: Record<
  IntegrationRecord['status'],
  { label: string; badge: string; dot: string }
> = {
  connected: {
    label: 'Connected',
    badge: 'bg-status-success/15 text-status-success border-status-success/30',
    dot: 'bg-status-success',
  },
  disconnected: {
    label: 'Disconnected',
    badge: 'bg-elevated text-text-muted border-border-subtle',
    dot: 'bg-text-muted',
  },
  error: {
    label: 'Error',
    badge: 'bg-status-error/15 text-status-error border-status-error/30',
    dot: 'bg-status-error',
  },
  checking: {
    label: 'Checking',
    badge: 'bg-accent-primary/15 text-accent-primary border-accent-primary/30',
    dot: 'bg-accent-primary',
  },
};

export const IntegrationCenterView: React.FC = () => {
  const integrations = useWorkbenchStore((s) => s.integrations);
  const integrationLoadingId = useWorkbenchStore((s) => s.integrationLoadingId);
  const securityStatus = useWorkbenchStore((s) => s.securityStatus);
  const isRealWorkspace = useWorkbenchStore((s) => s.isRealWorkspace);
  const openTabs = useWorkbenchStore((s) => s.openTabs);
  const activeTabId = useWorkbenchStore((s) => s.activeTabId);
  const webhooks = useWorkbenchStore((s) => s.webhooks);

  const refreshIntegrations = useWorkbenchStore((s) => s.refreshIntegrations);
  const connectIntegration = useWorkbenchStore((s) => s.connectIntegration);
  const updateIntegrationConfig = useWorkbenchStore(
    (s) => s.updateIntegrationConfig
  );
  const testIntegration = useWorkbenchStore((s) => s.testIntegration);
  const disconnectIntegration = useWorkbenchStore(
    (s) => s.disconnectIntegration
  );
  const openInVsCode = useWorkbenchStore((s) => s.openInVsCode);
  const syncVsCodeSettings = useWorkbenchStore((s) => s.syncVsCodeSettings);
  const setActiveModule = useWorkbenchStore((s) => s.setActiveModule);
  const setApiStudioSection = useWorkbenchStore((s) => s.setApiStudioSection);

  const [selectedId, setSelectedId] = useState<IntegrationProviderId>('github');
  const [draftConfig, setDraftConfig] = useState<IntegrationConfig>({
    authMode: 'env',
  });
  const [secretInput, setSecretInput] = useState('');

  useEffect(() => {
    void refreshIntegrations();
  }, [refreshIntegrations]);

  const selected =
    integrations.find((i) => i.id === selectedId) ?? integrations[0] ?? null;

  useEffect(() => {
    if (selected) {
      setDraftConfig({ ...selected.config });
      setSecretInput('');
    }
  }, [selected?.id, selected?.lastCheckedAt, selected?.status]);

  const connectedCount = integrations.filter(
    (i) => i.status === 'connected'
  ).length;
  const envReadyCount = integrations.filter((i) => i.envVarSet).length;
  const enabledWebhooksCount = webhooks.filter((w) => w.enabled).length;
  const activeTab = openTabs.find((t) => t.id === activeTabId);

  const handleSaveAndConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    await connectIntegration({
      id: selected.id,
      config: draftConfig,
      secret: secretInput.trim() || undefined,
    });
    setSecretInput('');
  };

  const handleSaveOnly = async () => {
    if (!selected) return;
    await updateIntegrationConfig({
      id: selected.id,
      config: draftConfig,
      secret: secretInput.trim() || undefined,
    });
    setSecretInput('');
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-app">
      {/* Header */}
      <div className="h-9 shrink-0 flex items-center justify-between px-4 border-b border-border-subtle bg-panel">
        <div className="flex items-center gap-2">
          <Plug className="w-4 h-4 text-accent-primary" />
          <span className="text-xs font-semibold text-text-primary">
            Developer Integration Center
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-active text-accent-primary font-medium">
            Encrypted &amp; Env-Aware
          </span>
        </div>

        <button
          type="button"
          onClick={() => void refreshIntegrations()}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs border border-border-subtle bg-app hover:bg-hover text-text-secondary hover:text-text-primary transition-colors"
        >
          <RefreshCw className="w-3 h-3" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Dashboard Summary Strip */}
      <div className="p-4 border-b border-border-subtle bg-panel/40 grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3 rounded-md border border-border-subtle bg-panel">
          <p className="text-[10px] uppercase tracking-wider text-text-muted font-semibold">
            Connected Providers
          </p>
          <p className="text-lg font-semibold text-text-primary mt-0.5 font-mono">
            {connectedCount} / {integrations.length}
          </p>
        </div>

        <div className="p-3 rounded-md border border-border-subtle bg-panel">
          <p className="text-[10px] uppercase tracking-wider text-text-muted font-semibold">
            Env Variables Detected
          </p>
          <p className="text-lg font-semibold text-text-primary mt-0.5 font-mono">
            {envReadyCount}
          </p>
        </div>

        <div className="p-3 rounded-md border border-border-subtle bg-panel">
          <p className="text-[10px] uppercase tracking-wider text-text-muted font-semibold">
            Active Webhooks
          </p>
          <p className="text-lg font-semibold text-text-primary mt-0.5 font-mono">
            {enabledWebhooksCount}
          </p>
        </div>

        <div className="p-3 rounded-md border border-border-subtle bg-panel">
          <p className="text-[10px] uppercase tracking-wider text-text-muted font-semibold">
            Secret Storage
          </p>
          <p className="text-xs font-medium text-status-success mt-1.5 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>
              {securityStatus?.encryptionAvailable
                ? 'Electron safeStorage (OS DPAPI)'
                : 'Session / Env Only'}
            </span>
          </p>
        </div>
      </div>

      {/* Main Split: Providers Grid + Selected Configuration */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border-subtle overflow-hidden">
        {/* Left: Provider List */}
        <div className="lg:col-span-5 overflow-y-auto p-4 space-y-2.5">
          {integrations.map((item) => {
            const Icon = PROVIDER_ICONS[item.id] ?? Plug;
            const st = STATUS_STYLES[item.status];
            const isSelected = selected?.id === item.id;
            const isBusy = integrationLoadingId === item.id;

            return (
              <div
                key={item.id}
                onClick={() => setSelectedId(item.id)}
                className={`p-3.5 rounded-lg border cursor-pointer transition-all ${
                  isSelected
                    ? 'border-accent-primary bg-active'
                    : 'border-border-subtle bg-panel hover:border-border-strong'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-md bg-elevated border border-border-subtle flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-accent-primary" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-text-primary truncate">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-text-secondary truncate">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium border shrink-0 ${st.badge}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                    {isBusy ? 'Checking...' : st.label}
                  </span>
                </div>

                {item.accountSummary?.login && (
                  <p className="mt-2 text-[11px] font-mono text-text-secondary truncate">
                    Account: {item.accountSummary.name || item.accountSummary.login}
                  </p>
                )}

                {item.lastError && (
                  <p className="mt-2 text-[11px] text-status-error flex items-center gap-1 line-clamp-2">
                    <AlertCircle className="w-3 h-3 shrink-0" />
                    <span>{item.lastError}</span>
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Right: Configuration & Actions */}
        <div className="lg:col-span-7 overflow-y-auto p-5">
          {selected ? (
            <div className="max-w-2xl space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-border-subtle">
                <div>
                  <h2 className="text-base font-semibold text-text-primary">
                    {selected.name}
                  </h2>
                  <p className="text-xs text-text-secondary mt-0.5">
                    {selected.subtitle}
                  </p>
                  {selected.lastCheckedAt && (
                    <p className="text-[10px] font-mono text-text-muted mt-1">
                      Last verified:{' '}
                      {new Date(selected.lastCheckedAt).toLocaleString()}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={integrationLoadingId === selected.id}
                    onClick={() => void testIntegration(selected.id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs border border-border-subtle bg-panel hover:bg-hover text-text-primary disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        integrationLoadingId === selected.id
                          ? 'animate-spin text-accent-primary'
                          : ''
                      }`}
                    />
                    <span>Test Status</span>
                  </button>

                  {selected.status === 'connected' &&
                    selected.id !== 'webhooks' && (
                      <button
                        type="button"
                        onClick={() =>
                          void disconnectIntegration(selected.id, false)
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs border border-status-error/40 text-status-error hover:bg-status-error/10"
                      >
                        <Unplug className="w-3.5 h-3.5" />
                        <span>Disconnect</span>
                      </button>
                    )}
                </div>
              </div>

              {/* VS Code Integration Panel */}
              {selected.id === 'vscode' ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-lg border border-border-subtle bg-panel space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-text-primary">
                        Local VS Code Detection
                      </span>
                      {selected.vscodeInfo?.installed ? (
                        <span className="text-[11px] text-status-success flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Installed ({selected.vscodeInfo.version || 'CLI Ready'})
                        </span>
                      ) : (
                        <span className="text-[11px] text-text-muted">
                          Click Connect / Detect VS Code
                        </span>
                      )}
                    </div>

                    {selected.vscodeInfo?.executablePath && (
                      <p className="text-[11px] font-mono text-text-secondary break-all">
                        Path: {selected.vscodeInfo.executablePath}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void testIntegration('vscode')}
                        className="px-3 py-1.5 rounded text-xs font-semibold bg-accent-primary text-[#0D1117] hover:opacity-90"
                      >
                        Detect VS Code Installation
                      </button>

                      <button
                        type="button"
                        disabled={!isRealWorkspace}
                        onClick={() => void openInVsCode()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs border border-border-subtle bg-app hover:bg-hover text-text-primary disabled:opacity-40"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open Workspace in VS Code</span>
                      </button>

                      {activeTab && isRealWorkspace && (
                        <button
                          type="button"
                          onClick={() => void openInVsCode(activeTab.path, 1)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs border border-border-subtle bg-app hover:bg-hover text-text-primary"
                        >
                          <Code2 className="w-3.5 h-3.5" />
                          <span>Open {activeTab.name} in VS Code</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={!isRealWorkspace}
                        onClick={() => void syncVsCodeSettings()}
                        className="px-3 py-1.5 rounded text-xs border border-border-subtle bg-app hover:bg-hover text-text-secondary hover:text-text-primary disabled:opacity-40"
                      >
                        Sync .vscode/settings.json
                      </button>
                    </div>
                  </div>

                  {selected.vscodeInfo &&
                    selected.vscodeInfo.extensions.length > 0 && (
                      <div className="p-4 rounded-lg border border-border-subtle bg-panel space-y-2">
                        <p className="text-xs font-semibold text-text-primary">
                          Detected VS Code Extensions (
                          {selected.vscodeInfo.extensionsCount})
                        </p>
                        <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                          {selected.vscodeInfo.extensions.map((extId) => (
                            <span
                              key={extId}
                              className="px-2 py-0.5 rounded text-[11px] font-mono bg-app border border-border-subtle text-text-secondary"
                            >
                              {extId}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                </div>
              ) : selected.id === 'webhooks' ? (
                <div className="p-4 rounded-lg border border-border-subtle bg-panel space-y-3">
                  <p className="text-xs text-text-secondary leading-relaxed">
                    Webhooks allow DevForge workspace, Git, backup, and
                    extension events to trigger signed HTTP POST notifications.
                    Manage webhook targets, event subscriptions, delivery logs,
                    and retries inside API &amp; Webhook Studio.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setApiStudioSection('webhooks');
                      setActiveModule('api');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-accent-primary text-[#0D1117] hover:opacity-90"
                  >
                    <Webhook className="w-3.5 h-3.5" />
                    <span>Open Webhook Manager</span>
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSaveAndConnect} className="space-y-4">
                  {/* Provider Config */}
                  <div className="p-4 rounded-lg border border-border-subtle bg-panel space-y-3">
                    <p className="text-xs font-semibold text-text-primary">
                      Connection Configuration
                    </p>

                    {selected.id === 'external-api' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] text-text-secondary mb-1">
                            Service Name
                          </label>
                          <input
                            type="text"
                            value={draftConfig.serviceName ?? ''}
                            onChange={(e) =>
                              setDraftConfig((c) => ({
                                ...c,
                                serviceName: e.target.value,
                              }))
                            }
                            placeholder="Internal Billing API"
                            className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary focus:outline-none focus:border-accent-primary"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-text-secondary mb-1">
                            Health Endpoint Path
                          </label>
                          <input
                            type="text"
                            value={draftConfig.healthEndpoint ?? ''}
                            onChange={(e) =>
                              setDraftConfig((c) => ({
                                ...c,
                                healthEndpoint: e.target.value,
                              }))
                            }
                            placeholder="/health"
                            className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary focus:outline-none focus:border-accent-primary"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-[11px] text-text-secondary mb-1">
                        API Base URL
                      </label>
                      <input
                        type="url"
                        value={draftConfig.baseUrl ?? ''}
                        onChange={(e) =>
                          setDraftConfig((c) => ({
                            ...c,
                            baseUrl: e.target.value,
                          }))
                        }
                        placeholder="https://api.example.com"
                        className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary focus:outline-none focus:border-accent-primary"
                      />
                    </div>

                    {(selected.id === 'github' ||
                      selected.id === 'gitlab' ||
                      selected.id === 'bitbucket') && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] text-text-secondary mb-1">
                            Username
                          </label>
                          <input
                            type="text"
                            value={draftConfig.username ?? ''}
                            onChange={(e) =>
                              setDraftConfig((c) => ({
                                ...c,
                                username: e.target.value,
                              }))
                            }
                            placeholder="Optional handle"
                            className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary focus:outline-none focus:border-accent-primary"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-text-secondary mb-1">
                            {selected.id === 'bitbucket'
                              ? 'Workspace Slug'
                              : selected.id === 'gitlab'
                                ? 'Group / Namespace'
                                : 'Organization'}
                          </label>
                          <input
                            type="text"
                            value={draftConfig.organization ?? ''}
                            onChange={(e) =>
                              setDraftConfig((c) => ({
                                ...c,
                                organization: e.target.value,
                              }))
                            }
                            placeholder="Optional org or workspace"
                            className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary focus:outline-none focus:border-accent-primary"
                          />
                        </div>
                      </div>
                    )}

                    {selected.id === 'external-api' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] text-text-secondary mb-1">
                            Auth Scheme
                          </label>
                          <select
                            value={draftConfig.authScheme ?? 'Bearer'}
                            onChange={(e) =>
                              setDraftConfig((c) => ({
                                ...c,
                                authScheme: e.target.value as IntegrationConfig['authScheme'],
                              }))
                            }
                            className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
                          >
                            <option value="Bearer">Bearer</option>
                            <option value="ApiKey">API Key Header</option>
                            <option value="Basic">Basic</option>
                            <option value="None">None (Public)</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-text-secondary mb-1">
                            Auth Header Name
                          </label>
                          <input
                            type="text"
                            value={draftConfig.authHeaderName ?? 'Authorization'}
                            onChange={(e) =>
                              setDraftConfig((c) => ({
                                ...c,
                                authHeaderName: e.target.value,
                              }))
                            }
                            className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Secure Authentication Section */}
                  <div className="p-4 rounded-lg border border-border-subtle bg-panel space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-text-primary flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-accent-primary" />
                        <span>Secure Authentication</span>
                      </span>
                      <span className="text-[10px] text-text-muted">
                        Secrets stay in Main process only
                      </span>
                    </div>

                    <div className="flex gap-2">
                      {(['env', 'token'] as IntegrationAuthMode[]).map(
                        (mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() =>
                              setDraftConfig((c) => ({ ...c, authMode: mode }))
                            }
                            className={`px-3 py-1.5 rounded text-xs font-medium border transition-colors ${
                              draftConfig.authMode === mode
                                ? 'border-accent-primary bg-active text-text-primary'
                                : 'border-border-subtle bg-app text-text-secondary hover:text-text-primary'
                            }`}
                          >
                            {mode === 'env'
                              ? 'Environment Variable'
                              : 'Encrypted Token'}
                          </button>
                        )
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] text-text-secondary mb-1">
                        Environment Variable Name
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={draftConfig.envVarName ?? ''}
                          onChange={(e) =>
                            setDraftConfig((c) => ({
                              ...c,
                              envVarName: e.target.value,
                            }))
                          }
                          placeholder="GITHUB_TOKEN"
                          className="flex-1 h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary focus:outline-none focus:border-accent-primary"
                        />
                        <span
                          className={`px-2 py-1 rounded text-[10px] font-mono border ${
                            selected.envVarSet
                              ? 'bg-status-success/15 text-status-success border-status-success/30'
                              : 'bg-elevated text-text-muted border-border-subtle'
                          }`}
                        >
                          {selected.envVarSet ? 'ENV SET' : 'ENV UNSET'}
                        </span>
                      </div>
                    </div>

                    {draftConfig.authMode === 'token' && (
                      <div className="space-y-1.5">
                        <label className="block text-[11px] text-text-secondary">
                          Personal Access Token / API Secret
                        </label>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 flex items-center gap-2 px-2.5 h-8 rounded border border-border-subtle bg-app focus-within:border-accent-primary">
                            <KeyRound className="w-3.5 h-3.5 text-text-muted shrink-0" />
                            <input
                              type="password"
                              value={secretInput}
                              onChange={(e) => setSecretInput(e.target.value)}
                              placeholder={
                                selected.hasSecret
                                  ? `Stored (${selected.secretMask}) — enter new token to replace`
                                  : 'Paste token (stored encrypted in Electron safeStorage)'
                              }
                              className="w-full bg-transparent text-xs text-text-primary font-mono focus:outline-none"
                            />
                          </div>
                          {selected.hasSecret && (
                            <button
                              type="button"
                              onClick={() =>
                                void disconnectIntegration(selected.id, true)
                              }
                              className="px-2.5 h-8 rounded text-[11px] border border-border-subtle text-status-error hover:bg-status-error/10"
                            >
                              Clear Token
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={integrationLoadingId === selected.id}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded text-xs font-semibold bg-accent-primary text-[#0D1117] hover:opacity-90 disabled:opacity-50"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Save &amp; Connect</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveOnly()}
                      className="px-3.5 py-2 rounded text-xs font-medium border border-border-subtle bg-panel hover:bg-hover text-text-primary"
                    >
                      Save Configuration
                    </button>
                  </div>

                  {/* Connected Account / Repos */}
                  {selected.accountSummary && (
                    <div className="p-4 rounded-lg border border-border-subtle bg-panel space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-semibold text-text-primary">
                            {selected.accountSummary.name ||
                              selected.accountSummary.login}
                          </p>
                          {selected.accountSummary.login && (
                            <p className="text-[11px] font-mono text-text-muted">
                              @{selected.accountSummary.login}
                            </p>
                          )}
                        </div>
                        {typeof selected.accountSummary.repoCount ===
                          'number' && (
                          <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-app border border-border-subtle text-accent-primary">
                            {selected.accountSummary.repoCount} repositories
                          </span>
                        )}
                      </div>

                      {selected.accountSummary.repos &&
                        selected.accountSummary.repos.length > 0 && (
                          <div className="space-y-1.5 max-h-48 overflow-y-auto">
                            {selected.accountSummary.repos.map((repo) => (
                              <div
                                key={repo.fullName}
                                className="flex items-center justify-between px-2.5 py-1.5 rounded border border-border-subtle bg-app text-xs"
                              >
                                <span className="font-mono text-text-primary truncate">
                                  {repo.fullName}
                                </span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-panel text-text-muted shrink-0 ml-2">
                                  {repo.private ? 'Private' : 'Public'}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                    </div>
                  )}
                </form>
              )}
            </div>
          ) : (
            <p className="text-xs text-text-muted">
              Select a provider to configure integrations.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
