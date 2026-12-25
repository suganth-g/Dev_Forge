import React, { useState } from 'react';
import {
  CalendarClock,
  Clock,
  Globe,
  Play,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { ScheduleFrequency, WorkflowSchedule } from '@/types/ide';

const TIMEZONES = [
  Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Kolkata',
  'Asia/Tokyo',
  'Australia/Sydney',
].filter((tz, idx, arr) => arr.indexOf(tz) === idx);

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const WorkflowSchedulerPanel: React.FC = () => {
  const workflows = useWorkbenchStore((s) => s.workflows);
  const workflowSchedules = useWorkbenchStore((s) => s.workflowSchedules);
  const upsertWorkflowSchedule = useWorkbenchStore(
    (s) => s.upsertWorkflowSchedule
  );
  const toggleWorkflowSchedule = useWorkbenchStore(
    (s) => s.toggleWorkflowSchedule
  );
  const deleteWorkflowSchedule = useWorkbenchStore(
    (s) => s.deleteWorkflowSchedule
  );
  const evaluateDueSchedules = useWorkbenchStore(
    (s) => s.evaluateDueSchedules
  );
  const selectRunForMonitor = useWorkbenchStore((s) => s.selectRunForMonitor);

  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [workflowId, setWorkflowId] = useState(workflows[0]?.id ?? '');
  const [frequency, setFrequency] = useState<ScheduleFrequency>('daily');
  const [intervalMinutes, setIntervalMinutes] = useState(30);
  const [timeOfDay, setTimeOfDay] = useState('09:00');
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [dayOfMonth, setDayOfMonth] = useState(1);
  const [timezone, setTimezone] = useState(TIMEZONES[0]);
  const [enabled, setEnabled] = useState(true);
  const [selectedScheduleId, setSelectedScheduleId] = useState<string | null>(
    null
  );

  const selectedSchedule =
    workflowSchedules.find((s) => s.id === selectedScheduleId) ??
    workflowSchedules[0] ??
    null;

  const loadForEdit = (sch: WorkflowSchedule) => {
    setEditingId(sch.id);
    setWorkflowId(sch.workflowId);
    setFrequency(sch.frequency);
    setIntervalMinutes(sch.intervalMinutes ?? 30);
    setTimeOfDay(sch.timeOfDay);
    setDayOfWeek(sch.dayOfWeek ?? 1);
    setDayOfMonth(sch.dayOfMonth ?? 1);
    setTimezone(sch.timezone);
    setEnabled(sch.enabled);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetWfId = workflowId || workflows[0]?.id;
    if (!targetWfId) return;
    await upsertWorkflowSchedule({
      id: editingId,
      workflowId: targetWfId,
      enabled,
      frequency,
      intervalMinutes,
      timeOfDay,
      dayOfWeek,
      dayOfMonth,
      timezone,
    });
    setEditingId(undefined);
  };

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border-subtle overflow-hidden">
      {/* Left: Create/Edit Form & Active Schedules */}
      <div className="lg:col-span-7 overflow-y-auto p-4 space-y-4">
        <form
          onSubmit={handleSave}
          className="p-4 rounded-lg border border-border-subtle bg-panel space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-text-primary flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4 text-accent-primary" />
              <span>
                {editingId ? 'Edit Schedule' : 'Create Workflow Schedule'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => void evaluateDueSchedules()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] border border-border-subtle bg-app hover:bg-hover text-text-primary"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Check Due Now</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-text-secondary mb-1">
                Target Workflow
              </label>
              <select
                value={workflowId || workflows[0]?.id || ''}
                onChange={(e) => setWorkflowId(e.target.value)}
                className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
              >
                {workflows.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.status})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-text-secondary mb-1">
                Recurrence Frequency
              </label>
              <select
                value={frequency}
                onChange={(e) =>
                  setFrequency(e.target.value as ScheduleFrequency)
                }
                className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
              >
                <option value="interval">Interval (Every N Minutes)</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {frequency === 'interval' ? (
              <div>
                <label className="block text-[11px] text-text-secondary mb-1">
                  Interval (Minutes)
                </label>
                <input
                  type="number"
                  min={1}
                  max={1440}
                  value={intervalMinutes}
                  onChange={(e) =>
                    setIntervalMinutes(Number(e.target.value) || 15)
                  }
                  className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
                />
              </div>
            ) : (
              <div>
                <label className="block text-[11px] text-text-secondary mb-1">
                  Time (HH:MM)
                </label>
                <input
                  type="time"
                  value={timeOfDay}
                  onChange={(e) => setTimeOfDay(e.target.value)}
                  className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
                />
              </div>
            )}

            {frequency === 'weekly' && (
              <div>
                <label className="block text-[11px] text-text-secondary mb-1">
                  Day of Week
                </label>
                <select
                  value={dayOfWeek}
                  onChange={(e) => setDayOfWeek(Number(e.target.value))}
                  className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app text-xs text-text-primary"
                >
                  {WEEKDAYS.map((d, idx) => (
                    <option key={d} value={idx}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {frequency === 'monthly' && (
              <div>
                <label className="block text-[11px] text-text-secondary mb-1">
                  Day of Month (1–28)
                </label>
                <input
                  type="number"
                  min={1}
                  max={28}
                  value={dayOfMonth}
                  onChange={(e) =>
                    setDayOfMonth(
                      Math.max(1, Math.min(28, Number(e.target.value) || 1))
                    )
                  }
                  className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] text-text-secondary mb-1">
                Timezone
              </label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full h-8 px-2.5 rounded border border-border-subtle bg-app font-mono text-xs text-text-primary"
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 text-xs text-text-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="accent-accent-primary"
              />
              <span>Schedule Enabled</span>
            </label>

            <div className="flex gap-2">
              {editingId && (
                <button
                  type="button"
                  onClick={() => setEditingId(undefined)}
                  className="px-3 h-8 rounded text-xs border border-border-subtle bg-app text-text-secondary"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded text-xs font-semibold bg-accent-primary text-[#0D1117]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{editingId ? 'Update Schedule' : 'Save Schedule'}</span>
              </button>
            </div>
          </div>
        </form>

        {/* Configured Schedules List */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
            Configured Schedules ({workflowSchedules.length})
          </p>

          {workflowSchedules.length === 0 ? (
            <div className="p-6 rounded-lg border border-border-subtle bg-panel text-center text-xs text-text-muted">
              No recurring schedules configured yet.
            </div>
          ) : (
            workflowSchedules.map((sch) => (
              <div
                key={sch.id}
                onClick={() => setSelectedScheduleId(sch.id)}
                className={`p-3.5 rounded-lg border cursor-pointer transition-colors space-y-2 ${
                  selectedSchedule?.id === sch.id
                    ? 'border-accent-primary bg-active'
                    : 'border-border-subtle bg-panel hover:border-border-strong'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-text-primary truncate">
                      {sch.workflowName}
                    </p>
                    <p className="text-[11px] font-mono text-text-secondary mt-0.5 flex items-center gap-1.5">
                      <Globe className="w-3 h-3 text-accent-primary shrink-0" />
                      <span>
                        {sch.frequency === 'interval'
                          ? `Every ${sch.intervalMinutes} min`
                          : `${sch.frequency} @ ${sch.timeOfDay}`}
                        {' · '}
                        {sch.timezone}
                      </span>
                    </p>
                  </div>

                  <div
                    className="flex items-center gap-2 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <label className="flex items-center gap-1 text-[11px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sch.enabled}
                        onChange={(e) =>
                          void toggleWorkflowSchedule(sch.id, e.target.checked)
                        }
                        className="accent-accent-primary"
                      />
                      <span>{sch.enabled ? 'On' : 'Off'}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => loadForEdit(sch)}
                      className="px-2 py-0.5 rounded text-[11px] border border-border-subtle bg-app text-text-secondary hover:text-text-primary"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteWorkflowSchedule(sch.id)}
                      className="p-1 text-text-muted hover:text-status-error"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-text-muted pt-1 border-t border-border-subtle/70">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-accent-primary" />
                    Next:{' '}
                    {sch.nextRunAt
                      ? new Date(sch.nextRunAt).toLocaleString(undefined, {
                          timeZone: sch.timezone,
                        })
                      : 'Paused'}
                  </span>
                  <span>
                    Last:{' '}
                    {sch.lastRunAt
                      ? new Date(sch.lastRunAt).toLocaleString()
                      : 'Never'}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Right: Schedule History */}
      <div className="lg:col-span-5 overflow-y-auto p-4 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
          Schedule Execution History
        </h3>
        {selectedSchedule ? (
          selectedSchedule.history.length === 0 ? (
            <p className="text-xs text-text-muted p-4 rounded border border-border-subtle bg-panel">
              No scheduled runs triggered yet for &ldquo;
              {selectedSchedule.workflowName}&rdquo;.
            </p>
          ) : (
            <div className="space-y-2">
              {selectedSchedule.history.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => selectRunForMonitor(h.runId)}
                  className="w-full text-left p-2.5 rounded border border-border-subtle bg-panel hover:border-accent-primary/50 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-accent-primary flex items-center gap-1">
                      <Play className="w-3 h-3" />
                      {h.runId}
                    </span>
                    <span className="text-[10px] font-mono text-text-muted">
                      {new Date(h.triggeredAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-[10px] font-mono text-text-muted">
                    Slot: {new Date(h.scheduledFor).toLocaleString()} · Status:{' '}
                    {h.status}
                  </p>
                </button>
              ))}
            </div>
          )
        ) : (
          <p className="text-xs text-text-muted">
            Select a schedule to view execution history.
          </p>
        )}
      </div>
    </div>
  );
};
