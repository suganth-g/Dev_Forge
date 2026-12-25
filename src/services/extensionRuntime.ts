import { EditorTab, ExtensionManifest, ProblemItem } from '@/types/ide';
import { SAMPLE_PROBLEMS } from '@/services/sampleWorkspace';

function isExtensionActive(
  extensions: ExtensionManifest[],
  id: string
): boolean {
  const ext = extensions.find((e) => e.id === id);
  return Boolean(ext && ext.installed && ext.enabled);
}

export function computeExtensionProblems(
  extensions: ExtensionManifest[],
  openTabs: EditorTab[],
  fileContents: Record<string, string>,
  isRealWorkspace: boolean
): ProblemItem[] {
  const problems: ProblemItem[] = [];
  const eslintActive = isExtensionActive(extensions, 'ext-eslint');
  const secretGuardActive = isExtensionActive(extensions, 'ext-dotenv-guard');
  const todoActive = isExtensionActive(extensions, 'ext-todo-tree');
  const dockerActive = isExtensionActive(extensions, 'ext-docker');

  if (!isRealWorkspace && eslintActive) {
    problems.push(
      ...SAMPLE_PROBLEMS.map((p) => ({ ...p, source: 'ESLint Pro' }))
    );
  }

  for (const tab of openTabs) {
    const content = fileContents[tab.fileId];
    if (!content) continue;
    const lines = content.split(/\r?\n/);
    const isJsTs =
      tab.language === 'typescript' || tab.language === 'javascript';
    const isDocker = tab.name.toLowerCase().includes('dockerfile');

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const lineNo = i + 1;

      if (eslintActive && isJsTs) {
        const dbgCol = line.indexOf('debugger');
        if (dbgCol >= 0 && /\bdebugger\b/.test(line)) {
          problems.push({
            id: `eslint-dbg-${tab.id}-${lineNo}`,
            severity: 'error',
            message: 'Unexpected "debugger" statement.',
            file: tab.name,
            line: lineNo,
            column: dbgCol + 1,
            code: 'no-debugger',
            source: 'ESLint Pro',
          });
        }
        const anyMatch = line.match(/:\s*any\b|\bas\s+any\b/);
        if (anyMatch && typeof anyMatch.index === 'number') {
          problems.push({
            id: `eslint-any-${tab.id}-${lineNo}`,
            severity: 'warning',
            message: 'Unexpected any. Specify a more precise type.',
            file: tab.name,
            line: lineNo,
            column: anyMatch.index + 1,
            code: '@typescript-eslint/no-explicit-any',
            source: 'ESLint Pro',
          });
        }
      }

      if (secretGuardActive) {
        const tokenMatch = line.match(
          /(ghp_[A-Za-z0-9]{12,}|glpat-[A-Za-z0-9_-]{12,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/
        );
        if (tokenMatch && typeof tokenMatch.index === 'number') {
          problems.push({
            id: `sec-${tab.id}-${lineNo}`,
            severity: 'error',
            message:
              'Potential hardcoded secret detected. Use environment variable bindings instead.',
            file: tab.name,
            line: lineNo,
            column: tokenMatch.index + 1,
            code: 'DF-SEC01',
            source: 'Env & Secret Guard',
          });
        }
      }

      if (todoActive) {
        const todoMatch = line.match(/\b(TODO|FIXME)\b[:\s]*(.*)/);
        if (todoMatch && typeof todoMatch.index === 'number') {
          problems.push({
            id: `todo-${tab.id}-${lineNo}`,
            severity: todoMatch[1] === 'FIXME' ? 'warning' : 'info',
            message: `${todoMatch[1]}: ${todoMatch[2].trim() || 'Pending task'}`,
            file: tab.name,
            line: lineNo,
            column: todoMatch.index + 1,
            code: todoMatch[1],
            source: 'Workspace Task Radar',
          });
        }
      }

      if (dockerActive && isDocker) {
        if (/^\s*FROM\s+[^\s:]+:latest\b/i.test(line)) {
          problems.push({
            id: `docker-latest-${tab.id}-${lineNo}`,
            severity: 'warning',
            message: 'Pin base image tag instead of ":latest" for reproducible builds.',
            file: tab.name,
            line: lineNo,
            column: 1,
            code: 'DL3007',
            source: 'Container Explorer',
          });
        }
      }
    }
  }

  return problems.slice(0, 120);
}

export function formatCodeWithExtensions(
  code: string,
  language: string,
  tabSize: 2 | 4,
  extensions: ExtensionManifest[]
): { formatted: string; changed: boolean; error?: string } {
  if (!isExtensionActive(extensions, 'ext-prettier')) {
    return {
      formatted: code,
      changed: false,
      error:
        'Prettier Formatter extension is disabled or not installed. Enable it in Extension Marketplace.',
    };
  }

  if (language === 'json') {
    try {
      const parsed = JSON.parse(code);
      const formatted = `${JSON.stringify(parsed, null, tabSize)}\n`;
      return { formatted, changed: formatted !== code };
    } catch (err) {
      return {
        formatted: code,
        changed: false,
        error: `JSON formatting failed: ${err instanceof Error ? err.message : 'Invalid JSON'}`,
      };
    }
  }

  const normalizedLines = code
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''));

  // Collapse runs of more than 2 consecutive blank lines
  const collapsed: string[] = [];
  let blankStreak = 0;
  for (const line of normalizedLines) {
    if (line === '') {
      blankStreak += 1;
      if (blankStreak <= 1) collapsed.push(line);
    } else {
      blankStreak = 0;
      collapsed.push(line);
    }
  }

  let formatted = collapsed.join('\n').trimEnd();
  if (formatted.length > 0) {
    formatted += '\n';
  }
  return { formatted, changed: formatted !== code };
}

export function validateJsonWithExtensions(
  jsonText: string,
  extensions: ExtensionManifest[]
): { enabled: boolean; valid: boolean; message: string } {
  if (!isExtensionActive(extensions, 'ext-rest')) {
    return {
      enabled: false,
      valid: true,
      message: 'Schema Validator extension inactive',
    };
  }
  const trimmed = jsonText.trim();
  if (!trimmed) {
    return { enabled: true, valid: true, message: 'Empty payload' };
  }
  try {
    JSON.parse(trimmed);
    return { enabled: true, valid: true, message: 'Valid JSON payload' };
  } catch (err) {
    return {
      enabled: true,
      valid: false,
      message:
        err instanceof Error ? err.message : 'Invalid JSON syntax',
    };
  }
}
