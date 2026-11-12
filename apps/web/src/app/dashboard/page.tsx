"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Plus,
  CircleAlert,
  Check,
  X,
  Shapes,
  Wallet,
  Landmark,
  Pencil,
  Archive,
  ArrowLeftRight,
  ArrowUpRight,
  Search,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { apiFetch, responseMessage, SessionExpiredError } from "@/lib/api";
import {
  Account,
  Category,
  Movement,
  Summary,
  Filters,
  accountTypes,
  brl,
  monthPeriod,
} from "@/lib/finance";
import {
  AccountForm,
  CategoryForm,
  TransactionForm,
  TransferForm,
} from "@/components/finance-forms";
import { Sidebar, sections, type Section } from "@/components/layout/sidebar";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { SummaryCards } from "@/components/dashboard/summary-card";
import { Overview, MovementRow } from "@/components/dashboard/overview";
import { Skeleton } from "@/components/ui/glow-card";
const FinanceChart = dynamic(
  () => import("@/components/dashboard/finance-chart"),
  {
    ssr: false,
    loading: () => (
      <div className="panel chart-placeholder">
        <Skeleton className="account-skeleton" />
      </div>
    ),
  },
);

const initialFilters = (): Filters => ({
  ...monthPeriod(),
  kind: "",
  account_id: "",
  category_id: "",
  search: "",
  sort: "desc",
  page_size: "20",
});
async function financial(path: string, init: RequestInit = {}) {
  const response = await apiFetch(`/api/finance/${path}`, init);
  if (!response.ok)
    throw new Error(
      await responseMessage(response, "Não foi possível concluir a operação."),
    );
  return response.json();
}
export default function Dashboard() {
  const router = useRouter();
  const [section, setSection] = useState<Section>("visao-geral");
  const [menuOpen, setMenuOpen] = useState(false),
    [loggingOut, setLoggingOut] = useState(false);
  const [profile, setProfile] = useState<{ email: string } | null>(null);
  const [chartVersion, setChartVersion] = useState(0);
  const [transactionKind, setTransactionKind] = useState<"income" | "expense">(
    "expense",
  );
  const [transactionFormVersion, setTransactionFormVersion] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const sectionChanged = useRef(false);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [history, setHistory] = useState<Movement[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [draft, setDraft] = useState<Filters>(initialFilters);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editAccount, setEditAccount] = useState<Account | null>(null);
  const [editCategory, setEditCategory] = useState<Category | null>(null);
  const [editTransaction, setEditTransaction] = useState<Movement | null>(null);
  const generation = useRef(0);
  const mutationPending = useRef(false);
  const active = accounts.filter((a) => !a.archived_at);

  function navigate(next: Section) {
    if (next === section) return;
    sectionChanged.current = true;
    setSection(next);
    setMessage("");
  }
  useEffect(() => {
    if (sectionChanged.current) {
      heading.current?.focus({ preventScroll: true });
      sectionChanged.current = false;
    }
  }, [section]);

  const handleError = useCallback(
    (e: unknown) => {
      if (e instanceof SessionExpiredError) router.replace("/");
      setError(
        e instanceof Error ? e.message : "Falha de conexão. Tente novamente.",
      );
    },
    [router],
  );
  useEffect(() => {
    let active = true;
    void apiFetch("/api/auth/profile")
      .then(async (response) => {
        if (response.ok) {
          const value = await response.json();
          if (active) setProfile(value);
        }
      })
      .catch((e) => {
        if (active && e instanceof SessionExpiredError) handleError(e);
      });
    return () => {
      active = false;
    };
  }, [handleError]);
  const load = useCallback(async () => {
    const current = ++generation.current;
    setLoading(true);
    setSummary(null);
    setHistory([]);
    const query = new URLSearchParams({ ...filters, page: String(page) });
    const period = new URLSearchParams({ from: filters.from, to: filters.to });
    try {
      const [a, c, h, s] = await Promise.all([
        financial("accounts?include_archived=true"),
        financial("categories?include_archived=true"),
        financial(`transactions?${query}`),
        financial(`dashboard/summary?${period}`),
      ]);
      if (current !== generation.current) return;
      setAccounts(a.accounts);
      setCategories(c.categories);
      setHistory(h.transactions);
      setTotal(h.total);
      setSummary(s);
      setError("");
    } catch (e) {
      if (current === generation.current) handleError(e);
    } finally {
      if (current === generation.current) setLoading(false);
    }
  }, [filters, page, handleError]);
  useEffect(() => {
    void load();
    return () => {
      generation.current++;
    };
  }, [load]);

  async function save(
    path: string,
    method: string,
    body?: unknown,
    key?: string,
  ) {
    if (mutationPending.current) return false;
    mutationPending.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await financial(path, {
        method,
        headers: {
          "Content-Type": "application/json",
          ...(key ? { "Idempotency-Key": key } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      setMessage("Operação concluída.");
      setChartVersion((v) => v + 1);
      await load();
      return true;
    } catch (e) {
      handleError(e);
      return false;
    } finally {
      mutationPending.current = false;
      setBusy(false);
    }
  }
  async function archiveAccount(account: Account) {
    if (
      window.confirm(
        `Arquivar a conta ${account.name}? O histórico será preservado e o saldo sairá do total disponível.`,
      )
    )
      await save(`accounts/${account.id}/archive`, "PATCH", {});
  }
  async function archiveCategory(category: Category) {
    if (
      window.confirm(
        `Arquivar a categoria ${category.name}? Os lançamentos anteriores serão preservados.`,
      )
    )
      await save(`categories/${category.id}`, "DELETE");
  }
  async function removeTransaction(item: Movement) {
    if (
      window.confirm(
        "Excluir este lançamento? O saldo será recalculado e o registro ficará preservado no banco.",
      )
    )
      await save(`transactions/${item.id}`, "DELETE");
  }
  function applyFilters(e: React.FormEvent) {
    e.preventDefault();
    if (draft.from > draft.to) {
      setError("A data inicial deve ser anterior à data final.");
      return;
    }
    setPage(1);
    setFilters({ ...draft });
    e.currentTarget.closest("details")?.removeAttribute("open");
  }
  const pages = Math.max(1, Math.ceil(total / Number(filters.page_size)));
  const formProps = { accounts, categories, busy, save, onError: handleError };
  const activeKey = active.map((a) => a.id).join(",");

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok)
        throw new Error(
          await responseMessage(
            response,
            "Não foi possível sair. Tente novamente.",
          ),
        );
      router.replace("/");
      router.refresh();
    } catch (e) {
      handleError(e);
    } finally {
      setLoggingOut(false);
    }
  }
  function quickTransaction(kind: "income" | "expense") {
    setEditTransaction(null);
    setTransactionKind(kind);
    setTransactionFormVersion((v) => v + 1);
    navigate("lancamento");
  }
  return (
    <div className="app-background">
      <a href="#main-content" className="skip-link">
        Ir para o conteúdo
      </a>
      <div className="app-shell">
        <Sidebar
          active={section}
          onNavigate={navigate}
          onLogout={() => void logout()}
          busy={loggingOut}
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
        />
        <main id="main-content" className="dashboard-main">
          <DashboardHeader
            title={sections[section].title}
            description={sections[section].description}
            overview={section === "visao-geral"}
            profile={profile}
            headingRef={heading}
            onMenu={() => setMenuOpen(true)}
            draft={draft}
            period={filters}
            setDraft={setDraft}
            apply={applyFilters}
            refresh={() => {
              setChartVersion((v) => v + 1);
              void load();
            }}
            loading={loading}
            busy={busy}
            logout={() => void logout()}
          />
          <div className="workspace-toolbar">
            <div className="workspace-breadcrumb">
              <span>Meu espaço</span>
              <ChevronRight size={12} />
              <strong>{sections[section].title}</strong>
            </div>
            <button
              className="btn btn-small"
              onClick={() => quickTransaction("expense")}
              disabled={busy}
            >
              <Plus size={15} />
              Novo lançamento
            </button>
          </div>
          {error && (
            <div role="alert" className="notice notice-error">
              <CircleAlert size={17} />
              <span>{error}</span>
              <button className="text-button" onClick={() => void load()}>
                Tentar novamente
              </button>
            </div>
          )}
          {message && (
            <div role="status" className="notice notice-success">
              <Check size={16} />
              {message}
              <button
                className="icon-button"
                aria-label="Fechar mensagem"
                onClick={() => setMessage("")}
              >
                <X size={14} />
              </button>
            </div>
          )}
          <div
            id="secao-visao-geral"
            hidden={section !== "visao-geral"}
            className="dashboard-overview section-enter"
          >
            <SummaryCards summary={summary} loading={loading} />
            <Overview
              accounts={accounts}
              summary={summary}
              loading={loading}
              navigate={navigate}
              quickTransaction={quickTransaction}
            />
          </div>
          <div
            hidden={section !== "visao-geral" && section !== "analises"}
            className="section-enter"
          >
            <FinanceChart
              refreshKey={chartVersion}
              visible={section === "visao-geral" || section === "analises"}
              onSessionError={handleError}
            />
          </div>
          <section
            id="secao-analises"
            hidden={section !== "analises"}
            className="section-enter"
          >
            <SummaryCards summary={summary} loading={loading} />
            <div className="panel category-analysis">
              <div className="card-heading">
                <h2>Distribuição das despesas</h2>
                <Shapes size={17} />
              </div>
              {loading ? (
                <p className="muted">Carregando categorias...</p>
              ) : summary?.by_category.length ? (
                summary.by_category.map((c, i) => (
                  <div className="category-analysis-row" key={`${c.name}-${i}`}>
                    <span>{c.name}</span>
                    <div>
                      <i
                        style={{
                          width: `${summary.expense_cents > 0 ? (c.amount_cents / summary.expense_cents) * 100 : 0}%`,
                        }}
                      />
                    </div>
                    <strong>{brl(c.amount_cents)}</strong>
                  </div>
                ))
              ) : (
                <div className="empty-state">
                  <Shapes />
                  <h3>Seus gastos, com mais contexto.</h3>
                  <p>
                    Associe categorias aos seus lançamentos para acompanhar a
                    distribuição das despesas.
                  </p>
                </div>
              )}
            </div>
          </section>
          <section
            id="secao-contas"
            hidden={section !== "contas"}
            className="section-enter"
          >
            <div className="section-grid">
              <div className="panel">
                <div className="card-heading">
                  <h2>Suas contas financeiras</h2>
                  <span className="count-badge">{active.length} ativas</span>
                </div>
                {loading && !accounts.length ? (
                  <Skeleton className="account-skeleton" />
                ) : accounts.length ? (
                  <div className="accounts-list">
                    {accounts.map((a) => (
                      <article
                        key={a.id}
                        className={`account-detail ${a.archived_at ? "is-archived" : ""}`}
                      >
                        <div className="account-detail-top">
                          <span className="account-symbol">
                            <Landmark size={21} />
                          </span>
                          <div>
                            <h3>{a.name}</h3>
                            <span className="muted small">
                              {accountTypes[a.type]}
                              {a.archived_at ? " · Arquivada" : ""}
                            </span>
                          </div>
                          <strong>{brl(a.balance_cents)}</strong>
                        </div>
                        {!a.archived_at && (
                          <div className="row-actions">
                            <button
                              disabled={busy}
                              onClick={() => setEditAccount(a)}
                            >
                              <Pencil size={13} />
                              Editar conta
                            </button>
                            <button
                              disabled={busy}
                              onClick={() => void archiveAccount(a)}
                            >
                              <Archive size={13} />
                              Arquivar conta
                            </button>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">
                    <Wallet size={28} />
                    <h3>Comece por uma conta.</h3>
                    <p>
                      Informe o nome e o saldo inicial no formulário ao lado.
                    </p>
                  </div>
                )}
              </div>
              <div className="panel form-panel">
                <AccountForm
                  key={editAccount?.id ?? "new"}
                  {...formProps}
                  editing={editAccount}
                  onDone={() => setEditAccount(null)}
                />
              </div>
            </div>
          </section>
          <section
            id="secao-lancamento"
            hidden={section !== "lancamento"}
            className="section-enter"
          >
            <div className="section-grid">
              <div className="panel form-panel">
                <TransactionForm
                  key={`${editTransaction?.id ?? "new"}-${activeKey}-${transactionFormVersion}`}
                  {...formProps}
                  initialKind={transactionKind}
                  editing={editTransaction}
                  onDone={() => setEditTransaction(null)}
                />
              </div>
              <div className="panel form-aside">
                <ArrowLeftRight size={28} />
                <h2>
                  Um registro hoje.
                  <br />
                  Mais clareza amanhã.
                </h2>
                <p>
                  Escolha a conta, organize por categoria e registre o valor. O
                  saldo e as análises se atualizam automaticamente.
                </p>
                <div className="subtle-rule" />
                <p className="small muted">
                  Uma transferência entre suas contas não é uma receita ou
                  despesa.
                </p>
                <button
                  className="text-button"
                  onClick={() => navigate("transferencias")}
                >
                  Ir para transferências <ArrowUpRight size={14} />
                </button>
              </div>
            </div>
          </section>
          <section
            id="secao-categorias"
            hidden={section !== "categorias"}
            className="section-enter"
          >
            <div className="section-grid">
              <div className="panel">
                <div className="card-heading">
                  <h2>Suas categorias</h2>
                  <Shapes size={17} />
                </div>
                <div className="category-list">
                  {categories.map((c) => (
                    <div
                      key={c.id}
                      className={`category-row ${c.archived_at ? "is-archived" : ""}`}
                    >
                      <span className={`movement-icon ${c.kind}`}>
                        <Shapes size={16} />
                      </span>
                      <div>
                        <strong>{c.name}</strong>
                        <span>
                          {c.kind === "income" ? "Receita" : "Despesa"}
                          {c.archived_at ? " · Arquivada" : ""}
                        </span>
                      </div>
                      {!c.archived_at && (
                        <div className="row-actions">
                          <button
                            disabled={busy}
                            aria-label={`Editar categoria ${c.name}`}
                            onClick={() => setEditCategory(c)}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            disabled={busy}
                            aria-label={`Arquivar categoria ${c.name}`}
                            onClick={() => void archiveCategory(c)}
                          >
                            <Archive size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div className="panel form-panel">
                <CategoryForm
                  key={editCategory?.id ?? "new"}
                  {...formProps}
                  editing={editCategory}
                  onDone={() => setEditCategory(null)}
                />
              </div>
            </div>
          </section>
          <section
            id="secao-transferencias"
            hidden={section !== "transferencias"}
            className="section-enter"
          >
            <div className="section-grid">
              <div className="panel form-panel">
                <TransferForm key={activeKey} {...formProps} />
              </div>
              <div className="panel form-aside">
                <ArrowLeftRight size={28} />
                <h2>
                  Mude de conta.
                  <br />
                  Mantenha o controle.
                </h2>
                <p>
                  Transfira entre suas contas sem alterar suas receitas ou
                  despesas. O valor é retirado da origem e adicionado ao destino
                  em uma única operação.
                </p>
                <div className="subtle-rule" />
                <p className="small muted">
                  São necessárias duas contas ativas e saldo suficiente na conta
                  de origem.
                </p>
                <button
                  className="text-button"
                  onClick={() => navigate("contas")}
                >
                  Ver minhas contas <ArrowUpRight size={14} />
                </button>
              </div>
            </div>
          </section>
          <section
            id="secao-historico"
            hidden={section !== "historico"}
            className="panel section-enter history-panel"
          >
            <div className="card-heading">
              <div>
                <h2>Histórico financeiro</h2>
                <p className="muted small">
                  De {filters.from.split("-").reverse().join("/")} a{" "}
                  {filters.to.split("-").reverse().join("/")}
                </p>
              </div>
              <span className="count-badge">{total} registros</span>
            </div>
            <form onSubmit={applyFilters} className="history-filters">
              <label className="search-field">
                <Search size={16} />
                <span className="sr-only">Pesquisar</span>
                <input
                  className="field"
                  maxLength={100}
                  value={draft.search}
                  onChange={(e) =>
                    setDraft({ ...draft, search: e.target.value })
                  }
                  placeholder="Buscar movimentação..."
                />
              </label>
              <label>
                <span>Tipo</span>
                <select
                  className="field"
                  value={draft.kind}
                  onChange={(e) => setDraft({ ...draft, kind: e.target.value })}
                >
                  <option value="">Todos os tipos</option>
                  <option value="income">Receitas</option>
                  <option value="expense">Despesas</option>
                  <option value="transfer">Transferências</option>
                </select>
              </label>
              <label>
                <span>Conta</span>
                <select
                  className="field"
                  value={draft.account_id}
                  onChange={(e) =>
                    setDraft({ ...draft, account_id: e.target.value })
                  }
                >
                  <option value="">Todas as contas</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                      {a.archived_at ? " (arquivada)" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Categoria</span>
                <select
                  className="field"
                  value={draft.category_id}
                  onChange={(e) =>
                    setDraft({ ...draft, category_id: e.target.value })
                  }
                >
                  <option value="">Todas as categorias</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.kind === "income" ? "receita" : "despesa"})
                      {c.archived_at ? " · Arquivada" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Ordenação</span>
                <select
                  className="field"
                  value={draft.sort}
                  onChange={(e) => setDraft({ ...draft, sort: e.target.value })}
                >
                  <option value="desc">Mais recentes</option>
                  <option value="asc">Mais antigas</option>
                </select>
              </label>
              <label>
                <span>Itens por página</span>
                <select
                  className="field"
                  value={draft.page_size}
                  onChange={(e) =>
                    setDraft({ ...draft, page_size: e.target.value })
                  }
                >
                  {[10, 20, 50, 100].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <div className="filter-actions">
                <button className="btn btn-small" disabled={busy || loading}>
                  <SlidersHorizontal size={14} />
                  Filtrar
                </button>
                <button
                  type="button"
                  className="text-button"
                  disabled={busy || loading}
                  onClick={() => {
                    const clean = initialFilters();
                    setDraft(clean);
                    setFilters(clean);
                    setPage(1);
                  }}
                >
                  Limpar
                </button>
              </div>
            </form>
            <div aria-busy={loading}>
              {loading ? (
                <div className="skeleton-list">
                  <Skeleton className="list-skeleton" />
                  <Skeleton className="list-skeleton" />
                </div>
              ) : history.length ? (
                history.map((item) => (
                  <MovementRow
                    key={item.id}
                    item={item}
                    actions={
                      item.kind !== "transfer" && (
                        <div className="row-actions">
                          <button
                            disabled={busy}
                            onClick={() => {
                              setEditTransaction(item);
                              navigate("lancamento");
                            }}
                          >
                            <Pencil size={12} />
                            Editar lançamento
                          </button>
                          <button
                            disabled={busy}
                            onClick={() => void removeTransaction(item)}
                          >
                            <Trash2 size={12} />
                            Excluir lançamento
                          </button>
                        </div>
                      )
                    }
                  />
                ))
              ) : (
                <div className="empty-state">
                  <Search size={27} />
                  <h3>Nenhuma movimentação encontrada.</h3>
                  <p>Ajuste os filtros ou registre um novo lançamento.</p>
                  <button
                    className="text-button"
                    onClick={() => quickTransaction("expense")}
                  >
                    Novo lançamento
                  </button>
                </div>
              )}
            </div>
            <nav aria-label="Paginação do histórico" className="pagination">
              <button
                className="outline-pill"
                disabled={busy || loading || page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Anterior
              </button>
              <span>
                Página {page} de {pages}
              </span>
              <button
                className="outline-pill"
                disabled={busy || loading || page >= pages}
                onClick={() => setPage((p) => p + 1)}
              >
                Próxima
              </button>
            </nav>
          </section>
          <footer className="workspace-footer">
            <span>Feito para cuidar do que é seu.</span>
            <span>
              <span className="status-dot" />
              Prevention Finance
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
