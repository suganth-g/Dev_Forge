import React, { useEffect, useRef, useState } from 'react';
import {
  CaseSensitive,
  FileCode2,
  Filter,
  Regex,
  Search,
  WholeWord,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';

export const SearchSidebar: React.FC = () => {
  const isRealWorkspace = useWorkbenchStore((s) => s.isRealWorkspace);
  const advancedSearchResults = useWorkbenchStore(
    (s) => s.advancedSearchResults
  );
  const advancedSearchLoading = useWorkbenchStore(
    (s) => s.advancedSearchLoading
  );
  const advancedSearchOpenRequest = useWorkbenchStore(
    (s) => s.advancedSearchOpenRequest
  );

  const searchWorkspace = useWorkbenchStore((s) => s.searchWorkspace);
  const openFileAtLocation = useWorkbenchStore((s) => s.openFileAtLocation);

  const [query, setQuery] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [isRegex, setIsRegex] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [includePattern, setIncludePattern] = useState('');
  const [excludePattern, setExcludePattern] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (advancedSearchOpenRequest > 0) {
      setShowFilters(true);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [advancedSearchOpenRequest]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void searchWorkspace({
        query,
        caseSensitive,
        wholeWord,
        isRegex,
        includePattern,
        excludePattern,
        maxResults: 150,
      });
    }, 220);
    return () => clearTimeout(timer);
  }, [
    query,
    caseSensitive,
    wholeWord,
    isRegex,
    includePattern,
    excludePattern,
    searchWorkspace,
  ]);

  return (
    <div className="flex flex-col h-full">
      <div className="h-9 shrink-0 flex items-center justify-between px-3 border-b border-border-subtle">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
          Workspace Search
        </span>
        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          title="Toggle Include/Exclude Filters"
          className={`p-1 rounded transition-colors ${
            showFilters
              ? 'bg-active text-accent-primary'
              : 'text-text-secondary hover:text-text-primary hover:bg-hover'
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-2.5 border-b border-border-subtle space-y-2">
        <div className="flex items-center gap-1.5 px-2 py-1 rounded border border-border-subtle bg-app focus-within:border-accent-primary">
          <Search className="w-3.5 h-3.5 text-text-muted shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isRealWorkspace
                ? 'Search across project files...'
                : 'Search sample workspace...'
            }
            className="w-full bg-transparent text-xs text-text-primary placeholder:text-text-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setCaseSensitive((v) => !v)}
            title="Match Case"
            className={`p-1 rounded ${
              caseSensitive
                ? 'bg-active text-accent-primary'
                : 'text-text-muted hover:text-text-primary'
            }`}
          >
            <CaseSensitive className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setWholeWord((v) => !v)}
            title="Match Whole Word"
            className={`p-1 rounded ${
              wholeWord
                ? 'bg-active text-accent-primary'
                : 'text-text-muted hover:text-text-primary'
            }`}
          >
            <WholeWord className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsRegex((v) => !v)}
            title="Use Regular Expression"
            className={`p-1 rounded ${
              isRegex
                ? 'bg-active text-accent-primary'
                : 'text-text-muted hover:text-text-primary'
            }`}
          >
            <Regex className="w-3.5 h-3.5" />
          </button>
        </div>

        {showFilters && (
          <div className="space-y-1.5">
            <input
              type="text"
              value={includePattern}
              onChange={(e) => setIncludePattern(e.target.value)}
              placeholder="files to include (e.g. src, .ts)"
              className="w-full px-2 py-1 rounded border border-border-subtle bg-app font-mono text-[11px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-primary"
            />
            <input
              type="text"
              value={excludePattern}
              onChange={(e) => setExcludePattern(e.target.value)}
              placeholder="files to exclude (e.g. .spec.ts, tests)"
              className="w-full px-2 py-1 rounded border border-border-subtle bg-app font-mono text-[11px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-primary"
            />
          </div>
        )}

        {query.trim() && (
          <p className="text-[10px] text-text-muted">
            {advancedSearchLoading
              ? 'Searching workspace...'
              : `${advancedSearchResults.length} match${advancedSearchResults.length === 1 ? '' : 'es'}`}
          </p>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {!query.trim() ? (
          <p className="px-2 py-4 text-xs text-text-muted text-center">
            Type to search across {isRealWorkspace ? 'all local workspace' : 'sample'} files with regex, case, and path filters.
          </p>
        ) : advancedSearchResults.length === 0 && !advancedSearchLoading ? (
          <p className="px-2 py-4 text-xs text-text-muted text-center">
            No matches found for &ldquo;{query}&rdquo;.
          </p>
        ) : (
          advancedSearchResults.map((match, idx) => (
            <button
              key={`${match.filePath}-${match.line}-${idx}`}
              type="button"
              onClick={() =>
                void openFileAtLocation(match.filePath, match.line, match.column)
              }
              className="w-full text-left p-2 rounded hover:bg-hover transition-colors"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-text-primary">
                <span className="flex items-center gap-1.5 min-w-0">
                  <FileCode2 className="w-3.5 h-3.5 text-accent-primary shrink-0" />
                  <span className="truncate font-mono">{match.relativePath}</span>
                </span>
                <span className="text-[10px] font-mono text-accent-primary shrink-0">
                  :{match.line}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-text-secondary font-mono truncate pl-5">
                {match.lineText}
              </p>
            </button>
          ))
        )}
      </div>
    </div>
  );
};
