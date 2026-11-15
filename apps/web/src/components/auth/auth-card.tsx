import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "@/components/ui/brand";

export function AuthCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="auth-secondary auth-page">
      <section className="panel auth-card">
        <Link
          href="/"
          className="auth-brand"
          aria-label="Prevention Finance, início"
        >
          <Brand />
        </Link>
        <header className="auth-card-heading">
          <h1>{title}</h1>
          <p>{description}</p>
        </header>
        {children}
      </section>
    </main>
  );
}
