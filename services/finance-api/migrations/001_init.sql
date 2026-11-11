CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    name VARCHAR(100) NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN ('checking', 'savings', 'cash', 'other')),
    currency CHAR(3) NOT NULL DEFAULT 'BRL' CHECK (currency = 'BRL'),
    opening_balance_cents BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    archived_at TIMESTAMPTZ,
    UNIQUE (id, user_id)
);

CREATE INDEX IF NOT EXISTS accounts_owner_idx ON accounts(user_id) WHERE archived_at IS NULL;

CREATE TABLE IF NOT EXISTS categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    name VARCHAR(100) NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('income', 'expense')),
    UNIQUE (id, user_id, kind)
);

CREATE TABLE IF NOT EXISTS transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    account_id UUID NOT NULL,
    category_id UUID,
    kind TEXT NOT NULL CHECK (kind IN ('income', 'expense')),
    amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
    description TEXT NOT NULL CHECK (length(btrim(description)) > 0),
    occurred_on DATE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    FOREIGN KEY (account_id, user_id) REFERENCES accounts(id, user_id),
    FOREIGN KEY (category_id, user_id, kind) REFERENCES categories(id, user_id, kind)
);

CREATE INDEX IF NOT EXISTS transactions_owner_date_idx
    ON transactions(user_id, occurred_on DESC)
    WHERE deleted_at IS NULL;

-- A primeira versão registra somente transações efetivadas. Transferências serão adicionadas em migração própria.
