import React from 'react';
import { AlertTriangle, Save, Trash2 } from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';

export const ConfirmDialogs: React.FC = () => {
  const unsavedPromptTabId = useWorkbenchStore((s) => s.unsavedPromptTabId);
  const overwriteConflictTabId = useWorkbenchStore(
    (s) => s.overwriteConflictTabId
  );
  const deleteConfirmNode = useWorkbenchStore((s) => s.deleteConfirmNode);
  const branchDeleteConfirm = useWorkbenchStore((s) => s.branchDeleteConfirm);
  const openTabs = useWorkbenchStore((s) => s.openTabs);

  const saveFile = useWorkbenchStore((s) => s.saveFile);
  const forceCloseTab = useWorkbenchStore((s) => s.forceCloseTab);
  const cancelCloseTabPrompt = useWorkbenchStore((s) => s.cancelCloseTabPrompt);
  const cancelOverwriteConflict = useWorkbenchStore(
    (s) => s.cancelOverwriteConflict
  );
  const confirmDeleteNode = useWorkbenchStore((s) => s.confirmDeleteNode);
  const cancelDeleteNode = useWorkbenchStore((s) => s.cancelDeleteNode);
  const confirmDeleteBranch = useWorkbenchStore((s) => s.confirmDeleteBranch);
  const cancelDeleteBranch = useWorkbenchStore((s) => s.cancelDeleteBranch);

  const unsavedTab = openTabs.find((t) => t.id === unsavedPromptTabId);
  const conflictTab = openTabs.find((t) => t.id === overwriteConflictTabId);

  if (unsavedTab) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[1px]">
        <div className="w-full max-w-md rounded-lg border border-border-subtle bg-panel p-5 shadow-2xl space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-status-warning shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-text-primary">
                Unsaved Changes
              </h3>
              <p className="mt-1 text-xs text-text-secondary leading-relaxed">
                Do you want to save the changes you made to{' '}
                <span className="font-mono text-text-primary">
                  {unsavedTab.name}
                </span>
                ? Your changes will be lost if you don&apos;t save them.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={cancelCloseTabPrompt}
              className="px-3 py-1.5 rounded text-xs font-medium border border-border-subtle text-text-secondary hover:text-text-primary hover:bg-hover"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => forceCloseTab(unsavedTab.id)}
              className="px-3 py-1.5 rounded text-xs font-medium border border-border-subtle text-status-error hover:bg-status-error/10"
            >
              Don&apos;t Save
            </button>
            <button
              type="button"
              onClick={async () => {
                const ok = await saveFile(unsavedTab.id);
                if (ok) forceCloseTab(unsavedTab.id);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-accent-primary text-[#0D1117] hover:opacity-90"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (conflictTab) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[1px]">
        <div className="w-full max-w-md rounded-lg border border-border-subtle bg-panel p-5 shadow-2xl space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-status-warning shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-text-primary">
                File Modified Externally
              </h3>
              <p className="mt-1 text-xs text-text-secondary leading-relaxed">
                <span className="font-mono text-text-primary">
                  {conflictTab.name}
                </span>{' '}
                has been modified on disk since you opened it. Overwrite with
                your editor contents?
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={cancelOverwriteConflict}
              className="px-3 py-1.5 rounded text-xs font-medium border border-border-subtle text-text-secondary hover:text-text-primary hover:bg-hover"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void saveFile(conflictTab.id, true)}
              className="px-3 py-1.5 rounded text-xs font-semibold bg-status-warning text-[#0D1117] hover:opacity-90"
            >
              Overwrite File
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (deleteConfirmNode) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[1px]">
        <div className="w-full max-w-md rounded-lg border border-border-subtle bg-panel p-5 shadow-2xl space-y-4">
          <div className="flex items-start gap-3">
            <Trash2 className="w-5 h-5 text-status-error shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-text-primary">
                Delete {deleteConfirmNode.type === 'folder' ? 'Folder' : 'File'}
              </h3>
              <p className="mt-1 text-xs text-text-secondary leading-relaxed">
                Are you sure you want to permanently delete{' '}
                <span className="font-mono text-text-primary">
                  {deleteConfirmNode.name}
                </span>
                {deleteConfirmNode.type === 'folder'
                  ? ' and all of its contents'
                  : ''}
                ? This action cannot be undone.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={cancelDeleteNode}
              className="px-3 py-1.5 rounded text-xs font-medium border border-border-subtle text-text-secondary hover:text-text-primary hover:bg-hover"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void confirmDeleteNode()}
              className="px-3 py-1.5 rounded text-xs font-semibold bg-status-error text-white hover:opacity-90"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (branchDeleteConfirm) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[1px]">
        <div className="w-full max-w-md rounded-lg border border-border-subtle bg-panel p-5 shadow-2xl space-y-4">
          <div className="flex items-start gap-3">
            <Trash2 className="w-5 h-5 text-status-error shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-text-primary">
                Delete Git Branch
              </h3>
              <p className="mt-1 text-xs text-text-secondary leading-relaxed">
                Are you sure you want to delete branch{' '}
                <span className="font-mono text-text-primary">
                  {branchDeleteConfirm}
                </span>
                ?
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={cancelDeleteBranch}
              className="px-3 py-1.5 rounded text-xs font-medium border border-border-subtle text-text-secondary hover:text-text-primary hover:bg-hover"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void confirmDeleteBranch(false)}
              className="px-3 py-1.5 rounded text-xs font-semibold bg-status-error text-white hover:opacity-90"
            >
              Delete Branch
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
