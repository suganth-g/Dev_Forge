import React from 'react';
import {
  Blocks,
  Files,
  GitBranch,
  Globe,
  Search,
  Settings,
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
  { id: 'api', label: 'API Studio', icon: Globe },
  { id: 'extensions', label: 'Extensions', icon: Blocks },
];

export const ActivityBar: React.FC = () => {
  const activeModule = useWorkbenchStore((s) => s.activeModule);
  const sidebarOpen = useWorkbenchStore((s) => s.sidebarOpen);
  const setActiveModule = useWorkbenchStore((s) => s.setActiveModule);
  const gitChangesCount = useWorkbenchStore((s) => s.gitChanges.length);

  const renderButton = (item: NavItem) => {
    const Icon = item.icon;
    const isSelected =
      activeModule === item.id &&
      (item.id === 'api' || item.id === 'settings' || sidebarOpen);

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
