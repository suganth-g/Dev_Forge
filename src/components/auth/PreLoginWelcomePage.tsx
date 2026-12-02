import React from 'react';
import {
  ArrowRight,
  Code2,
  GitBranch,
  Globe,
  TerminalSquare,
} from 'lucide-react';
import { TitleBar } from '@/components/layout/TitleBar';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';

const HIGHLIGHTS = [
  {
    icon: Code2,
    title: 'Monaco Code Editor',
    desc: 'Multi-tab editing, IntelliSense & syntax highlighting',
    color: 'text-accent-primary',
  },
  {
    icon: TerminalSquare,
    title: 'Integrated Terminal',
    desc: 'Real PowerShell & Command Prompt sessions',
    color: 'text-status-success',
  },
  {
    icon: GitBranch,
    title: 'Visual Git Control',
    desc: 'Stage, commit, branch, diff & commit graph',
    color: 'text-accent-secondary',
  },
  {
    icon: Globe,
    title: 'API Studio',
    desc: 'Inspect endpoints, headers & JSON payloads',
    color: 'text-status-warning',
  },
];

export const PreLoginWelcomePage: React.FC = () => {
  const proceedToLogin = useWorkbenchStore((s) => s.proceedToLogin);

  return (
    <div className="h-screen w-screen flex flex-col bg-app text-text-primary overflow-hidden">
      <TitleBar />

      <div className="flex-1 flex items-center justify-center p-6 bg-app overflow-y-auto">
        <div className="w-full max-w-2xl rounded-xl border border-border-subtle bg-panel shadow-2xl overflow-hidden">
          {/* Hero Banner with DevX Logo */}
          <div className="relative bg-[#070B12] border-b border-border-subtle">
            <img
              src="./devx-logo.jpg"
              alt="DevX - Code, Build, Test, Ship"
              className="w-full h-64 object-cover"
            />
          </div>

          {/* Content */}
          <div className="p-6 md:p-8 space-y-6">
            <div className="text-center space-y-1.5">
              <h1 className="text-xl font-semibold text-text-primary tracking-tight">
                Welcome to DevX tool
              </h1>
              <p className="text-xs text-text-secondary max-w-md mx-auto">
                Your all-in-one desktop developer toolkit for coding, terminal
                workflows, and Git version control.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3 p-3 rounded-lg border border-border-subtle bg-app/70"
                  >
                    <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${item.color}`} />
                    <div>
                      <p className="text-xs font-semibold text-text-primary">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-text-muted mt-0.5 leading-snug">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-center pt-1">
              <button
                type="button"
                onClick={proceedToLogin}
                className="px-6 h-10 rounded-md bg-accent-primary text-[#0D1117] text-xs font-semibold inline-flex items-center gap-2 hover:opacity-90 transition-opacity shadow-lg"
              >
                <span>Get Started — Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
