import {
  ExtensionItem,
  FileNode,
  GitBranch,
  GitChange,
  ProblemItem,
} from '@/types/ide';

export const SAMPLE_WORKSPACE_NAME = 'devforge-cloud-api';

export const SAMPLE_FILE_TREE: FileNode[] = [
  {
    id: 'folder-src',
    name: 'src',
    path: 'src',
    type: 'folder',
    children: [
      {
        id: 'folder-src-api',
        name: 'api',
        path: 'src/api',
        type: 'folder',
        children: [
          {
            id: 'file-router',
            name: 'router.ts',
            path: 'src/api/router.ts',
            type: 'file',
            language: 'typescript',
            content: `import { createMiddleware } from '../middleware/auth';
import { ProjectService } from '../services/projectService';
import type { RouteDefinition, ApiResponse } from '../types/http';

const projectService = new ProjectService();

/**
 * Core API route definitions for the DevForge workspace service.
 */
export const workspaceRoutes: RouteDefinition[] = [
  {
    method: 'GET',
    path: '/v1/workspaces',
    middleware: [createMiddleware('read:workspaces')],
    handler: async (ctx): Promise<ApiResponse> => {
      const workspaces = await projectService.listByUser(ctx.user.id);
      return {
        status: 200,
        data: {
          items: workspaces,
          total: workspaces.length,
        },
      };
    },
  },
  {
    method: 'POST',
    path: '/v1/workspaces/:id/sync',
    middleware: [createMiddleware('write:workspaces')],
    handler: async (ctx): Promise<ApiResponse> => {
      const result = await projectService.syncRepository(ctx.params.id);
      return {
        status: 202,
        data: {
          jobId: result.jobId,
          branch: result.branch,
          queuedAt: new Date().toISOString(),
        },
      };
    },
  },
];
`,
          },
          {
            id: 'file-client',
            name: 'httpClient.ts',
            path: 'src/api/httpClient.ts',
            type: 'file',
            language: 'typescript',
            content: `export interface RequestConfig {
  baseUrl: string;
  timeoutMs?: number;
  headers?: Record<string, string>;
}

export class HttpClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(config: RequestConfig) {
    this.baseUrl = config.baseUrl.replace(/\\/+$/, '');
    this.timeoutMs = config.timeoutMs ?? 8000;
  }

  async get<T>(endpoint: string): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(\`\${this.baseUrl}\${endpoint}\`, {
        method: 'GET',
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(\`HTTP \${response.status}: \${response.statusText}\`);
      }

      return (await response.json()) as T;
    } finally {
      clearTimeout(timer);
    }
  }
}
`,
          },
        ],
      },
      {
        id: 'folder-src-middleware',
        name: 'middleware',
        path: 'src/middleware',
        type: 'folder',
        children: [
          {
            id: 'file-auth',
            name: 'auth.ts',
            path: 'src/middleware/auth.ts',
            type: 'file',
            language: 'typescript',
            content: `import type { RequestContext, NextFn } from '../types/http';

export function createMiddleware(requiredScope: string) {
  return async (ctx: RequestContext, next: NextFn): Promise<void> => {
    const token = ctx.headers['authorization'];
    if (!token || !token.startsWith('Bearer ')) {
      throw new Error('Unauthorized: Missing bearer token');
    }

    if (!ctx.user.scopes.includes(requiredScope)) {
      throw new Error(\`Forbidden: Missing scope "\${requiredScope}"\`);
    }

    await next();
  };
}
`,
          },
        ],
      },
      {
        id: 'folder-src-services',
        name: 'services',
        path: 'src/services',
        type: 'folder',
        children: [
          {
            id: 'file-project-service',
            name: 'projectService.ts',
            path: 'src/services/projectService.ts',
            type: 'file',
            language: 'typescript',
            content: `export interface WorkspaceSummary {
  id: string;
  name: string;
  language: string;
  lastOpenedAt: string;
}

export class ProjectService {
  private readonly cache = new Map<string, WorkspaceSummary[]>();

  async listByUser(userId: string): Promise<WorkspaceSummary[]> {
    const cached = this.cache.get(userId);
    if (cached) return cached;

    const defaults: WorkspaceSummary[] = [
      {
        id: 'ws_01',
        name: 'devforge-cloud-api',
        language: 'TypeScript',
        lastOpenedAt: '2026-12-01T10:15:00Z',
      },
    ];

    this.cache.set(userId, defaults);
    return defaults;
  }

  async syncRepository(workspaceId: string) {
    return {
      jobId: \`sync_\${workspaceId}_\${Date.now()}\`,
      branch: 'main',
    };
  }
}
`,
          },
        ],
      },
      {
        id: 'folder-src-types',
        name: 'types',
        path: 'src/types',
        type: 'folder',
        children: [
          {
            id: 'file-http-types',
            name: 'http.ts',
            path: 'src/types/http.ts',
            type: 'file',
            language: 'typescript',
            content: `export interface AuthenticatedUser {
  id: string;
  email: string;
  scopes: string[];
}

export interface RequestContext {
  headers: Record<string, string | undefined>;
  params: Record<string, string>;
  user: AuthenticatedUser;
}

export interface ApiResponse<T = unknown> {
  status: number;
  data: T;
}

export type NextFn = () => Promise<void>;

export interface RouteDefinition {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  middleware: Array<(ctx: RequestContext, next: NextFn) => Promise<void>>;
  handler: (ctx: RequestContext) => Promise<ApiResponse>;
}
`,
          },
        ],
      },
      {
        id: 'file-index',
        name: 'index.ts',
        path: 'src/index.ts',
        type: 'file',
        language: 'typescript',
        content: `import { workspaceRoutes } from './api/router';

export function bootstrapServer(port = 4000): void {
  console.info(\`[DevForge API] Registered \${workspaceRoutes.length} routes\`);
  console.info(\`[DevForge API] Listening on http://localhost:\${port}\`);
}

bootstrapServer();
`,
      },
    ],
  },
  {
    id: 'folder-tests',
    name: 'tests',
    path: 'tests',
    type: 'folder',
    children: [
      {
        id: 'file-router-test',
        name: 'router.spec.ts',
        path: 'tests/router.spec.ts',
        type: 'file',
        language: 'typescript',
        content: `import { workspaceRoutes } from '../src/api/router';

describe('workspaceRoutes', () => {
  it('registers GET /v1/workspaces', () => {
    const route = workspaceRoutes.find((r) => r.path === '/v1/workspaces');
    expect(route?.method).toBe('GET');
  });
});
`,
      },
    ],
  },
  {
    id: 'file-package-json',
    name: 'package.json',
    path: 'package.json',
    type: 'file',
    language: 'json',
    content: `{
  "name": "devforge-cloud-api",
  "version": "1.4.0",
  "private": true,
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "test": "vitest run",
    "build": "tsc -p tsconfig.json"
  },
  "dependencies": {
    "zod": "^3.23.8"
  },
  "devDependencies": {
    "typescript": "^5.7.2",
    "vitest": "^2.1.0"
  }
}
`,
  },
  {
    id: 'file-tsconfig',
    name: 'tsconfig.json',
    path: 'tsconfig.json',
    type: 'file',
    language: 'json',
    content: `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "outDir": "dist"
  },
  "include": ["src", "tests"]
}
`,
  },
  {
    id: 'file-readme',
    name: 'README.md',
    path: 'README.md',
    type: 'file',
    language: 'markdown',
    content: `# devforge-cloud-api

Sample TypeScript workspace loaded in **DevForge Phase 1**.

## Highlights
- Modular route definitions in \`src/api/router.ts\`
- Strict TypeScript interfaces in \`src/types/http.ts\`
- Ready for Phase 2 live terminal, Git, and API execution
`,
  },
];

export const INITIAL_GIT_CHANGES: GitChange[] = [
  {
    id: 'chg-1',
    path: 'src/api/router.ts',
    status: 'M',
    staged: true,
    additions: 14,
    deletions: 3,
  },
  {
    id: 'chg-2',
    path: 'src/middleware/auth.ts',
    status: 'M',
    staged: false,
    additions: 6,
    deletions: 2,
  },
  {
    id: 'chg-3',
    path: 'src/services/projectService.ts',
    status: 'M',
    staged: false,
    additions: 11,
    deletions: 0,
  },
  {
    id: 'chg-4',
    path: 'tests/router.spec.ts',
    status: 'A',
    staged: false,
    additions: 9,
    deletions: 0,
  },
];

export const INITIAL_GIT_BRANCHES: GitBranch[] = [
  {
    name: 'feat/workspace-sync',
    isCurrent: true,
    ahead: 2,
    behind: 0,
    lastCommit: 'add sync endpoint & auth scope check',
  },
  {
    name: 'main',
    isCurrent: false,
    ahead: 0,
    behind: 0,
    lastCommit: 'chore: release v1.4.0',
  },
  {
    name: 'fix/http-timeout',
    isCurrent: false,
    ahead: 1,
    behind: 2,
    lastCommit: 'handle abort controller cleanup',
  },
];

export const INITIAL_EXTENSIONS: ExtensionItem[] = [
  {
    id: 'ext-eslint',
    name: 'ESLint Pro',
    publisher: 'DevForge Verified',
    description: 'Real-time TypeScript & JavaScript linting rules inside Monaco.',
    version: '3.0.10',
    downloads: '18.4M',
    installed: true,
    category: 'Linters',
    badgeColor: '#8B5CF6',
  },
  {
    id: 'ext-prettier',
    name: 'Prettier Formatter',
    publisher: 'Prettier',
    description: 'Opinionated code formatter for TS, JSON, CSS, and Markdown.',
    version: '11.0.0',
    downloads: '42.1M',
    installed: true,
    category: 'Formatters',
    badgeColor: '#38BDF8',
  },
  {
    id: 'ext-gitlens',
    name: 'GitGraph Insights',
    publisher: 'DevForge Labs',
    description: 'Inline blame annotations, commit graph, and branch diff preview.',
    version: '2.4.2',
    downloads: '9.2M',
    installed: true,
    category: 'SCM',
    badgeColor: '#3FB950',
  },
  {
    id: 'ext-tailwind',
    name: 'Tailwind CSS IntelliSense',
    publisher: 'Tailwind Labs',
    description: 'Autocomplete, syntax highlighting, and linting for utility classes.',
    version: '0.13.4',
    downloads: '14.8M',
    installed: false,
    category: 'Languages',
    badgeColor: '#38BDF8',
  },
  {
    id: 'ext-rest',
    name: 'OpenAPI & Schema Validator',
    publisher: 'API Guild',
    description: 'Validate OpenAPI 3.1 specs and sync collections with API Studio.',
    version: '1.8.0',
    downloads: '3.1M',
    installed: false,
    category: 'API Tools',
    badgeColor: '#D29922',
  },
  {
    id: 'ext-docker',
    name: 'Container Explorer',
    publisher: 'CloudNative',
    description: 'Inspect Dockerfiles, Compose stacks, and container logs.',
    version: '1.29.0',
    downloads: '11.5M',
    installed: false,
    category: 'DevOps',
    badgeColor: '#38BDF8',
  },
];

export const SAMPLE_PROBLEMS: ProblemItem[] = [
  {
    id: 'prob-1',
    severity: 'warning',
    message: "'ctx.params.id' should be validated with a schema before syncing.",
    file: 'src/api/router.ts',
    line: 29,
    column: 48,
    code: 'DF204',
  },
  {
    id: 'prob-2',
    severity: 'info',
    message: 'Consider adding an explicit return type to syncRepository().',
    file: 'src/services/projectService.ts',
    line: 28,
    column: 9,
    code: 'TS7010',
  },
];
