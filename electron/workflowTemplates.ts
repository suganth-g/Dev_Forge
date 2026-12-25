import { WorkflowDefinition, WorkflowTemplate } from './phase6Types';

export const BUILTIN_WORKFLOW_TEMPLATES: WorkflowTemplate[] = [
  {
    id: 'tpl-git-commit',
    name: 'Automated Git Commit Workflow',
    description:
      'Inspect workspace Git status, stage changes when dirty, create a timestamped commit, and send completion notification.',
    category: 'Git & SCM',
    tags: ['git', 'scm', 'commit'],
    isCustom: false,
    variables: { commitMessage: 'chore: automated devforge snapshot' },
    executionConfig: {
      maxConcurrency: 2,
      defaultTimeoutMs: 15000,
      defaultRetries: 1,
      failureRecovery: 'stop',
    },
    triggers: [
      {
        id: 'trg-git-manual',
        type: 'manual',
        name: 'Manual Trigger',
        enabled: true,
        config: {},
      },
    ],
    nodes: [
      {
        id: 'n-start',
        type: 'start',
        label: 'Start',
        position: { x: 60, y: 150 },
        config: {},
      },
      {
        id: 'n-git-status',
        type: 'git',
        label: 'Check Git Status',
        position: { x: 250, y: 150 },
        config: { gitOperation: 'status' },
      },
      {
        id: 'n-cond-dirty',
        type: 'condition',
        label: 'Has Uncommitted Changes?',
        position: { x: 460, y: 150 },
        config: {
          leftOperand: '{{lastOutput.totalChanges}}',
          operator: 'gt',
          rightOperand: '0',
        },
      },
      {
        id: 'n-git-stage',
        type: 'git',
        label: 'Stage All Changes',
        position: { x: 700, y: 80 },
        config: { gitOperation: 'stage-all' },
      },
      {
        id: 'n-git-commit',
        type: 'git',
        label: 'Commit Changes',
        position: { x: 920, y: 80 },
        config: {
          gitOperation: 'commit',
          gitCommitMessage: '{{vars.commitMessage}}',
        },
      },
      {
        id: 'n-notify-clean',
        type: 'notification',
        label: 'Working Tree Clean',
        position: { x: 700, y: 240 },
        config: {
          notificationTitle: 'Git Workflow Skipped',
          notificationMessage: 'Repository working tree is already clean.',
          notificationSeverity: 'info',
        },
      },
      {
        id: 'n-notify-done',
        type: 'notification',
        label: 'Commit Notification',
        position: { x: 1130, y: 80 },
        config: {
          notificationTitle: 'Automated Commit Created',
          notificationMessage: 'Committed staged changes cleanly.',
          notificationSeverity: 'success',
        },
      },
      {
        id: 'n-end',
        type: 'end',
        label: 'End',
        position: { x: 1320, y: 160 },
        config: {},
      },
    ],
    edges: [
      { id: 'e-1', source: 'n-start', target: 'n-git-status', condition: 'always' },
      { id: 'e-2', source: 'n-git-status', target: 'n-cond-dirty', condition: 'always' },
      {
        id: 'e-3',
        source: 'n-cond-dirty',
        target: 'n-git-stage',
        condition: 'true',
        label: 'Dirty',
      },
      {
        id: 'e-4',
        source: 'n-cond-dirty',
        target: 'n-notify-clean',
        condition: 'false',
        label: 'Clean',
      },
      { id: 'e-5', source: 'n-git-stage', target: 'n-git-commit', condition: 'always' },
      { id: 'e-6', source: 'n-git-commit', target: 'n-notify-done', condition: 'always' },
      { id: 'e-7', source: 'n-notify-done', target: 'n-end', condition: 'always' },
      { id: 'e-8', source: 'n-notify-clean', target: 'n-end', condition: 'always' },
    ],
  },
  {
    id: 'tpl-project-backup',
    name: 'Project Backup Workflow',
    description:
      'Create a workspace snapshot backup and notify with snapshot file count.',
    category: 'Backup & Safety',
    tags: ['backup', 'snapshot', 'workspace'],
    isCustom: false,
    variables: {},
    executionConfig: {
      maxConcurrency: 2,
      defaultTimeoutMs: 30000,
      defaultRetries: 1,
      failureRecovery: 'notify-and-halt',
    },
    triggers: [
      {
        id: 'trg-bkp-manual',
        type: 'manual',
        name: 'Manual Backup Trigger',
        enabled: true,
        config: {},
      },
    ],
    nodes: [
      {
        id: 'n-start',
        type: 'start',
        label: 'Start',
        position: { x: 80, y: 150 },
        config: {},
      },
      {
        id: 'n-backup',
        type: 'action',
        label: 'Backup Active Workspace',
        position: { x: 300, y: 150 },
        config: { actionKind: 'backup-workspace' },
      },
      {
        id: 'n-notify',
        type: 'notification',
        label: 'Backup Complete Alert',
        position: { x: 540, y: 150 },
        config: {
          notificationTitle: 'Automated Workspace Backup Complete',
          notificationMessage:
            'Snapshot saved with {{lastOutput.fileCount}} files.',
          notificationSeverity: 'success',
        },
      },
      {
        id: 'n-end',
        type: 'end',
        label: 'End',
        position: { x: 770, y: 150 },
        config: {},
      },
    ],
    edges: [
      { id: 'e-1', source: 'n-start', target: 'n-backup', condition: 'always' },
      { id: 'e-2', source: 'n-backup', target: 'n-notify', condition: 'always' },
      { id: 'e-3', source: 'n-notify', target: 'n-end', condition: 'always' },
    ],
  },
  {
    id: 'tpl-build-automation',
    name: 'Build Automation',
    description:
      'Verify package.json exists, execute the approved npm build script, and publish build status notification.',
    category: 'CI / Build',
    tags: ['build', 'npm', 'ci'],
    isCustom: false,
    variables: {},
    executionConfig: {
      maxConcurrency: 2,
      defaultTimeoutMs: 60000,
      defaultRetries: 0,
      failureRecovery: 'stop',
    },
    triggers: [
      {
        id: 'trg-build-manual',
        type: 'manual',
        name: 'Manual Build',
        enabled: true,
        config: {},
      },
    ],
    nodes: [
      {
        id: 'n-start',
        type: 'start',
        label: 'Start',
        position: { x: 70, y: 150 },
        config: {},
      },
      {
        id: 'n-check-pkg',
        type: 'file',
        label: 'Check package.json',
        position: { x: 260, y: 150 },
        config: { fileOperation: 'exists', filePath: 'package.json' },
      },
      {
        id: 'n-cond-pkg',
        type: 'condition',
        label: 'package.json Present?',
        position: { x: 470, y: 150 },
        config: {
          leftOperand: '{{lastOutput.exists}}',
          operator: 'truthy',
        },
      },
      {
        id: 'n-run-build',
        type: 'script',
        label: 'Run npm run build',
        position: { x: 700, y: 80 },
        config: {
          scriptMode: 'approved-npm-script',
          npmScriptName: 'build',
        },
        timeoutMs: 120000,
      },
      {
        id: 'n-notify-ok',
        type: 'notification',
        label: 'Build Succeeded',
        position: { x: 930, y: 80 },
        config: {
          notificationTitle: 'Build Automation Succeeded',
          notificationMessage: 'Production build completed cleanly.',
          notificationSeverity: 'success',
        },
      },
      {
        id: 'n-notify-missing',
        type: 'notification',
        label: 'Missing package.json',
        position: { x: 700, y: 240 },
        config: {
          notificationTitle: 'Build Skipped',
          notificationMessage: 'Open a project folder with package.json.',
          notificationSeverity: 'warning',
        },
      },
      {
        id: 'n-end',
        type: 'end',
        label: 'End',
        position: { x: 1140, y: 150 },
        config: {},
      },
    ],
    edges: [
      { id: 'e-1', source: 'n-start', target: 'n-check-pkg', condition: 'always' },
      { id: 'e-2', source: 'n-check-pkg', target: 'n-cond-pkg', condition: 'always' },
      { id: 'e-3', source: 'n-cond-pkg', target: 'n-run-build', condition: 'true', label: 'Yes' },
      { id: 'e-4', source: 'n-cond-pkg', target: 'n-notify-missing', condition: 'false', label: 'No' },
      { id: 'e-5', source: 'n-run-build', target: 'n-notify-ok', condition: 'always' },
      { id: 'e-6', source: 'n-notify-ok', target: 'n-end', condition: 'always' },
      { id: 'e-7', source: 'n-notify-missing', target: 'n-end', condition: 'always' },
    ],
  },
  {
    id: 'tpl-test-automation',
    name: 'Test Automation',
    description:
      'Execute workspace typecheck/test verification in parallel with status reporting.',
    category: 'Quality & Testing',
    tags: ['test', 'typecheck', 'qa'],
    isCustom: false,
    variables: {},
    executionConfig: {
      maxConcurrency: 3,
      defaultTimeoutMs: 45000,
      defaultRetries: 1,
      failureRecovery: 'stop',
    },
    triggers: [
      {
        id: 'trg-test-git',
        type: 'git-commit',
        name: 'On Git Commit',
        enabled: false,
        config: {},
      },
    ],
    nodes: [
      {
        id: 'n-start',
        type: 'start',
        label: 'Start',
        position: { x: 80, y: 150 },
        config: {},
      },
      {
        id: 'n-typecheck',
        type: 'script',
        label: 'Run npm run typecheck',
        position: { x: 290, y: 150 },
        config: {
          scriptMode: 'approved-npm-script',
          npmScriptName: 'typecheck',
        },
        timeoutMs: 60000,
      },
      {
        id: 'n-summary',
        type: 'script',
        label: 'Format Test Summary',
        position: { x: 530, y: 90 },
        config: {
          scriptMode: 'sandbox-js',
          scriptCode:
            'log("Verified workspace:", workspaceName);\nreturn { verifiedAt: new Date().toISOString(), status: "passed" };',
        },
      },
      {
        id: 'n-notify',
        type: 'notification',
        label: 'Notify Test Pass',
        position: { x: 530, y: 230 },
        config: {
          notificationTitle: 'Test Automation Passed',
          notificationMessage: 'Workspace verification completed.',
          notificationSeverity: 'success',
        },
      },
      {
        id: 'n-end',
        type: 'end',
        label: 'End',
        position: { x: 780, y: 150 },
        config: {},
      },
    ],
    edges: [
      { id: 'e-1', source: 'n-start', target: 'n-typecheck', condition: 'always' },
      { id: 'e-2', source: 'n-typecheck', target: 'n-summary', condition: 'always' },
      { id: 'e-3', source: 'n-typecheck', target: 'n-notify', condition: 'always' },
      { id: 'e-4', source: 'n-summary', target: 'n-end', condition: 'always' },
      { id: 'e-5', source: 'n-notify', target: 'n-end', condition: 'always' },
    ],
  },
  {
    id: 'tpl-file-monitoring',
    name: 'File Monitoring',
    description:
      'Watch workspace source files and emit alerts when watched files change.',
    category: 'Monitoring',
    tags: ['files', 'watcher', 'trigger'],
    isCustom: false,
    variables: {},
    executionConfig: {
      maxConcurrency: 2,
      defaultTimeoutMs: 10000,
      defaultRetries: 0,
      failureRecovery: 'stop',
    },
    triggers: [
      {
        id: 'trg-file-watch',
        type: 'file-change',
        name: 'Watch .ts Files',
        enabled: true,
        config: { fileWatchPattern: '.ts', debounceMs: 800 },
      },
    ],
    nodes: [
      {
        id: 'n-start',
        type: 'start',
        label: 'File Change Event',
        position: { x: 80, y: 150 },
        config: {},
      },
      {
        id: 'n-list',
        type: 'file',
        label: 'List Changed Dir',
        position: { x: 300, y: 150 },
        config: { fileOperation: 'list', filePath: 'src' },
      },
      {
        id: 'n-notify',
        type: 'notification',
        label: 'Workspace Change Alert',
        position: { x: 540, y: 150 },
        config: {
          notificationTitle: 'Watched File Modified',
          notificationMessage: 'Detected update matching .ts filter.',
          notificationSeverity: 'info',
        },
      },
      {
        id: 'n-end',
        type: 'end',
        label: 'End',
        position: { x: 770, y: 150 },
        config: {},
      },
    ],
    edges: [
      { id: 'e-1', source: 'n-start', target: 'n-list', condition: 'always' },
      { id: 'e-2', source: 'n-list', target: 'n-notify', condition: 'always' },
      { id: 'e-3', source: 'n-notify', target: 'n-end', condition: 'always' },
    ],
  },
  {
    id: 'tpl-deploy-prep',
    name: 'Deployment Preparation',
    description:
      'Run parallel pre-flight checks (Git status, backup, extension updates), evaluate readiness via Decision node, and notify.',
    category: 'Release & Deploy',
    tags: ['release', 'parallel', 'decision'],
    isCustom: false,
    variables: { targetEnv: 'staging' },
    executionConfig: {
      maxConcurrency: 4,
      defaultTimeoutMs: 30000,
      defaultRetries: 1,
      failureRecovery: 'continue-branches',
    },
    triggers: [
      {
        id: 'trg-deploy-manual',
        type: 'manual',
        name: 'Pre-Deploy Check',
        enabled: true,
        config: {},
      },
    ],
    nodes: [
      {
        id: 'n-start',
        type: 'start',
        label: 'Start',
        position: { x: 70, y: 170 },
        config: {},
      },
      {
        id: 'n-git',
        type: 'action',
        label: 'Git Status Snapshot',
        position: { x: 290, y: 70 },
        config: { actionKind: 'refresh-git' },
      },
      {
        id: 'n-bkp',
        type: 'action',
        label: 'Pre-Deploy Backup',
        position: { x: 290, y: 170 },
        config: { actionKind: 'backup-workspace' },
      },
      {
        id: 'n-ext',
        type: 'action',
        label: 'Check Ext Updates',
        position: { x: 290, y: 270 },
        config: { actionKind: 'check-extension-updates' },
      },
      {
        id: 'n-decision',
        type: 'decision',
        label: 'Target Environment',
        position: { x: 540, y: 170 },
        config: {
          decisionExpression: '{{vars.targetEnv}}',
          decisionBranches: ['staging', 'production', 'default'],
        },
      },
      {
        id: 'n-notify-stg',
        type: 'notification',
        label: 'Staging Ready',
        position: { x: 790, y: 100 },
        config: {
          notificationTitle: 'Staging Package Ready',
          notificationMessage: 'All pre-flight deployment checks passed.',
          notificationSeverity: 'success',
        },
      },
      {
        id: 'n-notify-prod',
        type: 'notification',
        label: 'Production Gate',
        position: { x: 790, y: 240 },
        config: {
          notificationTitle: 'Production Release Prepared',
          notificationMessage: 'Backup & Git verification complete.',
          notificationSeverity: 'warning',
        },
      },
      {
        id: 'n-end',
        type: 'end',
        label: 'End',
        position: { x: 1010, y: 170 },
        config: {},
      },
    ],
    edges: [
      { id: 'e-1', source: 'n-start', target: 'n-git', condition: 'always' },
      { id: 'e-2', source: 'n-start', target: 'n-bkp', condition: 'always' },
      { id: 'e-3', source: 'n-start', target: 'n-ext', condition: 'always' },
      { id: 'e-4', source: 'n-git', target: 'n-decision', condition: 'always' },
      { id: 'e-5', source: 'n-bkp', target: 'n-decision', condition: 'always' },
      { id: 'e-6', source: 'n-ext', target: 'n-decision', condition: 'always' },
      {
        id: 'e-7',
        source: 'n-decision',
        target: 'n-notify-stg',
        condition: 'branch',
        branchValue: 'staging',
        label: 'staging',
      },
      {
        id: 'e-8',
        source: 'n-decision',
        target: 'n-notify-prod',
        condition: 'branch',
        branchValue: 'production',
        label: 'production',
      },
      { id: 'e-9', source: 'n-notify-stg', target: 'n-end', condition: 'always' },
      { id: 'e-10', source: 'n-notify-prod', target: 'n-end', condition: 'always' },
    ],
  },
  {
    id: 'tpl-api-health',
    name: 'API Health Monitoring',
    description:
      'Probe an HTTP endpoint with retries, branch on HTTP 200 status, and send health alert notifications.',
    category: 'API & Monitoring',
    tags: ['http', 'health', 'monitoring'],
    isCustom: false,
    variables: {},
    executionConfig: {
      maxConcurrency: 2,
      defaultTimeoutMs: 15000,
      defaultRetries: 2,
      failureRecovery: 'stop',
    },
    triggers: [
      {
        id: 'trg-api-interval',
        type: 'interval',
        name: 'Every 5 Minutes',
        enabled: false,
        config: { intervalSeconds: 300 },
      },
    ],
    nodes: [
      {
        id: 'n-start',
        type: 'start',
        label: 'Start',
        position: { x: 70, y: 150 },
        config: {},
      },
      {
        id: 'n-http',
        type: 'http',
        label: 'Probe API Health',
        position: { x: 280, y: 150 },
        config: {
          httpMethod: 'GET',
          httpUrl: 'https://api.github.com/zen',
          httpTimeoutMs: 8000,
        },
        retryPolicy: { maxRetries: 2, retryDelayMs: 500, backoffMultiplier: 2 },
        continueOnError: true,
      },
      {
        id: 'n-cond',
        type: 'condition',
        label: 'HTTP Status == 200?',
        position: { x: 510, y: 150 },
        config: {
          leftOperand: '{{lastOutput.status}}',
          operator: 'equals',
          rightOperand: '200',
        },
      },
      {
        id: 'n-ok',
        type: 'notification',
        label: 'API Healthy',
        position: { x: 740, y: 80 },
        config: {
          notificationTitle: 'API Health Check OK',
          notificationMessage:
            'Endpoint responded 200 in {{lastOutput.durationMs}} ms.',
          notificationSeverity: 'success',
        },
      },
      {
        id: 'n-err',
        type: 'notification',
        label: 'API Alert',
        position: { x: 740, y: 230 },
        config: {
          notificationTitle: 'API Health Alert',
          notificationMessage: 'Endpoint returned unexpected status.',
          notificationSeverity: 'error',
          notificationDispatchWebhook: true,
        },
      },
      {
        id: 'n-end',
        type: 'end',
        label: 'End',
        position: { x: 960, y: 150 },
        config: {},
      },
    ],
    edges: [
      { id: 'e-1', source: 'n-start', target: 'n-http', condition: 'always' },
      { id: 'e-2', source: 'n-http', target: 'n-cond', condition: 'always' },
      { id: 'e-3', source: 'n-cond', target: 'n-ok', condition: 'true', label: '200' },
      { id: 'e-4', source: 'n-cond', target: 'n-err', condition: 'false', label: 'Fail' },
      { id: 'e-5', source: 'n-ok', target: 'n-end', condition: 'always' },
      { id: 'e-6', source: 'n-err', target: 'n-end', condition: 'always' },
    ],
  },
  {
    id: 'tpl-notification-auto',
    name: 'Notification Automation',
    description:
      'Listen for application events, check extension updates, and dispatch a DevForge notification + webhook.',
    category: 'Notifications',
    tags: ['notifications', 'events', 'webhook'],
    isCustom: false,
    variables: {},
    executionConfig: {
      maxConcurrency: 2,
      defaultTimeoutMs: 10000,
      defaultRetries: 0,
      failureRecovery: 'stop',
    },
    triggers: [
      {
        id: 'trg-app-ev',
        type: 'app-event',
        name: 'On Integration Connected',
        enabled: true,
        config: { appEventName: 'integration.connected' },
      },
    ],
    nodes: [
      {
        id: 'n-start',
        type: 'start',
        label: 'App Event Trigger',
        position: { x: 80, y: 150 },
        config: {},
      },
      {
        id: 'n-check',
        type: 'action',
        label: 'Check Extension Updates',
        position: { x: 300, y: 150 },
        config: { actionKind: 'check-extension-updates' },
      },
      {
        id: 'n-notify',
        type: 'notification',
        label: 'Ecosystem Digest',
        position: { x: 540, y: 150 },
        config: {
          notificationTitle: 'Ecosystem Event Handled',
          notificationMessage:
            'Checked updates ({{lastOutput.updateCount}} available).',
          notificationSeverity: 'info',
          notificationDispatchWebhook: true,
        },
      },
      {
        id: 'n-end',
        type: 'end',
        label: 'End',
        position: { x: 770, y: 150 },
        config: {},
      },
    ],
    edges: [
      { id: 'e-1', source: 'n-start', target: 'n-check', condition: 'always' },
      { id: 'e-2', source: 'n-check', target: 'n-notify', condition: 'always' },
      { id: 'e-3', source: 'n-notify', target: 'n-end', condition: 'always' },
    ],
  },
  {
    id: 'tpl-scheduled-maintenance',
    name: 'Scheduled Maintenance',
    description:
      'Recurring workspace maintenance running health snapshot, backup, delay buffer, and completion report.',
    category: 'Maintenance',
    tags: ['schedule', 'maintenance', 'backup'],
    isCustom: false,
    variables: {},
    executionConfig: {
      maxConcurrency: 3,
      defaultTimeoutMs: 30000,
      defaultRetries: 1,
      failureRecovery: 'continue-branches',
    },
    triggers: [
      {
        id: 'trg-sched-maint',
        type: 'scheduled',
        name: 'Daily Maintenance Schedule',
        enabled: true,
        config: {},
      },
    ],
    nodes: [
      {
        id: 'n-start',
        type: 'start',
        label: 'Scheduled Start',
        position: { x: 70, y: 150 },
        config: {},
      },
      {
        id: 'n-health',
        type: 'action',
        label: 'System Health Snapshot',
        position: { x: 280, y: 90 },
        config: { actionKind: 'health-snapshot' },
      },
      {
        id: 'n-bkp',
        type: 'action',
        label: 'Backup Workspace',
        position: { x: 280, y: 220 },
        config: { actionKind: 'backup-workspace' },
      },
      {
        id: 'n-delay',
        type: 'delay',
        label: 'Cooldown (250ms)',
        position: { x: 520, y: 150 },
        config: { delayMs: 250 },
      },
      {
        id: 'n-notify',
        type: 'notification',
        label: 'Maintenance Complete',
        position: { x: 740, y: 150 },
        config: {
          notificationTitle: 'Scheduled Maintenance Complete',
          notificationMessage: 'Health check and workspace backup finished.',
          notificationSeverity: 'success',
        },
      },
      {
        id: 'n-end',
        type: 'end',
        label: 'End',
        position: { x: 960, y: 150 },
        config: {},
      },
    ],
    edges: [
      { id: 'e-1', source: 'n-start', target: 'n-health', condition: 'always' },
      { id: 'e-2', source: 'n-start', target: 'n-bkp', condition: 'always' },
      { id: 'e-3', source: 'n-health', target: 'n-delay', condition: 'always' },
      { id: 'e-4', source: 'n-bkp', target: 'n-delay', condition: 'always' },
      { id: 'e-5', source: 'n-delay', target: 'n-notify', condition: 'always' },
      { id: 'e-6', source: 'n-notify', target: 'n-end', condition: 'always' },
    ],
  },
];

export function instantiateTemplateAsWorkflow(
  tpl: WorkflowTemplate,
  customName?: string
): WorkflowDefinition {
  const now = new Date().toISOString();
  return {
    id: `wf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: customName?.trim() || tpl.name,
    description: tpl.description,
    status: 'active',
    category: tpl.category,
    tags: [...tpl.tags],
    workspaceScope: 'active',
    nodes: JSON.parse(JSON.stringify(tpl.nodes)),
    edges: JSON.parse(JSON.stringify(tpl.edges)),
    triggers: JSON.parse(JSON.stringify(tpl.triggers)),
    variables: { ...tpl.variables },
    executionConfig: { ...tpl.executionConfig },
    stats: {
      totalRuns: 0,
      successfulRuns: 0,
      failedRuns: 0,
      cancelledRuns: 0,
      avgDurationMs: 0,
      lastRunAt: null,
      lastRunStatus: null,
    },
    createdAt: now,
    updatedAt: now,
  };
}

export function createDefaultSeedWorkflows(): WorkflowDefinition[] {
  const now = new Date().toISOString();
  const health = instantiateTemplateAsWorkflow(
    BUILTIN_WORKFLOW_TEMPLATES.find((t) => t.id === 'tpl-api-health')!,
    'Workspace Health & Telemetry Check'
  );
  health.id = 'wf-seed-health';
  health.createdAt = now;
  health.updatedAt = now;

  const backup = instantiateTemplateAsWorkflow(
    BUILTIN_WORKFLOW_TEMPLATES.find((t) => t.id === 'tpl-project-backup')!,
    'Auto Snapshot Backup'
  );
  backup.id = 'wf-seed-backup';
  backup.status = 'paused';
  backup.createdAt = now;
  backup.updatedAt = now;

  return [health, backup];
}
