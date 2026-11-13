"use client";

import { AppForm } from "@/components/ui/app-form";

import { useRef, useState } from "react";
import {
  Account,
  Category,
  Movement,
  accountTypes,
  editMoney,
  localDate,
  parseMoney,
} from "@/lib/finance";

type Save = (
  path: string,
  method: string,
  body?: unknown,
  key?: string,
) => Promise<boolean>;
type Props = {
  accounts: Account[];
  categories: Category[];
  busy: boolean;
  save: Save;
  onError: (error: unknown) => void;
};
function useRequestKey() {
  const current = useRef({ body: "", key: "" });
  const key = (body: unknown) => {
    const signature = JSON.stringify(body);
    if (current.current.body !== signature)
      current.current = { body: signature, key: crypto.randomUUID() };
    return current.current.key;
  };
  return [
    key,
    () => {
      current.current = { body: "", key: "" };
    },
  ] as const;
}
export function AccountForm({
  busy,
  save,
  onError,
  editing,
  onDone,
}: Pick<Props, "busy" | "save" | "onError"> & {
  editing: Account | null;
  onDone: () => void;
}) {
  const [name, setName] = useState(editing?.name ?? "");
  const [type, setType] = useState(editing?.type ?? "checking");
  const [opening, setOpening] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const body = editing
        ? { name, type }
        : {
            name,
            type,
            opening_balance_cents: opening ? parseMoney(opening) : 0,
          };
      if (
        await save(
          editing ? `accounts/${editing.id}` : "accounts",
          editing ? "PATCH" : "POST",
          body,
        )
      ) {
        setName("");
        setOpening("");
        onDone();
      }
    } catch (e) {
      onError(e);
    }
  }
  return (
    <AppForm onSubmit={submit} className="space-y-3 mt-5">
      <h3 className="font-semibold">
        {editing ? "Editar conta" : "Adicionar conta"}
      </h3>
      <label className="block text-sm">
        Nome da conta
        <input
          className="field mt-2"
          required
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className="block text-sm">
        Tipo da conta
        <select
          className="field mt-2"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          {Object.entries(accountTypes).map(([key, text]) => (
            <option key={key} value={key}>
              {text}
            </option>
          ))}
        </select>
      </label>
      {!editing && (
        <label className="block text-sm">
          Saldo inicial em R$
          <input
            className="field mt-2"
            inputMode="decimal"
            placeholder="0,00"
            value={opening}
            onChange={(e) => setOpening(e.target.value)}
          />
        </label>
      )}
      {editing && (
        <p className="subtle text-xs">
          O saldo inicial é preservado. Ajuste o saldo usando lançamentos.
        </p>
      )}
      <div className="flex gap-4 items-center">
        <button className="btn" disabled={busy}>
          {editing ? "Salvar conta" : "Criar conta"}
        </button>
        {editing && (
          <button type="button" disabled={busy} onClick={onDone}>
            Cancelar
          </button>
        )}
      </div>
    </AppForm>
  );
}

export function CategoryForm({
  busy,
  save,
  editing,
  onDone,
}: Pick<Props, "busy" | "save"> & {
  editing: Category | null;
  onDone: () => void;
}) {
  const [name, setName] = useState(editing?.name ?? "");
  const [kind, setKind] = useState(editing?.kind ?? "expense");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (
      await save(
        editing ? `categories/${editing.id}` : "categories",
        editing ? "PATCH" : "POST",
        editing ? { name } : { name, kind },
      )
    ) {
      setName("");
      onDone();
    }
  }
  return (
    <AppForm onSubmit={submit} className="space-y-3 mt-5">
      <h3 className="font-semibold">
        {editing ? "Editar categoria" : "Adicionar categoria"}
      </h3>
      <label className="block text-sm">
        Nome da categoria
        <input
          className="field mt-2"
          required
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className="block text-sm">
        Tipo
        <select
          className="field mt-2"
          disabled={!!editing}
          value={kind}
          onChange={(e) => setKind(e.target.value as "income" | "expense")}
        >
          <option value="expense">Despesa</option>
          <option value="income">Receita</option>
        </select>
      </label>
      <div className="flex gap-4 items-center">
        <button className="btn" disabled={busy}>
          {editing ? "Salvar categoria" : "Criar categoria"}
        </button>
        {editing && (
          <button type="button" disabled={busy} onClick={onDone}>
            Cancelar
          </button>
        )}
      </div>
    </AppForm>
  );
}

export function TransactionForm({
  accounts,
  categories,
  busy,
  save,
  onError,
  editing,
  onDone,
  initialKind = "expense",
}: Props & {
  editing: Movement | null;
  onDone: () => void;
  initialKind?: "income" | "expense";
}) {
  const active = accounts.filter((a) => !a.archived_at);
  const [account, setAccount] = useState(
    editing?.account_id ?? active[0]?.id ?? "",
  );
  const [kind, setKind] = useState(
    editing ? (editing.kind === "income" ? "income" : "expense") : initialKind,
  );
  const [category, setCategory] = useState(editing?.category_id ?? "");
  const [amount, setAmount] = useState(
    editing ? editMoney(editing.amount_cents) : "",
  );
  const [description, setDescription] = useState(editing?.description ?? "");
  const [date, setDate] = useState(editing?.occurred_on ?? localDate());
  const [requestKey, resetKey] = useRequestKey();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const body = {
        account_id: account,
        kind,
        category_id: category || null,
        amount_cents: parseMoney(amount),
        description,
        occurred_on: date,
      };
      if (body.amount_cents <= 0) throw new Error("Informe um valor positivo.");
      if (
        await save(
          editing ? `transactions/${editing.id}` : "transactions",
          editing ? "PATCH" : "POST",
          body,
          requestKey(body),
        )
      ) {
        resetKey();
        setAmount("");
        setDescription("");
        onDone();
      }
    } catch (e) {
      onError(e);
    }
  }
  return (
    <AppForm onSubmit={submit} className="space-y-4">
      <h2 className="font-semibold text-lg">
        {editing ? "Editar lançamento" : "Novo lançamento"}
      </h2>
      <label className="block text-sm">
        Conta
        <select
          className="field mt-2"
          required
          value={account}
          onChange={(e) => setAccount(e.target.value)}
        >
          <option value="">Selecione uma conta</option>
          {accounts
            .filter((a) => !a.archived_at || a.id === account)
            .map((a) => (
              <option key={a.id} value={a.id} disabled={!!a.archived_at}>
                {a.name}
                {a.archived_at ? " (arquivada)" : ""}
              </option>
            ))}
        </select>
      </label>
      <label className="block text-sm">
        Tipo
        <select
          className="field mt-2"
          value={kind}
          onChange={(e) => {
            setKind(e.target.value as "income" | "expense");
            setCategory("");
          }}
        >
          <option value="expense">Despesa</option>
          <option value="income">Receita</option>
        </select>
      </label>
      <label className="block text-sm">
        Categoria
        <select
          className="field mt-2"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">Sem categoria</option>
          {categories
            .filter(
              (c) => c.kind === kind && (!c.archived_at || c.id === category),
            )
            .map((c) => (
              <option key={c.id} value={c.id} disabled={!!c.archived_at}>
                {c.name}
                {c.archived_at ? " (arquivada)" : ""}
              </option>
            ))}
        </select>
      </label>
      <label className="block text-sm">
        Valor em R$
        <input
          className="field mt-2"
          inputMode="decimal"
          required
          placeholder="49,90"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </label>
      <label className="block text-sm">
        Data
        <input
          type="date"
          className="field mt-2"
          required
          min="1900-01-01"
          value={date}
          onChange={(e) => setDate(e.target.value)}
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
        />
      </label>
      <div className="flex gap-4 items-center">
        <button className="btn" disabled={busy || !active.length}>
          {editing ? "Salvar alterações" : "Salvar lançamento"}
        </button>
        {editing && (
          <button type="button" disabled={busy} onClick={onDone}>
            Cancelar
          </button>
        )}
      </div>
    </AppForm>
  );
}

export function TransferForm({
  accounts,
  busy,
  save,
  onError,
}: Omit<Props, "categories">) {
  const active = accounts.filter((a) => !a.archived_at);
  const [source, setSource] = useState(active[0]?.id ?? "");
  const [destination, setDestination] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(localDate());
  const [requestKey, resetKey] = useRequestKey();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const body = {
        source_account_id: source,
        destination_account_id: destination,
        amount_cents: parseMoney(amount),
        description,
        occurred_on: date,
      };
      if (source === destination || body.amount_cents <= 0)
        throw new Error(
          "Escolha contas diferentes e informe um valor positivo.",
        );
      if (await save("transfers", "POST", body, requestKey(body))) {
        resetKey();
        setAmount("");
        setDescription("");
      }
    } catch (e) {
      onError(e);
    }
  }
  return (
    <AppForm onSubmit={submit} className="space-y-4">
      <h2 className="font-semibold text-lg">Transferir entre contas</h2>
      <label className="block text-sm">
        Conta de origem
        <select
          className="field mt-2"
          required
          value={source}
          onChange={(e) => {
            setSource(e.target.value);
            setDestination("");
          }}
        >
          {active.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        Conta de destino
        <select
          className="field mt-2"
          required
          value={destination}
          onChange={(e) => setDestination(e.target.value)}
        >
          <option value="">Selecione uma conta</option>
          {active
            .filter((a) => a.id !== source)
            .map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
        </select>
      </label>
      <label className="block text-sm">
        Valor a transferir em R$
        <input
          className="field mt-2"
          inputMode="decimal"
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </label>
      <label className="block text-sm">
        Data da transferência
        <input
          type="date"
          className="field mt-2"
          min="1900-01-01"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </label>
      <label className="block text-sm">
        Descrição (opcional)
        <input
          className="field mt-2"
          maxLength={255}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      <p className="subtle text-xs">
        A transferência exige saldo na origem e não conta como receita ou
        despesa.
      </p>
      <button className="btn" disabled={busy || active.length < 2}>
        Transferir
      </button>
    </AppForm>
  );
}
