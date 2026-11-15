"use client";

import { FeedbackToast } from "@/components/ui/toast";
import { useEffect, useId, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartNoAxesCombined, ArrowUpRight } from "lucide-react";
import { apiFetch, responseMessage, SessionExpiredError } from "@/lib/api";
import { brl, localDate, type Summary } from "@/lib/finance";
import { GlowCard, Skeleton } from "@/components/ui/glow-card";
const ranges = ["7D", "30D", "3M", "6M", "1A"] as const;
type Range = (typeof ranges)[number];
export default function FinanceChart({
  refreshKey,
  onSessionError,
  visible,
}: {
  refreshKey: number;
  onSessionError: (e: unknown) => void;
  visible: boolean;
}) {
  const [range, setRange] = useState<Range>("6M");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const [reduced, setReduced] = useState(true);
  const id = useId().replace(/:/g, "");
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!visible) return;
    const controller = new AbortController();
    let active = true;
    const end = new Date(),
      start = new Date(end);
    if (range === "7D" || range === "30D")
      start.setDate(start.getDate() - (range === "7D" ? 6 : 29));
    else {
      start.setDate(1);
      start.setMonth(
        start.getMonth() - (range === "3M" ? 2 : range === "6M" ? 5 : 11),
      );
    }
    setLoading(true);
    setError("");
    void (async () => {
      try {
        const response = await apiFetch(
          `/api/finance/dashboard/summary?${new URLSearchParams({ from: localDate(start), to: localDate(end) })}`,
          { signal: controller.signal },
        );
        if (!response.ok)
          throw new Error(
            await responseMessage(
              response,
              "Não foi possível carregar o gráfico.",
            ),
          );
        const data = await response.json();
        if (active) setSummary(data);
      } catch (e) {
        if (!active) return;
        if (e instanceof SessionExpiredError) onSessionError(e);
        setError(
          e instanceof Error
            ? e.message
            : "Não foi possível carregar o gráfico.",
        );
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
      controller.abort();
    };
  }, [range, refreshKey, onSessionError, visible]);
  // Mantém o filtro ao navegar, sem medir um gráfico dentro de uma seção oculta.
  if (!visible) return null;
  const data =
    summary?.series.map((s) => ({
      ...s,
      result: s.income_cents - s.expense_cents,
      label: new Date(`${s.month}-01T12:00:00`)
        .toLocaleDateString("pt-BR", { month: "short" })
        .replace(".", ""),
    })) ?? [];
  const hasData = data.some(
    (s) => s.income_cents !== 0 || s.expense_cents !== 0,
  );
  return (
    <GlowCard className="finance-chart-card reveal">
      <FeedbackToast message={error} />
      <div className="chart-heading">
        <div>
          <h2>
            Evolução financeira <ArrowUpRight size={15} />
          </h2>
          <p>Receitas menos despesas, por mês</p>
        </div>
        <div className="range-switch" aria-label="Período do gráfico">
          {ranges.map((r) => (
            <button
              key={r}
              aria-pressed={range === r}
              onClick={() => setRange(r)}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
      <div className="chart-body" aria-busy={loading}>
        {loading ? (
          <div className="chart-skeleton">
            <Skeleton />
            <Skeleton />
            <Skeleton />
          </div>
        ) : error ? (
          <div className="empty-state">
            <ChartNoAxesCombined />
            <p>Não foi possível mostrar a evolução neste período.</p>
            <button
              className="text-button"
              onClick={() => setRange(range === "6M" ? "3M" : "6M")}
            >
              Tentar outro período
            </button>
          </div>
        ) : !hasData ? (
          <div className="empty-state">
            <ChartNoAxesCombined size={30} />
            <h3>Seu próximo movimento começa aqui.</h3>
            <p>
              Registre receitas ou despesas para acompanhar sua evolução neste
              período.
            </p>
          </div>
        ) : (
          <>
            <div className="sr-only">
              <table>
                <caption>Resultado mensal no período {range}</caption>
                <thead>
                  <tr>
                    <th>Mês</th>
                    <th>Receitas</th>
                    <th>Despesas</th>
                    <th>Resultado</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((s) => (
                    <tr key={s.month}>
                      <td>{s.month}</td>
                      <td>{brl(s.income_cents)}</td>
                      <td>{brl(s.expense_cents)}</td>
                      <td>{brl(s.result)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart
                data={data}
                margin={{ top: 22, right: 16, left: 2, bottom: 2 }}
                accessibilityLayer
              >
                <defs>
                  <linearGradient id={`area-${id}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#C79AB8" stopOpacity={0.27} />
                    <stop offset="100%" stopColor="#C79AB8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke="#39313b"
                  strokeOpacity={0.45}
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#A8A0AA", fontSize: 11 }}
                  dy={12}
                  interval="preserveStartEnd"
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  width={58}
                  tick={{ fill: "#A8A0AA", fontSize: 10 }}
                  tickFormatter={(v) =>
                    new Intl.NumberFormat("pt-BR", {
                      notation: "compact",
                      maximumFractionDigits: 1,
                    }).format(Number(v) / 100)
                  }
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const point = payload[0].payload as (typeof data)[number];
                    return (
                      <div className="chart-tooltip">
                        <span>
                          {point.month.split("-").reverse().join("/")}
                        </span>
                        <strong>{brl(point.result)}</strong>
                        <p>
                          Receitas{" "}
                          <b className="positive">{brl(point.income_cents)}</b>
                        </p>
                        <p>
                          Despesas{" "}
                          <b className="negative">{brl(point.expense_cents)}</b>
                        </p>
                      </div>
                    );
                  }}
                  cursor={{
                    stroke: "#C79AB8",
                    strokeDasharray: "4 5",
                    strokeOpacity: 0.6,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="result"
                  name="Resultado"
                  stroke="#C79AB8"
                  strokeWidth={2.3}
                  fill={`url(#area-${id})`}
                  dot={
                    data.length === 1
                      ? {
                          r: 5,
                          fill: "#E9C7DF",
                          strokeWidth: 5,
                          stroke: "#86536F",
                        }
                      : false
                  }
                  activeDot={{
                    r: 5,
                    fill: "#EDD4E6",
                    stroke: "#86536F",
                    strokeWidth: 5,
                  }}
                  isAnimationActive={!reduced}
                  animationDuration={550}
                />
              </AreaChart>
            </ResponsiveContainer>
          </>
        )}
      </div>
      <div className="chart-footer">
        <span>
          <i /> Resultado mensal
        </span>
        <span>Valores em reais · dados das suas movimentações</span>
      </div>
    </GlowCard>
  );
}
