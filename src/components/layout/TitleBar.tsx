import React, { useEffect, useState } from 'react';
import {
  Bell,
  ChevronDown,
  Copy,
  Home,
  LogOut,
  Minus,
  PanelBottom,
  PanelLeft,
  PanelRight,
  Search,
  Square,
  X,
} from 'lucide-react';
import { DevForgeLogo } from '@/components/common/DevForgeLogo';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';

export const TitleBar: React.FC = () => {
  const isAuthenticated = useWorkbenchStore((s) => s.isAuthenticated);
  const showWelcomePage = useWorkbenchStore((s) => s.showWelcomePage);
  const setShowWelcomePage = useWorkbenchStore((s) => s.setShowWelcomePage);
  const userName = useWorkbenchStore((s) => s.userName);
  const signOut = useWorkbenchStore((s) => s.signOut);
  const workspaceName = useWorkbenchStore((s) => s.workspaceName);
  const sidebarOpen = useWorkbenchStore((s) => s.sidebarOpen);
  const bottomPanelOpen = useWorkbenchStore((s) => s.bottomPanelOpen);
  const rightPanelOpen = useWorkbenchStore((s) => s.rightPanelOpen);
  const toggleSidebar = useWorkbenchStore((s) => s.toggleSidebar);
  const toggleBottomPanel = useWorkbenchStore((s) => s.toggleBottomPanel);
  const toggleRightPanel = useWorkbenchStore((s) => s.toggleRightPanel);
  const setCommandPaletteOpen = useWorkbenchStore((s) => s.setCommandPaletteOpen);
  const setProjectSwitcherOpen = useWorkbenchStore(
    (s) => s.setProjectSwitcherOpen
  );
  const notifications = useWorkbenchStore((s) => s.notifications);
  const notificationCenterOpen = useWorkbenchStore(
    (s) => s.notificationCenterOpen
  );
  const setNotificationCenterOpen = useWorkbenchStore(
    (s) => s.setNotificationCenterOpen
  );

  const unreadNotifications = notifications.filter((n) => !n.read).length;

  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    const bridge = window.devforge;
    if (!bridge) return;
    void bridge.window.isMaximized().then(setIsMaximized);
    const unsub = bridge.window.onMaximizeChange(setIsMaximized);
    return unsub;
  }, []);

  return (
    <header className="h-9 shrink-0 flex items-center justify-between border-b border-border-subtle bg-panel px-2.5 app-drag">
      {/* Left: Brand & Workspace */}
      <div className="flex items-center gap-2.5 min-w-0 app-no-drag">
        <div className="flex items-center gap-2">
          <DevForgeLogo size={18} />
          <span className="text-xs font-semibold tracking-tight text-text-primary">
            DevX tool
          </span>
        </div>
        <span className="text-border-strong text-xs">/</span>
        <button
          type="button"
          onClick={() => setProjectSwitcherOpen(true)}
          title="Switch Project Workspace (Ctrl+Alt+P)"
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-hover text-xs text-text-secondary hover:text-text-primary font-mono truncate max-w-[190px] transition-colors"
        >
          <span className="truncate">{workspaceName}</span>
          <ChevronDown className="w-3 h-3 shrink-0 text-text-muted" />
        </button>
        <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-active text-accent-primary border border-accent-primary/20">
          Phase 6
        </span>
      </div>

      {/* Center: Command / Search Palette Trigger */}
      <div className="flex-1 flex justify-center px-4 max-w-md app-no-drag">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="w-full max-w-sm h-6 flex items-center justify-between gap-2 px-2.5 rounded border border-border-subtle bg-app/90 hover:border-border-strong text-text-secondary hover:text-text-primary transition-colors text-xs"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="w-3.5 h-3.5 text-text-muted shrink-0" />
            <span className="truncate">Search files or run command...</span>
          </span>
          <kbd className="text-[10px] font-mono text-text-muted px-1 rounded border border-border-subtle bg-panel">
            Ctrl+K
          </kbd>
        </button>
      </div>

      {/* Right: Layout Controls & Window Controls */}
      <div className="flex items-center gap-1 app-no-drag">
        {isAuthenticated && (
          <div className="flex items-center gap-1 pr-2 mr-1 border-r border-border-subtle">
            <button
              type="button"
              onClick={() => setShowWelcomePage(!showWelcomePage)}
              title="Toggle Welcome Page"
              className={`p-1.5 rounded transition-colors ${
                showWelcomePage
                  ? 'text-accent-primary bg-hover'
                  : 'text-text-secondary hover:text-text-primary hover:bg-hover'
              }`}
            >
              <Home className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setNotificationCenterOpen(!notificationCenterOpen)}
              title="Notifications (Ctrl+Alt+N)"
              className={`relative p-1.5 rounded transition-colors ${
                notificationCenterOpen
                  ? 'text-accent-primary bg-hover'
                  : 'text-text-secondary hover:text-text-primary hover:bg-hover'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[13px] h-[13px] px-0.5 rounded-full bg-accent-primary text-[#0D1117] text-[9px] font-bold flex items-center justify-center leading-none">
                  {unreadNotifications}
                </span>
              )}
            </button>
            <span className="hidden md:inline text-[11px] text-text-secondary mr-1">
              {userName}
            </span>
            <button
              type="button"
              onClick={signOut}
              title="Lock / Return to Login Page"
              className="p-1.5 rounded text-text-secondary hover:text-text-primary hover:bg-hover transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        <div className="flex items-center gap-0.5 pr-2 mr-1 border-r border-border-subtle">
          <button
            type="button"
            onClick={toggleSidebar}
            title="Toggle Left Sidebar"
            className={`p-1.5 rounded transition-colors ${
              sidebarOpen
                ? 'text-accent-primary bg-hover'
                : 'text-text-secondary hover:text-text-primary hover:bg-hover'
            }`}
          >
            <PanelLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleBottomPanel}
            title="Toggle Bottom Panel"
            className={`p-1.5 rounded transition-colors ${
              bottomPanelOpen
                ? 'text-accent-primary bg-hover'
                : 'text-text-secondary hover:text-text-primary hover:bg-hover'
            }`}
          >
            <PanelBottom className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleRightPanel}
            title="Toggle AI Assistant Panel"
            className={`p-1.5 rounded transition-colors ${
              rightPanelOpen
                ? 'text-accent-secondary bg-hover'
                : 'text-text-secondary hover:text-text-primary hover:bg-hover'
            }`}
          >
            <PanelRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Native Window Controls */}
        <button
          type="button"
          onClick={() => void window.devforge?.window.minimize()}
          title="Minimize"
          className="w-8 h-7 flex items-center justify-center rounded text-text-secondary hover:text-text-primary hover:bg-hover transition-colors"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => void window.devforge?.window.toggleMaximize()}
          title={isMaximized ? 'Restore' : 'Maximize'}
          className="w-8 h-7 flex items-center justify-center rounded text-text-secondary hover:text-text-primary hover:bg-hover transition-colors"
        >
          {isMaximized ? (
            <Copy className="w-3 h-3" />
          ) : (
            <Square className="w-3 h-3" />
          )}
        </button>
        <button
          type="button"
          onClick={() => void window.devforge?.window.close()}
          title="Close"
          className="w-8 h-7 flex items-center justify-center rounded text-text-secondary hover:text-white hover:bg-status-error transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
