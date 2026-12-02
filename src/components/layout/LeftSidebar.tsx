import React from 'react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { ExplorerSidebar } from '@/components/explorer/ExplorerSidebar';
import { SearchSidebar } from '@/components/explorer/SearchSidebar';
import { SourceControlSidebar } from '@/components/git/SourceControlSidebar';
import { ExtensionsSidebar } from '@/components/extensions/ExtensionsSidebar';

export const LeftSidebar: React.FC = () => {
  const activeModule = useWorkbenchStore((s) => s.activeModule);
  const sidebarOpen = useWorkbenchStore((s) => s.sidebarOpen);
  const sidebarWidth = useWorkbenchStore((s) => s.sidebarWidth);

  if (
    !sidebarOpen ||
    activeModule === 'api' ||
    activeModule === 'settings'
  ) {
    return null;
  }

  return (
    <aside
      aria-label="Left Sidebar"
      style={{ width: `${sidebarWidth}px` }}
      className="shrink-0 flex flex-col border-r border-border-subtle bg-sidebar overflow-hidden"
    >
      {activeModule === 'explorer' && <ExplorerSidebar />}
      {activeModule === 'search' && <SearchSidebar />}
      {activeModule === 'git' && <SourceControlSidebar />}
      {activeModule === 'extensions' && <ExtensionsSidebar />}
    </aside>
  );
};
