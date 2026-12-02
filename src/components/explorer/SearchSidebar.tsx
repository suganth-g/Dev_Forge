import React, { useMemo, useState } from 'react';
import { FileCode2, Search } from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { FileNode } from '@/types/ide';

function flattenFiles(nodes: FileNode[]): FileNode[] {
  const out: FileNode[] = [];
  for (const n of nodes) {
    if (n.type === 'file') out.push(n);
    else if (n.children) out.push(...flattenFiles(n.children));
  }
  return out;
}

export const SearchSidebar: React.FC = () => {
  const fileTree = useWorkbenchStore((s) => s.fileTree);
  const fileContents = useWorkbenchStore((s) => s.fileContents);
  const openFile = useWorkbenchStore((s) => s.openFile);
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return flattenFiles(fileTree)
      .map((file) => {
        const content = fileContents[file.id] ?? '';
        const lines = content.split('\n');
        const matchedLine = lines.find((line) =>
          line.toLowerCase().includes(q)
        );
        const nameMatch = file.path.toLowerCase().includes(q);
        if (!matchedLine && !nameMatch) return null;
        return {
          file,
          preview: matchedLine?.trim() ?? file.path,
        };
      })
      .filter((item): item is { file: FileNode; preview: string } => item !== null);
  }, [fileTree, fileContents, query]);

  return (
    <div className="flex flex-col h-full">
      <div className="h-9 shrink-0 flex items-center px-3 border-b border-border-subtle">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
          Search
        </span>
      </div>

      <div className="p-2.5 border-b border-border-subtle">
        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded border border-border-subtle bg-app focus-within:border-accent-primary">
          <Search className="w-3.5 h-3.5 text-text-muted shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search in workspace files..."
            className="w-full bg-transparent text-xs text-text-primary placeholder:text-text-muted focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {!query.trim() ? (
          <p className="px-2 py-4 text-xs text-text-muted text-center">
            Type to search across sample workspace files.
          </p>
        ) : results.length === 0 ? (
          <p className="px-2 py-4 text-xs text-text-muted text-center">
            No matches found for &ldquo;{query}&rdquo;.
          </p>
        ) : (
          results.map(({ file, preview }) => (
            <button
              key={file.id}
              type="button"
              onClick={() => openFile(file.id)}
              className="w-full text-left p-2 rounded hover:bg-hover transition-colors"
            >
              <div className="flex items-center gap-1.5 text-xs font-medium text-text-primary">
                <FileCode2 className="w-3.5 h-3.5 text-accent-primary shrink-0" />
                <span className="truncate font-mono">{file.path}</span>
              </div>
              <p className="mt-1 text-[11px] text-text-secondary font-mono truncate pl-5">
                {preview}
              </p>
            </button>
          ))
        )}
      </div>
    </div>
  );
};
