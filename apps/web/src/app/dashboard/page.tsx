'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRightLeft,
  LayoutDashboard,
  LogOut,
  Plus,
  RefreshCw,
  WalletCards,
} from 'lucide-react';

type Account = {
  id: string;
  name: string;
  type: string;
  opening_balance_cents: number;
  balance_cents: number;
};

type Transaction = {
  id: string;
  account_id: string;
  kind: 'income' | 'expense';
  amount_cents: number;
  description: string;
  occurred_on: string;
};

const brl = (c: number) =>
  new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(c / 100);

export default function Dashboard() {
  const router = useRouter();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [type, setType] = useState('checking');
  const [openingBalance, setOpeningBalance] = useState('');
  const [accountID, setAccountID] = useState('');
  const [kind, setKind] = useState<'income' | 'expense'>('expense');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);

    try {
      const [accountsResponse, transactionsResponse] = await Promise.all([
        fetch('/api/accounts'),
        fetch('/api/transactions'),
      ]);

      if (!accountsResponse.ok || !transactionsResponse.ok) {
        throw Error(
          'Não foi possível carregar os dados. Verifique Go, PostgreSQL e Auth API.',
        );
      }

      const accountsData = await accountsResponse.json();
      const transactionsData = await transactionsResponse.json();

      setAccounts(accountsData.accounts ?? []);
      setTransactions(transactionsData.transactions ?? []);
      setAccountID((old) => old || accountsData.accounts?.[0]?.id || '');
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro inesperado');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function addAccount(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);

    try {
      const response = await fetch('/api/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          type,
          opening_balance_cents: openingBalance ? parseBRLToCents(openingBalance) : 0,
        }),
      });

      if (!response.ok) {
        throw Error(await response.text());
      }

      setName('');
      setOpeningBalance('');
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }

  async function addTransaction(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);

    try {
      const cents = Math.round(Number(amount.replace(',', '.')) * 100);
      if (!Number.isSafeInteger(cents) || cents <= 0) {
        throw Error('Informe valor positivo válido');
      }

      const date = new Date().toLocaleDateString('en-CA');
      const response = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account_id: accountID,
          kind,
          amount_cents: cents,
          description,
          occurred_on: date,
        }),
      });

      if (!response.ok) {
        throw Error(await response.text());
      }

      setAmount('');
      setDescription('');
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }

  function parseBRLToCents(value: string): number {
    const input = value.trim();

    if (!input) {
      throw new Error('Informe um valor válido');
    }

    const vaidFormat = /^(\d{1,3}(\.\d{3})*|\d+)(,\d{1,2})?$/;

    if (!vaidFormat.test(input)) {
      throw new Error('Valor inválido. Use o formato correto, ex.: 1.234,56');
    }

    const normalized = input.replace(/\./g, '');
    const [reais, centavos = ''] = normalized.split(',');

    const result = Number(reais) * 100 + Number(centavos.padEnd(2, '0'));

    if (!Number.isSafeInteger(result)) {
      throw new Error('Valor inválido. Use o formato correto, ex.: 1.234,56');
    }

    return result;
  }

  const total = accounts.reduce((sum, account) => sum + account.balance_cents, 0);
  const income = transactions
    .filter((transaction) => transaction.kind === 'income')
    .reduce((sum, transaction) => sum + transaction.amount_cents, 0);
  const expenses = transactions
    .filter((transaction) => transaction.kind === 'expense')
    .reduce((sum, transaction) => sum + transaction.amount_cents, 0);

  return (
    <div className="min-h-screen md:flex">
      <aside className="md:w-64 md:min-h-screen border-b md:border-b-0 md:border-r border-slate-800 p-6">
        <div className="flex items-center gap-3 font-extrabold">
          <WalletCards className="text-blue-400" /> Prevention Finance
        </div>
        <div className="mt-12 hidden md:block">
          <div className="navlink active flex gap-3 items-center">
            <LayoutDashboard size={17} /> Visão geral
          </div>
          <div className="navlink flex gap-3 items-center">
            <ArrowRightLeft size={17} /> Transações
          </div>
        </div>
        <button
          className="subtle mt-7 text-sm flex items-center gap-2"
          onClick={async () => {
            await fetch('/api/auth/logout', { method: 'POST' });
            router.push('/');
          }}
        >
          <LogOut size={16} /> Sair
        </button>
      </aside>

      <main className="flex-1 max-w-6xl mx-auto p-5 md:p-10 w-full">
        <div className="flex flex-wrap justify-between gap-3 items-start mb-8">
          <div>
            <p className="tag">FINANCE OVERVIEW</p>
            <h1 className="text-3xl font-bold mt-2">Visão geral</h1>
            <p className="subtle mt-2">Acompanhe os seus dados reais.</p>
          </div>
          <button
            className="subtle flex gap-2 items-center"
            onClick={() => void load()}
          >
            <RefreshCw size={16} /> Atualizar
          </button>
        </div>

        {error && (
          <div role="alert" className="panel text-red-300 mb-6">
            {error}
          </div>
        )}

        {loading ? (
          <p className="subtle">Carregando...</p>
        ) : (
          <>
            <div className="grid md:grid-cols-3 gap-4 mb-7">
              <div className="panel">
                <p className="tag">Saldo total</p>
                <p className="stat mt-3">{brl(total)}</p>
              </div>
              <div className="panel">
                <p className="tag">Receitas registradas</p>
                <p className="stat mt-3 text-emerald-400">{brl(income)}</p>
              </div>
              <div className="panel">
                <p className="tag">Despesas registradas</p>
                <p className="stat mt-3 text-rose-300">{brl(expenses)}</p>
              </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-5 mb-5">
              <section className="panel">
                <h2 className="font-semibold text-lg mb-4">Minhas contas</h2>
                {accounts.length === 0 ? (
                  <p className="subtle text-sm mb-4">
                    Você ainda não possui contas.
                  </p>
                ) : (
                  <div className="space-y-3 mb-5">
                    {accounts.map((account) => (
                      <div
                        key={account.id}
                        className="flex justify-between gap-3 border-b border-slate-700 pb-3"
                      >
                        <span>
                          {account.name}
                          <span className="subtle text-xs ml-2">
                            {account.type}
                          </span>
                        </span>
                        <strong>{brl(account.balance_cents)}</strong>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={addAccount} className="space-y-3">
                  <p className="tag">Adicionar conta</p>
                  <input
                    className="field"
                    maxLength={100}
                    required
                    placeholder="Ex.: Conta principal"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                  <select
                    className="field"
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                  >
                    <option value="checking">Conta corrente</option>
                    <option value="savings">Poupança</option>
                    <option value="cash">Dinheiro</option>
                    <option value="other">Outra</option>
                  </select>
                  <label className="block text-sm">
                    Saldo inicial em R$
                    <input
                      className="field mt-2"
                      type="text"
                      inputMode="decimal"
                      placeholder="0,00"
                      value={openingBalance}
                      onChange={(e) => setOpeningBalance(e.target.value)}
                    />
                  </label>
                  <button disabled={busy} className="btn flex gap-2 items-center">
                    <Plus size={16} /> Criar conta
                  </button>
                </form>
              </section>

              <section className="panel">
                <h2 className="font-semibold text-lg mb-4">Novo lançamento</h2>
                <form onSubmit={addTransaction} className="space-y-4">
                  <label className="block text-sm">
                    Conta
                    <select
                      className="field mt-2"
                      required
                      value={accountID}
                      onChange={(e) => setAccountID(e.target.value)}
                    >
                      {accounts.map((account) => (
                        <option value={account.id} key={account.id}>
                          {account.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm">
                    Tipo
                    <select
                      className="field mt-2"
                      value={kind}
                      onChange={(e) =>
                        setKind(e.target.value as 'income' | 'expense')
                      }
                    >
                      <option value="expense">Despesa</option>
                      <option value="income">Receita</option>
                    </select>
                  </label>
                  <label className="block text-sm">
                    Valor em R$
                    <input
                      className="field mt-2"
                      required
                      inputMode="decimal"
                      placeholder="49,90"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                    />
                  </label>
                  <label className="block text-sm">
                    Descrição
                    <input
                      className="field mt-2"
                      required
                      maxLength={255}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Ex.: Mercado"
                    />
                  </label>
                  <button
                    className="btn flex gap-2 items-center"
                    disabled={busy || !accounts.length}
                  >
                    <Plus size={16} /> Salvar lançamento
                  </button>
                </form>
              </section>
            </div>

            <section className="panel">
              <h2 className="font-semibold text-lg mb-5">Histórico recente</h2>
              {transactions.length === 0 ? (
                <p className="subtle">Nenhuma movimentação ainda.</p>
              ) : (
                <div className="space-y-3">
                  {transactions.map((transaction) => (
                    <div
                      key={transaction.id}
                      className="flex justify-between items-center gap-4 border-b border-slate-700 pb-3"
                    >
                      <div>
                        <p>{transaction.description}</p>
                        <p className="subtle text-xs mt-1">
                          {transaction.occurred_on}
                        </p>
                      </div>
                      <strong
                        className={
                          transaction.kind === 'income'
                            ? 'text-emerald-400'
                            : 'text-rose-300'
                        }
                      >
                        {transaction.kind === 'income' ? '+' : '−'}{' '}
                        {brl(transaction.amount_cents)}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
