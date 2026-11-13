"use client";
import { useEffect, useState, type CSSProperties } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Equal,
  Info,
  type LucideIcon,
} from "lucide-react";
import { brl, type Summary } from "@/lib/finance";
import { GlowCard, Skeleton } from "@/components/ui/glow-card";
function AnimatedMoney({ value }: { value: number }) {
  const [display, setDisplay] = useState(value);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const animate = (time: number) => {
      const t = Math.min(1, (time - start) / 550);
      setDisplay(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return (
    <>
      <span aria-hidden="true">{brl(display)}</span>
      <span className="sr-only">{brl(value)}</span>
    </>
  );
}
export function SummaryCards({
  summary,
  loading,
}: {
  summary: Summary | null;
  loading: boolean;
}) {
  const items: {
    title: string;
    field: keyof Pick<
      Summary,
      "balance_cents" | "income_cents" | "expense_cents" | "net_cents"
    >;
    icon: LucideIcon;
    tone: string;
    caption: string;
  }[] = [
    {
      title: "Saldo total",
      field: "balance_cents",
      icon: Wallet,
      tone: "balance",
      caption: "Disponível nas contas ativas",
    },
    {
      title: "Receitas",
      field: "income_cents",
      icon: ArrowDownLeft,
      tone: "income",
      caption: "Entradas no período selecionado",
    },
    {
      title: "Despesas",
      field: "expense_cents",
      icon: ArrowUpRight,
      tone: "expense",
      caption: "Saídas no período selecionado",
    },
    {
      title: "Resultado",
      field: "net_cents",
      icon: Equal,
      tone:
        summary && summary.net_cents > 0
          ? "income"
          : summary && summary.net_cents < 0
            ? "expense"
            : "neutral",
      caption: "Receitas menos despesas",
    },
  ];
  const longValues =
    summary && items.some(({ field }) => brl(summary[field]).length > 19);
  return (
    <div
      className={`summary-grid ${longValues ? "has-long-values" : ""}`}
      aria-busy={loading}
    >
      {items.map(({ title, field, icon: Icon, tone, caption }, i) => (
        <GlowCard
          key={field}
          className={`summary-card summary-${tone} reveal`}
          style={{ animationDelay: `${i * 65}ms` }}
        >
          <div className="summary-label">
            <span className="summary-icon">
              <Icon size={16} />
            </span>
            <span>{title}</span>
            <span
              className="info-tip"
              role="img"
              tabIndex={0}
              aria-label={caption}
            >
              <Info size={13} />
              <span role="tooltip">{caption}</span>
            </span>
          </div>
          <div
            className="summary-value"
            style={
              {
                "--money-length": summary ? brl(summary[field]).length : 10,
              } as CSSProperties
            }
          >
            {loading ? (
              <Skeleton className="money-skeleton" />
            ) : summary ? (
              <AnimatedMoney value={summary[field]} />
            ) : (
              "—"
            )}
          </div>
          <p className="summary-caption">{caption}</p>
        </GlowCard>
      ))}
    </div>
  );
}
