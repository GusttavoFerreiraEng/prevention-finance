import Link from "next/link";
import AuthForm from "./auth-form";
import { authURL } from "@/lib/server";
import { AuthCard } from "@/components/auth/auth-card";

export async function LegacyAuthPage({
  mode,
}: {
  mode: "register" | "confirm-email" | "forgot-password" | "reset-password";
}) {
  let providers: { local: boolean; google: boolean } | null = null;
  try {
    const response = await fetch(`${authURL}/api/v1/auth/providers`, {
      cache: "no-store",
      signal: AbortSignal.timeout(7000),
    });
    if (response.ok) providers = await response.json();
  } catch {
    /* Apresentar recuperação sem oferecer um formulário indisponível. */
  }
  if (providers?.local) return <AuthForm mode={mode} />;
  return (
    <AuthCard
      title={
        providers?.google
          ? "Seu acesso agora é com Google"
          : "Não foi possível carregar o acesso"
      }
      description={
        providers?.google
          ? "Use sua conta Google para entrar ou criar seu acesso. Se já usa o Prevention Finance, confirme a vinculação para manter suas informações."
          : "Volte para entrar e tente novamente em alguns instantes."
      }
    >
      {providers?.google && (
        <a className="google-button" href="/api/v1/auth/google/login">
          Entrar com Google
        </a>
      )}
      <Link className="text-button" href="/">
        Voltar para entrar
      </Link>
    </AuthCard>
  );
}
