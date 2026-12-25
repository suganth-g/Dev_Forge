import { ExtensionManifest, ExtensionPermission } from './phase5Types';
import { readJsonFile, writeJsonFile } from './storageService';

const EXTENSIONS_FILE = 'extensions.json';

interface InstalledExtensionRecord {
  id: string;
  installedVersion: string;
  enabled: boolean;
  grantedPermissions: ExtensionPermission[];
  installedAt: string;
  updatedAt: string;
}

interface StoredExtensionState {
  installed: Record<string, InstalledExtensionRecord>;
  lastCheckedUpdatesAt: string | null;
}

type CatalogExtension = Omit<
  ExtensionManifest,
  'installed' | 'enabled' | 'installedVersion' | 'updateAvailable' | 'grantedPermissions' | 'installedAt' | 'updatedAt'
>;

const EXTENSION_CATALOG: CatalogExtension[] = [
  {
    id: 'ext-eslint',
    name: 'ESLint Pro',
    publisher: 'DevForge Verified',
    description:
      'Real-time TypeScript & JavaScript static diagnostics inside Monaco & Problems.',
    longDescription:
      'Runs controlled, declarative static analysis rules over active JavaScript and TypeScript buffers (debugger statements, explicit any warnings, console traces, and TODO annotations) and populates the DevForge Problems panel in real time.',
    version: '3.0.10',
    latestVersion: '3.1.0',
    downloads: '18.4M',
    rating: 4.9,
    size: '1.8 MB',
    verified: true,
    category: 'Linters',
    badgeColor: '#8B5CF6',
    permissions: ['workspace:read', 'editor:diagnostics'],
    capabilities: [
      'Live TypeScript/JavaScript diagnostics in Problems panel',
      'Flag debugger statements and console calls',
      'Detect explicit any types and TODO markers',
    ],
    versions: [
      {
        version: '3.1.0',
        releasedAt: '2026-12-18',
        notes: 'Added TypeScript 5.7 strict rule presets and lower diagnostic latency.',
      },
      {
        version: '3.0.10',
        releasedAt: '2026-11-04',
        notes: 'Improved rule matching for TSX and ES module syntax.',
      },
      {
        version: '3.0.0',
        releasedAt: '2026-09-12',
        notes: 'Initial DevForge declarative linter manifest.',
      },
    ],
    repositoryUrl: 'https://github.com/devforge/ext-eslint-pro',
  },
  {
    id: 'ext-prettier',
    name: 'Prettier Formatter',
    publisher: 'Prettier',
    description:
      'Opinionated code formatter for TypeScript, JavaScript, JSON, CSS, and Markdown.',
    longDescription:
      'Provides declarative document formatting inside the Monaco workspace via Alt+Shift+F or the Format Document toolbar button, normalizing indentation, JSON structure, and trailing whitespace.',
    version: '11.0.0',
    latestVersion: '11.0.0',
    downloads: '42.1M',
    rating: 4.9,
    size: '1.2 MB',
    verified: true,
    category: 'Formatters',
    badgeColor: '#38BDF8',
    permissions: ['workspace:read', 'editor:format'],
    capabilities: [
      'Format JSON, TypeScript, JavaScript, CSS, and Markdown documents',
      'Sync indentation with workspace Tab Size settings',
      'Supports Format on Save when enabled in workspace config',
    ],
    versions: [
      {
        version: '11.0.0',
        releasedAt: '2026-12-01',
        notes: 'Consistent indentation normalization and JSON pretty-printing.',
      },
      {
        version: '10.4.2',
        releasedAt: '2026-08-19',
        notes: 'Line ending and trailing whitespace fixes.',
      },
    ],
    repositoryUrl: 'https://github.com/prettier/prettier',
  },
  {
    id: 'ext-gitlens',
    name: 'GitGraph Insights',
    publisher: 'DevForge Labs',
    description:
      'Commit graph visualization, branch diff inspection, and authorship metadata.',
    longDescription:
      'Enhances Source Control with visual commit graphs, changed-file summaries, and quick commit inspection inside the DevForge workbench.',
    version: '2.4.2',
    latestVersion: '2.5.0',
    downloads: '9.2M',
    rating: 4.8,
    size: '2.1 MB',
    verified: true,
    category: 'SCM',
    badgeColor: '#3FB950',
    permissions: ['workspace:read', 'git:read'],
    capabilities: [
      'Visual Git branch and merge timeline',
      'Commit file-change inspection panel',
      'Ahead/behind branch status tracking',
    ],
    versions: [
      {
        version: '2.5.0',
        releasedAt: '2026-12-20',
        notes: 'Added merge commit highlight badges and faster commit log rendering.',
      },
      {
        version: '2.4.2',
        releasedAt: '2026-10-15',
        notes: 'Stability improvements for multi-branch repositories.',
      },
    ],
    repositoryUrl: 'https://github.com/devforge/ext-gitgraph-insights',
  },
  {
    id: 'ext-tailwind',
    name: 'Tailwind CSS IntelliSense',
    publisher: 'Tailwind Labs',
    description:
      'Autocomplete hints, utility class validation, and design token inspection.',
    longDescription:
      'Adds Tailwind utility class diagnostics and CSS theme token awareness for React and HTML files inside DevForge.',
    version: '0.13.4',
    latestVersion: '0.13.4',
    downloads: '14.8M',
    rating: 4.8,
    size: '3.4 MB',
    verified: true,
    category: 'Languages',
    badgeColor: '#38BDF8',
    permissions: ['workspace:read', 'editor:diagnostics'],
    capabilities: [
      'Tailwind v3 theme token diagnostics',
      'Detect duplicate utility class names in TSX/HTML',
    ],
    versions: [
      {
        version: '0.13.4',
        releasedAt: '2026-11-22',
        notes: 'Added CSS variable color token recognition.',
      },
      {
        version: '0.13.0',
        releasedAt: '2026-09-02',
        notes: 'Baseline utility class inspection support.',
      },
    ],
    repositoryUrl: 'https://github.com/tailwindlabs/tailwindcss-intellisense',
  },
  {
    id: 'ext-rest',
    name: 'OpenAPI & Schema Validator',
    publisher: 'API Guild',
    description:
      'Validate JSON payloads, OpenAPI 3.0 specs, and endpoint schemas in API Studio.',
    longDescription:
      'Integrates directly with DevForge API Studio to validate JSON request bodies, inspect response schemas, and verify OpenAPI specification imports.',
    version: '1.8.0',
    latestVersion: '1.9.1',
    downloads: '3.1M',
    rating: 4.7,
    size: '960 KB',
    verified: true,
    category: 'API Tools',
    badgeColor: '#D29922',
    permissions: ['api:validate', 'editor:diagnostics'],
    capabilities: [
      'Real-time JSON payload validation in API Studio',
      'OpenAPI 3.0 schema verification on import/export',
      'Endpoint documentation parameter hints',
    ],
    versions: [
      {
        version: '1.9.1',
        releasedAt: '2026-12-12',
        notes: 'Added strict JSON syntax error line reporting in API Studio.',
      },
      {
        version: '1.8.0',
        releasedAt: '2026-10-03',
        notes: 'Support for OpenAPI 3.0 component schemas.',
      },
    ],
    repositoryUrl: 'https://github.com/devforge/ext-openapi-validator',
  },
  {
    id: 'ext-docker',
    name: 'Container Explorer',
    publisher: 'CloudNative',
    description:
      'Inspect Dockerfiles, Compose manifests, and container best-practice rules.',
    longDescription:
      'Analyzes Dockerfiles and docker-compose YAML configurations in your workspace to flag pinned base image tags, exposed secrets, and layer caching improvements.',
    version: '1.29.0',
    latestVersion: '1.29.0',
    downloads: '11.5M',
    rating: 4.6,
    size: '2.6 MB',
    verified: true,
    category: 'DevOps',
    badgeColor: '#38BDF8',
    permissions: ['workspace:read', 'editor:diagnostics'],
    capabilities: [
      'Dockerfile best-practice diagnostics',
      'Detect hardcoded ENV secrets in container specs',
    ],
    versions: [
      {
        version: '1.29.0',
        releasedAt: '2026-11-18',
        notes: 'Added Compose v2 service schema hints.',
      },
    ],
    repositoryUrl: 'https://github.com/devforge/ext-container-explorer',
  },
  {
    id: 'ext-dotenv-guard',
    name: 'Env & Secret Guard',
    publisher: 'DevForge Security',
    description:
      'Scan workspace files for accidental hardcoded tokens and missing .env templates.',
    longDescription:
      'Scans open files in the editor for common API key patterns (GitHub PATs, bearer tokens, private keys) and warns before committing secrets.',
    version: '1.2.0',
    latestVersion: '1.2.0',
    downloads: '4.7M',
    rating: 4.9,
    size: '740 KB',
    verified: true,
    category: 'Productivity',
    badgeColor: '#F85149',
    permissions: ['workspace:read', 'editor:diagnostics', 'notifications:send'],
    capabilities: [
      'Detect potential hardcoded API tokens in open editor tabs',
      'Remind developers to use environment variable bindings',
    ],
    versions: [
      {
        version: '1.2.0',
        releasedAt: '2026-12-10',
        notes: 'Added GitHub, GitLab, and Bitbucket token signature patterns.',
      },
    ],
    repositoryUrl: 'https://github.com/devforge/ext-env-guard',
  },
  {
    id: 'ext-webhook-inspector',
    name: 'Webhook Payload Inspector',
    publisher: 'API Guild',
    description:
      'Pretty-print HMAC headers and payload diffs in Webhook Delivery History.',
    longDescription:
      'Adds structured header inspection and signature diagnostics inside the API & Webhook Studio delivery log viewer.',
    version: '1.4.0',
    latestVersion: '1.4.0',
    downloads: '2.2M',
    rating: 4.7,
    size: '620 KB',
    verified: true,
    category: 'API Tools',
    badgeColor: '#8B5CF6',
    permissions: ['api:validate'],
    capabilities: [
      'HMAC-SHA256 webhook signature header breakdown',
      'Structured delivery log metadata formatting',
    ],
    versions: [
      {
        version: '1.4.0',
        releasedAt: '2026-11-29',
        notes: 'Enhanced payload timestamp and retry delta annotations.',
      },
    ],
    repositoryUrl: 'https://github.com/devforge/ext-webhook-inspector',
  },
  {
    id: 'ext-theme-switcher',
    name: 'Studio Theme Pack',
    publisher: 'DevForge Design',
    description:
      'Quickly switch and preview curated workbench theme presets across Dark, Midnight, and Light.',
    longDescription:
      'Provides quick workbench palette presets and theme synchronization across Monaco Editor and xterm.js terminal.',
    version: '2.0.1',
    latestVersion: '2.0.1',
    downloads: '6.8M',
    rating: 4.8,
    size: '510 KB',
    verified: true,
    category: 'Themes',
    badgeColor: '#A78BFA',
    permissions: ['theme:apply'],
    capabilities: [
      'One-click theme preset switching from Marketplace',
      'Unified Monaco & xterm palette synchronization',
    ],
    versions: [
      {
        version: '2.0.1',
        releasedAt: '2026-12-05',
        notes: 'Refined contrast tokens for Studio Light and Midnight Slate.',
      },
    ],
    repositoryUrl: 'https://github.com/devforge/ext-theme-pack',
  },
  {
    id: 'ext-todo-tree',
    name: 'Workspace Task Radar',
    publisher: 'DevForge Productivity',
    description:
      'Surface TODO and FIXME annotations across open files in the Problems panel.',
    longDescription:
      'Highlights TODO and FIXME markers inside open code files and lists them cleanly in the Problems view with click-to-navigate.',
    version: '1.5.2',
    latestVersion: '1.5.2',
    downloads: '5.4M',
    rating: 4.6,
    size: '590 KB',
    verified: false,
    category: 'Productivity',
    badgeColor: '#3FB950',
    permissions: ['workspace:read', 'editor:diagnostics'],
    capabilities: [
      'Extract TODO and FIXME comments into Problems list',
      'Jump directly to file line on click',
    ],
    versions: [
      {
        version: '1.5.2',
        releasedAt: '2026-11-11',
        notes: 'Added FIXME priority tagging.',
      },
    ],
    repositoryUrl: 'https://github.com/devforge/ext-task-radar',
  },
];

function defaultInstalledState(): StoredExtensionState {
  const now = new Date().toISOString();
  return {
    installed: {
      'ext-eslint': {
        id: 'ext-eslint',
        installedVersion: '3.0.10',
        enabled: true,
        grantedPermissions: ['workspace:read', 'editor:diagnostics'],
        installedAt: now,
        updatedAt: now,
      },
      'ext-prettier': {
        id: 'ext-prettier',
        installedVersion: '11.0.0',
        enabled: true,
        grantedPermissions: ['workspace:read', 'editor:format'],
        installedAt: now,
        updatedAt: now,
      },
      'ext-gitlens': {
        id: 'ext-gitlens',
        installedVersion: '2.4.2',
        enabled: true,
        grantedPermissions: ['workspace:read', 'git:read'],
        installedAt: now,
        updatedAt: now,
      },
    },
    lastCheckedUpdatesAt: now,
  };
}

async function loadState(): Promise<StoredExtensionState> {
  return readJsonFile<StoredExtensionState>(
    EXTENSIONS_FILE,
    defaultInstalledState()
  );
}

async function saveState(state: StoredExtensionState): Promise<void> {
  await writeJsonFile(EXTENSIONS_FILE, state);
}

function hydrateExtension(
  catalogItem: CatalogExtension,
  record?: InstalledExtensionRecord
): ExtensionManifest {
  const installed = Boolean(record);
  const currentVersion = record?.installedVersion ?? catalogItem.latestVersion;
  return {
    ...catalogItem,
    version: currentVersion,
    installedVersion: record?.installedVersion ?? null,
    updateAvailable:
      installed && record!.installedVersion !== catalogItem.latestVersion,
    installed,
    enabled: record?.enabled ?? false,
    grantedPermissions: record?.grantedPermissions ?? [],
    installedAt: record?.installedAt ?? null,
    updatedAt: record?.updatedAt ?? null,
  };
}

export async function listExtensions(): Promise<ExtensionManifest[]> {
  const state = await loadState();
  return EXTENSION_CATALOG.map((item) =>
    hydrateExtension(item, state.installed[item.id])
  );
}

export async function installExtension(
  id: string,
  version?: string
): Promise<ExtensionManifest> {
  const catalogItem = EXTENSION_CATALOG.find((e) => e.id === id);
  if (!catalogItem) {
    throw new Error(`Extension "${id}" not found in catalog.`);
  }
  const targetVersion = version || catalogItem.latestVersion;
  if (!catalogItem.versions.some((v) => v.version === targetVersion)) {
    throw new Error(
      `Version ${targetVersion} is not available for ${catalogItem.name}.`
    );
  }

  const state = await loadState();
  const now = new Date().toISOString();
  state.installed[id] = {
    id,
    installedVersion: targetVersion,
    enabled: true,
    grantedPermissions: [...catalogItem.permissions],
    installedAt: state.installed[id]?.installedAt ?? now,
    updatedAt: now,
  };
  await saveState(state);
  return hydrateExtension(catalogItem, state.installed[id]);
}

export async function uninstallExtension(id: string): Promise<ExtensionManifest> {
  const catalogItem = EXTENSION_CATALOG.find((e) => e.id === id);
  if (!catalogItem) {
    throw new Error(`Extension "${id}" not found in catalog.`);
  }
  const state = await loadState();
  delete state.installed[id];
  await saveState(state);
  return hydrateExtension(catalogItem, undefined);
}

export async function setExtensionEnabled(
  id: string,
  enabled: boolean
): Promise<ExtensionManifest> {
  const catalogItem = EXTENSION_CATALOG.find((e) => e.id === id);
  if (!catalogItem) {
    throw new Error(`Extension "${id}" not found in catalog.`);
  }
  const state = await loadState();
  const existing = state.installed[id];
  if (!existing) {
    throw new Error(`${catalogItem.name} must be installed before toggling.`);
  }
  existing.enabled = enabled;
  existing.updatedAt = new Date().toISOString();
  state.installed[id] = existing;
  await saveState(state);
  return hydrateExtension(catalogItem, existing);
}

export async function changeExtensionVersion(
  id: string,
  version: string
): Promise<ExtensionManifest> {
  const catalogItem = EXTENSION_CATALOG.find((e) => e.id === id);
  if (!catalogItem) {
    throw new Error(`Extension "${id}" not found in catalog.`);
  }
  if (!catalogItem.versions.some((v) => v.version === version)) {
    throw new Error(
      `Version ${version} does not exist for ${catalogItem.name}.`
    );
  }
  const state = await loadState();
  const now = new Date().toISOString();
  const existing = state.installed[id];
  if (!existing) {
    return installExtension(id, version);
  }
  existing.installedVersion = version;
  existing.updatedAt = now;
  state.installed[id] = existing;
  await saveState(state);
  return hydrateExtension(catalogItem, existing);
}

export async function checkForExtensionUpdates(): Promise<{
  checkedAt: string;
  updates: ExtensionManifest[];
}> {
  const state = await loadState();
  const checkedAt = new Date().toISOString();
  state.lastCheckedUpdatesAt = checkedAt;
  await saveState(state);
  const all = EXTENSION_CATALOG.map((item) =>
    hydrateExtension(item, state.installed[item.id])
  );
  return {
    checkedAt,
    updates: all.filter((e) => e.installed && e.updateAvailable),
  };
}

export async function updateAllExtensions(): Promise<ExtensionManifest[]> {
  const state = await loadState();
  const now = new Date().toISOString();
  for (const item of EXTENSION_CATALOG) {
    const existing = state.installed[item.id];
    if (existing && existing.installedVersion !== item.latestVersion) {
      existing.installedVersion = item.latestVersion;
      existing.grantedPermissions = [...item.permissions];
      existing.updatedAt = now;
    }
  }
  await saveState(state);
  return EXTENSION_CATALOG.map((item) =>
    hydrateExtension(item, state.installed[item.id])
  );
}
