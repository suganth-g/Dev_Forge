import React from 'react';
import { Globe, KeyRound, Send } from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { ApiRequestTab, HttpMethod } from '@/types/ide';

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

const SAMPLE_RESPONSE = `{
  "status": 200,
  "workspace": "devforge-cloud-api",
  "items": [
    {
      "id": "ws_01",
      "name": "devforge-cloud-api",
      "language": "TypeScript",
      "region": "us-east-1"
    }
  ],
  "meta": {
    "total": 1,
    "previewMode": true
  }
}`;

export const ApiStudioView: React.FC = () => {
  const apiMethod = useWorkbenchStore((s) => s.apiMethod);
  const apiUrl = useWorkbenchStore((s) => s.apiUrl);
  const apiActiveTab = useWorkbenchStore((s) => s.apiActiveTab);
  const apiParams = useWorkbenchStore((s) => s.apiParams);
  const apiHeaders = useWorkbenchStore((s) => s.apiHeaders);
  const apiBody = useWorkbenchStore((s) => s.apiBody);
  const apiAuthToken = useWorkbenchStore((s) => s.apiAuthToken);

  const setApiMethod = useWorkbenchStore((s) => s.setApiMethod);
  const setApiUrl = useWorkbenchStore((s) => s.setApiUrl);
  const setApiActiveTab = useWorkbenchStore((s) => s.setApiActiveTab);
  const setApiBody = useWorkbenchStore((s) => s.setApiBody);
  const setApiAuthToken = useWorkbenchStore((s) => s.setApiAuthToken);
  const toggleApiPair = useWorkbenchStore((s) => s.toggleApiPair);
  const pushToast = useWorkbenchStore((s) => s.pushToast);

  const handleSendPlaceholder = () => {
    pushToast(
      'API Request — Coming Soon',
      `Live HTTP execution for ${apiMethod} ${apiUrl} will be enabled in Phase 2.`,
      'info'
    );
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-app">
      {/* Header */}
      <div className="h-9 shrink-0 flex items-center justify-between px-4 border-b border-border-subtle bg-panel">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-accent-primary" />
          <span className="text-xs font-semibold text-text-primary">
            API Studio
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-elevated text-text-muted border border-border-subtle">
            Preview Mode — Phase 1
          </span>
        </div>
      </div>

      {/* Request Bar */}
      <div className="p-3 border-b border-border-subtle bg-panel/50">
        <div className="flex items-center gap-2">
          <select
            value={apiMethod}
            onChange={(e) => setApiMethod(e.target.value as HttpMethod)}
            className={`h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs font-semibold focus:outline-none focus:border-accent-primary ${METHOD_COLORS[apiMethod]}`}
          >
            {METHODS.map((m) => (
              <option key={m} value={m} className="bg-panel text-text-primary">
                {m}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={apiUrl}
            onChange={(e) => setApiUrl(e.target.value)}
            placeholder="https://api.example.com/v1/resource"
            className="flex-1 h-8 px-3 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-primary"
          />

          <button
            type="button"
            onClick={handleSendPlaceholder}
            className="h-8 px-3.5 rounded flex items-center gap-1.5 bg-accent-primary text-[#0D1117] text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send</span>
          </button>
        </div>
      </div>

      {/* Split Request Config & Response Preview */}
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
                <div className="grid grid-cols-12 gap-2 text-[11px] font-semibold uppercase tracking-wider text-text-muted pb-1 border-b border-border-subtle">
                  <span className="col-span-1">On</span>
                  <span className="col-span-5">Key</span>
                  <span className="col-span-6">Value</span>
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
                          onChange={() => toggleApiPair(apiActiveTab, row.id)}
                          className="accent-accent-primary"
                        />
                      </div>
                      <div className="col-span-5 px-2 py-1 rounded border border-border-subtle bg-panel font-mono text-text-primary truncate">
                        {row.key}
                      </div>
                      <div className="col-span-6 px-2 py-1 rounded border border-border-subtle bg-panel font-mono text-text-secondary truncate">
                        {row.value}
                      </div>
                    </div>
                  )
                )}
              </div>
            )}

            {apiActiveTab === 'body' && (
              <div className="h-full flex flex-col gap-2">
                <span className="text-[11px] text-text-muted">
                  JSON Payload (application/json)
                </span>
                <textarea
                  value={apiBody}
                  onChange={(e) => setApiBody(e.target.value)}
                  className="flex-1 min-h-[180px] w-full rounded border border-border-subtle bg-panel p-3 font-mono text-xs text-text-primary focus:outline-none focus:border-accent-primary resize-none"
                />
              </div>
            )}

            {apiActiveTab === 'auth' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs text-text-secondary">
                  <KeyRound className="w-4 h-4 text-accent-primary" />
                  <span>Bearer Token Authentication</span>
                </div>
                <input
                  type="text"
                  value={apiAuthToken}
                  onChange={(e) => setApiAuthToken(e.target.value)}
                  className="w-full h-8 px-3 rounded border border-border-subtle bg-panel font-mono text-xs text-text-primary focus:outline-none focus:border-accent-primary"
                />
              </div>
            )}
          </div>
        </div>

        {/* Right: Response Preview */}
        <div className="flex flex-col min-h-0">
          <div className="h-8 shrink-0 flex items-center justify-between px-4 border-b border-border-subtle bg-panel/40 text-xs">
            <span className="font-medium text-text-primary">
              Response Preview
            </span>
            <div className="flex items-center gap-3 font-mono text-[11px]">
              <span className="text-status-success">200 OK</span>
              <span className="text-text-secondary">42 ms</span>
              <span className="text-text-secondary">312 B</span>
            </div>
          </div>
          <pre className="flex-1 overflow-auto p-4 font-mono text-xs text-text-primary leading-relaxed">
            {SAMPLE_RESPONSE}
          </pre>
        </div>
      </div>
    </div>
  );
};
