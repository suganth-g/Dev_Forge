export function detectLanguageFromFilename(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  switch (ext) {
    case 'java':
      return 'java';
    case 'js':
    case 'jsx':
    case 'mjs':
    case 'cjs':
      return 'javascript';
    case 'ts':
    case 'tsx':
      return 'typescript';
    case 'py':
      return 'python';
    case 'html':
    case 'htm':
      return 'html';
    case 'css':
    case 'scss':
      return 'css';
    case 'json':
      return 'json';
    case 'md':
    case 'markdown':
      return 'markdown';
    case 'c':
    case 'h':
      return 'c';
    case 'cpp':
    case 'cc':
    case 'cxx':
    case 'hpp':
      return 'cpp';
    default:
      return 'plaintext';
  }
}

export function getRelativeDisplayPath(
  filePath: string,
  workspaceRoot: string | null
): string {
  if (!workspaceRoot) return filePath;
  const normalizedRoot = workspaceRoot.replace(/[\\/]+$/, '');
  if (filePath.startsWith(normalizedRoot)) {
    return filePath.slice(normalizedRoot.length).replace(/^[\\/]+/, '');
  }
  return filePath;
}
