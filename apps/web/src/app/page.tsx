"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { responseMessage } from "@/lib/api";
import { useRouter } from "next/navigation";
import { ArrowRight, ShieldCheck, CircleAlert } from "lucide-react";
import { Brand } from "@/components/ui/brand";
import { PasswordField } from "@/components/auth/password-field";

export default function Home() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [providers, setProviders] = useState<{
    google: boolean;
    local: boolean;
  } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});
  const emailField = useRef<HTMLInputElement>(null),
    passwordField = useRef<HTMLInputElement>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    const code = new URLSearchParams(window.location.search).get("auth_error");
    if (code)
      setError(
        code === "google_identity"
          ? "Não foi possível confirmar sua identidade Google. Use uma conta com e-mail verificado."
          : "Não foi possível concluir o acesso Google. Tente novamente.",
      );
    void fetch("/api/auth/providers", { cache: "no-store", signal: c.signal })
      .then(async (r) => {
        if (!r.ok)
          throw new Error(
            "Não foi possível carregar as opções de acesso. Tente novamente.",
          );
        setProviders(await r.json());
      })
      .catch((e) => {
        if (!c.signal.aborted)
          setError(e instanceof Error ? e.message : "Falha de conexão.");
      });
    return () => c.abort();
  }, [retry]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    const invalid = {
      email: !/^\S+@\S+\.\S+$/.test(email.trim())
        ? "Informe um e-mail válido."
        : undefined,
      password: !password ? "Informe sua senha." : undefined,
    };
    setFieldErrors(invalid);
    if (invalid.email || invalid.password) {
      (invalid.email ? emailField : passwordField).current?.focus();
      return;
    }
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        setError(
          await responseMessage(
            response,
            "Não foi possível entrar. Confira seu e-mail e senha.",
          ),
        );
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Falha de conexão");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <div className="login-shell reveal">
        <section className="login-story">
          <Brand />
          <div>
            <h1>
              Mais clareza.
              <br />
              Mais liberdade.
            </h1>
            <p className="login-story-copy">
              Um espaço para organizar suas contas, entender seus gastos e fazer
              escolhas com tranquilidade.
            </p>
          </div>
          <div className="login-art" aria-hidden="true" />
          <p className="login-note">
            <ShieldCheck size={15} />
            Seu dinheiro merece a sua atenção.
          </p>
        </section>
        <section className="login-form-side">
          <h2>Bom ter você por aqui.</h2>
          <p>
            Entre na sua conta e acompanhe
            <br />o que importa para você.
          </p>
          {providers?.google && (
            <>
              <a className="google-button" href="/api/v1/auth/google/login">
                <span
                  aria-hidden="true"
                  style={{ fontSize: 18, fontWeight: 700 }}
                >
                  G
                </span>
                Entrar com Google
              </a>
              {providers.local && (
                <div className="auth-choice-divider">
                  ou entre com sua senha
                </div>
              )}
            </>
          )}
          {!providers && (
            <div className="auth-provider-note" role="status">
              Carregando opções de acesso...
            </div>
          )}
          {!providers && error && (
            <div className="notice notice-error" role="alert">
              {error}
              <button
                className="text-button"
                onClick={() => {
                  setError("");
                  setRetry((v) => v + 1);
                }}
              >
                Tentar novamente
              </button>
            </div>
          )}
          {providers && !providers.local && error && (
            <div className="notice notice-error" role="alert">
              {error}
            </div>
          )}
          {providers?.local && (
            <>
              <form
                noValidate
                onSubmit={login}
                className="login-form"
                aria-label="Entrar na plataforma"
              >
                <div>
                  <label htmlFor="login-email">E-mail</label>
                  <input
                    id="login-email"
                    ref={emailField}
                    className="field"
                    type="email"
                    maxLength={256}
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu@email.com"
                    aria-invalid={!!fieldErrors.email}
                    aria-describedby={
                      fieldErrors.email ? "email-error" : undefined
                    }
                  />
                  {fieldErrors.email && (
                    <p id="email-error" className="field-error">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>
                <PasswordField
                  id="login-password"
                  value={password}
                  onChange={setPassword}
                  inputRef={passwordField}
                  error={fieldErrors.password}
                />
                <Link className="text-button" href="/recuperar-senha">
                  Esqueceu a senha?
                </Link>
                {error && (
                  <div role="alert" className="notice notice-error">
                    <CircleAlert size={16} />
                    <span>{error}</span>
                  </div>
                )}
                <button disabled={loading} className="btn" type="submit">
                  {loading ? (
                    <>
                      <span className="spinner" />
                      Entrando...
                    </>
                  ) : (
                    <>
                      Acessar painel
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </form>
              <div className="login-divider" />
              <p className="login-register">
                Ainda não tem uma conta?
                <Link href="/cadastro">Criar conta</Link>
              </p>
              <Link className="login-extra" href="/confirmar-email">
                Preciso confirmar meu e-mail
              </Link>
            </>
          )}
          <div className="login-bottom">
            <span>Feito para cuidar do que é seu.</span>
            <span>Prevention Finance</span>
          </div>
        </section>
      </div>
    </main>
  );
}
