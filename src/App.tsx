import React, { useEffect } from 'react';
import { TitleBar } from '@/components/layout/TitleBar';
import { ActivityBar } from '@/components/layout/ActivityBar';
import { LeftSidebar } from '@/components/layout/LeftSidebar';
import { StatusBar } from '@/components/layout/StatusBar';
import { AiAssistantPanel } from '@/components/layout/AiAssistantPanel';
import { EditorWorkspace } from '@/components/editor/EditorWorkspace';
import { BottomPanel } from '@/components/terminal/BottomPanel';
import { ApiStudioView } from '@/components/api/ApiStudioView';
import { SettingsView } from '@/components/settings/SettingsView';
import { GitDiffView } from '@/components/git/GitDiffView';
import { GitGraphView } from '@/components/git/GitGraphView';
import { LoginPage } from '@/components/auth/LoginPage';
import { PreLoginWelcomePage } from '@/components/auth/PreLoginWelcomePage';
import { CommandPalette } from '@/components/common/CommandPalette';
import { ConfirmDialogs } from '@/components/common/ConfirmDialogs';
import { ToastContainer } from '@/components/common/ToastContainer';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';

export const App: React.FC = () => {
  const hasSeenIntro = useWorkbenchStore((s) => s.hasSeenIntro);
  const isAuthenticated = useWorkbenchStore((s) => s.isAuthenticated);
  const activeModule = useWorkbenchStore((s) => s.activeModule);
  const activeDiff = useWorkbenchStore((s) => s.activeDiff);
  const gitGraphOpen = useWorkbenchStore((s) => s.gitGraphOpen);
  const isTerminalMaximized = useWorkbenchStore((s) => s.isTerminalMaximized);
  const bottomPanelOpen = useWorkbenchStore((s) => s.bottomPanelOpen);
  const toggleSidebar = useWorkbenchStore((s) => s.toggleSidebar);
  const toggleBottomPanel = useWorkbenchStore((s) => s.toggleBottomPanel);
  const setActiveBottomTab = useWorkbenchStore((s) => s.setActiveBottomTab);
  const createTerminalSession = useWorkbenchStore(
    (s) => s.createTerminalSession
  );
  const toggleTerminalSplit = useWorkbenchStore((s) => s.toggleTerminalSplit);
  const clearActiveTerminal = useWorkbenchStore((s) => s.clearActiveTerminal);
  const setActiveModule = useWorkbenchStore((s) => s.setActiveModule);
  const setSidebarOpen = useWorkbenchStore((s) => s.setSidebarOpen);
  const commitStagedChanges = useWorkbenchStore((s) => s.commitStagedChanges);
  const setCommandPaletteOpen = useWorkbenchStore(
    (s) => s.setCommandPaletteOpen
  );
  const saveActiveFile = useWorkbenchStore((s) => s.saveActiveFile);
  const saveFileAs = useWorkbenchStore((s) => s.saveFileAs);
  const requestCloseTab = useWorkbenchStore((s) => s.requestCloseTab);
  const triggerNewFileInExplorer = useWorkbenchStore(
    (s) => s.triggerNewFileInExplorer
  );
  const restoreLastWorkspace = useWorkbenchStore((s) => s.restoreLastWorkspace);

  useEffect(() => {
    void restoreLastWorkspace();
  }, [restoreLastWorkspace]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;

      const key = e.key.toLowerCase();

      if (key === 's' && e.shiftKey) {
        e.preventDefault();
        const tabId = useWorkbenchStore.getState().activeTabId;
        if (tabId) void saveFileAs(tabId);
      } else if (key === 's') {
        e.preventDefault();
        void saveActiveFile();
      } else if (key === 'w') {
        e.preventDefault();
        const tabId = useWorkbenchStore.getState().activeTabId;
        if (tabId) requestCloseTab(tabId);
      } else if (key === 'p' && !e.shiftKey) {
        e.preventDefault();
        setCommandPaletteOpen(true, true);
      } else if (key === 'p' && e.shiftKey) {
        e.preventDefault();
        setCommandPaletteOpen(true, false);
      } else if (key === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(true, false);
      } else if (key === 'n' && e.shiftKey) {
        e.preventDefault();
        triggerNewFileInExplorer();
      } else if (key === 'b') {
        e.preventDefault();
        toggleSidebar();
      } else if (key === 'j') {
        e.preventDefault();
        toggleBottomPanel();
      } else if (e.code === 'Backquote' && e.shiftKey) {
        e.preventDefault();
        void createTerminalSession();
      } else if (e.code === 'Backquote' && !e.shiftKey) {
        e.preventDefault();
        const state = useWorkbenchStore.getState();
        if (state.bottomPanelOpen && state.activeBottomTab === 'terminal') {
          toggleBottomPanel();
        } else {
          setActiveBottomTab('terminal');
        }
      } else if (e.code === 'Digit5' && e.shiftKey) {
        e.preventDefault();
        void toggleTerminalSplit();
      } else if (key === 'l' && !e.shiftKey) {
        const state = useWorkbenchStore.getState();
        if (state.bottomPanelOpen && state.activeBottomTab === 'terminal') {
          e.preventDefault();
          clearActiveTerminal();
        }
      } else if (key === 'g' && e.shiftKey) {
        e.preventDefault();
        setActiveModule('git');
        setSidebarOpen(true);
      } else if (e.key === 'Enter' && !e.shiftKey) {
        const state = useWorkbenchStore.getState();
        if (state.activeModule === 'git' && state.isGitRepo) {
          e.preventDefault();
          void commitStagedChanges();
        }
      } else if (e.key === ',') {
        e.preventDefault();
        setActiveModule('settings');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    toggleSidebar,
    toggleBottomPanel,
    setActiveModule,
    setCommandPaletteOpen,
    saveActiveFile,
    saveFileAs,
    requestCloseTab,
    triggerNewFileInExplorer,
    setActiveBottomTab,
    createTerminalSession,
    toggleTerminalSplit,
    clearActiveTerminal,
    setSidebarOpen,
    commitStagedChanges,
  ]);

  const showFullView = activeModule === 'api' || activeModule === 'settings';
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

  return (
    <div className="h-screen w-screen flex flex-col bg-app text-text-primary overflow-hidden">
      <TitleBar />

      <div className="flex-1 min-h-0 flex overflow-hidden">
        <ActivityBar />
        <LeftSidebar />

        {/* Center Workbench */}
        <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          {showFullView ? (
            activeModule === 'api' ? (
              <ApiStudioView />
            ) : (
              <SettingsView />
            )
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
      <ConfirmDialogs />
      <ToastContainer />
    </div>
  );
};

export default App;
