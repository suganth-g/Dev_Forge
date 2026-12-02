import React, { useEffect, useRef } from 'react';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebLinksAddon } from '@xterm/addon-web-links';
import '@xterm/xterm/css/xterm.css';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { TerminalSession } from '@/types/ide';

interface TerminalInstanceProps {
  session: TerminalSession;
  isVisible: boolean;
  isActive: boolean;
}

export const TerminalInstance: React.FC<TerminalInstanceProps> = ({
  session,
  isVisible,
  isActive,
}) => {
  const terminalFontSize = useWorkbenchStore((s) => s.terminalFontSize);
  const terminalCursorStyle = useWorkbenchStore((s) => s.terminalCursorStyle);
  const theme = useWorkbenchStore((s) => s.theme);
  const terminalClearSignal = useWorkbenchStore((s) => s.terminalClearSignal);
  const markTerminalExited = useWorkbenchStore((s) => s.markTerminalExited);

  const containerRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<XTerm | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const lastClearSignalRef = useRef(terminalClearSignal);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const term = new XTerm({
      fontFamily: "'JetBrains Mono', Consolas, monospace",
      fontSize: terminalFontSize,
      cursorStyle: terminalCursorStyle,
      cursorBlink: true,
      scrollback: 5000,
      allowProposedApi: true,
      theme: {
        background: theme === 'light' ? '#F0F3F6' : '#0D1117',
        foreground: theme === 'light' ? '#1F2328' : '#E6EDF3',
        cursor: '#38BDF8',
        selectionBackground: 'rgba(56, 189, 248, 0.28)',
      },
    });

    const fitAddon = new FitAddon();
    const webLinksAddon = new WebLinksAddon();
    term.loadAddon(fitAddon);
    term.loadAddon(webLinksAddon);
    term.open(container);

    // Handle copy/paste & clear shortcuts inside xterm
    term.attachCustomKeyEventHandler((ev) => {
      if (ev.type !== 'keydown') return true;
      const mod = ev.ctrlKey || ev.metaKey;
      if (mod && ev.shiftKey && ev.key.toLowerCase() === 'c') {
        const selection = term.getSelection();
        if (selection) {
          void navigator.clipboard.writeText(selection);
        }
        return false;
      }
      if (mod && ev.shiftKey && ev.key.toLowerCase() === 'v') {
        void navigator.clipboard.readText().then((text) => {
          if (text) {
            void window.devforge?.terminal.write(session.id, text);
          }
        });
        return false;
      }
      if (mod && !ev.shiftKey && ev.key.toLowerCase() === 'l') {
        term.clear();
        return false;
      }
      return true;
    });

    const sendFitResize = () => {
      try {
        fitAddon.fit();
        if (term.cols > 0 && term.rows > 0) {
          void window.devforge?.terminal.resize(session.id, term.cols, term.rows);
        }
      } catch {
        // Ignore resize errors when hidden
      }
    };

    const dataDisposable = term.onData((data) => {
      void window.devforge?.terminal.write(session.id, data);
    });

    const unsubData = window.devforge?.terminal.onData((payload) => {
      if (payload.sessionId === session.id) {
        term.write(payload.data);
      }
    });

    const unsubExit = window.devforge?.terminal.onExit((payload) => {
      if (payload.sessionId === session.id) {
        term.writeln(
          `\r\n\x1b[90m[Process exited with code ${payload.exitCode}]\x1b[0m`
        );
        markTerminalExited(session.id, payload.exitCode);
      }
    });

    const observer = new ResizeObserver(() => {
      if (container.offsetParent !== null) {
        sendFitResize();
      }
    });
    observer.observe(container);

    xtermRef.current = term;
    fitAddonRef.current = fitAddon;
    setTimeout(sendFitResize, 30);

    return () => {
      observer.disconnect();
      dataDisposable.dispose();
      unsubData?.();
      unsubExit?.();
      term.dispose();
      xtermRef.current = null;
      fitAddonRef.current = null;
    };
    // Only recreate xterm instance if session.id changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id]);

  // Apply dynamic font/theme updates without killing PTY
  useEffect(() => {
    const term = xtermRef.current;
    if (!term) return;
    term.options.fontSize = terminalFontSize;
    term.options.cursorStyle = terminalCursorStyle;
    term.options.theme = {
      background: theme === 'light' ? '#F0F3F6' : '#0D1117',
      foreground: theme === 'light' ? '#1F2328' : '#E6EDF3',
      cursor: '#38BDF8',
      selectionBackground: 'rgba(56, 189, 248, 0.28)',
    };
    if (isVisible) {
      try {
        fitAddonRef.current?.fit();
      } catch {
        // Ignore
      }
    }
  }, [terminalFontSize, terminalCursorStyle, theme, isVisible]);

  // Refit & focus when becoming visible
  useEffect(() => {
    if (!isVisible) return;
    const timer = setTimeout(() => {
      try {
        fitAddonRef.current?.fit();
        const term = xtermRef.current;
        if (term && term.cols > 0 && term.rows > 0) {
          void window.devforge?.terminal.resize(session.id, term.cols, term.rows);
        }
        if (isActive) {
          term?.focus();
        }
      } catch {
        // Ignore
      }
    }, 20);
    return () => clearTimeout(timer);
  }, [isVisible, isActive, session.id]);

  // Clear active terminal when clear signal increments
  useEffect(() => {
    if (terminalClearSignal !== lastClearSignalRef.current) {
      lastClearSignalRef.current = terminalClearSignal;
      if (isActive) {
        xtermRef.current?.clear();
      }
    }
  }, [terminalClearSignal, isActive]);

  return (
    <div
      ref={containerRef}
      className={isVisible ? 'w-full h-full' : 'hidden'}
    />
  );
};
