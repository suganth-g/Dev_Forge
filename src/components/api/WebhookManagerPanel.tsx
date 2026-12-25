import React, { useState } from 'react';
import {
  CheckCircle2,
  Play,
  Plus,
  Radio,
  RotateCw,
  Trash2,
  Webhook,
  XCircle,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { WebhookConfigRecord, WebhookEventType } from '@/types/ide';

const ALL_WEBHOOK_EVENTS: WebhookEventType[] = [
  'workspace.opened',
  'file.saved',
  'git.commit',
  'git.branch.switched',
  'integration.connected',
  'integration.disconnected',
  'extension.installed',
  'extension.updated',
  'backup.completed',
  'api.request.executed',
  'webhook.test',
];

export const WebhookManagerPanel: React.FC = () => {
  const webhooks = useWorkbenchStore((s) => s.webhooks);
  const webhookDeliveries = useWorkbenchStore((s) => s.webhookDeliveries);
  const webhookListener = useWorkbenchStore((s) => s.webhookListener);

  const upsertWebhook = useWorkbenchStore((s) => s.upsertWebhook);
  const toggleWebhook = useWorkbenchStore((s) => s.toggleWebhook);
  const deleteWebhook = useWorkbenchStore((s) => s.deleteWebhook);
  const dispatchWebhookTest = useWorkbenchStore((s) => s.dispatchWebhookTest);
  const retryWebhookDelivery = useWorkbenchStore((s) => s.retryWebhookDelivery);
  const clearWebhookDeliveries = useWorkbenchStore(
    (s) => s.clearWebhookDeliveries
  );
  const toggleLocalWebhookListener = useWorkbenchStore(
    (s) => s.toggleLocalWebhookListener
  );

  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [events, setEvents] = useState<WebhookEventType[]>([
    'webhook.test',
    'git.commit',
    'backup.completed',
  ]);
  const [secretEnvVar, setSecretEnvVar] = useState('');
  const [secretInput, setSecretInput] = useState('');
  const [maxRetries, setMaxRetries] = useState(2);
  const [selectedDeliveryId, setSelectedDeliveryId] = useState<string | null>(
    null
  );
  const [testEvent, setTestEvent] = useState<WebhookEventType>('webhook.test');

  const selectedDelivery =
    webhookDeliveries.find((d) => d.id === selectedDeliveryId) ??
    webhookDeliveries[0] ??
    null;

  const toggleEventSelection = (ev: WebhookEventType) => {
    setEvents((prev) =>
      prev.includes(ev) ? prev.filter((item) => item !== ev) : [...prev, ev]
    );
  };

  const resetForm = () => {
    setEditingId(undefined);
    setName('');
    setTargetUrl('');
    setEvents(['webhook.test', 'git.commit', 'backup.completed']);
    setSecretEnvVar('');
    setSecretInput('');
    setMaxRetries(2);
  };

  const loadForEdit = (hook: WebhookConfigRecord) => {
    setEditingId(hook.id);
    setName(hook.name);
    setTargetUrl(hook.targetUrl);
    setEvents(hook.events);
    setSecretEnvVar(hook.secretEnvVar ?? '');
    setSecretInput('');
    setMaxRetries(hook.maxRetries);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUrl.trim()) return;
    await upsertWebhook({
      id: editingId,
      name: name.trim() || 'DevForge Webhook',
      targetUrl: targetUrl.trim(),
      events: events.length > 0 ? events : ['webhook.test'],
      enabled: true,
      secretEnvVar: secretEnvVar.trim() || undefined,
      secret: secretInput.trim() || undefined,
      headers: [],
      maxRetries,
    });
    resetForm();
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Top Local Test Receiver Banner */}
      <div className="px-4 py-2.5 border-b border-border-subtle bg-panel/60 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Radio
            className={`w-3.5 h-3.5 shrink-0 ${
              webhookListener.running
                ? 'text-status-success'
                : 'text-text-muted'
            }`}
          />
          <span className="font-medium text-text-primary">
            Local Echo Receiver:
          </span>
          {webhookListener.running && webhookListener.url ? (
            <span className="font-mono text-accent-primary truncate">
              {webhookListener.url} ({webhookListener.receivedCount} received)
            </span>
          ) : (
            <span className="text-text-muted">
              Stopped — start a local loopback receiver for offline webhook testing
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {webhookListener.running && webhookListener.url && (
            <button
              type="button"
              onClick={() => setTargetUrl(webhookListener.url!)}
              className="px-2 py-1 rounded text-[11px] border border-border-subtle bg-app hover:bg-hover text-accent-primary"
            >
              Use Echo URL
            </button>
          )}
          <button
            type="button"
            onClick={() => void toggleLocalWebhookListener()}
            className={`px-2.5 py-1 rounded text-[11px] font-medium border ${
              webhookListener.running
                ? 'border-status-error/40 text-status-error hover:bg-status-error/10'
                : 'border-accent-primary/40 bg-active text-accent-primary'
            }`}
          >
            {webhookListener.running ? 'Stop Echo Receiver' : 'Start Echo Receiver'}
          </button>
        </div>
      </div>

      {/* Main Split: Webhook Form & List | Delivery History & Payload Inspector */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border-subtle overflow-hidden">
        {/* Left: Create/Edit & Webhook List */}
        <div className="lg:col-span-5 overflow-y-auto p-4 space-y-4">
          <form
            onSubmit={handleSave}
            className="p-3.5 rounded-lg border border-border-subtle bg-panel space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-text-primary flex items-center gap-1.5">
                <Webhook className="w-3.5 h-3.5 text-accent-primary" />
                <span>{editingId ? 'Edit Webhook' : 'Create Webhook'}</span>
              </span>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[11px] text-text-muted hover:text-text-primary"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Webhook Name"
                className="h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
              />
              <input
                type="number"
                min={0}
                max={5}
                value={maxRetries}
                onChange={(e) => setMaxRetries(Number(e.target.value) || 0)}
                title="Max retries"
                placeholder="Retries (2)"
                className="h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
              />
            </div>

            <input
              type="url"
              required
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://example.com/webhooks/devforge"
              className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={secretEnvVar}
                onChange={(e) => setSecretEnvVar(e.target.value)}
                placeholder="HMAC Env Var (optional)"
                className="h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
              />
              <input
                type="password"
                value={secretInput}
                onChange={(e) => setSecretInput(e.target.value)}
                placeholder="Or Signing Secret (safeStorage)"
                className="h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
              />
            </div>

            <div>
              <p className="text-[11px] font-medium text-text-secondary mb-1.5">
                Subscribed Events
              </p>
              <div className="flex flex-wrap gap-1.5">
                {ALL_WEBHOOK_EVENTS.map((ev) => {
                  const checked = events.includes(ev);
                  return (
                    <button
                      key={ev}
                      type="button"
                      onClick={() => toggleEventSelection(ev)}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                        checked
                          ? 'border-accent-primary bg-active text-accent-primary'
                          : 'border-border-subtle bg-app text-text-muted hover:text-text-primary'
                      }`}
                    >
                      {ev}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-8 rounded text-xs font-semibold bg-accent-primary text-[#0D1117] inline-flex items-center justify-center gap-1.5 hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{editingId ? 'Update Webhook' : 'Add Webhook'}</span>
            </button>
          </form>

          {/* Registered Webhooks */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Configured Webhooks ({webhooks.length})
              </span>
              <div className="flex items-center gap-1">
                <select
                  value={testEvent}
                  onChange={(e) =>
                    setTestEvent(e.target.value as WebhookEventType)
                  }
                  className="h-6 px-1.5 rounded border border-border-subtle bg-panel font-mono text-[10px] text-text-primary"
                >
                  {ALL_WEBHOOK_EVENTS.map((ev) => (
                    <option key={ev} value={ev}>
                      {ev}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void dispatchWebhookTest(testEvent)}
                  className="px-2 h-6 rounded text-[10px] font-semibold bg-elevated border border-border-subtle hover:border-accent-primary text-text-primary"
                >
                  Broadcast
                </button>
              </div>
            </div>

            {webhooks.length === 0 ? (
              <p className="text-xs text-text-muted p-4 text-center rounded border border-border-subtle bg-panel">
                No webhooks created yet. Start the Local Echo Receiver above or
                enter an endpoint URL to create one.
              </p>
            ) : (
              webhooks.map((hook) => (
                <div
                  key={hook.id}
                  className="p-3 rounded-lg border border-border-subtle bg-panel space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-text-primary truncate">
                        {hook.name}
                      </p>
                      <p className="text-[10px] font-mono text-text-muted truncate">
                        {hook.targetUrl}
                      </p>
                    </div>
                    <label className="flex items-center gap-1 text-[10px] text-text-secondary cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={hook.enabled}
                        onChange={(e) =>
                          void toggleWebhook(hook.id, e.target.checked)
                        }
                        className="accent-accent-primary"
                      />
                      <span>{hook.enabled ? 'On' : 'Off'}</span>
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {hook.events.map((ev) => (
                      <span
                        key={ev}
                        className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-app border border-border-subtle text-text-secondary"
                      >
                        {ev}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-1 text-[10px]">
                    <span className="text-text-muted">
                      {hook.hasSecret
                        ? `HMAC Signed (${hook.secretEnvVar || hook.secretMask})`
                        : 'Unsigned'}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          void dispatchWebhookTest('webhook.test', hook.id)
                        }
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-accent-primary/15 text-accent-primary hover:bg-accent-primary/25 font-medium"
                      >
                        <Play className="w-2.5 h-2.5" />
                        <span>Test</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => loadForEdit(hook)}
                        className="px-2 py-0.5 rounded border border-border-subtle text-text-secondary hover:text-text-primary"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteWebhook(hook.id)}
                        className="p-1 rounded text-text-muted hover:text-status-error"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Delivery History & Request/Response Logs */}
        <div className="lg:col-span-7 flex flex-col min-h-0 overflow-hidden">
          <div className="h-9 shrink-0 flex items-center justify-between px-4 border-b border-border-subtle bg-panel/40">
            <span className="text-xs font-semibold text-text-primary">
              Delivery History ({webhookDeliveries.length})
            </span>
            {webhookDeliveries.length > 0 && (
              <button
                type="button"
                onClick={() => void clearWebhookDeliveries()}
                className="text-[11px] text-text-muted hover:text-status-error"
              >
                Clear History
              </button>
            )}
          </div>

          <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-border-subtle overflow-hidden">
            {/* Deliveries List */}
            <div className="xl:col-span-5 overflow-y-auto p-3 space-y-1.5">
              {webhookDeliveries.length === 0 ? (
                <p className="p-6 text-center text-xs text-text-muted">
                  No webhook deliveries logged yet.
                </p>
              ) : (
                webhookDeliveries.map((d) => {
                  const active = selectedDelivery?.id === d.id;
                  return (
                    <div
                      key={d.id}
                      onClick={() => setSelectedDeliveryId(d.id)}
                      className={`p-2.5 rounded border cursor-pointer transition-colors space-y-1 ${
                        active
                          ? 'border-accent-primary bg-active'
                          : 'border-border-subtle bg-panel hover:border-border-strong'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-text-primary truncate">
                          {d.status === 'success' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-status-success shrink-0" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5 text-status-error shrink-0" />
                          )}
                          <span className="truncate">{d.webhookName}</span>
                        </span>
                        <span className="text-[10px] font-mono text-text-muted shrink-0">
                          {d.statusCode ?? 'ERR'} · {d.durationMs}ms
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[10px] font-mono text-text-secondary">
                        <span>{d.event}</span>
                        <span>Attempt #{d.attempt}</span>
                      </div>

                      {d.status === 'failed' && (
                        <div
                          className="pt-1 flex justify-end"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => void retryWebhookDelivery(d.id)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-status-warning/20 text-status-warning hover:bg-status-warning/30"
                          >
                            <RotateCw className="w-2.5 h-2.5" />
                            <span>Retry</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Request / Response Log Inspector */}
            <div className="xl:col-span-7 overflow-y-auto p-4 space-y-3">
              {selectedDelivery ? (
                <>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-text-primary">
                        {selectedDelivery.event} — Attempt #
                        {selectedDelivery.attempt}
                      </p>
                      <p className="text-[11px] font-mono text-text-muted break-all">
                        {selectedDelivery.targetUrl}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void retryWebhookDelivery(selectedDelivery.id)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs border border-border-subtle bg-panel hover:bg-hover text-text-primary shrink-0"
                    >
                      <RotateCw className="w-3 h-3" />
                      <span>Replay</span>
                    </button>
                  </div>

                  {selectedDelivery.error && (
                    <div className="p-2.5 rounded border border-status-error/40 bg-status-error/10 text-xs text-status-error font-mono">
                      {selectedDelivery.error}
                    </div>
                  )}

                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-text-muted mb-1">
                      Request Headers
                    </p>
                    <pre className="p-2.5 rounded border border-border-subtle bg-panel font-mono text-[11px] text-text-secondary overflow-x-auto">
                      {JSON.stringify(selectedDelivery.requestHeaders, null, 2)}
                    </pre>
                  </div>

                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-text-muted mb-1">
                      Request Payload
                    </p>
                    <pre className="p-2.5 rounded border border-border-subtle bg-panel font-mono text-[11px] text-text-primary overflow-x-auto max-h-48">
                      {selectedDelivery.requestPayload}
                    </pre>
                  </div>

                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-text-muted mb-1">
                      Response ({selectedDelivery.statusCode ?? 'No Response'})
                    </p>
                    <pre className="p-2.5 rounded border border-border-subtle bg-panel font-mono text-[11px] text-text-primary overflow-x-auto max-h-48">
                      {selectedDelivery.responseBody || '(empty response body)'}
                    </pre>
                  </div>
                </>
              ) : (
                <p className="text-xs text-text-muted text-center py-8">
                  Select a webhook delivery to inspect request and response logs.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
