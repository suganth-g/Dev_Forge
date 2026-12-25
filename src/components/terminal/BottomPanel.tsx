import React, { useEffect, useMemo, useRef } from 'react';
import {
  AlertTriangle,
  Bug,
  Columns2,
  Folder,
  Info,
  Maximize2,
  Minimize2,
  Plus,
  ShieldAlert,
  TerminalSquare,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { computeExtensionProblems } from '@/services/extensionRuntime';
import { TerminalInstance } from '@/components/terminal/TerminalInstance';
import { BottomTab, TerminalProfile } from '@/types/ide';

const TABS: Array<{ id: BottomTab; label: string }> = [
  { id: 'terminal', label: 'Terminal' },
  { id: 'problems', label: 'Problems' },
  { id: 'output', label: 'Output' },
  { id: 'debug', label: 'Debug Console' },
];

export const BottomPanel: React.FC = () => {
  const bottomPanelOpen = useWorkbenchStore((s) => s.bottomPanelOpen);
  const bottomPanelHeight = useWorkbenchStore((s) => s.bottomPanelHeight);
  const activeBottomTab = useWorkbenchStore((s) => s.activeBottomTab);
  const isTerminalMaximized = useWorkbenchStore((s) => s.isTerminalMaximized);
  const terminalSessions = useWorkbenchStore((s) => s.terminalSessions);
  const activeTerminalId = useWorkbenchStore((s) => s.activeTerminalId);
  const splitTerminalId = useWorkbenchStore((s) => s.splitTerminalId);
  const isTerminalSplit = useWorkbenchStore((s) => s.isTerminalSplit);
  const defaultTerminalProfile = useWorkbenchStore(
    (s) => s.defaultTerminalProfile
  );
  const terminalInitInFlight = useWorkbenchStore(
    (s) => s.terminalInitInFlight
  );
  const openTabs = useWorkbenchStore((s) => s.openTabs);
  const fileContents = useWorkbenchStore((s) => s.fileContents);
  const isRealWorkspace = useWorkbenchStore((s) => s.isRealWorkspace);
  const extensionManifests = useWorkbenchStore((s) => s.extensionManifests);
  const outputLogs = useWorkbenchStore((s) => s.outputLogs);

  const setActiveBottomTab = useWorkbenchStore((s) => s.setActiveBottomTab);
  const setBottomPanelHeight = useWorkbenchStore((s) => s.setBottomPanelHeight);
  const toggleBottomPanel = useWorkbenchStore((s) => s.toggleBottomPanel);
  const createTerminalSession = useWorkbenchStore(
    (s) => s.createTerminalSession
  );
  const killTerminalSession = useWorkbenchStore((s) => s.killTerminalSession);
  const setActiveTerminal = useWorkbenchStore((s) => s.setActiveTerminal);
  const toggleTerminalSplit = useWorkbenchStore((s) => s.toggleTerminalSplit);
  const toggleTerminalMaximized = useWorkbenchStore(
    (s) => s.toggleTerminalMaximized
  );
  const setDefaultTerminalProfile = useWorkbenchStore(
    (s) => s.setDefaultTerminalProfile
  );
  const clearActiveTerminal = useWorkbenchStore((s) => s.clearActiveTerminal);
  const openFileAtLocation = useWorkbenchStore((s) => s.openFileAtLocation);

  const problems = useMemo(
    () =>
      computeExtensionProblems(
        extensionManifests,
        openTabs,
        fileContents,
        isRealWorkspace
      ),
    [extensionManifests, openTabs, fileContents, isRealWorkspace]
  );

  // Guard initial auto-spawn against React.StrictMode double effect invocation
  const autoSpawnedRef = useRef(false);
  useEffect(() => {
    if (
      bottomPanelOpen &&
      activeBottomTab === 'terminal' &&
      terminalSessions.length === 0 &&
      !terminalInitInFlight &&
      !autoSpawnedRef.current &&
      window.devforge?.terminal
    ) {
      autoSpawnedRef.current = true;
      void createTerminalSession(defaultTerminalProfile);
    }
  }, [
    bottomPanelOpen,
    activeBottomTab,
    terminalSessions.length,
    terminalInitInFlight,
    defaultTerminalProfile,
    createTerminalSession,
  ]);

  if (!bottomPanelOpen) return null;

  const activeSession = terminalSessions.find(
    (s) => s.id === activeTerminalId
  );

  const startResize = (e: React.MouseEvent) => {
    if (isTerminalMaximized) return;
    e.preventDefault();
    const startY = e.clientY;
    const startHeight = bottomPanelHeight;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const delta = startY - moveEvent.clientY;
      setBottomPanelHeight(startHeight + delta);
    };

    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  return (
    <section
      aria-label="Bottom Panel"
      style={
        isTerminalMaximized
          ? { flex: '1 1 0%', minHeight: 0 }
          : { height: `${bottomPanelHeight}px` }
      }
      className="shrink-0 flex flex-col border-t border-border-subtle bg-app relative"
    >
      {/* Drag Handle */}
      {!isTerminalMaximized && (
        <div
          onMouseDown={startResize}
          className="h-1 w-full cursor-ns-resize hover:bg-accent-primary/60 transition-colors"
          title="Drag to resize panel"
        />
      )}

      {/* Panel Tabs Header */}
      <div className="h-8 shrink-0 flex items-center justify-between px-3 border-b border-border-subtle bg-panel gap-2">
        <div className="flex items-center gap-4 shrink-0">
          {TABS.map((tab) => {
            const active = activeBottomTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveBottomTab(tab.id)}
                className={`h-8 text-[11px] font-medium uppercase tracking-wider border-b-2 transition-colors flex items-center gap-1.5 ${
                  active
                    ? 'border-accent-primary text-text-primary'
                    : 'border-transparent text-text-secondary hover:text-text-primary'
                }`}
              >
                <span>{tab.label}</span>
                {tab.id === 'terminal' && terminalSessions.length > 0 && (
                  <span className="px-1.5 rounded-full text-[10px] bg-elevated text-text-secondary">
                    {terminalSessions.length}
                  </span>
                )}
                {tab.id === 'problems' && (
                  <span className="px-1.5 rounded-full text-[10px] bg-elevated text-text-secondary">
                    {problems.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Terminal Controls */}
        <div className="flex items-center gap-1.5 min-w-0">
          {activeBottomTab === 'terminal' && (
            <>
              {activeSession && (
                <span
                  title={activeSession.cwd}
                  className="hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-app border border-border-subtle text-[10px] font-mono text-text-secondary max-w-[220px] truncate"
                >
                  <Folder className="w-3 h-3 text-accent-primary shrink-0" />
                  <span className="truncate">{activeSession.cwd}</span>
                </span>
              )}

              <span
                title="Local developer shell with full access to your user account"
                className="hidden md:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-status-warning/10 text-status-warning border border-status-warning/25 text-[10px] font-medium shrink-0"
              >
                <ShieldAlert className="w-3 h-3" />
                <span>Local Shell</span>
              </span>

              <select
                value={defaultTerminalProfile}
                onChange={(e) =>
                  setDefaultTerminalProfile(e.target.value as TerminalProfile)
                }
                title="Default Shell Profile"
                className="h-6 px-1.5 rounded border border-border-subtle bg-app text-[11px] text-text-primary focus:outline-none focus:border-accent-primary"
              >
                <option value="powershell">PowerShell</option>
                <option value="cmd">Command Prompt</option>
              </select>

              <button
                type="button"
                onClick={() => void createTerminalSession()}
                title="New Terminal (Ctrl+Shift+`)"
                className="p-1 rounded text-text-secondary hover:text-text-primary hover:bg-hover"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => void toggleTerminalSplit()}
                title="Split Terminal (Ctrl+Shift+5)"
                className={`p-1 rounded transition-colors ${
                  isTerminalSplit
                    ? 'bg-active text-accent-primary'
                    : 'text-text-secondary hover:text-text-primary hover:bg-hover'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={clearActiveTerminal}
                title="Clear Terminal (Ctrl+L)"
                className="p-1 rounded text-text-secondary hover:text-text-primary hover:bg-hover"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>

              {activeSession && (
                <button
                  type="button"
                  onClick={() => void killTerminalSession(activeSession.id)}
                  title="Kill Active Terminal"
                  className="p-1 rounded text-text-secondary hover:text-status-error hover:bg-hover"
                >
                  <TerminalSquare className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={toggleTerminalMaximized}
                title={
                  isTerminalMaximized
                    ? 'Minimize Terminal Panel'
                    : 'Maximize Terminal Panel'
                }
                className="p-1 rounded text-text-secondary hover:text-text-primary hover:bg-hover"
              >
                {isTerminalMaximized ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={toggleBottomPanel}
            title="Hide Panel (Ctrl+`)"
            className="p-1 rounded text-text-secondary hover:text-text-primary hover:bg-hover"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Tab Content */}
      <div className="flex-1 min-h-0 flex overflow-hidden bg-app">
        {activeBottomTab === 'terminal' && (
          <div className="flex-1 min-w-0 min-h-0 flex">
            {/* Terminal Viewports */}
            <div className="flex-1 min-w-0 min-h-0 flex">
              {terminalSessions.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-xs text-text-secondary gap-2">
                  <p>No active terminal sessions.</p>
                  <button
                    type="button"
                    onClick={() => void createTerminalSession()}
                    className="px-3 py-1.5 rounded bg-accent-primary text-[#0D1117] font-medium hover:opacity-90"
                  >
                    Start {defaultTerminalProfile === 'cmd' ? 'Command Prompt' : 'PowerShell'}
                  </button>
                </div>
              ) : isTerminalSplit && splitTerminalId ? (
                <>
                  <div className="flex-1 min-w-0 h-full">
                    {terminalSessions.map((session) => (
                      <TerminalInstance
                        key={`primary-${session.id}`}
                        session={session}
                        isVisible={session.id === activeTerminalId}
                        isActive={session.id === activeTerminalId}
                      />
                    ))}
                  </div>
                  <div className="flex-1 min-w-0 h-full border-l border-border-subtle">
                    {terminalSessions
                      .filter((s) => s.id === splitTerminalId)
                      .map((session) => (
                        <TerminalInstance
                          key={`split-${session.id}`}
                          session={session}
                          isVisible
                          isActive={false}
                        />
                      ))}
                  </div>
                </>
              ) : (
                <div className="flex-1 min-w-0 h-full">
                  {terminalSessions.map((session) => (
                    <TerminalInstance
                      key={session.id}
                      session={session}
                      isVisible={session.id === activeTerminalId}
                      isActive={session.id === activeTerminalId}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Right Terminal Session List (Terminal 1, Terminal 2, Terminal 3...) */}
            {terminalSessions.length > 0 && (
              <aside className="w-44 shrink-0 border-l border-border-subtle bg-panel/60 flex flex-col overflow-y-auto py-1">
                {terminalSessions.map((session) => {
                  const isActive = session.id === activeTerminalId;
                  return (
                    <div
                      key={session.id}
                      onClick={() => setActiveTerminal(session.id)}
                      className={`group flex items-center justify-between px-2.5 py-1.5 text-xs cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-active text-text-primary'
                          : 'text-text-secondary hover:bg-hover hover:text-text-primary'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <TerminalSquare className="w-3.5 h-3.5 text-accent-primary shrink-0" />
                        <div className="min-w-0">
                          <p className="truncate font-medium leading-tight">
                            {session.title}
                          </p>
                          <p className="text-[10px] text-text-muted truncate">
                            {session.shellName}
                            {session.exited ? ' (exited)' : ''}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void killTerminalSession(session.id);
                        }}
                        title="Kill Terminal"
                        className="opacity-60 group-hover:opacity-100 p-0.5 rounded hover:bg-elevated hover:text-status-error"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </aside>
            )}
          </div>
        )}

        {activeBottomTab === 'problems' && (
          <div className="flex-1 h-full overflow-y-auto p-2 space-y-1">
            {problems.length === 0 ? (
              <p className="p-4 text-center text-xs text-text-muted">
                No problems detected in open files.
              </p>
            ) : (
              problems.map((prob) => (
                <button
                  key={prob.id}
                  type="button"
                  onClick={() =>
                    void openFileAtLocation(prob.file, prob.line, prob.column)
                  }
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-hover text-left text-xs transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {prob.severity === 'warning' || prob.severity === 'error' ? (
                      <AlertTriangle
                        className={`w-3.5 h-3.5 shrink-0 ${
                          prob.severity === 'error'
                            ? 'text-status-error'
                            : 'text-status-warning'
                        }`}
                      />
                    ) : (
                      <Info className="w-3.5 h-3.5 text-accent-primary shrink-0" />
                    )}
                    <span className="text-text-primary truncate">
                      {prob.message}
                    </span>
                    <span className="text-[11px] text-text-muted font-mono">
                      [{prob.source || prob.code}]
                    </span>
                  </div>
                  <span className="text-[11px] text-text-secondary font-mono shrink-0 ml-4">
                    {prob.file}:{prob.line}:{prob.column}
                  </span>
                </button>
              ))
            )}
          </div>
        )}

        {activeBottomTab === 'output' && (
          <div className="flex-1 h-full overflow-y-auto p-3 font-mono text-xs text-text-secondary space-y-1">
            {outputLogs.map((entry) => (
              <p
                key={entry.id}
                className={
                  entry.level === 'success'
                    ? 'text-status-success'
                    : entry.level === 'warning'
                      ? 'text-status-warning'
                      : entry.level === 'error'
                        ? 'text-status-error'
                        : 'text-text-secondary'
                }
              >
                [{entry.timestamp}] [{entry.source}] {entry.message}
              </p>
            ))}
          </div>
        )}

        {activeBottomTab === 'debug' && (
          <div className="flex-1 h-full flex flex-col items-center justify-center text-center p-4 text-text-secondary">
            <Bug className="w-5 h-5 text-text-muted mb-1.5" />
            <p className="text-xs font-medium text-text-primary">
              Debug Console — Coming Soon
            </p>
            <p className="text-[11px] text-text-muted mt-0.5">
              Attach debugger and inspect runtime variables in a future phase.
            </p>
          </div>
        )}
      </div>
    </section>
  );
};
