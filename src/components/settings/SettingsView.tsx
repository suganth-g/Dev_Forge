import React from 'react';
import {
  Code2,
  Keyboard,
  Palette,
  Settings,
  Sliders,
  Terminal,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { SettingsSection, ThemeMode } from '@/types/ide';

const SECTIONS: Array<{
  id: SettingsSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'editor', label: 'Editor Settings', icon: Code2 },
  { id: 'terminal', label: 'Terminal Settings', icon: Terminal },
  { id: 'shortcuts', label: 'Keyboard Shortcuts', icon: Keyboard },
  { id: 'preferences', label: 'App Preferences', icon: Sliders },
];

const SHORTCUTS = [
  { action: 'Save Active File', keys: 'Ctrl + S' },
  { action: 'Save File As', keys: 'Ctrl + Shift + S' },
  { action: 'Close Current Editor Tab', keys: 'Ctrl + W' },
  { action: 'Quick Open File', keys: 'Ctrl + P' },
  { action: 'New File in Explorer', keys: 'Ctrl + Shift + N' },
  { action: 'Find in Current File', keys: 'Ctrl + F' },
  { action: 'Open Command Palette', keys: 'Ctrl + K' },
  { action: 'Toggle Left Sidebar', keys: 'Ctrl + B' },
  { action: 'Toggle Bottom Panel', keys: 'Ctrl + J' },
  { action: 'Toggle Integrated Terminal', keys: 'Ctrl + `' },
  { action: 'New Terminal Session', keys: 'Ctrl + Shift + `' },
  { action: 'Split Terminal', keys: 'Ctrl + Shift + 5' },
  { action: 'Clear Terminal', keys: 'Ctrl + L' },
  { action: 'Copy Terminal Selection', keys: 'Ctrl + Shift + C' },
  { action: 'Paste into Terminal', keys: 'Ctrl + Shift + V' },
  { action: 'Open Source Control', keys: 'Ctrl + Shift + G' },
  { action: 'Commit Staged Changes', keys: 'Ctrl + Enter' },
];

export const SettingsView: React.FC = () => {
  const settingsSection = useWorkbenchStore((s) => s.settingsSection);
  const setSettingsSection = useWorkbenchStore((s) => s.setSettingsSection);
  const theme = useWorkbenchStore((s) => s.theme);
  const setTheme = useWorkbenchStore((s) => s.setTheme);

  const editorFontSize = useWorkbenchStore((s) => s.editorFontSize);
  const editorMinimap = useWorkbenchStore((s) => s.editorMinimap);
  const editorWordWrap = useWorkbenchStore((s) => s.editorWordWrap);
  const editorTabSize = useWorkbenchStore((s) => s.editorTabSize);
  const terminalFontSize = useWorkbenchStore((s) => s.terminalFontSize);
  const terminalCursorStyle = useWorkbenchStore((s) => s.terminalCursorStyle);
  const autoSave = useWorkbenchStore((s) => s.autoSave);
  const autoSaveDelayMs = useWorkbenchStore((s) => s.autoSaveDelayMs);
  const telemetryEnabled = useWorkbenchStore((s) => s.telemetryEnabled);
  const updatePreference = useWorkbenchStore((s) => s.updatePreference);

  const themes: Array<{ id: ThemeMode; name: string; desc: string; swatch: string }> = [
    {
      id: 'dark',
      name: 'DevX tool Dark',
      desc: 'Default GitHub-inspired obsidian developer theme (#0D1117).',
      swatch: '#0D1117',
    },
    {
      id: 'midnight',
      name: 'Midnight Slate',
      desc: 'Deep navy-slate contrast with violet accents.',
      swatch: '#090D16',
    },
    {
      id: 'light',
      name: 'Studio Light',
      desc: 'Clean daylight workspace for bright environments.',
      swatch: '#F6F8FA',
    },
  ];

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-app">
      <div className="h-9 shrink-0 flex items-center gap-2 px-4 border-b border-border-subtle bg-panel">
        <Settings className="w-4 h-4 text-accent-primary" />
        <span className="text-xs font-semibold text-text-primary">
          Settings
        </span>
      </div>

      <div className="flex-1 min-h-0 flex">
        {/* Settings Nav */}
        <nav className="w-56 shrink-0 border-r border-border-subtle bg-sidebar p-2 space-y-0.5">
          {SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const active = settingsSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setSettingsSection(sec.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded text-xs font-medium transition-colors ${
                  active
                    ? 'bg-active text-text-primary'
                    : 'text-text-secondary hover:bg-hover hover:text-text-primary'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{sec.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Settings Content */}
        <div className="flex-1 overflow-y-auto p-6 max-w-2xl space-y-6">
          {settingsSection === 'appearance' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-text-primary">
                  Color Theme
                </h3>
                <p className="text-xs text-text-secondary mt-0.5">
                  Select the workbench and Monaco Editor color theme.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {themes.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    className={`p-3 rounded-md border text-left transition-colors ${
                      theme === t.id
                        ? 'border-accent-primary bg-active'
                        : 'border-border-subtle bg-panel hover:border-border-strong'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span
                        className="w-4 h-4 rounded-full border border-border-strong"
                        style={{ backgroundColor: t.swatch }}
                      />
                      <span className="text-xs font-semibold text-text-primary">
                        {t.name}
                      </span>
                    </div>
                    <p className="text-[11px] text-text-secondary leading-snug">
                      {t.desc}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {settingsSection === 'editor' && (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-text-primary">
                Editor Settings
              </h3>

              <div className="flex items-center justify-between p-3 rounded border border-border-subtle bg-panel">
                <div>
                  <p className="text-xs font-medium text-text-primary">
                    Font Size
                  </p>
                  <p className="text-[11px] text-text-secondary">
                    JetBrains Mono code font size in pixels.
                  </p>
                </div>
                <select
                  value={editorFontSize}
                  onChange={(e) =>
                    updatePreference('editorFontSize', Number(e.target.value))
                  }
                  className="px-2.5 py-1 rounded border border-border-subtle bg-app text-xs text-text-primary"
                >
                  {[12, 13, 14, 15, 16].map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}px
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between p-3 rounded border border-border-subtle bg-panel">
                <div>
                  <p className="text-xs font-medium text-text-primary">
                    Tab Size
                  </p>
                  <p className="text-[11px] text-text-secondary">
                    Number of spaces per indentation level.
                  </p>
                </div>
                <select
                  value={editorTabSize}
                  onChange={(e) =>
                    updatePreference(
                      'editorTabSize',
                      Number(e.target.value) as 2 | 4
                    )
                  }
                  className="px-2.5 py-1 rounded border border-border-subtle bg-app text-xs text-text-primary"
                >
                  <option value={2}>2 spaces</option>
                  <option value={4}>4 spaces</option>
                </select>
              </div>

              <label className="flex items-center justify-between p-3 rounded border border-border-subtle bg-panel cursor-pointer">
                <div>
                  <p className="text-xs font-medium text-text-primary">
                    Show Minimap
                  </p>
                  <p className="text-[11px] text-text-secondary">
                    Render code overview minimap on the right side of Monaco.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={editorMinimap}
                  onChange={(e) =>
                    updatePreference('editorMinimap', e.target.checked)
                  }
                  className="accent-accent-primary"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded border border-border-subtle bg-panel cursor-pointer">
                <div>
                  <p className="text-xs font-medium text-text-primary">
                    Word Wrap
                  </p>
                  <p className="text-[11px] text-text-secondary">
                    Wrap long lines inside the active editor viewport.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={editorWordWrap === 'on'}
                  onChange={(e) =>
                    updatePreference(
                      'editorWordWrap',
                      e.target.checked ? 'on' : 'off'
                    )
                  }
                  className="accent-accent-primary"
                />
              </label>
            </div>
          )}

          {settingsSection === 'terminal' && (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-text-primary">
                Terminal Preview Settings
              </h3>

              <div className="flex items-center justify-between p-3 rounded border border-border-subtle bg-panel">
                <div>
                  <p className="text-xs font-medium text-text-primary">
                    Terminal Font Size
                  </p>
                  <p className="text-[11px] text-text-secondary">
                    Applies to the xterm.js preview instance.
                  </p>
                </div>
                <select
                  value={terminalFontSize}
                  onChange={(e) =>
                    updatePreference('terminalFontSize', Number(e.target.value))
                  }
                  className="px-2.5 py-1 rounded border border-border-subtle bg-app text-xs text-text-primary"
                >
                  {[11, 12, 13, 14].map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}px
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between p-3 rounded border border-border-subtle bg-panel">
                <div>
                  <p className="text-xs font-medium text-text-primary">
                    Cursor Style
                  </p>
                  <p className="text-[11px] text-text-secondary">
                    Shape of the terminal cursor.
                  </p>
                </div>
                <select
                  value={terminalCursorStyle}
                  onChange={(e) =>
                    updatePreference(
                      'terminalCursorStyle',
                      e.target.value as 'block' | 'bar' | 'underline'
                    )
                  }
                  className="px-2.5 py-1 rounded border border-border-subtle bg-app text-xs text-text-primary"
                >
                  <option value="block">Block</option>
                  <option value="bar">Bar</option>
                  <option value="underline">Underline</option>
                </select>
              </div>
            </div>
          )}

          {settingsSection === 'shortcuts' && (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-text-primary">
                Keyboard Shortcuts
              </h3>
              <div className="rounded border border-border-subtle divide-y divide-border-subtle bg-panel">
                {SHORTCUTS.map((s) => (
                  <div
                    key={s.action}
                    className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                  >
                    <span className="text-text-primary">{s.action}</span>
                    <kbd className="px-2 py-0.5 rounded border border-border-subtle bg-app font-mono text-[11px] text-text-secondary">
                      {s.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          )}

          {settingsSection === 'preferences' && (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-text-primary">
                Application Preferences
              </h3>

              <label className="flex items-center justify-between p-3 rounded border border-border-subtle bg-panel cursor-pointer">
                <div>
                  <p className="text-xs font-medium text-text-primary">
                    Auto Save
                  </p>
                  <p className="text-[11px] text-text-secondary">
                    Automatically save modified files after typing stops.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={autoSave}
                  onChange={(e) =>
                    updatePreference('autoSave', e.target.checked)
                  }
                  className="accent-accent-primary"
                />
              </label>

              {autoSave && (
                <div className="flex items-center justify-between p-3 rounded border border-border-subtle bg-panel">
                  <div>
                    <p className="text-xs font-medium text-text-primary">
                      Auto Save Delay
                    </p>
                    <p className="text-[11px] text-text-secondary">
                      Delay in milliseconds before saving changes.
                    </p>
                  </div>
                  <select
                    value={autoSaveDelayMs}
                    onChange={(e) =>
                      updatePreference('autoSaveDelayMs', Number(e.target.value))
                    }
                    className="px-2.5 py-1 rounded border border-border-subtle bg-app text-xs text-text-primary"
                  >
                    <option value={1000}>1000 ms</option>
                    <option value={1500}>1500 ms</option>
                    <option value={3000}>3000 ms</option>
                    <option value={5000}>5000 ms</option>
                  </select>
                </div>
              )}

              <label className="flex items-center justify-between p-3 rounded border border-border-subtle bg-panel cursor-pointer">
                <div>
                  <p className="text-xs font-medium text-text-primary">
                    Diagnostic Telemetry
                  </p>
                  <p className="text-[11px] text-text-secondary">
                    Disabled by default in DevX tool desktop builds.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={telemetryEnabled}
                  onChange={(e) =>
                    updatePreference('telemetryEnabled', e.target.checked)
                  }
                  className="accent-accent-primary"
                />
              </label>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
