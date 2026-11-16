package main

import (
	"net/http"
	"sort"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
)

type TransferInput struct {
	SourceID      string `json:"source_account_id"`
	DestinationID string `json:"destination_account_id"`
	Amount        int64  `json:"amount_cents"`
	Description   string `json:"description"`
	Date          string `json:"occurred_on"`
}

func (s *Server) createTransfer(w http.ResponseWriter, r *http.Request) {
	var in TransferInput
	if !parse(w, r, &in) {
		return
	}
	in.Description = strings.TrimSpace(in.Description)
	in.SourceID = strings.ToLower(in.SourceID)
	in.DestinationID = strings.ToLower(in.DestinationID)
	if !validID(in.SourceID) || !validID(in.DestinationID) || strings.EqualFold(in.SourceID, in.DestinationID) || in.Amount <= 0 || in.Amount > maxCents || !validDatabaseText(in.Description) || utf8.RuneCountInString(in.Description) > 255 || !validDate(in.Date) {
		fail(w, 422, "Informe contas diferentes, valor positivo e data válida.")
		return
	}
	s.create(w, r, "transfers", in, func(tx pgx.Tx) (any, error) {
		// Ordem determinística evita deadlocks em transferências nas duas direções.
		ids := []string{in.SourceID, in.DestinationID}
		sort.Strings(ids)
		for _, id := range ids {
			if err := lockAccount(r, tx, id, false); err != nil {
				return nil, err
			}
		}
		var balance int64
		if err := tx.QueryRow(r.Context(), `SELECT balance_cents FROM account_balances WHERE id=$1 AND user_id=$2`, in.SourceID, user(r)).Scan(&balance); err != nil {
			return nil, err
		}
		if balance < in.Amount {
			return nil, apiError{409, "Saldo insuficiente para transferir."}
		}
		var id string
		err := tx.QueryRow(r.Context(), `INSERT INTO transfers(user_id,source_account_id,destination_account_id,amount_cents,description,occurred_on) VALUES($1,$2,$3,$4,$5,$6::date) RETURNING id::text`, user(r), in.SourceID, in.DestinationID, in.Amount, in.Description, in.Date).Scan(&id)
		return struct {
			ID string `json:"id"`
			TransferInput
		}{id, in}, err
	})
}
