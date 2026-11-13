"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleAlert,
  KeyRound,
  Laptop,
  Mail,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { AppForm } from "@/components/ui/app-form";
import { PasswordField } from "@/components/auth/password-field";
import { Skeleton } from "@/components/ui/glow-card";
import { useConfirmation } from "@/components/ui/confirmation";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { type Section } from "@/components/layout/sidebar";
import { apiFetch, responseMessage, SessionExpiredError } from "@/lib/api";

type Profile = {
  id: number;
  email: string;
  role: string;
  hasPassword?: boolean;
};
type Providers = { local: boolean; google: boolean };
type Errors = { current?: string; password?: string; confirmation?: string };

export default function SettingsPage() {
  const router = useRouter();
  const { confirm, confirmation: confirmationDialog } = useConfirmation();
  const [menuOpen, setMenuOpen] = useState(false),
    [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null),
    [providers, setProviders] = useState<Providers | null>(null);
  const [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const [current, setCurrent] = useState(""),
    [password, setPassword] = useState(""),
    [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false),
    [loggingOut, setLoggingOut] = useState(false),
    [fieldErrors, setFieldErrors] = useState<Errors>({});
  const currentField = useRef<HTMLInputElement>(null),
    newField = useRef<HTMLInputElement>(null),
    confirmationField = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null),
    mutation = useRef(false),
    errorBox = useRef<HTMLDivElement>(null);
  const dirty = !!(current || password || confirmation);

  const handleError = useCallback(
    (value: unknown) => {
      if (value instanceof SessionExpiredError) {
        router.replace("/");
        return;
      }
      setError(
        value instanceof Error
          ? value.message
          : "Falha de conexão. Tente novamente.",
      );
    },
    [router],
  );
  const load = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError("");
    try {
      const [account, access] = await Promise.all([
        apiFetch("/api/auth/profile", { signal: controller.signal }),
        fetch("/api/auth/providers", {
          cache: "no-store",
          signal: controller.signal,
        }),
      ]);
      if (!account.ok || !access.ok)
        throw new Error(
          "Não foi possível carregar suas configurações. Tente novamente.",
        );
      const [user, options] = await Promise.all([
        account.json(),
        access.json(),
      ]);
      if (!controller.signal.aborted) {
        setProfile(user);
        setProviders(options);
      }
    } catch (value) {
      if (!controller.signal.aborted) handleError(value);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [handleError]);
  useEffect(() => {
    void load();
    return () => request.current?.abort();
  }, [load]);
  useEffect(() => {
    if (!dirty || message) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, message]);

  async function discardAllowed() {
    return (
      !dirty ||
      (await confirm({
        title: "Descartar alterações de senha?",
        description: "As senhas digitadas ainda não foram salvas.",
        action: "Descartar alterações",
      }))
    );
  }
  async function navigate(section: Section) {
    if (busy || loggingOut) return;
    if (await discardAllowed()) router.push(`/dashboard?secao=${section}`);
  }
  async function logout() {
    if (loggingOut || busy || !(await discardAllowed())) return;
    setLoggingOut(true);
    setError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok)
        throw new Error(
          await responseMessage(
            response,
            "Não foi possível sair. Tente novamente.",
          ),
        );
      router.replace("/");
      router.refresh();
    } catch (value) {
      handleError(value);
    } finally {
      setLoggingOut(false);
    }
  }
  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    if (mutation.current) return;
    setError("");
    setFieldErrors({});
    if (password !== confirmation) {
      setFieldErrors({ confirmation: "As senhas precisam ser iguais." });
      confirmationField.current?.focus();
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setFieldErrors({
        password: "Use no máximo 72 bytes. Reduza a quantidade de caracteres.",
      });
      newField.current?.focus();
      return;
    }
    mutation.current = true;
    setBusy(true);
    try {
      const response = await apiFetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senhaAtual: current, novaSenha: password }),
      });
      if (!response.ok) {
        const text = await responseMessage(
          response,
          "Não foi possível alterar a senha.",
        );
        if (text.toLowerCase().includes("atual")) {
          setFieldErrors({ current: text });
          currentField.current?.focus();
          return;
        }
        throw new Error(text);
      }
      setCurrent("");
      setPassword("");
      setConfirmation("");
      setMessage("Senha alterada. Entre novamente com sua nova senha.");
    } catch (value) {
      handleError(value);
      requestAnimationFrame(() => errorBox.current?.focus());
    } finally {
      mutation.current = false;
      setBusy(false);
    }
  }
  async function logoutAll() {
    if (busy || loggingOut) return;
    const accepted = await confirm({
      title: "Sair de todos os dispositivos?",
      description: `${dirty ? "As alterações de senha não serão salvas. " : ""}Você precisará entrar novamente em todos os dispositivos, incluindo este.`,
      action: "Sair de todos os dispositivos",
    });
    if (!accepted) return;
    setBusy(true);
    setError("");
    try {
      const response = await apiFetch("/api/auth/logout-all", {
        method: "POST",
      });
      if (!response.ok)
        throw new Error(
          await responseMessage(
            response,
            "Não foi possível encerrar as sessões.",
          ),
        );
      setCurrent("");
      setPassword("");
      setConfirmation("");
      router.replace("/");
      router.refresh();
    } catch (value) {
      handleError(value);
    } finally {
      setBusy(false);
    }
  }
  const localPassword = providers?.local && profile?.hasPassword !== false;
  return (
    <WorkspaceShell
      active="configuracoes"
      onNavigate={(section) => void navigate(section)}
      onLogout={() => void logout()}
      busy={loggingOut || busy}
      open={menuOpen}
      onClose={() => setMenuOpen(false)}
      overlay={confirmationDialog}
    >
      <DashboardHeader
        title="Configurações"
        description="Seu acesso e sua conta, em um só lugar."
        profile={profile}
        onMenu={() => setMenuOpen(true)}
        refresh={() => void load()}
        loading={loading}
        busy={busy || loggingOut}
        logout={() => void logout()}
      />
      <div className="workspace-toolbar">
        <nav className="workspace-breadcrumb" aria-label="Localização">
          <button type="button" onClick={() => void navigate("visao-geral")}>
            Meu espaço
          </button>
          <ChevronRight size={12} />
          <strong aria-current="page">Configurações</strong>
        </nav>
        <button
          type="button"
          className="text-button settings-back"
          onClick={() => void navigate("visao-geral")}
        >
          <ArrowLeft size={14} />
          Voltar ao painel
        </button>
      </div>
      <div className="settings-content" aria-busy={loading}>
        {error && (
          <div
            ref={errorBox}
            tabIndex={-1}
            role="alert"
            className="notice notice-error"
          >
            <CircleAlert size={17} />
            <span>{error}</span>
            {!profile && (
              <button
                type="button"
                className="text-button"
                disabled={loading}
                onClick={() => void load()}
              >
                Tentar novamente
              </button>
            )}
          </div>
        )}
        {loading && !profile ? (
          <div className="settings-grid">
            <div className="panel settings-loading" role="status">
              <span className="sr-only">Carregando configurações</span>
              <Skeleton className="list-skeleton" />
              <Skeleton className="account-skeleton" />
            </div>
            <div className="panel settings-loading" aria-hidden="true">
              <Skeleton className="list-skeleton" />
              <Skeleton className="account-skeleton" />
            </div>
          </div>
        ) : (
          profile && (
            <div className="settings-grid">
              <section className="panel settings-security">
                <div className="settings-section-heading">
                  <span className="settings-icon">
                    <KeyRound size={20} />
                  </span>
                  <div>
                    <h2>Segurança da conta</h2>
                    <p>
                      {localPassword
                        ? "Mantenha seu acesso atualizado."
                        : "Gerencie a forma como você entra."}
                    </p>
                  </div>
                </div>
                {message ? (
                  <div className="settings-success">
                    <span className="settings-icon">
                      <Check size={22} />
                    </span>
                    <p role="status">{message}</p>
                    <Link href="/" className="btn">
                      Entrar novamente
                      <ArrowUpRight size={15} />
                    </Link>
                  </div>
                ) : localPassword ? (
                  <AppForm
                    className="settings-password-form"
                    onSubmit={changePassword}
                  >
                    <PasswordField
                      id="current-password"
                      label="Senha atual"
                      value={current}
                      onChange={setCurrent}
                      inputRef={currentField}
                      error={fieldErrors.current}
                    />
                    <div className="settings-password-fields">
                      <PasswordField
                        id="new-password"
                        label="Nova senha"
                        autoComplete="new-password"
                        minLength={8}
                        value={password}
                        onChange={setPassword}
                        inputRef={newField}
                        error={fieldErrors.password}
                      />
                      <PasswordField
                        id="confirm-password"
                        label="Confirmar nova senha"
                        autoComplete="new-password"
                        value={confirmation}
                        onChange={setConfirmation}
                        inputRef={confirmationField}
                        error={fieldErrors.confirmation}
                      />
                    </div>
                    <p className="settings-password-hint">
                      Use pelo menos 8 caracteres e no máximo 72 bytes. Ao
                      salvar, você precisará entrar novamente.
                    </p>
                    <div className="settings-form-actions">
                      <button
                        className="btn"
                        disabled={busy || loading}
                        aria-busy={busy}
                      >
                        {busy ? "Salvando..." : "Salvar nova senha"}
                      </button>
                      <button
                        type="button"
                        className="text-button"
                        disabled={busy || !dirty}
                        onClick={() => {
                          setCurrent("");
                          setPassword("");
                          setConfirmation("");
                          setFieldErrors({});
                          setError("");
                        }}
                      >
                        Limpar campos
                      </button>
                    </div>
                  </AppForm>
                ) : (
                  <div className="settings-provider">
                    <span className="settings-icon">
                      <ShieldCheck size={24} />
                    </span>
                    <h3>
                      {providers?.google
                        ? "Acesso com Google"
                        : "Acesso da sua conta"}
                    </h3>
                    <p>
                      {providers?.google
                        ? "Sua senha e a recuperação de acesso são gerenciadas na sua Conta Google."
                        : "Esta conta não possui uma senha local. Use o mesmo provedor utilizado para entrar."}
                    </p>
                    {providers?.google && (
                      <a
                        className="btn btn-secondary"
                        href="https://myaccount.google.com/security"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Gerenciar acesso no Google
                        <ArrowUpRight size={15} />
                      </a>
                    )}
                  </div>
                )}
              </section>
              <div className="settings-aside">
                <section className="panel settings-profile">
                  <div className="settings-profile-heading">
                    <span className="avatar settings-avatar">
                      {profile.email.slice(0, 2).toUpperCase() || (
                        <UserRound size={22} />
                      )}
                    </span>
                    <div>
                      <h2>Minha conta</h2>
                      <p>Sua identificação na plataforma</p>
                    </div>
                  </div>
                  <dl>
                    <div>
                      <dt>
                        <Mail size={14} />
                        E-mail da conta
                      </dt>
                      <dd>{profile.email}</dd>
                    </div>
                    <div>
                      <dt>
                        <ShieldCheck size={14} />
                        Forma de acesso
                      </dt>
                      <dd>
                        {localPassword
                          ? "E-mail e senha"
                          : providers?.google
                            ? "Google"
                            : "Provedor da sua conta"}
                      </dd>
                    </div>
                  </dl>
                </section>
                <section className="panel settings-sessions">
                  <div className="settings-section-heading">
                    <span className="settings-icon">
                      <Laptop size={20} />
                    </span>
                    <div>
                      <h2>Sessões</h2>
                      <p>Controle seu acesso</p>
                    </div>
                  </div>
                  <p>
                    Encerre o acesso em todos os dispositivos, incluindo este.
                    Você precisará entrar novamente.
                  </p>
                  <button
                    type="button"
                    className="btn settings-logout-all"
                    disabled={busy || loading || !!message}
                    onClick={() => void logoutAll()}
                  >
                    Sair de todos os dispositivos
                  </button>
                </section>
              </div>
            </div>
          )
        )}
      </div>
    </WorkspaceShell>
  );
}
