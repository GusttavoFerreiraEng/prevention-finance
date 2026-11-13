"use client";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Plus,
  Wallet,
  Landmark,
} from "lucide-react";
import {
  type Account,
  type Movement,
  type Summary,
  accountTypes,
  brl,
} from "@/lib/finance";
import { GlowCard, Skeleton } from "@/components/ui/glow-card";
import { type Section } from "@/components/layout/sidebar";
export function MovementRow({
  item,
  actions,
}: {
  item: Movement;
  actions?: React.ReactNode;
}) {
  const Icon =
    item.kind === "income"
      ? ArrowDownLeft
      : item.kind === "expense"
        ? ArrowUpRight
        : ArrowLeftRight;
  return (
    <div className={`movement-row ${brl(item.amount_cents).length>17?'has-long-amount':''}`}>
      <span className={`movement-icon ${item.kind}`}>
        <Icon size={17} strokeWidth={1.7} />
      </span>
      <div className="movement-copy">
        <strong>{item.description || "Transferência"}</strong>
        <span>
          {item.account_name}
          {item.kind === "transfer"
            ? ` → ${item.destination_account_name}`
            : ` · ${item.category_name ?? "Sem categoria"}`}
        </span>
        {actions}
      </div>
      <div className="movement-value">
        <strong
          className={
            item.kind === "income"
              ? "positive"
              : item.kind === "expense"
                ? "negative"
                : ""
          }
        >
          {item.kind === "income" ? "+ " : item.kind === "expense" ? "− " : ""}
          {brl(item.amount_cents)}
        </strong>
        <span>
          {item.occurred_on.split("-").reverse().slice(0, 2).join("/")}
        </span>
      </div>
    </div>
  );
}
export function Overview({
  accounts,
  summary,
  loading,
  navigate,
  quickTransaction,
}: {
  accounts: Account[];
  summary: Summary | null;
  loading: boolean;
  navigate: (s: Section) => void;
  quickTransaction: (kind: "income" | "expense") => void;
}) {
  const active = accounts.filter((a) => !a.archived_at);
  return (
    <div className="overview-columns">
      <div className="overview-actions">
        <GlowCard className="quick-card">
          <h2>
            Seu dinheiro.
            <br />
            Suas decisões.
          </h2>
          <p>
            Pequenos registros.
            <br />
            Uma visão muito mais clara.
          </p>
          <div className="quick-links">
            <button onClick={() => quickTransaction("income")}>
              <ArrowDownLeft size={15} />
              Nova receita
            </button>
            <button onClick={() => quickTransaction("expense")}>
              <ArrowUpRight size={15} />
              Nova despesa
            </button>
            <button onClick={() => navigate("contas")}>
              <Plus size={15} />
              Adicionar conta
            </button>
          </div>
        </GlowCard>
        <GlowCard className="category-overview">
          <div className="card-heading">
            <h2>Seus gastos</h2>
            <button
              className="icon-button"
              aria-label="Ver análises de categorias"
              onClick={() => navigate("analises")}
            >
              <ArrowUpRight size={16} />
            </button>
          </div>
          {loading ? (
            <Skeleton className="list-skeleton" />
          ) : summary?.by_category.length ? (
            summary.by_category.slice(0, 3).map((c, i) => (
              <div className="category-mini" key={`${c.name}-${i}`}>
                <span>{c.name}</span>
                <strong>{brl(c.amount_cents)}</strong>
                <div>
                  <i
                    style={{
                      width: `${summary.expense_cents > 0 ? (c.amount_cents / summary.expense_cents) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
            ))
          ) : (
            <p className="muted small">
              Suas categorias aparecem aqui quando você registrar uma despesa.
            </p>
          )}
        </GlowCard>
      </div>
      <GlowCard className="recent-card">
        <div className="card-heading">
          <h2>Movimentações recentes</h2>
          <button
            className="icon-button"
            aria-label="Ver todas as transações"
            onClick={() => navigate("historico")}
          >
            <ArrowUpRight size={16} />
          </button>
        </div>
        <span className="card-subtitle">No período selecionado</span>
        {loading ? (
          <div className="skeleton-list">
            {[0, 1, 2].map((i) => (
              <Skeleton className="list-skeleton" key={i} />
            ))}
          </div>
        ) : summary?.recent.length ? (
          summary.recent.map((item) => (
            <MovementRow key={item.id} item={item} />
          ))
        ) : (
          <div className="empty-state compact">
            <ArrowLeftRight size={26} />
            <h3>Ainda sem movimentações.</h3>
            <p>Registre seu primeiro lançamento.</p>
            <button
              className="text-button"
              onClick={() => quickTransaction("expense")}
            >
              Adicionar lançamento
            </button>
          </div>
        )}
        <button
          className="card-bottom-link"
          onClick={() => navigate("historico")}
        >
          Ver histórico completo <ArrowUpRight size={14} />
        </button>
      </GlowCard>
      <GlowCard className="accounts-overview">
        <div className="card-heading">
          <h2>Minhas contas</h2>
          <button className="outline-pill" onClick={() => navigate("contas")}>
            Ver todas <ArrowUpRight size={13} />
          </button>
        </div>
        {loading ? (
          <div className="skeleton-list">
            <Skeleton className="account-skeleton" />
            <Skeleton className="account-skeleton" />
          </div>
        ) : active.length ? (
          <div className={`wallet-grid ${active.slice(0,4).some(account=>brl(account.balance_cents).length>16)?'has-long-values':''}`}>
            {active.slice(0, 4).map((a, i) => (
              <button
                className="wallet-mini"
                key={a.id}
                onClick={() => navigate("contas")}
                aria-label={`Detalhes da conta ${a.name}`}
              >
                <span className={`wallet-mark wallet-mark-${i % 3}`}>
                  <Landmark size={17} />
                </span>
                <span className="wallet-name">{a.name}</span>
                <strong>{brl(a.balance_cents)}</strong>
                <span className="wallet-type">{accountTypes[a.type]}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="empty-state compact">
            <Wallet size={28} />
            <h3>Um lugar para cada saldo.</h3>
            <p>Adicione sua primeira conta financeira.</p>
          </div>
        )}
        <button className="card-bottom-link" onClick={() => navigate("contas")}>
          <Plus size={14} /> Adicionar conta
        </button>
      </GlowCard>
    </div>
  );
}
