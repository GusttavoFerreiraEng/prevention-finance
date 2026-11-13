"use client";

import { AppForm } from "@/components/ui/app-form";
import { HeaderPopover } from "@/components/ui/header-popover";
import { useId, useRef, useState, type Ref } from "react";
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
import { periodError, type Filters } from "@/lib/finance";

type Props = {
  title: string;
  description: string;
  overview?: boolean;
  profile: { email: string } | null;
  onMenu: () => void;
  headingRef?: Ref<HTMLHeadingElement>;
  refresh: () => void;
  loading: boolean;
  busy: boolean;
  logout: () => void;
  draft?: Filters;
  period?: Pick<Filters, "from" | "to">;
  setDraft?: (draft: Filters) => void;
  apply?: (event: React.FormEvent) => boolean;
};
export function DashboardHeader({
  title,
  description,
  overview = false,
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
}: Props) {
  const initials = profile?.email.slice(0, 2).toUpperCase();
  const [dateError, setDateError] = useState("");
  const errorId = useId();
  const endField = useRef<HTMLInputElement>(null);
  return (
    <header className="dashboard-header reveal">
      <div className="header-title">
        <button
          type="button"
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
          type="button"
          className={`icon-button refresh-button ${loading ? "is-loading" : ""}`}
          disabled={loading || busy}
          aria-label="Atualizar dados"
          onClick={refresh}
        >
          <RefreshCw size={17} />
        </button>
        {period && draft && apply && setDraft && (
          <HeaderPopover
            variant="period"
            label="Escolher período"
            trigger={
              <>
                <CalendarDays size={15} />
                <span>
                  {period.from.split("-").reverse().slice(0, 2).join("/")} —{" "}
                  {period.to.split("-").reverse().slice(0, 2).join("/")}
                </span>
                <ChevronDown size={13} />
              </>
            }
          >
            {(close) => (
              <AppForm
                onSubmit={(event) => {
                  const invalid = periodError(draft.from, draft.to);
                  setDateError(invalid);
                  if (invalid) {
                    endField.current?.focus();
                    return;
                  }
                  if (apply(event)) close();
                }}
                className="period-form"
              >
                <h2>Escolha o período</h2>
                <label>
                  De
                  <input
                    type="date"
                    className="field"
                    required
                    min="1900-01-01"
                    max="9999-12-31"
                    value={draft.from}
                    onChange={(event) => {
                      setDateError("");
                      setDraft({ ...draft, from: event.target.value });
                    }}
                  />
                </label>
                <label>
                  Até
                  <input
                    ref={endField}
                    type="date"
                    className="field"
                    required
                    min="1900-01-01"
                    max="9999-12-31"
                    value={draft.to}
                    aria-invalid={!!dateError}
                    aria-describedby={dateError ? errorId : undefined}
                    onChange={(event) => {
                      setDateError("");
                      setDraft({ ...draft, to: event.target.value });
                    }}
                  />
                </label>
                {dateError && (
                  <p id={errorId} role="alert" className="field-error">
                    {dateError}
                  </p>
                )}
                <button className="btn" disabled={busy || loading}>
                  Aplicar período
                </button>
              </AppForm>
            )}
          </HeaderPopover>
        )}
        <HeaderPopover
          variant="user"
          label="Menu da sua conta"
          trigger={
            <>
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
            </>
          }
        >
          {(close) => (
            <>
              <Link href="/configuracoes" onClick={close}>
                <Settings2 size={16} />
                Configurações
              </Link>
              <button
                type="button"
                onClick={() => {
                  close();
                  logout();
                }}
                disabled={busy}
              >
                <LogOut size={16} />
                Sair
              </button>
            </>
          )}
        </HeaderPopover>
      </div>
    </header>
  );
}
