"use client";

import { useState } from "react";
import Link from "next/link";
import { responseMessage } from "@/lib/api";
import { useRouter } from "next/navigation";
import { ArrowRight, ShieldCheck, CircleAlert } from "lucide-react";
import { Brand } from "@/components/ui/brand";

export default function Home() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function login(e: React.FormEvent) {
    e.preventDefault();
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
          <form
            onSubmit={login}
            className="login-form"
            aria-label="Entrar na plataforma"
          >
            <label>
              E-mail
              <input
                className="field"
                type="email"
                maxLength={256}
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
              />
            </label>
            <div>
              <div className="password-label">
                <label htmlFor="login-password">Senha</label>
                <Link href="/recuperar-senha">Esqueceu a senha?</Link>
              </div>
              <input
                id="login-password"
                className="field"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Sua senha"
              />
            </div>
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
            Ainda não tem uma conta?<Link href="/cadastro">Criar conta</Link>
          </p>
          <Link className="login-extra" href="/confirmar-email">
            Preciso confirmar meu e-mail
          </Link>
          <div className="login-bottom">
            <span>Feito para cuidar do que é seu.</span>
            <span>Prevention Finance</span>
          </div>
        </section>
      </div>
    </main>
  );
}
