ALTER TABLE categories ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS seed_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS categories_seed_idx ON categories(user_id, seed_key);
CREATE INDEX IF NOT EXISTS categories_owner_idx ON categories(user_id) WHERE archived_at IS NULL;

-- NOT VALID preserva registros antigos; novas gravações já respeitam os limites.
ALTER TABLE accounts ADD CONSTRAINT accounts_opening_limit CHECK (opening_balance_cents BETWEEN 0 AND 10000000000) NOT VALID;
ALTER TABLE transactions ADD CONSTRAINT transactions_amount_limit CHECK (amount_cents <= 10000000000) NOT VALID;

CREATE TABLE transfers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    source_account_id UUID NOT NULL,
    destination_account_id UUID NOT NULL,
    amount_cents BIGINT NOT NULL CHECK (amount_cents BETWEEN 1 AND 10000000000),
    description VARCHAR(255) NOT NULL DEFAULT '',
    occurred_on DATE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (source_account_id <> destination_account_id),
    FOREIGN KEY (source_account_id, user_id) REFERENCES accounts(id, user_id),
    FOREIGN KEY (destination_account_id, user_id) REFERENCES accounts(id, user_id)
);
CREATE INDEX transfers_owner_date_idx ON transfers(user_id, occurred_on DESC);
CREATE INDEX transfers_source_idx ON transfers(source_account_id, user_id);
CREATE INDEX transfers_destination_idx ON transfers(destination_account_id, user_id);

-- A reserva da chave e a movimentação são confirmadas na mesma transação.
CREATE TABLE request_keys (
    user_id TEXT NOT NULL,
    scope TEXT NOT NULL,
    key TEXT NOT NULL,
    payload_hash TEXT NOT NULL,
    response JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, scope, key)
);
CREATE INDEX transactions_account_idx ON transactions(account_id, user_id) WHERE deleted_at IS NULL;
CREATE INDEX transactions_category_idx ON transactions(category_id, user_id) WHERE deleted_at IS NULL;

CREATE VIEW account_balances AS
SELECT a.*,
 (a.opening_balance_cents
  + COALESCE((SELECT SUM(CASE WHEN t.kind='income' THEN t.amount_cents ELSE -t.amount_cents END) FROM transactions t WHERE t.account_id=a.id AND t.user_id=a.user_id AND t.deleted_at IS NULL),0)
  + COALESCE((SELECT SUM(t.amount_cents) FROM transfers t WHERE t.destination_account_id=a.id AND t.user_id=a.user_id),0)
  - COALESCE((SELECT SUM(t.amount_cents) FROM transfers t WHERE t.source_account_id=a.id AND t.user_id=a.user_id),0))::BIGINT AS balance_cents
FROM accounts a;
