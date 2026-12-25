import React, { useEffect } from 'react';
import {
  Activity,
  CalendarClock,
  Layers,
  LayoutDashboard,
  RefreshCw,
  Workflow,
} from 'lucide-react';
import {
  AutomationSection,
  useWorkbenchStore,
} from '@/stores/useWorkbenchStore';
import { WorkflowDashboardPanel } from '@/components/automation/WorkflowDashboardPanel';
import { WorkflowBuilderPanel } from '@/components/automation/WorkflowBuilderPanel';
import { ExecutionMonitorPanel } from '@/components/automation/ExecutionMonitorPanel';
import { WorkflowTemplatesPanel } from '@/components/automation/WorkflowTemplatesPanel';
import { WorkflowSchedulerPanel } from '@/components/automation/WorkflowSchedulerPanel';

const NAV_TABS: Array<{
  id: AutomationSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'builder', label: 'Visual Builder', icon: Workflow },
  { id: 'monitor', label: 'Execution Monitor', icon: Activity },
  { id: 'templates', label: 'Templates', icon: Layers },
  { id: 'schedules', label: 'Schedules', icon: CalendarClock },
];

export const AutomationView: React.FC = () => {
  const automationSection = useWorkbenchStore((s) => s.automationSection);
  const setAutomationSection = useWorkbenchStore((s) => s.setAutomationSection);
  const workflowRuns = useWorkbenchStore((s) => s.workflowRuns);
  const refreshAutomationState = useWorkbenchStore(
    (s) => s.refreshAutomationState
  );

  useEffect(() => {
    void refreshAutomationState();
  }, [refreshAutomationState]);

  const activeRunsCount = workflowRuns.filter(
    (r) => r.status === 'running' || r.status === 'queued'
  ).length;

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-app">
      {/* Header */}
      <div className="h-9 shrink-0 flex items-center justify-between px-4 border-b border-border-subtle bg-panel gap-4">
        <div className="flex items-center gap-4 min-w-0 overflow-x-auto">
          <div className="flex items-center gap-2 shrink-0">
            <Workflow className="w-4 h-4 text-accent-primary" />
            <span className="text-xs font-semibold text-text-primary">
              Automation &amp; Workflow Engine
            </span>
          </div>

          <nav className="flex items-center gap-1">
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = automationSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAutomationSection(tab.id)}
                  className={`h-9 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium border-b-2 shrink-0 transition-colors ${
                    active
                      ? 'border-accent-primary text-text-primary'
                      : 'border-transparent text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {tab.id === 'monitor' && activeRunsCount > 0 && (
                    <span className="px-1.5 rounded-full text-[10px] font-semibold bg-accent-primary text-[#0D1117]">
                      {activeRunsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={() => void refreshAutomationState()}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs border border-border-subtle bg-app hover:bg-hover text-text-secondary hover:text-text-primary shrink-0"
        >
          <RefreshCw className="w-3 h-3" />
          <span>Refresh</span>
        </button>
      </div>

      {automationSection === 'dashboard' && <WorkflowDashboardPanel />}
      {automationSection === 'builder' && <WorkflowBuilderPanel />}
      {automationSection === 'monitor' && <ExecutionMonitorPanel />}
      {automationSection === 'templates' && <WorkflowTemplatesPanel />}
      {automationSection === 'schedules' && <WorkflowSchedulerPanel />}
    </div>
  );
};
