export type Account = {
  id: string;
  name: string;
  type: string;
  opening_balance_cents: number;
  balance_cents: number;
  archived_at: string | null;
};
export type Category = {
  id: string;
  name: string;
  kind: "income" | "expense";
  archived_at: string | null;
};
export type Movement = {
  id: string;
  account_id: string;
  account_name: string;
  category_id: string | null;
  category_name: string | null;
  kind: "income" | "expense" | "transfer";
  amount_cents: number;
  description: string;
  occurred_on: string;
  destination_account_id: string | null;
  destination_account_name: string | null;
};
export type Summary = {
  balance_cents: number;
  income_cents: number;
  expense_cents: number;
  net_cents: number;
  by_category: { name: string; amount_cents: number }[];
  series: { month: string; income_cents: number; expense_cents: number }[];
  recent: Movement[];
};
export type Filters = {
  from: string;
  to: string;
  kind: string;
  account_id: string;
  category_id: string;
  search: string;
  sort: string;
  page_size: string;
};
export const accountTypes: Record<string, string> = {
  checking: "Conta corrente",
  savings: "Poupança",
  cash: "Dinheiro",
  other: "Outra",
};
export const brl = (value: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    value / 100,
  );
export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function monthPeriod() {
  const now = new Date();
  return {
    from: localDate(new Date(now.getFullYear(), now.getMonth(), 1)),
    to: localDate(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
  };
}
export function periodError(from: string, to: string) {
  const first = Date.parse(from),
    last = Date.parse(to);
  if (
    ![from, to].every(
      (value) =>
        /^\d{4}-\d{2}-\d{2}$/.test(value) &&
        value >= "1900-01-01" &&
        value <= "9999-12-31",
    ) ||
    !Number.isFinite(first) ||
    !Number.isFinite(last) ||
    new Date(first).toISOString().slice(0, 10) !== from ||
    new Date(last).toISOString().slice(0, 10) !== to
  )
    return "Informe datas válidas para o período.";
  if (first > last) return "A data inicial deve ser anterior à data final.";
  if (last - first > 732 * 24 * 60 * 60 * 1000)
    return "Escolha um período de até dois anos.";
  return "";
}
export function parseMoney(value: string) {
  const text = value.trim();
  if (!/^(\d{1,3}(\.\d{3})*|\d+)(,\d{1,2})?$/.test(text))
    throw new Error("Informe o valor no formato 1.234,56.");
  const [reais, cents = ""] = text.replace(/\./g, "").split(",");
  const result = Number(reais) * 100 + Number(cents.padEnd(2, "0"));
  if (!Number.isSafeInteger(result) || result > 10_000_000_000)
    throw new Error("O valor deve ser de até R$ 100 milhões.");
  return result;
}
export function editMoney(value: number) {
  return (value / 100).toFixed(2).replace(".", ",");
}
