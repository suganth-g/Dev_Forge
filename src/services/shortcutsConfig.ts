import { KeyboardShortcutBinding } from '@/types/ide';

export const DEFAULT_SHORTCUTS: KeyboardShortcutBinding[] = [
  {
    id: 'save-file',
    label: 'Save Active File',
    category: 'Editor',
    keys: 'Ctrl+S',
    defaultKeys: 'Ctrl+S',
  },
  {
    id: 'save-file-as',
    label: 'Save File As',
    category: 'Editor',
    keys: 'Ctrl+Shift+S',
    defaultKeys: 'Ctrl+Shift+S',
  },
  {
    id: 'close-tab',
    label: 'Close Current Editor Tab',
    category: 'Editor',
    keys: 'Ctrl+W',
    defaultKeys: 'Ctrl+W',
  },
  {
    id: 'format-document',
    label: 'Format Active Document',
    category: 'Editor',
    keys: 'Alt+Shift+F',
    defaultKeys: 'Alt+Shift+F',
  },
  {
    id: 'quick-open',
    label: 'Quick Open File',
    category: 'Navigation',
    keys: 'Ctrl+P',
    defaultKeys: 'Ctrl+P',
  },
  {
    id: 'command-palette',
    label: 'Open Command Palette',
    category: 'Navigation',
    keys: 'Ctrl+K',
    defaultKeys: 'Ctrl+K',
  },
  {
    id: 'project-switcher',
    label: 'Quick Project Switcher',
    category: 'Workspace',
    keys: 'Ctrl+Alt+P',
    defaultKeys: 'Ctrl+Alt+P',
  },
  {
    id: 'new-file',
    label: 'New File in Explorer',
    category: 'Workspace',
    keys: 'Ctrl+Shift+N',
    defaultKeys: 'Ctrl+Shift+N',
  },
  {
    id: 'open-search',
    label: 'Advanced Workspace Search',
    category: 'Search',
    keys: 'Ctrl+Shift+F',
    defaultKeys: 'Ctrl+Shift+F',
  },
  {
    id: 'open-git',
    label: 'Open Source Control',
    category: 'Git',
    keys: 'Ctrl+Shift+G',
    defaultKeys: 'Ctrl+Shift+G',
  },
  {
    id: 'open-integrations',
    label: 'Open Integration Center',
    category: 'Ecosystem',
    keys: 'Ctrl+Shift+I',
    defaultKeys: 'Ctrl+Shift+I',
  },
  {
    id: 'open-marketplace',
    label: 'Open Extension Marketplace',
    category: 'Ecosystem',
    keys: 'Ctrl+Shift+M',
    defaultKeys: 'Ctrl+Shift+M',
  },
  {
    id: 'open-api-studio',
    label: 'Open API & Webhook Studio',
    category: 'Ecosystem',
    keys: 'Ctrl+Shift+A',
    defaultKeys: 'Ctrl+Shift+A',
  },
  {
    id: 'open-automation',
    label: 'Open Automation & Workflow Engine',
    category: 'Automation',
    keys: 'Ctrl+Alt+A',
    defaultKeys: 'Ctrl+Alt+A',
  },
  {
    id: 'open-timeline',
    label: 'Open Activity Timeline',
    category: 'Productivity',
    keys: 'Ctrl+Alt+T',
    defaultKeys: 'Ctrl+Alt+T',
  },
  {
    id: 'toggle-notifications',
    label: 'Toggle Notification Center',
    category: 'Productivity',
    keys: 'Ctrl+Alt+N',
    defaultKeys: 'Ctrl+Alt+N',
  },
  {
    id: 'toggle-sidebar',
    label: 'Toggle Left Sidebar',
    category: 'Layout',
    keys: 'Ctrl+B',
    defaultKeys: 'Ctrl+B',
  },
  {
    id: 'toggle-bottom',
    label: 'Toggle Bottom Panel',
    category: 'Layout',
    keys: 'Ctrl+J',
    defaultKeys: 'Ctrl+J',
  },
  {
    id: 'toggle-terminal',
    label: 'Toggle Integrated Terminal',
    category: 'Terminal',
    keys: 'Ctrl+`',
    defaultKeys: 'Ctrl+`',
  },
  {
    id: 'new-terminal',
    label: 'New Terminal Session',
    category: 'Terminal',
    keys: 'Ctrl+Shift+`',
    defaultKeys: 'Ctrl+Shift+`',
  },
  {
    id: 'split-terminal',
    label: 'Split Terminal',
    category: 'Terminal',
    keys: 'Ctrl+Shift+5',
    defaultKeys: 'Ctrl+Shift+5',
  },
  {
    id: 'clear-terminal',
    label: 'Clear Terminal',
    category: 'Terminal',
    keys: 'Ctrl+L',
    defaultKeys: 'Ctrl+L',
  },
  {
    id: 'open-settings',
    label: 'Open Settings',
    category: 'Preferences',
    keys: 'Ctrl+,',
    defaultKeys: 'Ctrl+,',
  },
];

export function matchesShortcut(
  event: KeyboardEvent,
  shortcutText: string
): boolean {
  const parts = shortcutText
    .split('+')
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  if (parts.length === 0) return false;

  const needCtrl = parts.includes('ctrl') || parts.includes('cmd');
  const needShift = parts.includes('shift');
  const needAlt = parts.includes('alt');
  const keyToken = parts.find(
    (p) => p !== 'ctrl' && p !== 'cmd' && p !== 'shift' && p !== 'alt'
  );
  if (!keyToken) return false;

  const hasCtrl = event.ctrlKey || event.metaKey;
  if (hasCtrl !== needCtrl) return false;
  if (event.shiftKey !== needShift) return false;
  if (event.altKey !== needAlt) return false;

  if (keyToken === '`') {
    return event.code === 'Backquote' || event.key === '`';
  }
  if (keyToken === '5') {
    return event.code === 'Digit5' || event.key === '5';
  }
  return event.key.toLowerCase() === keyToken;
}

export function formatKeyEventShortcut(event: KeyboardEvent): string | null {
  const key = event.key;
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(key)) {
    return null;
  }
  const parts: string[] = [];
  if (event.ctrlKey || event.metaKey) parts.push('Ctrl');
  if (event.altKey) parts.push('Alt');
  if (event.shiftKey) parts.push('Shift');
  if (parts.length === 0) return null;

  const normalized =
    event.code === 'Backquote'
      ? '`'
      : event.code === 'Digit5'
        ? '5'
        : key.length === 1
          ? key.toUpperCase()
          : key;
  parts.push(normalized);
  return parts.join('+');
}
