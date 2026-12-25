import {
  ScheduleFrequency,
  WorkflowNotificationEvent,
  WorkflowSchedule,
} from './phase6Types';
import { readJsonFile, writeJsonFile } from './storageService';
import { enqueueWorkflowRun, listWorkflows } from './workflowEngine';

const SCHEDULES_FILE = 'workflow-schedules.json';

interface StoredScheduleState {
  schedules: WorkflowSchedule[];
}

let schedulerTimer: NodeJS.Timeout | null = null;
let schedulerCallbacks: {
  onScheduleUpdated: (schedule: WorkflowSchedule) => void;
  onNotification: (event: WorkflowNotificationEvent) => void;
} = {
  onScheduleUpdated: () => undefined,
  onNotification: () => undefined,
};

function validateTimezone(tz: string): string {
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
    return tz;
  } catch {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  }
}

function getZonedParts(date: Date, timeZone: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekday: number;
} {
  const safeTz = validateTimezone(timeZone);
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hourCycle: 'h23',
  });
  const parts = fmt.formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    hour: Number(get('hour')) % 24,
    minute: Number(get('minute')),
    weekday: weekdayMap[get('weekday')] ?? 0,
  };
}

function parseTimeOfDay(timeOfDay: string): { hour: number; minute: number } {
  const m = timeOfDay.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return { hour: 9, minute: 0 };
  const hour = Math.max(0, Math.min(23, Number(m[1])));
  const minute = Math.max(0, Math.min(59, Number(m[2])));
  return { hour, minute };
}

export function computeNextRunAt(
  schedule: Pick<
    WorkflowSchedule,
    | 'frequency'
    | 'intervalMinutes'
    | 'timeOfDay'
    | 'dayOfWeek'
    | 'dayOfMonth'
    | 'timezone'
    | 'lastRunAt'
  >,
  fromDate = new Date()
): string {
  const tz = validateTimezone(schedule.timezone);

  if (schedule.frequency === 'interval') {
    const mins = Math.max(1, Math.min(1440, schedule.intervalMinutes ?? 30));
    const base = schedule.lastRunAt ? new Date(schedule.lastRunAt).getTime() : fromDate.getTime();
    let next = base + mins * 60_000;
    if (next <= fromDate.getTime()) {
      next = fromDate.getTime() + mins * 60_000;
    }
    return new Date(next).toISOString();
  }

  const { hour, minute } = parseTimeOfDay(schedule.timeOfDay);
  // Step minute-by-minute across upcoming days (bounded search using coarse day step + exact minute match)
  const startMs = Math.floor(fromDate.getTime() / 60_000) * 60_000 + 60_000;
  const maxDays = schedule.frequency === 'monthly' ? 62 : 14;
  const totalMinutes = maxDays * 24 * 60;

  for (let offsetMin = 0; offsetMin < totalMinutes; offsetMin += 1) {
    const candidate = new Date(startMs + offsetMin * 60_000);
    const z = getZonedParts(candidate, tz);
    if (z.hour !== hour || z.minute !== minute) {
      // Jump closer when hour/minute don't match
      continue;
    }
    if (schedule.frequency === 'daily') {
      return candidate.toISOString();
    }
    if (
      schedule.frequency === 'weekly' &&
      z.weekday === (schedule.dayOfWeek ?? 1)
    ) {
      return candidate.toISOString();
    }
    if (
      schedule.frequency === 'monthly' &&
      z.day === Math.max(1, Math.min(28, schedule.dayOfMonth ?? 1))
    ) {
      return candidate.toISOString();
    }
  }

  return new Date(startMs + 24 * 60 * 60_000).toISOString();
}

function getCurrentSlotKey(
  schedule: WorkflowSchedule,
  now: Date
): { isDue: boolean; slotKey: string } {
  const tz = validateTimezone(schedule.timezone);
  const z = getZonedParts(now, tz);

  if (schedule.frequency === 'interval') {
    const mins = Math.max(1, Math.min(1440, schedule.intervalMinutes ?? 30));
    const bucket = Math.floor(now.getTime() / (mins * 60_000));
    const slotKey = `interval:${bucket}`;
    if (schedule.lastSlotKey === slotKey) {
      return { isDue: false, slotKey };
    }
    if (!schedule.nextRunAt) return { isDue: true, slotKey };
    return {
      isDue: now.getTime() >= new Date(schedule.nextRunAt).getTime(),
      slotKey,
    };
  }

  const { hour, minute } = parseTimeOfDay(schedule.timeOfDay);
  const slotKey = `${z.year}-${String(z.month).padStart(2, '0')}-${String(z.day).padStart(2, '0')} ${String(z.hour).padStart(2, '0')}:${String(z.minute).padStart(2, '0')}`;
  if (z.hour !== hour || z.minute !== minute) {
    return { isDue: false, slotKey };
  }
  if (schedule.frequency === 'weekly' && z.weekday !== (schedule.dayOfWeek ?? 1)) {
    return { isDue: false, slotKey };
  }
  if (
    schedule.frequency === 'monthly' &&
    z.day !== Math.max(1, Math.min(28, schedule.dayOfMonth ?? 1))
  ) {
    return { isDue: false, slotKey };
  }

  return {
    isDue: schedule.lastSlotKey !== slotKey,
    slotKey,
  };
}

async function loadSchedules(): Promise<StoredScheduleState> {
  return readJsonFile<StoredScheduleState>(SCHEDULES_FILE, { schedules: [] });
}

async function saveSchedules(state: StoredScheduleState): Promise<void> {
  await writeJsonFile(SCHEDULES_FILE, state);
}

export async function listSchedules(): Promise<WorkflowSchedule[]> {
  const data = await loadSchedules();
  return data.schedules.map((s) => ({
    ...s,
    nextRunAt: s.enabled ? computeNextRunAt(s) : null,
  }));
}

export async function upsertSchedule(input: {
  id?: string;
  workflowId: string;
  enabled: boolean;
  frequency: ScheduleFrequency;
  intervalMinutes?: number;
  timeOfDay: string;
  dayOfWeek?: number;
  dayOfMonth?: number;
  timezone: string;
}): Promise<WorkflowSchedule> {
  const workflows = await listWorkflows();
  const wf = workflows.find((w) => w.id === input.workflowId);
  if (!wf) {
    throw new Error(`Workflow "${input.workflowId}" not found.`);
  }

  const data = await loadSchedules();
  const now = new Date().toISOString();
  const tz = validateTimezone(input.timezone);
  const id =
    input.id || `sch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const idx = data.schedules.findIndex((s) => s.id === id);
  const existing = idx >= 0 ? data.schedules[idx] : undefined;

  const schedule: WorkflowSchedule = {
    id,
    workflowId: wf.id,
    workflowName: wf.name,
    enabled: input.enabled,
    frequency: input.frequency,
    intervalMinutes: input.intervalMinutes ?? 30,
    timeOfDay: input.timeOfDay || '09:00',
    dayOfWeek: input.dayOfWeek ?? 1,
    dayOfMonth: input.dayOfMonth ?? 1,
    timezone: tz,
    lastRunAt: existing?.lastRunAt ?? null,
    lastSlotKey: existing?.lastSlotKey ?? null,
    nextRunAt: null,
    history: existing?.history ?? [],
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  schedule.nextRunAt = schedule.enabled ? computeNextRunAt(schedule) : null;

  if (idx >= 0) {
    data.schedules[idx] = schedule;
  } else {
    data.schedules.unshift(schedule);
  }
  await saveSchedules(data);
  schedulerCallbacks.onScheduleUpdated(schedule);
  return schedule;
}

export async function toggleSchedule(
  id: string,
  enabled: boolean
): Promise<WorkflowSchedule> {
  const data = await loadSchedules();
  const idx = data.schedules.findIndex((s) => s.id === id);
  if (idx === -1) throw new Error(`Schedule "${id}" not found.`);
  const target = data.schedules[idx];
  target.enabled = enabled;
  target.updatedAt = new Date().toISOString();
  target.nextRunAt = enabled ? computeNextRunAt(target) : null;
  await saveSchedules(data);
  schedulerCallbacks.onScheduleUpdated(target);
  return target;
}

export async function deleteSchedule(id: string): Promise<void> {
  const data = await loadSchedules();
  data.schedules = data.schedules.filter((s) => s.id !== id);
  await saveSchedules(data);
}

export async function evaluateDueSchedules(now = new Date()): Promise<WorkflowSchedule[]> {
  const data = await loadSchedules();
  const workflows = await listWorkflows();
  const triggered: WorkflowSchedule[] = [];
  let changed = false;

  for (let i = 0; i < data.schedules.length; i += 1) {
    const sch = data.schedules[i];
    if (!sch.enabled) continue;
    const wf = workflows.find((w) => w.id === sch.workflowId);
    if (!wf || wf.status !== 'active') continue;

    const { isDue, slotKey } = getCurrentSlotKey(sch, now);
    if (!isDue) continue;

    // Persist slotKey BEFORE enqueueing so duplicates cannot fire across restarts
    const nowIso = now.toISOString();
    const scheduledFor = sch.nextRunAt || nowIso;
    sch.lastSlotKey = slotKey;
    sch.lastRunAt = nowIso;
    sch.nextRunAt = computeNextRunAt(sch, new Date(now.getTime() + 60_000));
    sch.updatedAt = nowIso;
    changed = true;
    await saveSchedules(data);

    try {
      const run = await enqueueWorkflowRun(
        wf.id,
        'scheduled',
        `Scheduled (${sch.frequency} · ${sch.timezone})`
      );
      sch.history = [
        {
          id: `sh-${Date.now()}`,
          scheduledFor,
          triggeredAt: nowIso,
          runId: run.id,
          status: run.status,
        },
        ...sch.history,
      ].slice(0, 40);
      await saveSchedules(data);

      schedulerCallbacks.onScheduleUpdated(sch);
      schedulerCallbacks.onNotification({
        title: `Scheduled Workflow Started: ${wf.name}`,
        message: `Triggered on ${sch.frequency} schedule (${sch.timezone}).`,
        severity: 'info',
        workflowId: wf.id,
        runId: run.id,
      });
      triggered.push(sch);
    } catch {
      // Ignore if workflow was paused mid-tick
    }
  }

  if (changed) {
    await saveSchedules(data);
  }
  return triggered;
}

export function startWorkflowScheduler(cb: {
  onScheduleUpdated: (schedule: WorkflowSchedule) => void;
  onNotification: (event: WorkflowNotificationEvent) => void;
}): void {
  schedulerCallbacks = cb;
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
  }
  schedulerTimer = setInterval(() => {
    void evaluateDueSchedules(new Date());
  }, 15_000);
}

export function stopWorkflowScheduler(): void {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}
