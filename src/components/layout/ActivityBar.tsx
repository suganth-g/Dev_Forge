import React from 'react';
import {
  Activity,
  Blocks,
  Files,
  FolderKanban,
  GitBranch,
  Globe,
  Plug,
  Search,
  Settings,
  Workflow,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { NavModule } from '@/types/ide';

interface NavItem {
  id: NavModule;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TOP_ITEMS: NavItem[] = [
  { id: 'explorer', label: 'Explorer', icon: Files },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'git', label: 'Source Control', icon: GitBranch },
  { id: 'api', label: 'API & Webhook Studio', icon: Globe },
  { id: 'integrations', label: 'Integration Center', icon: Plug },
  { id: 'extensions', label: 'Extensions & Marketplace', icon: Blocks },
  { id: 'workspaces', label: 'Workspaces & Backups', icon: FolderKanban },
  { id: 'timeline', label: 'Activity Timeline', icon: Activity },
  { id: 'automation', label: 'Automation & Workflows', icon: Workflow },
];

const FULL_MODULES: NavModule[] = [
  'api',
  'integrations',
  'marketplace',
  'workspaces',
  'timeline',
  'automation',
  'settings',
];

export const ActivityBar: React.FC = () => {
  const activeModule = useWorkbenchStore((s) => s.activeModule);
  const sidebarOpen = useWorkbenchStore((s) => s.sidebarOpen);
  const setActiveModule = useWorkbenchStore((s) => s.setActiveModule);
  const gitChangesCount = useWorkbenchStore((s) => s.gitChanges.length);
  const extensionUpdatesCount = useWorkbenchStore(
    (s) => s.extensionUpdatesCount
  );
  const runningWorkflowsCount = useWorkbenchStore(
    (s) =>
      s.workflowRuns.filter(
        (r) => r.status === 'running' || r.status === 'queued'
      ).length
  );

  const renderButton = (item: NavItem) => {
    const Icon = item.icon;
    const matchesMarketplace =
      item.id === 'extensions' && activeModule === 'marketplace';
    const isSelected =
      (activeModule === item.id || matchesMarketplace) &&
      (FULL_MODULES.includes(item.id) || matchesMarketplace || sidebarOpen);

    return (
      <button
        key={item.id}
        type="button"
        title={item.label}
        onClick={() => setActiveModule(item.id)}
        className={`relative w-11 h-11 flex items-center justify-center transition-colors ${
          isSelected
            ? 'text-accent-primary'
            : 'text-text-secondary hover:text-text-primary'
        }`}
      >
        {isSelected && (
          <span className="absolute left-0 top-2 bottom-2 w-0.5 rounded-r bg-accent-primary" />
        )}
        <Icon className="w-5 h-5" />
        {item.id === 'git' && gitChangesCount > 0 && (
          <span className="absolute right-1.5 bottom-1.5 min-w-[15px] h-[15px] px-1 rounded-full bg-accent-primary text-[#0D1117] text-[9px] font-bold flex items-center justify-center leading-none">
            {gitChangesCount}
          </span>
        )}
        {item.id === 'extensions' && extensionUpdatesCount > 0 && (
          <span className="absolute right-1.5 bottom-1.5 min-w-[15px] h-[15px] px-1 rounded-full bg-accent-secondary text-white text-[9px] font-bold flex items-center justify-center leading-none">
            {extensionUpdatesCount}
          </span>
        )}
        {item.id === 'automation' && runningWorkflowsCount > 0 && (
          <span className="absolute right-1.5 bottom-1.5 min-w-[15px] h-[15px] px-1 rounded-full bg-status-success text-[#0D1117] text-[9px] font-bold flex items-center justify-center leading-none">
            {runningWorkflowsCount}
          </span>
        )}
      </button>
    );
  };

  return (
    <aside
      aria-label="Activity Bar"
      className="w-11 shrink-0 flex flex-col items-center justify-between border-r border-border-subtle bg-panel py-1"
    >
      <div className="flex flex-col items-center">
        {TOP_ITEMS.map(renderButton)}
      </div>
      <div className="flex flex-col items-center">
        {renderButton({ id: 'settings', label: 'Settings', icon: Settings })}
      </div>
    </aside>
  );
};
