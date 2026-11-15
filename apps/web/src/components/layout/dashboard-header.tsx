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
import {
  welcome,
  firstName,
  type ProfileIdentity,
} from "@/lib/profile-identity";
import { DateField } from "@/components/ui/date-field";

type Props = {
  title: string;
  description: string;
  overview?: boolean;
  profile: ProfileIdentity | null;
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
  const initials = (
    firstName(profile)?.slice(0, 2) ?? profile?.email.slice(0, 2)
  )?.toLocaleUpperCase("pt-BR");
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
            {overview ? welcome(profile) : title}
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
            onOpen={() => {
              setDateError("");
              setDraft({ ...draft, from: period.from, to: period.to });
            }}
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
            {(close, open) =>
              open && (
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
                  <DateField
                    label="De"
                    required
                    value={draft.from}
                    range={draft}
                    onChange={(value) => {
                      setDateError("");
                      setDraft({ ...draft, from: value });
                    }}
                  />
                  <DateField
                    label="Até"
                    inputRef={endField}
                    required
                    value={draft.to}
                    range={draft}
                    invalid={!!dateError}
                    describedBy={dateError ? errorId : undefined}
                    onChange={(value) => {
                      setDateError("");
                      setDraft({ ...draft, to: value });
                    }}
                  />
                  {dateError && (
                    <p id={errorId} role="alert" className="field-error">
                      {dateError}
                    </p>
                  )}
                  <div className="period-form-actions">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        setDraft({
                          ...draft,
                          from: period.from,
                          to: period.to,
                        });
                        setDateError("");
                        close();
                      }}
                    >
                      Cancelar
                    </button>
                    <button className="btn" disabled={busy || loading}>
                      Aplicar período
                    </button>
                  </div>
                </AppForm>
              )
            }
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
