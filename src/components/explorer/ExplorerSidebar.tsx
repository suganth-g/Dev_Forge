import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  Coffee,
  File,
  FileCode2,
  FileJson,
  FilePlus,
  FileText,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  Pencil,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { FileNode } from '@/types/ide';

function getFileIcon(name: string) {
  const lower = name.toLowerCase();
  if (lower.endsWith('.java')) {
    return <Coffee className="w-3.5 h-3.5 text-status-warning shrink-0" />;
  }
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) {
    return <FileCode2 className="w-3.5 h-3.5 text-accent-primary shrink-0" />;
  }
  if (lower.endsWith('.js') || lower.endsWith('.jsx')) {
    return <FileCode2 className="w-3.5 h-3.5 text-status-warning shrink-0" />;
  }
  if (lower.endsWith('.py')) {
    return <FileCode2 className="w-3.5 h-3.5 text-status-success shrink-0" />;
  }
  if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    return <FileCode2 className="w-3.5 h-3.5 text-status-error shrink-0" />;
  }
  if (lower.endsWith('.css') || lower.endsWith('.scss')) {
    return <FileCode2 className="w-3.5 h-3.5 text-accent-secondary shrink-0" />;
  }
  if (
    lower.endsWith('.c') ||
    lower.endsWith('.h') ||
    lower.endsWith('.cpp') ||
    lower.endsWith('.hpp') ||
    lower.endsWith('.cc')
  ) {
    return <FileCode2 className="w-3.5 h-3.5 text-accent-primary shrink-0" />;
  }
  if (lower.endsWith('.json')) {
    return <FileJson className="w-3.5 h-3.5 text-status-warning shrink-0" />;
  }
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) {
    return <FileText className="w-3.5 h-3.5 text-accent-secondary shrink-0" />;
  }
  return <File className="w-3.5 h-3.5 text-text-secondary shrink-0" />;
}

interface TreeNodeRowProps {
  node: FileNode;
  depth: number;
  renamingId: string | null;
  onStartRename: (node: FileNode) => void;
  onFinishRename: () => void;
}

const TreeNodeRow: React.FC<TreeNodeRowProps> = ({
  node,
  depth,
  renamingId,
  onStartRename,
  onFinishRename,
}) => {
  const expandedFolders = useWorkbenchStore((s) => s.expandedFolders);
  const selectedNodeId = useWorkbenchStore((s) => s.selectedNodeId);
  const toggleFolder = useWorkbenchStore((s) => s.toggleFolder);
  const selectNode = useWorkbenchStore((s) => s.selectNode);
  const openFile = useWorkbenchStore((s) => s.openFile);
  const renameTreeNode = useWorkbenchStore((s) => s.renameTreeNode);
  const requestDeleteNode = useWorkbenchStore((s) => s.requestDeleteNode);

  const [renameValue, setRenameValue] = useState(node.name);
  const isExpanded = expandedFolders.includes(node.id);
  const isSelected = selectedNodeId === node.id;
  const isRenaming = renamingId === node.id;

  useEffect(() => {
    if (isRenaming) {
      setRenameValue(node.name);
    }
  }, [isRenaming, node.name]);

  const handleClick = () => {
    if (isRenaming) return;
    selectNode(node.id);
    if (node.type === 'folder') {
      toggleFolder(node.id);
    } else {
      void openFile(node.id);
    }
  };

  const submitRename = async (e: React.FormEvent) => {
    e.preventDefault();
    await renameTreeNode(node, renameValue);
    onFinishRename();
  };

  return (
    <div>
      <div
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
        onClick={handleClick}
        className={`group w-full flex items-center justify-between py-1 pr-1.5 text-left text-xs cursor-pointer transition-colors ${
          isSelected
            ? 'bg-active text-text-primary'
            : 'text-text-secondary hover:bg-hover hover:text-text-primary'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {node.type === 'folder' ? (
            <>
              {isExpanded ? (
                <ChevronDown className="w-3.5 h-3.5 text-text-muted shrink-0" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-text-muted shrink-0" />
              )}
              {isExpanded ? (
                <FolderOpen className="w-3.5 h-3.5 text-accent-primary shrink-0" />
              ) : (
                <Folder className="w-3.5 h-3.5 text-accent-primary shrink-0" />
              )}
            </>
          ) : (
            <>
              <span className="w-3.5 shrink-0" />
              {getFileIcon(node.name)}
            </>
          )}

          {isRenaming ? (
            <form onSubmit={(e) => void submitRename(e)} className="flex-1 min-w-0">
              <input
                autoFocus
                type="text"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onBlur={onFinishRename}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.stopPropagation();
                    onFinishRename();
                  }
                }}
                className="w-full px-1.5 py-0.5 text-xs rounded border border-accent-primary bg-app text-text-primary font-mono focus:outline-none"
              />
            </form>
          ) : (
            <span className="truncate font-mono text-[12px]">{node.name}</span>
          )}
        </div>

        {!isRenaming && (
          <div className="hidden group-hover:flex items-center gap-0.5 shrink-0 ml-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onStartRename(node);
              }}
              title="Rename"
              className="p-0.5 rounded text-text-muted hover:text-text-primary hover:bg-elevated"
            >
              <Pencil className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                requestDeleteNode(node);
              }}
              title="Delete"
              className="p-0.5 rounded text-text-muted hover:text-status-error hover:bg-elevated"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      {node.type === 'folder' && isExpanded && node.children && (
        <div>
          {node.children.map((child) => (
            <TreeNodeRow
              key={child.id}
              node={child}
              depth={depth + 1}
              renamingId={renamingId}
              onStartRename={onStartRename}
              onFinishRename={onFinishRename}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const ExplorerSidebar: React.FC = () => {
  const workspaceName = useWorkbenchStore((s) => s.workspaceName);
  const isRealWorkspace = useWorkbenchStore((s) => s.isRealWorkspace);
  const fileTree = useWorkbenchStore((s) => s.fileTree);
  const newFileTriggerCount = useWorkbenchStore((s) => s.newFileTriggerCount);
  const openWorkspaceDialog = useWorkbenchStore((s) => s.openWorkspaceDialog);
  const refreshWorkspaceTree = useWorkbenchStore((s) => s.refreshWorkspaceTree);
  const collapseAllFolders = useWorkbenchStore((s) => s.collapseAllFolders);
  const createTreeNode = useWorkbenchStore((s) => s.createTreeNode);

  const [creatingType, setCreatingType] = useState<'file' | 'folder' | null>(null);
  const [newName, setNewName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);

  useEffect(() => {
    if (newFileTriggerCount > 0) {
      setCreatingType('file');
      setNewName('');
    }
  }, [newFileTriggerCount]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingType && newName.trim()) {
      await createTreeNode(newName.trim(), creatingType);
    }
    setCreatingType(null);
    setNewName('');
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="h-9 shrink-0 flex items-center justify-between px-3 border-b border-border-subtle">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
          Explorer
        </span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => void openWorkspaceDialog()}
            title="Open Workspace Folder"
            className="p-1 rounded text-text-secondary hover:text-accent-primary hover:bg-hover"
          >
            <FolderInput className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setCreatingType('file');
              setNewName('');
            }}
            title="New File (Ctrl+Shift+N)"
            className="p-1 rounded text-text-secondary hover:text-text-primary hover:bg-hover"
          >
            <FilePlus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setCreatingType('folder');
              setNewName('');
            }}
            title="New Folder"
            className="p-1 rounded text-text-secondary hover:text-text-primary hover:bg-hover"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void refreshWorkspaceTree()}
            title="Refresh Explorer"
            className="p-1 rounded text-text-secondary hover:text-text-primary hover:bg-hover"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={collapseAllFolders}
            title="Collapse All Folders"
            className="p-1 rounded text-text-secondary hover:text-text-primary hover:bg-hover"
          >
            <ChevronsDownUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Open Workspace Heading */}
      <div className="px-3 py-2 border-b border-border-subtle/60 flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-text-primary truncate">
          {workspaceName}
        </span>
        <span
          className={`text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
            isRealWorkspace
              ? 'bg-status-success/15 text-status-success'
              : 'bg-elevated text-text-muted'
          }`}
        >
          {isRealWorkspace ? 'Local' : 'Demo'}
        </span>
      </div>

      {/* Inline New File / Folder Input */}
      {creatingType && (
        <form
          onSubmit={(e) => void handleCreateSubmit(e)}
          className="px-2.5 py-1.5 border-b border-border-subtle bg-elevated"
        >
          <input
            autoFocus
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onBlur={() => setCreatingType(null)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setCreatingType(null);
            }}
            placeholder={
              creatingType === 'file' ? 'filename.java' : 'folder-name'
            }
            className="w-full px-2 py-1 text-xs rounded border border-accent-primary bg-app text-text-primary placeholder:text-text-muted focus:outline-none font-mono"
          />
        </form>
      )}

      {/* Project Tree */}
      <div className="flex-1 overflow-y-auto py-1">
        {fileTree.length === 0 ? (
          <div className="p-4 text-center space-y-2">
            <p className="text-xs text-text-muted">Workspace folder is empty.</p>
            <button
              type="button"
              onClick={() => {
                setCreatingType('file');
                setNewName('');
              }}
              className="px-2.5 py-1 rounded text-xs bg-accent-primary/15 text-accent-primary hover:bg-accent-primary/25"
            >
              Create First File
            </button>
          </div>
        ) : (
          fileTree.map((node) => (
            <TreeNodeRow
              key={node.id}
              node={node}
              depth={0}
              renamingId={renamingId}
              onStartRename={(n) => setRenamingId(n.id)}
              onFinishRename={() => setRenamingId(null)}
            />
          ))
        )}
      </div>
    </div>
  );
};
