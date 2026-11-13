-- Registros anteriores ao limite permanecem íntegros; exclusão lógica deve ser possível.
-- Novos lançamentos ativos continuam sujeitos ao mesmo teto monetário.
ALTER TABLE transactions DROP CONSTRAINT transactions_amount_limit;
ALTER TABLE transactions ADD CONSTRAINT transactions_amount_limit
    CHECK (deleted_at IS NOT NULL OR amount_cents <= 10000000000) NOT VALID;
