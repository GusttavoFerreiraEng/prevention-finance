"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Brand } from "@/components/ui/brand";
import { PasswordField } from "@/components/auth/password-field";
import { responseMessage } from "@/lib/api";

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
    <main className="auth-secondary min-h-screen flex items-center justify-center px-5 py-14">
      <section className="panel w-full max-w-md space-y-5">
        <Brand />
        <h1 className="text-2xl">Conectar sua conta ao Google</h1>
        <p className="muted small">
          Já existe uma conta com esse e-mail. Confirme a senha que você usava
          para preservar suas contas e movimentações.
        </p>
        {email && <p className="small">{email}</p>}
        {!ready && !error && (
          <p role="status">Verificando sua confirmação...</p>
        )}
        {error && (
          <div role="alert" className="notice notice-error">
            {error}
          </div>
        )}
        {ready && (
          <form noValidate className="login-form" onSubmit={submit}>
            <PasswordField
              id="link-password"
              label="Senha da conta existente"
              value={password}
              onChange={setPassword}
              inputRef={field}
              error={fieldError}
            />
            <button className="btn" disabled={busy} aria-busy={busy}>
              {busy ? "Conectando..." : "Conectar ao Google"}
            </button>
          </form>
        )}
        <Link className="text-button" href="/">
          Voltar para entrar
        </Link>
      </section>
    </main>
  );
}
