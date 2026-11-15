"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PasswordField } from "@/components/auth/password-field";
import { responseMessage } from "@/lib/api";
import { AuthCard } from "@/components/auth/auth-card";
import { AuthFeedback } from "@/components/auth/auth-feedback";

export default function LinkGooglePage() {
  const router = useRouter();
  const field = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/v1/auth/google/pending", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok)
          throw new Error("A confirmação expirou. Entre com Google novamente.");
        const pending = await response.json();
        setEmail(pending.email);
        setReady(true);
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setError(
            error instanceof Error
              ? error.message
              : "Não foi possível carregar a confirmação.",
          );
      });
    return () => controller.abort();
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setFieldError("");
    if (!password) {
      setFieldError("Informe a senha da sua conta existente.");
      field.current?.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/auth/google/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!response.ok)
        throw new Error(
          await responseMessage(
            response,
            "Não foi possível vincular as contas.",
          ),
        );
      setPassword("");
      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Falha de conexão. Tente novamente.",
      );
      field.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard
      title="Conectar sua conta ao Google"
      description="Já existe uma conta com esse e-mail. Confirme a senha que você usava para preservar suas contas e movimentações."
    >
      {email && <p className="auth-identity">{email}</p>}
      {!ready && !error && <p role="status">Verificando sua confirmação...</p>}
      {!ready && <AuthFeedback message={error} />}
      {ready && (
        <form noValidate className="auth-form" onSubmit={submit}>
          <PasswordField
            id="link-password"
            label="Senha da conta existente"
            value={password}
            onChange={setPassword}
            inputRef={field}
            error={fieldError}
          />
          <AuthFeedback message={error} />
          <button className="btn" disabled={busy} aria-busy={busy}>
            {busy ? "Conectando..." : "Conectar ao Google"}
          </button>
        </form>
      )}
      <Link className="text-button auth-back-link" href="/">
        Voltar para entrar
      </Link>
    </AuthCard>
  );
}
