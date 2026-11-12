"use client";
import { type Ref } from "react";
import Link from "next/link";
import {
  Menu,
  ChevronDown,
  CalendarDays,
  RefreshCw,
  UserRound,
  LogOut,
  Settings2,
} from "lucide-react";
import { type Filters } from "@/lib/finance";
export function DashboardHeader({
  title,
  description,
  overview,
  profile,
  onMenu,
  headingRef,
  draft,
  period,
  setDraft,
  apply,
  refresh,
  loading,
  busy,
  logout,
}: {
  title: string;
  description: string;
  overview: boolean;
  profile: { email: string } | null;
  onMenu: () => void;
  headingRef: Ref<HTMLHeadingElement>;
  draft: Filters;
  period: Pick<Filters, "from" | "to">;
  setDraft: (draft: Filters) => void;
  apply: (e: React.FormEvent) => void;
  refresh: () => void;
  loading: boolean;
  busy: boolean;
  logout: () => void;
}) {
  const initials = profile?.email.slice(0, 2).toUpperCase();
  return (
    <header className="dashboard-header reveal">
      <div className="header-title">
        <button
          className="icon-button mobile-menu-button"
          aria-label="Abrir menu"
          onClick={onMenu}
        >
          <Menu size={20} />
        </button>
        <div>
          <h1 ref={headingRef} tabIndex={-1}>
            {overview ? "Bem-vindo de volta." : title}
          </h1>
          <p>{description}</p>
        </div>
      </div>
      <div className="header-actions">
        <button
          className={`icon-button refresh-button ${loading ? "is-loading" : ""}`}
          disabled={loading || busy}
          aria-label="Atualizar dados"
          onClick={refresh}
        >
          <RefreshCw size={17} />
        </button>
        <details className="period-picker">
          <summary>
            <CalendarDays size={15} />
            <span>
              {period.from.split("-").reverse().slice(0, 2).join("/")} —{" "}
              {period.to.split("-").reverse().slice(0, 2).join("/")}
            </span>
            <ChevronDown size={13} />
          </summary>
          <form onSubmit={apply} className="popover period-popover">
            <h3>Escolha o período</h3>
            <label>
              De
              <input
                type="date"
                className="field"
                required
                value={draft.from}
                onChange={(e) => setDraft({ ...draft, from: e.target.value })}
              />
            </label>
            <label>
              Até
              <input
                type="date"
                className="field"
                required
                value={draft.to}
                onChange={(e) => setDraft({ ...draft, to: e.target.value })}
              />
            </label>
            <button className="btn" disabled={busy || loading}>
              Aplicar período
            </button>
          </form>
        </details>
        <details className="user-menu">
          <summary aria-label="Menu da sua conta">
            <span className="avatar">
              {initials || <UserRound size={17} />}
            </span>
            {profile && (
              <span className="user-copy">
                <strong>Sua conta</strong>
                <span>{profile.email}</span>
              </span>
            )}
            <ChevronDown size={13} />
          </summary>
          <div className="popover">
            <Link href="/configuracoes">
              <Settings2 size={16} />
              Configurações
            </Link>
            <button onClick={logout} disabled={busy}>
              <LogOut size={16} />
              Sair
            </button>
          </div>
        </details>
      </div>
    </header>
  );
}
