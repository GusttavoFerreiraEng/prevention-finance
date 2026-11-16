"use client";

import Link from "next/link";
import { AppForm } from "@/components/ui/app-form";
import { PasswordField } from "@/components/auth/password-field";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { responseMessage } from "@/lib/api";
import { AuthCard } from "@/components/auth/auth-card";
import { AuthFeedback } from "@/components/auth/auth-feedback";

type Mode = "register" | "confirm-email" | "forgot-password" | "reset-password";
const screens = {
  register: {
    title: "Criar sua conta",
    description: "Cadastre seu e-mail e escolha uma senha.",
    button: "Criar conta",
  },
  "confirm-email": {
    title: "Confirmar e-mail",
    description: "Se houver confirmação pendente, use o código do e-mail. Já tem conta? Volte para entrar.",
    button: "Confirmar e-mail",
  },
  "forgot-password": {
    title: "Recuperar acesso",
    description: "Enviaremos as instruções de recuperação para seu e-mail.",
    button: "Enviar instruções",
  },
  "reset-password": {
    title: "Redefinir senha",
    description:
      "Use o token recebido por e-mail para escolher sua nova senha.",
    button: "Salvar nova senha",
  },
};

export default function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const screen = screens[mode];
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [code, setCode] = useState("");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [completed, setCompleted] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [confirmationError, setConfirmationError] = useState("");
  const passwordField = useRef<HTMLInputElement>(null);
  const confirmationField = useRef<HTMLInputElement>(null);
  const needsPassword = mode === "register" || mode === "reset-password";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setMessage("");
    setPasswordError("");
    setConfirmationError("");
    if (needsPassword && password !== confirmation) {
      setConfirmationError("As senhas precisam ser iguais.");
      confirmationField.current?.focus();
      return;
    }
    if (needsPassword && new TextEncoder().encode(password).length > 72) {
      setPasswordError(
        "A senha deve ter no máximo 72 bytes. Reduza a quantidade de caracteres.",
      );
      passwordField.current?.focus();
      return;
    }
    setBusy(true);
    try {
      const body =
        mode === "register"
          ? { email: email.trim(), password }
          : mode === "confirm-email"
            ? { email: email.trim(), code }
            : mode === "reset-password"
              ? {
                  email: email.trim(),
                  token: token.trim(),
                  novaSenha: password,
                }
              : { email: email.trim() };
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok)
        throw new Error(
          await responseMessage(
            response,
            "Não foi possível concluir. Tente novamente.",
          ),
        );
      if (mode === "register") {
        router.push("/confirmar-email");
        return;
      }
      setCompleted(true);
      setPassword("");
      setConfirmation("");
      setToken("");
      setMessage(
        mode === "confirm-email"
          ? "E-mail confirmado. Você já pode entrar."
          : mode === "reset-password"
            ? "Senha alterada. Entre com sua nova senha."
            : "Se houver uma conta com esse e-mail, você receberá as instruções de recuperação.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha de conexão.");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (busy) return;
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Informe um e-mail válido antes de reenviar.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/auth/resend-confirmation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (!response.ok)
        throw new Error(
          await responseMessage(
            response,
            "Não foi possível reenviar o código.",
          ),
        );
      setMessage("Se houver confirmação pendente, enviaremos um código para esse e-mail.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha de conexão.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard
      title={screen.title}
      description={completed ? message : screen.description}
    >
      {!completed && (
        <AppForm onSubmit={submit} className="auth-form">
          <label className="block text-sm">
            E-mail
            <input
              className="field mt-2"
              type="email"
              autoComplete="email"
              maxLength={256}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          {mode === "confirm-email" && (
            <label className="block text-sm">
              Código de confirmação
              <input
                className="field mt-2"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
          )}
          {mode === "reset-password" && (
            <PasswordField
              id="reset-token"
              label="Token recebido por e-mail"
              autoComplete="off"
              value={token}
              onChange={setToken}
            />
          )}
          {needsPassword && (
            <>
              <PasswordField
                id="new-password"
                label={mode === "register" ? "Senha" : "Nova senha"}
                autoComplete="new-password"
                minLength={8}
                value={password}
                inputRef={passwordField}
                error={passwordError}
                onChange={(value) => {
                  setPassword(value);
                  setPasswordError("");
                }}
              />
              <p className="muted small auth-password-hint">
                Use pelo menos 8 caracteres.
              </p>
              <PasswordField
                id="confirm-password"
                label="Confirmar senha"
                autoComplete="new-password"
                value={confirmation}
                inputRef={confirmationField}
                error={confirmationError}
                onChange={(value) => {
                  setConfirmation(value);
                  setConfirmationError("");
                }}
              />
            </>
          )}
          <AuthFeedback
            message={error || (!completed ? message : "")}
            tone={error ? "error" : "success"}
          />
          <button disabled={busy} className="btn w-full" aria-busy={busy}>
            {busy ? "Aguarde..." : screen.button}
          </button>
          {mode === "confirm-email" && (
            <button
              type="button"
              disabled={busy}
              className="text-mauve text-sm w-full"
              onClick={() => void resend()}
            >
              Reenviar código
            </button>
          )}
        </AppForm>
      )}
      {completed && (
        <AuthFeedback
          message={message || error}
          tone={error ? "error" : "success"}
        />
      )}
      <nav className="auth-links">
        <Link href="/">Voltar para entrar</Link>
        {mode === "forgot-password" && (
          <Link href="/redefinir-senha">Já recebi o token</Link>
        )}
      </nav>
    </AuthCard>
  );
}
