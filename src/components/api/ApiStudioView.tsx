import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  FolderGit2,
  Globe,
  KeyRound,
  Layers,
  Plus,
  Save,
  Send,
  Settings2,
  Trash2,
  Webhook,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { validateJsonWithExtensions } from '@/services/extensionRuntime';
import { WebhookManagerPanel } from '@/components/api/WebhookManagerPanel';
import {
  ApiEndpointAuthType,
  ApiEndpointRecord,
  ApiEnvironmentConfig,
  ApiRequestTab,
  ApiStudioSection,
  HttpMethod,
} from '@/types/ide';

const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

const METHOD_COLORS: Record<HttpMethod, string> = {
  GET: 'text-status-success',
  POST: 'text-accent-primary',
  PUT: 'text-status-warning',
  PATCH: 'text-accent-secondary',
  DELETE: 'text-status-error',
};

const REQUEST_TABS: Array<{ id: ApiRequestTab; label: string }> = [
  { id: 'params', label: 'Params' },
  { id: 'headers', label: 'Headers' },
  { id: 'body', label: 'Body' },
  { id: 'auth', label: 'Authorization' },
];

const SECTIONS: Array<{
  id: ApiStudioSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'runner', label: 'Request Runner', icon: Send },
  { id: 'registry', label: 'Endpoint Registry', icon: Layers },
  { id: 'environments', label: 'API Configuration', icon: Settings2 },
  { id: 'webhooks', label: 'Webhooks & Logs', icon: Webhook },
  { id: 'docs', label: 'API Docs', icon: BookOpen },
];

export const ApiStudioView: React.FC = () => {
  const apiStudioSection = useWorkbenchStore((s) => s.apiStudioSection);
  const apiMethod = useWorkbenchStore((s) => s.apiMethod);
  const apiUrl = useWorkbenchStore((s) => s.apiUrl);
  const apiActiveTab = useWorkbenchStore((s) => s.apiActiveTab);
  const apiParams = useWorkbenchStore((s) => s.apiParams);
  const apiHeaders = useWorkbenchStore((s) => s.apiHeaders);
  const apiBody = useWorkbenchStore((s) => s.apiBody);
  const apiAuthType = useWorkbenchStore((s) => s.apiAuthType);
  const apiAuthToken = useWorkbenchStore((s) => s.apiAuthToken);
  const apiAuthEnvVar = useWorkbenchStore((s) => s.apiAuthEnvVar);
  const apiAuthHeaderName = useWorkbenchStore((s) => s.apiAuthHeaderName);
  const apiResponse = useWorkbenchStore((s) => s.apiResponse);
  const apiExecuting = useWorkbenchStore((s) => s.apiExecuting);
  const apiEndpoints = useWorkbenchStore((s) => s.apiEndpoints);
  const apiEnvironments = useWorkbenchStore((s) => s.apiEnvironments);
  const extensionManifests = useWorkbenchStore((s) => s.extensionManifests);
  const webhooks = useWorkbenchStore((s) => s.webhooks);

  const setApiStudioSection = useWorkbenchStore((s) => s.setApiStudioSection);
  const setApiMethod = useWorkbenchStore((s) => s.setApiMethod);
  const setApiUrl = useWorkbenchStore((s) => s.setApiUrl);
  const setApiActiveTab = useWorkbenchStore((s) => s.setApiActiveTab);
  const setApiBody = useWorkbenchStore((s) => s.setApiBody);
  const setApiAuthType = useWorkbenchStore((s) => s.setApiAuthType);
  const setApiAuthToken = useWorkbenchStore((s) => s.setApiAuthToken);
  const setApiAuthEnvVar = useWorkbenchStore((s) => s.setApiAuthEnvVar);
  const setApiAuthHeaderName = useWorkbenchStore((s) => s.setApiAuthHeaderName);
  const toggleApiPair = useWorkbenchStore((s) => s.toggleApiPair);
  const addApiPair = useWorkbenchStore((s) => s.addApiPair);
  const updateApiPair = useWorkbenchStore((s) => s.updateApiPair);
  const removeApiPair = useWorkbenchStore((s) => s.removeApiPair);
  const loadApiEndpoint = useWorkbenchStore((s) => s.loadApiEndpoint);
  const saveCurrentApiEndpoint = useWorkbenchStore(
    (s) => s.saveCurrentApiEndpoint
  );
  const deleteApiEndpoint = useWorkbenchStore((s) => s.deleteApiEndpoint);
  const setActiveApiEnvironment = useWorkbenchStore(
    (s) => s.setActiveApiEnvironment
  );
  const upsertApiEnvironment = useWorkbenchStore(
    (s) => s.upsertApiEnvironment
  );
  const executeCurrentApiRequest = useWorkbenchStore(
    (s) => s.executeCurrentApiRequest
  );
  const refreshWebhooks = useWorkbenchStore((s) => s.refreshWebhooks);

  const [responseTab, setResponseTab] = useState<'body' | 'headers'>('body');
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [epName, setEpName] = useState('');
  const [epService, setEpService] = useState('Custom Service');
  const [epDesc, setEpDesc] = useState('');
  const [epTags, setEpTags] = useState('rest');
  const [registryFilter, setRegistryFilter] = useState('');
  const [selectedDocEndpointId, setSelectedDocEndpointId] = useState<
    string | null
  >(null);

  const [newEnvName, setNewEnvName] = useState('');
  const [newEnvUrl, setNewEnvUrl] = useState('');
  const [newEnvTimeout, setNewEnvTimeout] = useState(10000);
  const [newEnvVar, setNewEnvVar] = useState('');

  useEffect(() => {
    void refreshWebhooks();
  }, [refreshWebhooks]);

  const activeEnv = apiEnvironments.find((e) => e.isActive);
  const bodyValidation = useMemo(
    () => validateJsonWithExtensions(apiBody, extensionManifests),
    [apiBody, extensionManifests]
  );

  const filteredEndpoints = useMemo(() => {
    const q = registryFilter.trim().toLowerCase();
    if (!q) return apiEndpoints;
    return apiEndpoints.filter(
      (ep) =>
        ep.name.toLowerCase().includes(q) ||
        ep.service.toLowerCase().includes(q) ||
        ep.url.toLowerCase().includes(q) ||
        ep.method.toLowerCase().includes(q)
    );
  }, [apiEndpoints, registryFilter]);

  const docEndpoint: ApiEndpointRecord | null =
    apiEndpoints.find((e) => e.id === selectedDocEndpointId) ??
    apiEndpoints[0] ??
    null;

  const openApiExportJson = useMemo(() => {
    const paths: Record<string, Record<string, unknown>> = {};
    for (const ep of apiEndpoints) {
      let pathname = ep.url;
      try {
        pathname = new URL(ep.url).pathname;
      } catch {
        // Use raw path
      }
      if (!paths[pathname]) paths[pathname] = {};
      paths[pathname][ep.method.toLowerCase()] = {
        summary: ep.name,
        description: ep.description,
        tags: ep.tags,
        parameters: ep.params
          .filter((p) => p.enabled)
          .map((p) => ({
            name: p.key,
            in: 'query',
            schema: { type: 'string', example: p.value },
          })),
        responses: {
          '200': {
            description: 'Response payload',
          },
        },
      };
    }
    return JSON.stringify(
      {
        openapi: '3.0.3',
        info: {
          title: 'DevForge Registered APIs',
          version: '1.0.0',
        },
        paths,
      },
      null,
      2
    );
  }, [apiEndpoints]);

  const handleSaveEndpoint = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveCurrentApiEndpoint({
      name: epName.trim() || `${apiMethod} ${apiUrl}`,
      service: epService.trim() || 'Custom Service',
      description: epDesc.trim(),
      tags: epTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    });
    setShowSaveModal(false);
  };

  const handleAddEnvironment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEnvName.trim() || !newEnvUrl.trim()) return;
    const env: ApiEnvironmentConfig = {
      id: `env-${Date.now()}`,
      name: newEnvName.trim(),
      baseUrl: newEnvUrl.trim(),
      timeoutMs: newEnvTimeout || 10000,
      defaultHeaders: [
        { id: 'dh-1', key: 'Accept', value: 'application/json', enabled: true },
      ],
      authEnvVar: newEnvVar.trim() || undefined,
      isActive: false,
    };
    await upsertApiEnvironment(env);
    setNewEnvName('');
    setNewEnvUrl('');
    setNewEnvVar('');
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-app">
      {/* Header & Section Tabs */}
      <div className="h-9 shrink-0 flex items-center justify-between px-4 border-b border-border-subtle bg-panel gap-4">
        <div className="flex items-center gap-4 min-w-0 overflow-x-auto">
          <div className="flex items-center gap-2 shrink-0">
            <Globe className="w-4 h-4 text-accent-primary" />
            <span className="text-xs font-semibold text-text-primary">
              API &amp; Webhook Studio
            </span>
          </div>

          <nav className="flex items-center gap-1">
            {SECTIONS.map((sec) => {
              const Icon = sec.icon;
              const active = apiStudioSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setApiStudioSection(sec.id)}
                  className={`h-9 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium border-b-2 shrink-0 transition-colors ${
                    active
                      ? 'border-accent-primary text-text-primary'
                      : 'border-transparent text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{sec.label}</span>
                  {sec.id === 'webhooks' && webhooks.length > 0 && (
                    <span className="px-1.5 rounded-full text-[10px] bg-elevated text-text-muted">
                      {webhooks.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {apiEnvironments.length > 0 && (
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <span className="text-[10px] uppercase tracking-wider text-text-muted">
              Env:
            </span>
            <select
              value={activeEnv?.id ?? ''}
              onChange={(e) => void setActiveApiEnvironment(e.target.value)}
              className="h-6 px-2 rounded border border-border-subtle bg-app text-[11px] text-text-primary"
            >
              {apiEnvironments.map((env) => (
                <option key={env.id} value={env.id}>
                  {env.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* SECTION: REQUEST RUNNER */}
      {apiStudioSection === 'runner' && (
        <>
          <div className="p-3 border-b border-border-subtle bg-panel/50 space-y-2">
            <div className="flex items-center gap-2">
              <select
                value={apiMethod}
                onChange={(e) => setApiMethod(e.target.value as HttpMethod)}
                className={`h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs font-semibold focus:outline-none focus:border-accent-primary ${METHOD_COLORS[apiMethod]}`}
              >
                {METHODS.map((m) => (
                  <option
                    key={m}
                    value={m}
                    className="bg-panel text-text-primary"
                  >
                    {m}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void executeCurrentApiRequest();
                  }
                }}
                placeholder="https://api.example.com/v1/resource (or /relative-path)"
                className="flex-1 h-8 px-3 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-primary"
              />

              <button
                type="button"
                onClick={() => setShowSaveModal((v) => !v)}
                title="Save to Endpoint Registry"
                className="h-8 px-2.5 rounded flex items-center gap-1.5 border border-border-subtle bg-panel hover:bg-hover text-xs text-text-primary"
              >
                <Save className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Save</span>
              </button>

              <button
                type="button"
                disabled={apiExecuting}
                onClick={() => void executeCurrentApiRequest()}
                className="h-8 px-3.5 rounded flex items-center gap-1.5 bg-accent-primary text-[#0D1117] text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{apiExecuting ? 'Sending...' : 'Send'}</span>
              </button>
            </div>

            {showSaveModal && (
              <form
                onSubmit={handleSaveEndpoint}
                className="p-3 rounded border border-border-subtle bg-elevated grid grid-cols-1 md:grid-cols-4 gap-2 items-end"
              >
                <input
                  type="text"
                  value={epName}
                  onChange={(e) => setEpName(e.target.value)}
                  placeholder="Endpoint Name"
                  className="h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
                />
                <input
                  type="text"
                  value={epService}
                  onChange={(e) => setEpService(e.target.value)}
                  placeholder="Service Group"
                  className="h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
                />
                <input
                  type="text"
                  value={epDesc}
                  onChange={(e) => setEpDesc(e.target.value)}
                  placeholder="Description"
                  className="h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={epTags}
                    onChange={(e) => setEpTags(e.target.value)}
                    placeholder="tags"
                    className="flex-1 h-8 px-2 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
                  />
                  <button
                    type="submit"
                    className="px-3 h-8 rounded text-xs font-semibold bg-accent-primary text-[#0D1117]"
                  >
                    Store
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-border-subtle">
            {/* Left: Request Tabs */}
            <div className="flex flex-col min-h-0">
              <div className="h-8 shrink-0 flex items-center gap-4 px-4 border-b border-border-subtle bg-panel/40">
                {REQUEST_TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setApiActiveTab(t.id)}
                    className={`h-8 text-xs font-medium border-b-2 transition-colors ${
                      apiActiveTab === t.id
                        ? 'border-accent-primary text-text-primary'
                        : 'border-transparent text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-4">
                {(apiActiveTab === 'params' || apiActiveTab === 'headers') && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between pb-1 border-b border-border-subtle">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                        {apiActiveTab === 'params'
                          ? 'Query Parameters'
                          : 'Request Headers'}
                      </span>
                      <button
                        type="button"
                        onClick={() => addApiPair(apiActiveTab)}
                        className="inline-flex items-center gap-1 text-[11px] text-accent-primary hover:underline"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Row</span>
                      </button>
                    </div>
                    {(apiActiveTab === 'params' ? apiParams : apiHeaders).map(
                      (row) => (
                        <div
                          key={row.id}
                          className="grid grid-cols-12 gap-2 items-center text-xs"
                        >
                          <div className="col-span-1 flex justify-center">
                            <input
                              type="checkbox"
                              checked={row.enabled}
                              onChange={() =>
                                toggleApiPair(apiActiveTab, row.id)
                              }
                              className="accent-accent-primary"
                            />
                          </div>
                          <input
                            type="text"
                            value={row.key}
                            onChange={(e) =>
                              updateApiPair(
                                apiActiveTab,
                                row.id,
                                'key',
                                e.target.value
                              )
                            }
                            placeholder="Key"
                            className="col-span-5 h-7 px-2 rounded border border-border-subtle bg-panel font-mono text-text-primary focus:outline-none focus:border-accent-primary"
                          />
                          <input
                            type="text"
                            value={row.value}
                            onChange={(e) =>
                              updateApiPair(
                                apiActiveTab,
                                row.id,
                                'value',
                                e.target.value
                              )
                            }
                            placeholder="Value"
                            className="col-span-5 h-7 px-2 rounded border border-border-subtle bg-panel font-mono text-text-secondary focus:outline-none focus:border-accent-primary"
                          />
                          <button
                            type="button"
                            onClick={() => removeApiPair(apiActiveTab, row.id)}
                            className="col-span-1 flex justify-center text-text-muted hover:text-status-error"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )
                    )}
                  </div>
                )}

                {apiActiveTab === 'body' && (
                  <div className="h-full flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-text-muted">
                        JSON Payload (application/json)
                      </span>
                      {bodyValidation.enabled && (
                        <span
                          className={`text-[10px] font-mono ${
                            bodyValidation.valid
                              ? 'text-status-success'
                              : 'text-status-error'
                          }`}
                        >
                          {bodyValidation.message}
                        </span>
                      )}
                    </div>
                    <textarea
                      value={apiBody}
                      onChange={(e) => setApiBody(e.target.value)}
                      className="flex-1 min-h-[200px] w-full rounded border border-border-subtle bg-panel p-3 font-mono text-xs text-text-primary focus:outline-none focus:border-accent-primary resize-none"
                    />
                  </div>
                )}

                {apiActiveTab === 'auth' && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs text-text-secondary">
                      <KeyRound className="w-4 h-4 text-accent-primary" />
                      <span>Authentication &amp; Environment Secret Binding</span>
                    </div>

                    <select
                      value={apiAuthType}
                      onChange={(e) =>
                        setApiAuthType(e.target.value as ApiEndpointAuthType)
                      }
                      className="w-full h-8 px-2.5 rounded border border-border-subtle bg-panel text-xs text-text-primary"
                    >
                      <option value="none">No Authentication</option>
                      <option value="bearer">Bearer Token</option>
                      <option value="api-key">API Key Header</option>
                      <option value="basic">Basic Auth</option>
                    </select>

                    {apiAuthType !== 'none' && (
                      <>
                        {apiAuthType === 'api-key' && (
                          <div>
                            <label className="block text-[11px] text-text-secondary mb-1">
                              Header Name
                            </label>
                            <input
                              type="text"
                              value={apiAuthHeaderName}
                              onChange={(e) =>
                                setApiAuthHeaderName(e.target.value)
                              }
                              className="w-full h-8 px-3 rounded border border-border-subtle bg-panel font-mono text-xs text-text-primary"
                            />
                          </div>
                        )}
                        <div>
                          <label className="block text-[11px] text-text-secondary mb-1">
                            Environment Variable Name (Recommended — resolved in
                            Main process)
                          </label>
                          <input
                            type="text"
                            value={apiAuthEnvVar}
                            onChange={(e) => setApiAuthEnvVar(e.target.value)}
                            placeholder="GITHUB_TOKEN or DEVFORGE_API_KEY"
                            className="w-full h-8 px-3 rounded border border-border-subtle bg-panel font-mono text-xs text-text-primary"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-text-secondary mb-1">
                            Session Override Token (optional, never persisted)
                          </label>
                          <input
                            type="password"
                            value={apiAuthToken}
                            onChange={(e) => setApiAuthToken(e.target.value)}
                            placeholder="Enter ephemeral token if env var is unset"
                            className="w-full h-8 px-3 rounded border border-border-subtle bg-panel font-mono text-xs text-text-primary"
                          />
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Live Response */}
            <div className="flex flex-col min-h-0">
              <div className="h-8 shrink-0 flex items-center justify-between px-4 border-b border-border-subtle bg-panel/40 text-xs">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setResponseTab('body')}
                    className={`font-medium ${
                      responseTab === 'body'
                        ? 'text-text-primary'
                        : 'text-text-muted'
                    }`}
                  >
                    Response Body
                  </button>
                  <button
                    type="button"
                    onClick={() => setResponseTab('headers')}
                    className={`font-medium ${
                      responseTab === 'headers'
                        ? 'text-text-primary'
                        : 'text-text-muted'
                    }`}
                  >
                    Headers
                  </button>
                </div>

                {apiResponse && (
                  <div className="flex items-center gap-3 font-mono text-[11px]">
                    <span
                      className={
                        apiResponse.ok
                          ? 'text-status-success'
                          : 'text-status-error'
                      }
                    >
                      {apiResponse.status
                        ? `${apiResponse.status} ${apiResponse.statusText}`
                        : 'ERROR'}
                    </span>
                    <span className="text-text-secondary">
                      {apiResponse.durationMs} ms
                    </span>
                    <span className="text-text-secondary">
                      {apiResponse.sizeBytes} B
                    </span>
                  </div>
                )}
              </div>

              {!apiResponse ? (
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-xs text-text-muted">
                  <Globe className="w-6 h-6 mb-2 opacity-40" />
                  <p className="text-text-secondary font-medium">
                    Ready to execute HTTP request via Electron Main IPC
                  </p>
                  <p className="mt-1">
                    Click <strong>Send</strong> to run{' '}
                    <span className="font-mono text-text-primary">
                      {apiMethod} {apiUrl}
                    </span>
                    .
                  </p>
                </div>
              ) : apiResponse.error ? (
                <div className="p-4 text-xs font-mono text-status-error">
                  {apiResponse.error}
                </div>
              ) : responseTab === 'body' ? (
                <pre className="flex-1 overflow-auto p-4 font-mono text-xs text-text-primary leading-relaxed select-text">
                  {apiResponse.body || '(empty response)'}
                </pre>
              ) : (
                <pre className="flex-1 overflow-auto p-4 font-mono text-xs text-text-secondary leading-relaxed select-text">
                  {JSON.stringify(apiResponse.headers, null, 2)}
                </pre>
              )}
            </div>
          </div>
        </>
      )}

      {/* SECTION: ENDPOINT REGISTRY */}
      {apiStudioSection === 'registry' && (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <input
              type="text"
              value={registryFilter}
              onChange={(e) => setRegistryFilter(e.target.value)}
              placeholder="Filter registered endpoints by name, service, or URL..."
              className="flex-1 max-w-md h-8 px-3 rounded border border-border-subtle bg-panel text-xs text-text-primary"
            />
            <button
              type="button"
              onClick={() => {
                setApiStudioSection('runner');
                setShowSaveModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 h-8 rounded text-xs font-semibold bg-accent-primary text-[#0D1117]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Register New Endpoint</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 content-start">
            {filteredEndpoints.map((ep) => (
              <div
                key={ep.id}
                className="p-3.5 rounded-lg border border-border-subtle bg-panel flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-mono font-bold ${METHOD_COLORS[ep.method]}`}
                    >
                      {ep.method}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-app border border-border-subtle text-text-muted">
                      {ep.service}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-text-primary">
                    {ep.name}
                  </p>
                  <p className="text-[11px] font-mono text-text-secondary break-all">
                    {ep.url}
                  </p>
                  {ep.description && (
                    <p className="text-[11px] text-text-muted line-clamp-2">
                      {ep.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-border-subtle/70">
                  <span className="text-[10px] font-mono text-text-muted">
                    {ep.lastStatus ? `Last: HTTP ${ep.lastStatus}` : 'Untested'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => loadApiEndpoint(ep)}
                      className="px-2.5 py-1 rounded text-[11px] font-medium bg-accent-primary/15 text-accent-primary hover:bg-accent-primary/25"
                    >
                      Load &amp; Run
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteApiEndpoint(ep.id)}
                      className="p-1 rounded text-text-muted hover:text-status-error"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION: API CONFIGURATION / ENVIRONMENTS */}
      {apiStudioSection === 'environments' && (
        <div className="flex-1 overflow-y-auto p-5 max-w-4xl space-y-5">
          <form
            onSubmit={handleAddEnvironment}
            className="p-4 rounded-lg border border-border-subtle bg-panel space-y-3"
          >
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Add API Environment Configuration
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                type="text"
                required
                value={newEnvName}
                onChange={(e) => setNewEnvName(e.target.value)}
                placeholder="Environment Name"
                className="h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
              />
              <input
                type="url"
                required
                value={newEnvUrl}
                onChange={(e) => setNewEnvUrl(e.target.value)}
                placeholder="https://staging.api.dev"
                className="h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
              />
              <input
                type="text"
                value={newEnvVar}
                onChange={(e) => setNewEnvVar(e.target.value)}
                placeholder="Auth Env Var (optional)"
                className="h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1000}
                  max={60000}
                  value={newEnvTimeout}
                  onChange={(e) => setNewEnvTimeout(Number(e.target.value) || 10000)}
                  className="w-24 h-8 px-2 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
                />
                <button
                  type="submit"
                  className="flex-1 h-8 rounded text-xs font-semibold bg-accent-primary text-[#0D1117]"
                >
                  Add
                </button>
              </div>
            </div>
          </form>

          <div className="space-y-2.5">
            {apiEnvironments.map((env) => (
              <div
                key={env.id}
                className={`p-4 rounded-lg border flex flex-wrap items-center justify-between gap-3 ${
                  env.isActive
                    ? 'border-accent-primary bg-active'
                    : 'border-border-subtle bg-panel'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <FolderGit2 className="w-4 h-4 text-accent-primary" />
                    <span className="text-xs font-semibold text-text-primary">
                      {env.name}
                    </span>
                    {env.isActive && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-status-success/15 text-status-success font-medium">
                        <CheckCircle2 className="w-3 h-3" />
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-mono text-text-secondary mt-1">
                    Base URL: {env.baseUrl} · Timeout: {env.timeoutMs} ms
                    {env.authEnvVar ? ` · Auth Env: ${env.authEnvVar}` : ''}
                  </p>
                </div>

                {!env.isActive && (
                  <button
                    type="button"
                    onClick={() => void setActiveApiEnvironment(env.id)}
                    className="px-3 py-1.5 rounded text-xs font-medium border border-border-subtle bg-app hover:bg-hover text-text-primary"
                  >
                    Activate
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION: WEBHOOKS */}
      {apiStudioSection === 'webhooks' && <WebhookManagerPanel />}

      {/* SECTION: API DOCS VIEWER */}
      {apiStudioSection === 'docs' && (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border-subtle overflow-hidden">
          <div className="lg:col-span-4 overflow-y-auto p-3 space-y-1.5">
            <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-2">
              Endpoints ({apiEndpoints.length})
            </p>
            {apiEndpoints.map((ep) => (
              <button
                key={ep.id}
                type="button"
                onClick={() => setSelectedDocEndpointId(ep.id)}
                className={`w-full text-left p-2.5 rounded border transition-colors ${
                  docEndpoint?.id === ep.id
                    ? 'border-accent-primary bg-active'
                    : 'border-border-subtle bg-panel hover:border-border-strong'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-mono font-bold ${METHOD_COLORS[ep.method]}`}
                  >
                    {ep.method}
                  </span>
                  <span className="text-xs font-medium text-text-primary truncate">
                    {ep.name}
                  </span>
                </div>
                <p className="text-[10px] font-mono text-text-muted truncate mt-0.5">
                  {ep.url}
                </p>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 overflow-y-auto p-5 space-y-5">
            {docEndpoint ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-border-subtle">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-xs font-bold bg-panel border border-border-subtle ${METHOD_COLORS[docEndpoint.method]}`}
                      >
                        {docEndpoint.method}
                      </span>
                      <h2 className="text-base font-semibold text-text-primary">
                        {docEndpoint.name}
                      </h2>
                    </div>
                    <p className="text-xs font-mono text-accent-primary mt-1 break-all">
                      {docEndpoint.url}
                    </p>
                    <p className="text-xs text-text-secondary mt-1.5">
                      {docEndpoint.description || 'No endpoint description.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => loadApiEndpoint(docEndpoint)}
                    className="px-3 py-1.5 rounded text-xs font-semibold bg-accent-primary text-[#0D1117]"
                  >
                    Try in Runner
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3.5 rounded-lg border border-border-subtle bg-panel space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                      Authentication &amp; Headers
                    </p>
                    <p className="text-xs font-mono text-text-primary">
                      Auth: {docEndpoint.authType}
                      {docEndpoint.authEnvVar
                        ? ` (\${${docEndpoint.authEnvVar}})`
                        : ''}
                    </p>
                    {docEndpoint.headers.length > 0 && (
                      <pre className="text-[11px] font-mono text-text-secondary">
                        {docEndpoint.headers
                          .map((h) => `${h.key}: ${h.value}`)
                          .join('\n')}
                      </pre>
                    )}
                  </div>

                  <div className="p-3.5 rounded-lg border border-border-subtle bg-panel space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                      Response Schema
                    </p>
                    <pre className="text-[11px] font-mono text-text-primary overflow-x-auto">
                      {docEndpoint.responseSchema}
                    </pre>
                  </div>
                </div>

                <div className="p-3.5 rounded-lg border border-border-subtle bg-panel space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                    cURL Example (Secrets Masked)
                  </p>
                  <pre className="text-[11px] font-mono text-text-primary overflow-x-auto select-text">
                    {`curl -X ${docEndpoint.method} "${docEndpoint.url}"${
                      docEndpoint.authType === 'bearer'
                        ? ` \\\n  -H "Authorization: Bearer \${${docEndpoint.authEnvVar || 'API_TOKEN'}}"`
                        : ''
                    }${
                      docEndpoint.body
                        ? ` \\\n  -H "Content-Type: application/json" \\\n  -d '${docEndpoint.body.replace(/\s+/g, ' ')}'`
                        : ''
                    }`}
                  </pre>
                </div>

                <div className="p-3.5 rounded-lg border border-border-subtle bg-panel space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                    Generated OpenAPI 3.0.3 Specification
                  </p>
                  <pre className="text-[11px] font-mono text-text-secondary overflow-auto max-h-56 select-text">
                    {openApiExportJson}
                  </pre>
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};
