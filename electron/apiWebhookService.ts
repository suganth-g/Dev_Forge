import crypto from 'node:crypto';
import http from 'node:http';
import {
  ApiEndpointRecord,
  ApiEnvironmentConfig,
  ApiExecutionRequest,
  ApiExecutionResponse,
  LocalWebhookListenerStatus,
  WebhookConfigRecord,
  WebhookCreatePayload,
  WebhookDeliveryLog,
  WebhookEventType,
} from './phase5Types';
import {
  deleteStoredSecret,
  getSecretInfo,
  getStoredSecret,
  readJsonFile,
  resolveEnvSecret,
  setStoredSecret,
  writeJsonFile,
} from './storageService';

const API_WEBHOOK_FILE = 'api-webhooks.json';

interface StoredApiWebhookData {
  endpoints: ApiEndpointRecord[];
  environments: ApiEnvironmentConfig[];
  webhooks: WebhookConfigRecord[];
  deliveries: WebhookDeliveryLog[];
}

function defaultEnvironments(): ApiEnvironmentConfig[] {
  return [
    {
      id: 'env-local',
      name: 'Local Development',
      baseUrl: 'http://127.0.0.1:4000',
      timeoutMs: 10000,
      defaultHeaders: [
        { id: 'dh-1', key: 'Accept', value: 'application/json', enabled: true },
        {
          id: 'dh-2',
          key: 'Content-Type',
          value: 'application/json',
          enabled: true,
        },
      ],
      authEnvVar: 'DEVFORGE_API_KEY',
      isActive: true,
    },
    {
      id: 'env-github',
      name: 'GitHub REST v3',
      baseUrl: 'https://api.github.com',
      timeoutMs: 12000,
      defaultHeaders: [
        {
          id: 'dh-gh-1',
          key: 'Accept',
          value: 'application/vnd.github+json',
          enabled: true,
        },
      ],
      authEnvVar: 'GITHUB_TOKEN',
      isActive: false,
    },
    {
      id: 'env-httpbin',
      name: 'Public Echo (httpbin)',
      baseUrl: 'https://httpbin.org',
      timeoutMs: 15000,
      defaultHeaders: [
        { id: 'dh-hb-1', key: 'Accept', value: 'application/json', enabled: true },
      ],
      isActive: false,
    },
  ];
}

function defaultEndpoints(): ApiEndpointRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'ep-gh-user',
      name: 'Get Authenticated GitHub User',
      service: 'GitHub API',
      method: 'GET',
      url: 'https://api.github.com/user',
      description:
        'Retrieves the authenticated GitHub user profile using the configured GITHUB_TOKEN environment variable.',
      params: [],
      headers: [
        {
          id: 'h-gh-1',
          key: 'Accept',
          value: 'application/vnd.github+json',
          enabled: true,
        },
      ],
      body: '',
      authType: 'bearer',
      authEnvVar: 'GITHUB_TOKEN',
      tags: ['github', 'auth'],
      responseSchema: `{
  "login": "string",
  "id": "number",
  "name": "string",
  "public_repos": "number"
}`,
      sampleResponse: `{
  "login": "devforge-user",
  "id": 102488,
  "name": "DevForge Developer",
  "public_repos": 14
}`,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ep-gh-zen',
      name: 'GitHub Octocat Zen Check',
      service: 'GitHub API',
      method: 'GET',
      url: 'https://api.github.com/zen',
      description:
        'Lightweight unauthenticated health endpoint returning a random engineering principle.',
      params: [],
      headers: [],
      body: '',
      authType: 'none',
      tags: ['health', 'public'],
      responseSchema: 'text/plain',
      sampleResponse: 'Design for failure.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ep-httpbin-post',
      name: 'Echo JSON Payload',
      service: 'HTTP Echo',
      method: 'POST',
      url: 'https://httpbin.org/post',
      description:
        'Sends a structured JSON payload and inspects echoed request headers and body.',
      params: [
        { id: 'p-1', key: 'source', value: 'devforge', enabled: true },
      ],
      headers: [
        {
          id: 'h-1',
          key: 'Content-Type',
          value: 'application/json',
          enabled: true,
        },
      ],
      body: JSON.stringify(
        {
          workspace: 'devforge-cloud-api',
          branch: 'main',
          trigger: 'manual-test',
        },
        null,
        2
      ),
      authType: 'none',
      tags: ['test', 'echo'],
      responseSchema: `{
  "args": "object",
  "headers": "object",
  "json": "object"
}`,
      sampleResponse: `{
  "args": { "source": "devforge" },
  "json": { "workspace": "devforge-cloud-api" }
}`,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

async function loadData(): Promise<StoredApiWebhookData> {
  const data = await readJsonFile<StoredApiWebhookData>(API_WEBHOOK_FILE, {
    endpoints: defaultEndpoints(),
    environments: defaultEnvironments(),
    webhooks: [],
    deliveries: [],
  });
  return {
    endpoints: data.endpoints ?? defaultEndpoints(),
    environments: data.environments ?? defaultEnvironments(),
    webhooks: data.webhooks ?? [],
    deliveries: data.deliveries ?? [],
  };
}

async function saveData(data: StoredApiWebhookData): Promise<void> {
  await writeJsonFile(API_WEBHOOK_FILE, data);
}

function assertHttpUrl(rawUrl: string): URL {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('Request URL is required.');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid URL. Include protocol (https:// or http://).');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are allowed.');
  }
  return parsed;
}

export async function listApiEndpoints(): Promise<ApiEndpointRecord[]> {
  const data = await loadData();
  return data.endpoints;
}

export async function upsertApiEndpoint(
  endpoint: Omit<ApiEndpointRecord, 'id' | 'createdAt' | 'updatedAt'> & {
    id?: string;
    createdAt?: string;
  }
): Promise<ApiEndpointRecord> {
  const data = await loadData();
  const now = new Date().toISOString();
  const id =
    endpoint.id ||
    `ep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const idx = data.endpoints.findIndex((e) => e.id === id);

  const saved: ApiEndpointRecord = {
    ...endpoint,
    id,
    createdAt:
      idx >= 0 ? data.endpoints[idx].createdAt : endpoint.createdAt || now,
    updatedAt: now,
  };

  if (idx >= 0) {
    data.endpoints[idx] = saved;
  } else {
    data.endpoints.unshift(saved);
  }
  await saveData(data);
  return saved;
}

export async function deleteApiEndpoint(id: string): Promise<void> {
  const data = await loadData();
  data.endpoints = data.endpoints.filter((e) => e.id !== id);
  await saveData(data);
}

export async function listApiEnvironments(): Promise<ApiEnvironmentConfig[]> {
  const data = await loadData();
  return data.environments;
}

export async function upsertApiEnvironment(
  env: ApiEnvironmentConfig
): Promise<ApiEnvironmentConfig[]> {
  const data = await loadData();
  const idx = data.environments.findIndex((e) => e.id === env.id);
  if (env.isActive) {
    data.environments = data.environments.map((e) => ({
      ...e,
      isActive: false,
    }));
  }
  if (idx >= 0) {
    data.environments[idx] = env;
  } else {
    data.environments.push(env);
  }
  await saveData(data);
  return data.environments;
}

export async function setActiveApiEnvironment(
  id: string
): Promise<ApiEnvironmentConfig[]> {
  const data = await loadData();
  data.environments = data.environments.map((e) => ({
    ...e,
    isActive: e.id === id,
  }));
  await saveData(data);
  return data.environments;
}

export async function executeApiRequest(
  req: ApiExecutionRequest
): Promise<ApiExecutionResponse> {
  const started = performance.now();
  try {
    const parsedUrl = assertHttpUrl(req.url);
    for (const pair of req.params) {
      if (pair.enabled && pair.key.trim()) {
        parsedUrl.searchParams.append(pair.key.trim(), pair.value);
      }
    }

    const headers: Record<string, string> = {
      'User-Agent': 'DevForge-API-Studio/1.0',
    };
    for (const pair of req.headers) {
      if (pair.enabled && pair.key.trim()) {
        headers[pair.key.trim()] = pair.value;
      }
    }

    let resolvedSecret: string | null = null;
    if (req.authEnvVar?.trim()) {
      resolvedSecret = resolveEnvSecret(req.authEnvVar.trim()).value;
    }
    if (!resolvedSecret && req.authToken?.trim()) {
      resolvedSecret = req.authToken.trim();
    }

    if (req.authType !== 'none' && resolvedSecret) {
      if (req.authType === 'bearer') {
        headers['Authorization'] = `Bearer ${resolvedSecret}`;
      } else if (req.authType === 'api-key') {
        headers[req.authHeaderName?.trim() || 'X-API-Key'] = resolvedSecret;
      } else if (req.authType === 'basic') {
        const b64 = resolvedSecret.includes(':')
          ? Buffer.from(resolvedSecret, 'utf8').toString('base64')
          : resolvedSecret;
        headers['Authorization'] = `Basic ${b64}`;
      }
    }

    const hasBody =
      req.method !== 'GET' &&
      req.method !== 'DELETE' &&
      req.body.trim().length > 0;
    if (
      hasBody &&
      !Object.keys(headers).some((k) => k.toLowerCase() === 'content-type')
    ) {
      headers['Content-Type'] = 'application/json';
    }

    const timeoutMs = Math.max(1000, Math.min(60_000, req.timeoutMs ?? 15_000));
    const res = await fetch(parsedUrl.toString(), {
      method: req.method,
      headers,
      body: hasBody ? req.body : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });

    const rawBody = await res.text();
    const durationMs = Math.round(performance.now() - started);
    const sizeBytes = Buffer.byteLength(rawBody, 'utf8');

    let formattedBody = rawBody;
    try {
      const parsedJson = JSON.parse(rawBody);
      formattedBody = JSON.stringify(parsedJson, null, 2);
    } catch {
      // Non-JSON response body; preserve verbatim
    }

    const responseHeaders: Record<string, string> = {};
    res.headers.forEach((value, key) => {
      responseHeaders[key] = value;
    });

    if (req.endpointId) {
      const data = await loadData();
      const epIdx = data.endpoints.findIndex((e) => e.id === req.endpointId);
      if (epIdx >= 0) {
        data.endpoints[epIdx].lastTestedAt = new Date().toISOString();
        data.endpoints[epIdx].lastStatus = res.status;
        await saveData(data);
      }
    }

    return {
      ok: res.ok,
      status: res.status,
      statusText: res.statusText,
      durationMs,
      sizeBytes,
      headers: responseHeaders,
      body: formattedBody,
      resolvedUrl: parsedUrl.toString(),
    };
  } catch (err) {
    const durationMs = Math.round(performance.now() - started);
    return {
      ok: false,
      status: 0,
      statusText: 'Request Failed',
      durationMs,
      sizeBytes: 0,
      headers: {},
      body: '',
      resolvedUrl: req.url,
      error: err instanceof Error ? err.message : 'Network request failed',
    };
  }
}

function webhookSecretKey(id: string): string {
  return `webhook:${id}`;
}

async function hydrateWebhook(
  hook: WebhookConfigRecord
): Promise<WebhookConfigRecord> {
  const info = await getSecretInfo(webhookSecretKey(hook.id));
  return {
    ...hook,
    hasSecret: info.hasSecret || resolveEnvSecret(hook.secretEnvVar).isSet,
    secretMask: info.mask,
  };
}

export async function listWebhooks(): Promise<WebhookConfigRecord[]> {
  const data = await loadData();
  const hydrated: WebhookConfigRecord[] = [];
  for (const h of data.webhooks) {
    hydrated.push(await hydrateWebhook(h));
  }
  return hydrated;
}

export async function getActiveWebhookCount(): Promise<number> {
  const data = await loadData();
  return data.webhooks.filter((w) => w.enabled).length;
}

export async function upsertWebhook(
  payload: WebhookCreatePayload
): Promise<WebhookConfigRecord> {
  assertHttpUrl(payload.targetUrl);
  const data = await loadData();
  const now = new Date().toISOString();
  const id =
    payload.id ||
    `wh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  if (payload.clearSecret) {
    await deleteStoredSecret(webhookSecretKey(id));
  } else if (payload.secret && payload.secret.trim().length > 0) {
    await setStoredSecret(webhookSecretKey(id), payload.secret.trim());
  }

  const idx = data.webhooks.findIndex((w) => w.id === id);
  const existing = idx >= 0 ? data.webhooks[idx] : undefined;

  const record: WebhookConfigRecord = {
    id,
    name: payload.name.trim() || 'Untitled Webhook',
    targetUrl: payload.targetUrl.trim(),
    events: payload.events,
    enabled: payload.enabled,
    hasSecret: false,
    secretMask: null,
    secretEnvVar: payload.secretEnvVar?.trim() || undefined,
    headers: payload.headers,
    maxRetries: Math.max(0, Math.min(5, payload.maxRetries ?? 2)),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    lastDeliveryAt: existing?.lastDeliveryAt ?? null,
    lastDeliveryStatus: existing?.lastDeliveryStatus ?? null,
  };

  if (idx >= 0) {
    data.webhooks[idx] = record;
  } else {
    data.webhooks.unshift(record);
  }
  await saveData(data);
  return hydrateWebhook(record);
}

export async function toggleWebhook(
  id: string,
  enabled: boolean
): Promise<WebhookConfigRecord> {
  const data = await loadData();
  const idx = data.webhooks.findIndex((w) => w.id === id);
  if (idx === -1) throw new Error(`Webhook "${id}" not found.`);
  data.webhooks[idx].enabled = enabled;
  data.webhooks[idx].updatedAt = new Date().toISOString();
  await saveData(data);
  return hydrateWebhook(data.webhooks[idx]);
}

export async function deleteWebhook(id: string): Promise<void> {
  await deleteStoredSecret(webhookSecretKey(id));
  const data = await loadData();
  data.webhooks = data.webhooks.filter((w) => w.id !== id);
  await saveData(data);
}

async function resolveWebhookSigningSecret(
  hook: WebhookConfigRecord
): Promise<string | null> {
  if (hook.secretEnvVar) {
    const envRes = resolveEnvSecret(hook.secretEnvVar);
    if (envRes.value) return envRes.value;
  }
  return getStoredSecret(webhookSecretKey(hook.id));
}

function maskSensitiveRequestHeaders(
  headers: Record<string, string>
): Record<string, string> {
  const masked: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    const lower = k.toLowerCase();
    if (
      lower === 'authorization' ||
      lower === 'x-api-key' ||
      lower.includes('secret') ||
      lower.includes('token')
    ) {
      masked[k] = v.length > 8 ? `${v.slice(0, 4)}••••${v.slice(-4)}` : '••••';
    } else {
      masked[k] = v;
    }
  }
  return masked;
}

async function deliverToWebhook(
  hook: WebhookConfigRecord,
  event: WebhookEventType,
  payloadString: string,
  attempt: number
): Promise<WebhookDeliveryLog> {
  const deliveryId = `dlv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const timestamp = new Date().toISOString();
  const started = performance.now();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': 'DevForge-Webhooks/1.0',
    'X-DevForge-Event': event,
    'X-DevForge-Delivery': deliveryId,
    'X-DevForge-Attempt': String(attempt),
  };

  for (const h of hook.headers) {
    if (h.enabled && h.key.trim()) {
      headers[h.key.trim()] = h.value;
    }
  }

  const secret = await resolveWebhookSigningSecret(hook);
  if (secret) {
    const sig = crypto
      .createHmac('sha256', secret)
      .update(payloadString, 'utf8')
      .digest('hex');
    headers['X-DevForge-Signature-256'] = `sha256=${sig}`;
  }

  try {
    assertHttpUrl(hook.targetUrl);
    const res = await fetch(hook.targetUrl, {
      method: 'POST',
      headers,
      body: payloadString,
      signal: AbortSignal.timeout(10_000),
    });
    const resText = await res.text();
    const durationMs = Math.round(performance.now() - started);
    const responseHeaders: Record<string, string> = {};
    res.headers.forEach((v, k) => {
      responseHeaders[k] = v;
    });

    return {
      id: deliveryId,
      webhookId: hook.id,
      webhookName: hook.name,
      event,
      targetUrl: hook.targetUrl,
      timestamp,
      status: res.ok ? 'success' : 'failed',
      statusCode: res.status,
      durationMs,
      attempt,
      requestHeaders: maskSensitiveRequestHeaders(headers),
      requestPayload: payloadString,
      responseHeaders,
      responseBody: resText.slice(0, 8000),
      error: res.ok ? undefined : `HTTP ${res.status} ${res.statusText}`,
    };
  } catch (err) {
    const durationMs = Math.round(performance.now() - started);
    return {
      id: deliveryId,
      webhookId: hook.id,
      webhookName: hook.name,
      event,
      targetUrl: hook.targetUrl,
      timestamp,
      status: 'failed',
      statusCode: null,
      durationMs,
      attempt,
      requestHeaders: maskSensitiveRequestHeaders(headers),
      requestPayload: payloadString,
      responseHeaders: {},
      responseBody: '',
      error: err instanceof Error ? err.message : 'Delivery error',
    };
  }
}

export async function dispatchWebhookEvent(
  event: WebhookEventType,
  dataPayload: Record<string, unknown>,
  specificWebhookId?: string
): Promise<WebhookDeliveryLog[]> {
  const data = await loadData();
  const targets = data.webhooks.filter((w) =>
    specificWebhookId
      ? w.id === specificWebhookId
      : w.enabled && w.events.includes(event)
  );
  if (targets.length === 0) return [];

  const bodyString = JSON.stringify(
    {
      event,
      timestamp: new Date().toISOString(),
      source: 'DevForge',
      data: dataPayload,
    },
    null,
    2
  );

  const logs: WebhookDeliveryLog[] = [];
  for (const hook of targets) {
    const log = await deliverToWebhook(hook, event, bodyString, 1);
    logs.push(log);
    const idx = data.webhooks.findIndex((w) => w.id === hook.id);
    if (idx >= 0) {
      data.webhooks[idx].lastDeliveryAt = log.timestamp;
      data.webhooks[idx].lastDeliveryStatus = log.status;
    }
  }

  data.deliveries = [...logs, ...data.deliveries].slice(0, 200);
  await saveData(data);
  return logs;
}

export async function retryWebhookDelivery(
  deliveryId: string
): Promise<WebhookDeliveryLog> {
  const data = await loadData();
  const prev = data.deliveries.find((d) => d.id === deliveryId);
  if (!prev) {
    throw new Error('Delivery log entry not found.');
  }
  const hook = data.webhooks.find((w) => w.id === prev.webhookId);
  if (!hook) {
    throw new Error('Associated webhook configuration no longer exists.');
  }

  const nextLog = await deliverToWebhook(
    hook,
    prev.event,
    prev.requestPayload,
    prev.attempt + 1
  );

  const idx = data.webhooks.findIndex((w) => w.id === hook.id);
  if (idx >= 0) {
    data.webhooks[idx].lastDeliveryAt = nextLog.timestamp;
    data.webhooks[idx].lastDeliveryStatus = nextLog.status;
  }
  data.deliveries = [nextLog, ...data.deliveries].slice(0, 200);
  await saveData(data);
  return nextLog;
}

export async function listWebhookDeliveries(
  webhookId?: string
): Promise<WebhookDeliveryLog[]> {
  const data = await loadData();
  if (!webhookId) return data.deliveries;
  return data.deliveries.filter((d) => d.webhookId === webhookId);
}

export async function clearWebhookDeliveries(): Promise<void> {
  const data = await loadData();
  data.deliveries = [];
  await saveData(data);
}

// Built-in local loopback echo server for end-to-end offline webhook testing
let localListenerServer: http.Server | null = null;
let localListenerPort: number | null = null;
let localReceivedCount = 0;
let localLastReceivedAt: string | null = null;

export function getLocalWebhookListenerStatus(): LocalWebhookListenerStatus {
  return {
    running: localListenerServer !== null,
    url: localListenerPort
      ? `http://127.0.0.1:${localListenerPort}/webhook`
      : null,
    port: localListenerPort,
    receivedCount: localReceivedCount,
    lastReceivedAt: localLastReceivedAt,
  };
}

export async function startLocalWebhookListener(): Promise<LocalWebhookListenerStatus> {
  if (localListenerServer && localListenerPort) {
    return getLocalWebhookListenerStatus();
  }

  localListenerServer = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += String(chunk);
    });
    req.on('end', () => {
      localReceivedCount += 1;
      localLastReceivedAt = new Date().toISOString();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify(
          {
            ok: true,
            receivedAt: localLastReceivedAt,
            method: req.method,
            path: req.url,
            event: req.headers['x-devforge-event'] ?? null,
            signaturePresent: Boolean(req.headers['x-devforge-signature-256']),
            bytes: Buffer.byteLength(raw, 'utf8'),
          },
          null,
          2
        )
      );
    });
  });

  await new Promise<void>((resolve, reject) => {
    localListenerServer!.once('error', reject);
    localListenerServer!.listen(0, '127.0.0.1', () => {
      const addr = localListenerServer!.address();
      if (addr && typeof addr === 'object') {
        localListenerPort = addr.port;
      }
      resolve();
    });
  });

  return getLocalWebhookListenerStatus();
}

export async function stopLocalWebhookListener(): Promise<LocalWebhookListenerStatus> {
  if (localListenerServer) {
    const srv = localListenerServer;
    localListenerServer = null;
    localListenerPort = null;
    await new Promise<void>((resolve) => {
      srv.close(() => resolve());
    });
  }
  return getLocalWebhookListenerStatus();
}
