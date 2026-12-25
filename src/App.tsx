import React, { useEffect, useRef } from 'react';
import { TitleBar } from '@/components/layout/TitleBar';
import { ActivityBar } from '@/components/layout/ActivityBar';
import { LeftSidebar } from '@/components/layout/LeftSidebar';
import { StatusBar } from '@/components/layout/StatusBar';
import { AiAssistantPanel } from '@/components/layout/AiAssistantPanel';
import { EditorWorkspace } from '@/components/editor/EditorWorkspace';
import { BottomPanel } from '@/components/terminal/BottomPanel';
import { ApiStudioView } from '@/components/api/ApiStudioView';
import { SettingsView } from '@/components/settings/SettingsView';
import { IntegrationCenterView } from '@/components/integrations/IntegrationCenterView';
import { ExtensionMarketplaceView } from '@/components/extensions/ExtensionMarketplaceView';
import { WorkspacesView } from '@/components/workspaces/WorkspacesView';
import { ActivityTimelineView } from '@/components/workspaces/ActivityTimelineView';
import { AutomationView } from '@/components/automation/AutomationView';
import { GitDiffView } from '@/components/git/GitDiffView';
import { GitGraphView } from '@/components/git/GitGraphView';
import { LoginPage } from '@/components/auth/LoginPage';
import { PreLoginWelcomePage } from '@/components/auth/PreLoginWelcomePage';
import { CommandPalette } from '@/components/common/CommandPalette';
import { QuickProjectSwitcherModal } from '@/components/common/QuickProjectSwitcherModal';
import { NotificationCenterDrawer } from '@/components/common/NotificationCenterDrawer';
import { ConfirmDialogs } from '@/components/common/ConfirmDialogs';
import { ToastContainer } from '@/components/common/ToastContainer';
import { matchesShortcut } from '@/services/shortcutsConfig';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { NavModule } from '@/types/ide';

const FULL_VIEW_MODULES: NavModule[] = [
  'api',
  'settings',
  'integrations',
  'marketplace',
  'workspaces',
  'timeline',
  'automation',
];

export const App: React.FC = () => {
  const hasSeenIntro = useWorkbenchStore((s) => s.hasSeenIntro);
  const isAuthenticated = useWorkbenchStore((s) => s.isAuthenticated);
  const activeModule = useWorkbenchStore((s) => s.activeModule);
  const activeDiff = useWorkbenchStore((s) => s.activeDiff);
  const gitGraphOpen = useWorkbenchStore((s) => s.gitGraphOpen);
  const isTerminalMaximized = useWorkbenchStore((s) => s.isTerminalMaximized);
  const bottomPanelOpen = useWorkbenchStore((s) => s.bottomPanelOpen);
  const restoreLastWorkspace = useWorkbenchStore((s) => s.restoreLastWorkspace);
  const initializePhase5 = useWorkbenchStore((s) => s.initializePhase5);

  const bootInitializedRef = useRef(false);

  useEffect(() => {
    if (bootInitializedRef.current) return;
    bootInitializedRef.current = true;
    void restoreLastWorkspace().then(() => initializePhase5());
  }, [restoreLastWorkspace, initializePhase5]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      if (
        target instanceof Element &&
        target.closest('[data-shortcut-recorder="true"]')
      ) {
        return;
      }

      const state = useWorkbenchStore.getState();
      const binding = (id: string, fallback: string) =>
        state.keyboardShortcuts.find((b) => b.id === id)?.keys ?? fallback;

      if (matchesShortcut(e, binding('save-file-as', 'Ctrl+Shift+S'))) {
        e.preventDefault();
        if (state.activeTabId) void state.saveFileAs(state.activeTabId);
      } else if (matchesShortcut(e, binding('save-file', 'Ctrl+S'))) {
        e.preventDefault();
        void state.saveActiveFile();
      } else if (matchesShortcut(e, binding('close-tab', 'Ctrl+W'))) {
        e.preventDefault();
        if (state.activeTabId) state.requestCloseTab(state.activeTabId);
      } else if (matchesShortcut(e, binding('format-document', 'Alt+Shift+F'))) {
        e.preventDefault();
        state.formatActiveDocument();
      } else if (matchesShortcut(e, binding('project-switcher', 'Ctrl+Alt+P'))) {
        e.preventDefault();
        state.setProjectSwitcherOpen(!state.projectSwitcherOpen);
      } else if (matchesShortcut(e, binding('quick-open', 'Ctrl+P'))) {
        e.preventDefault();
        state.setCommandPaletteOpen(true, true);
      } else if (
        matchesShortcut(e, binding('command-palette', 'Ctrl+K')) ||
        matchesShortcut(e, 'Ctrl+Shift+P')
      ) {
        e.preventDefault();
        state.setCommandPaletteOpen(true, false);
      } else if (matchesShortcut(e, binding('new-file', 'Ctrl+Shift+N'))) {
        e.preventDefault();
        state.triggerNewFileInExplorer();
      } else if (matchesShortcut(e, binding('open-search', 'Ctrl+Shift+F'))) {
        e.preventDefault();
        state.triggerAdvancedSearch();
      } else if (matchesShortcut(e, binding('open-integrations', 'Ctrl+Shift+I'))) {
        e.preventDefault();
        state.setActiveModule('integrations');
      } else if (matchesShortcut(e, binding('open-marketplace', 'Ctrl+Shift+M'))) {
        e.preventDefault();
        state.setActiveModule('marketplace');
      } else if (matchesShortcut(e, binding('open-api-studio', 'Ctrl+Shift+A'))) {
        e.preventDefault();
        state.setActiveModule('api');
      } else if (matchesShortcut(e, binding('open-automation', 'Ctrl+Alt+A'))) {
        e.preventDefault();
        state.setActiveModule('automation');
      } else if (matchesShortcut(e, binding('open-timeline', 'Ctrl+Alt+T'))) {
        e.preventDefault();
        state.setActiveModule('timeline');
      } else if (
        matchesShortcut(e, binding('toggle-notifications', 'Ctrl+Alt+N'))
      ) {
        e.preventDefault();
        state.setNotificationCenterOpen(!state.notificationCenterOpen);
      } else if (matchesShortcut(e, binding('toggle-sidebar', 'Ctrl+B'))) {
        e.preventDefault();
        state.toggleSidebar();
      } else if (matchesShortcut(e, binding('toggle-bottom', 'Ctrl+J'))) {
        e.preventDefault();
        state.toggleBottomPanel();
      } else if (matchesShortcut(e, binding('new-terminal', 'Ctrl+Shift+`'))) {
        e.preventDefault();
        void state.createTerminalSession();
      } else if (matchesShortcut(e, binding('toggle-terminal', 'Ctrl+`'))) {
        e.preventDefault();
        if (state.bottomPanelOpen && state.activeBottomTab === 'terminal') {
          state.toggleBottomPanel();
        } else {
          state.setActiveBottomTab('terminal');
        }
      } else if (matchesShortcut(e, binding('split-terminal', 'Ctrl+Shift+5'))) {
        e.preventDefault();
        void state.toggleTerminalSplit();
      } else if (matchesShortcut(e, binding('clear-terminal', 'Ctrl+L'))) {
        if (state.bottomPanelOpen && state.activeBottomTab === 'terminal') {
          e.preventDefault();
          state.clearActiveTerminal();
        }
      } else if (matchesShortcut(e, binding('open-git', 'Ctrl+Shift+G'))) {
        e.preventDefault();
        state.setActiveModule('git');
        state.setSidebarOpen(true);
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !e.shiftKey) {
        if (state.activeModule === 'git' && state.isGitRepo) {
          e.preventDefault();
          void state.commitStagedChanges();
        }
      } else if (matchesShortcut(e, binding('open-settings', 'Ctrl+,'))) {
        e.preventDefault();
        state.setActiveModule('settings');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const showFullView = FULL_VIEW_MODULES.includes(activeModule);
  const hideEditorForMaxTerminal = isTerminalMaximized && bottomPanelOpen;

  if (!hasSeenIntro) {
    return (
      <>
        <PreLoginWelcomePage />
        <ToastContainer />
      </>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        <LoginPage />
        <ToastContainer />
      </>
    );
  }

  const renderFullView = () => {
    switch (activeModule) {
      case 'api':
        return <ApiStudioView />;
      case 'integrations':
        return <IntegrationCenterView />;
      case 'marketplace':
        return <ExtensionMarketplaceView />;
      case 'workspaces':
        return <WorkspacesView />;
      case 'timeline':
        return <ActivityTimelineView />;
      case 'automation':
        return <AutomationView />;
      case 'settings':
        return <SettingsView />;
      default:
        return null;
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-app text-text-primary overflow-hidden">
      <TitleBar />

      <div className="flex-1 min-h-0 flex overflow-hidden">
        <ActivityBar />
        <LeftSidebar />

        {/* Center Workbench */}
        <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          {showFullView ? (
            renderFullView()
          ) : (
            <>
              {!hideEditorForMaxTerminal &&
                (activeDiff ? (
                  <GitDiffView />
                ) : gitGraphOpen ? (
                  <GitGraphView />
                ) : (
                  <EditorWorkspace />
                ))}
              <BottomPanel />
            </>
          )}
        </main>

        <AiAssistantPanel />
      </div>

      <StatusBar />
      <CommandPalette />
      <QuickProjectSwitcherModal />
      <NotificationCenterDrawer />
      <ConfirmDialogs />
      <ToastContainer />
    </div>
  );
};

export default App;
