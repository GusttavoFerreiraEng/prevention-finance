"use client";

import { type ReactNode } from "react";
import { Sidebar, type Section } from "./sidebar";

export function WorkspaceShell({
  active,
  onNavigate,
  onLogout,
  open,
  onClose,
  busy,
  overlay,
  children,
}: {
  active: Section | "configuracoes";
  onNavigate: (section: Section) => void;
  onLogout: () => void;
  open: boolean;
  onClose: () => void;
  busy: boolean;
  overlay?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="app-background">
      {overlay}
      <a href="#main-content" className="skip-link">
        Ir para o conteúdo
      </a>
      <div className="app-shell">
        <Sidebar
          active={active}
          onNavigate={onNavigate}
          onLogout={onLogout}
          open={open}
          onClose={onClose}
          busy={busy}
        />
        <main id="main-content" className="dashboard-main">
          {children}
          <footer className="workspace-footer">
            <span>Feito para cuidar do que é seu.</span>
            <span>
              <span className="status-dot" />
              Prevention Finance
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
