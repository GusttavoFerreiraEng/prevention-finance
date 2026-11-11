'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, ShieldCheck, WalletCards } from 'lucide-react';

export default function Home() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        setError('Login não realizado. Confira suas credenciais e a Auth API.');
        return;
      }

      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Falha de conexão');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-5 py-14">
      <div className="w-full max-w-5xl grid md:grid-cols-2 gap-12 items-center">
        <section>
          <div className="flex items-center gap-3 mb-9">
            <WalletCards className="text-sky-400" />
            <span className="font-bold tracking-wide">
              PREVENTION <span className="text-sky-400">FINANCE</span>
            </span>
          </div>
          <p className="tag mb-4">VERTEX PREVENTION / FINTECH</p>
          <h1 className="text-5xl md:text-6xl font-extrabold leading-tight tracking-tight">
            Suas finanças.
            <br />
            <span className="text-blue-400">Sob controle.</span>
          </h1>
          <p className="subtle text-lg mt-6 leading-8">
            Gerencie suas contas, acompanhe seus gastos e transforme números em decisões.
            Simples, privado e gratuito.
          </p>
          <div className="flex items-center gap-2 mt-10 subtle text-sm">
            <ShieldCheck size={17} /> Autenticação protegida por sua API .NET
          </div>
        </section>

        <form onSubmit={login} className="panel space-y-5">
          <div>
            <h2 className="text-2xl font-bold">Entrar na plataforma</h2>
            <p className="subtle mt-2 text-sm">
              Use as credenciais da sua API de autenticação.
            </p>
          </div>
          <label className="block text-sm">
            E-mail
            <input
              className="field mt-2"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu@email.com"
            />
          </label>
          <label className="block text-sm">
            Senha
            <input
              className="field mt-2"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </label>
          {error && (
            <p role="alert" className="text-red-300 text-sm">
              {error}
            </p>
          )}
          <button
            disabled={loading}
            className="btn w-full flex items-center justify-center gap-2"
          >
            {loading ? 'Entrando...' : 'Acessar painel'} <ArrowRight size={17} />
          </button>
          <p className="subtle text-xs">MVP 0.1.0 • API financeira em Go + PostgreSQL</p>
        </form>
      </div>
    </main>
  );
}
