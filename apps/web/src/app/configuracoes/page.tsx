"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, responseMessage, SessionExpiredError } from "@/lib/api";

type Profile = { id: number; email: string; role: string };

export default function SettingsPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  function handleError(e: unknown) {
    if (e instanceof SessionExpiredError) router.replace("/");
    setError(e instanceof Error ? e.message : "Falha de conexão.");
  }

  useEffect(() => {
    void (async () => {
      try {
        const response = await apiFetch("/api/auth/profile");
        if (!response.ok)
          throw new Error(
            await responseMessage(
              response,
              "Não foi possível carregar o perfil.",
            ),
          );
        setProfile(await response.json());
      } catch (e) {
        handleError(e);
      }
    })();
  }, []);

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password !== confirmation) {
      setError("As senhas precisam ser iguais.");
      return;
    }
    setBusy(true);
    try {
      const response = await apiFetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senhaAtual: current, novaSenha: password }),
      });
      if (!response.ok)
        throw new Error(
          await responseMessage(response, "Não foi possível alterar a senha."),
        );
      setCurrent("");
      setPassword("");
      setConfirmation("");
      setMessage("Senha alterada. Entre novamente com sua nova senha.");
    } catch (e) {
      handleError(e);
    } finally {
      setBusy(false);
    }
  }

  async function logoutAll() {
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
      router.replace("/");
      router.refresh();
    } catch (e) {
      handleError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="settings-page space-y-6 reveal">
      <Link href="/dashboard" className="text-mauve">
        ← Voltar ao painel
      </Link>
      <h1 className="text-3xl font-bold">Minha conta</h1>
      {error && (
        <p role="alert" className="panel text-red-300">
          {error}
        </p>
      )}
      {message ? (
        <section className="panel space-y-4">
          <p role="status">{message}</p>
          <Link className="text-mauve" href="/">
            Entrar novamente
          </Link>
        </section>
      ) : (
        profile && (
          <>
            <section className="panel">
              <p className="tag">E-mail da conta</p>
              <p className="mt-2">{profile.email}</p>
            </section>
            <form className="panel space-y-4" onSubmit={changePassword}>
              <h2 className="text-xl font-bold">Alterar senha</h2>
              <label className="block text-sm">
                Senha atual
                <input
                  type="password"
                  autoComplete="current-password"
                  className="field mt-2"
                  required
                  value={current}
                  onChange={(e) => setCurrent(e.target.value)}
                />
              </label>
              <label className="block text-sm">
                Nova senha
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  className="field mt-2"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <label className="block text-sm">
                Confirmar nova senha
                <input
                  type="password"
                  autoComplete="new-password"
                  className="field mt-2"
                  required
                  value={confirmation}
                  onChange={(e) => setConfirmation(e.target.value)}
                />
              </label>
              <button className="btn" disabled={busy}>
                Salvar nova senha
              </button>
            </form>
            <section className="panel space-y-3">
              <h2 className="font-bold">Sessões</h2>
              <p className="subtle text-sm">
                Encerra seu acesso em todos os dispositivos, incluindo este.
              </p>
              <button
                className="btn"
                disabled={busy}
                onClick={() => void logoutAll()}
              >
                Sair de todos os dispositivos
              </button>
            </section>
          </>
        )
      )}
      {!profile && !error && <p role="status">Carregando...</p>}
    </main>
  );
}
