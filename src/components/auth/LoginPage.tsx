import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Code2, ShieldCheck, User } from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { TitleBar } from '@/components/layout/TitleBar';

export const LoginPage: React.FC = () => {
  const userName = useWorkbenchStore((s) => s.userName);
  const userEmail = useWorkbenchStore((s) => s.userEmail);
  const signIn = useWorkbenchStore((s) => s.signIn);
  const backToIntro = useWorkbenchStore((s) => s.backToIntro);

  const [name, setName] = useState(userName || 'Developer');
  const [email, setEmail] = useState(userEmail || 'dev@devx.local');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    signIn(name.trim() || 'Developer', email.trim() || 'dev@devx.local');
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-app text-text-primary overflow-hidden">
      <TitleBar />

      <div className="flex-1 flex items-center justify-center p-6 bg-app">
        <div className="w-full max-w-md rounded-xl border border-border-subtle bg-panel shadow-2xl overflow-hidden">
          {/* Uploaded DevX Logo Banner */}
          <div className="relative bg-[#070B12] border-b border-border-subtle">
            <img
              src="./devx-logo.jpg"
              alt="DevX - Code, Build, Test, Ship"
              className="w-full h-52 object-cover"
            />
          </div>

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h1 className="text-base font-semibold text-text-primary">
                  Sign in to DevX tool
                </h1>
                <p className="text-xs text-text-secondary mt-0.5">
                  Start your local desktop workspace session.
                </p>
              </div>
              <button
                type="button"
                onClick={backToIntro}
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] text-text-secondary hover:text-text-primary hover:bg-hover"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Back</span>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-text-secondary mb-1">
                  Developer Name
                </label>
                <div className="flex items-center gap-2 px-3 h-9 rounded-md border border-border-subtle bg-app focus-within:border-accent-primary">
                  <User className="w-3.5 h-3.5 text-text-muted shrink-0" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    required
                    className="w-full bg-transparent text-xs text-text-primary placeholder:text-text-muted focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-text-secondary mb-1">
                  Workspace Email
                </label>
                <div className="flex items-center gap-2 px-3 h-9 rounded-md border border-border-subtle bg-app focus-within:border-accent-primary">
                  <Code2 className="w-3.5 h-3.5 text-text-muted shrink-0" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="developer@company.com"
                    required
                    className="w-full bg-transparent text-xs text-text-primary placeholder:text-text-muted focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-9 rounded-md bg-accent-primary text-[#0D1117] text-xs font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
            >
              <span>Continue to Workbench</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <div className="pt-2 border-t border-border-subtle flex items-center justify-between text-[11px] text-text-muted">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-status-success" />
                <span>Local Offline Profile</span>
              </span>
              <span className="font-mono">DevX v0.1.0</span>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
