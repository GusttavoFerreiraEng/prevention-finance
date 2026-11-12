"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { WalletCards } from "lucide-react";
import { responseMessage } from "@/lib/api";

type Mode = "register" | "confirm-email" | "forgot-password" | "reset-password";
const screens = {
  register: {
    title: "Criar sua conta",
    description: "Cadastre seu e-mail e escolha uma senha.",
    button: "Criar conta",
  },
  "confirm-email": {
    title: "Confirmar e-mail",
    description: "Digite o código de seis dígitos enviado ao seu e-mail.",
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
  const needsPassword = mode === "register" || mode === "reset-password";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    if (needsPassword && password !== confirmation) {
      setError("As senhas precisam ser iguais.");
      return;
    }
    if (needsPassword && new TextEncoder().encode(password).length > 72) {
      setError(
        "A senha deve ter no máximo 72 bytes. Reduza a quantidade de caracteres.",
      );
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
      setMessage("Novo código enviado. Verifique seu e-mail.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha de conexão.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-secondary min-h-screen flex items-center justify-center px-5 py-14">
      <section className="panel w-full max-w-md space-y-5">
        <Link href="/" className="flex items-center gap-3 font-bold">
          <WalletCards className="text-mauve" /> Prevention Finance
        </Link>
        <div>
          <h1 className="text-2xl font-bold">{screen.title}</h1>
          <p className="subtle mt-2 text-sm">{screen.description}</p>
        </div>
        {!completed && (
          <form onSubmit={submit} className="space-y-4">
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
              <label className="block text-sm">
                Token recebido por e-mail
                <input
                  className="field mt-2"
                  autoComplete="off"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                />
              </label>
            )}
            {needsPassword && (
              <>
                <label className="block text-sm">
                  {mode === "register" ? "Senha" : "Nova senha"}
                  <input
                    className="field mt-2"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <span className="subtle text-xs">
                    Use pelo menos 8 caracteres.
                  </span>
                </label>
                <label className="block text-sm">
                  Confirmar senha
                  <input
                    className="field mt-2"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={confirmation}
                    onChange={(e) => setConfirmation(e.target.value)}
                  />
                </label>
              </>
            )}
            <button disabled={busy} className="btn w-full">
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
          </form>
        )}
        {error && (
          <p role="alert" className="text-red-300 text-sm">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="text-emerald-300 text-sm">
            {message}
          </p>
        )}
        <nav className="flex flex-wrap gap-4 text-sm text-mauve">
          <Link href="/">Voltar para entrar</Link>
          {mode === "forgot-password" && (
            <Link href="/redefinir-senha">Já recebi o token</Link>
          )}
        </nav>
      </section>
    </main>
  );
}
