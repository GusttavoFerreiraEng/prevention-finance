package main

import (
	"net/http"
	"strings"
	"time"
)

type Account struct {
	ID                  string     `json:"id"`
	Name                string     `json:"name"`
	Type                string     `json:"type"`
	OpeningBalanceCents int64      `json:"opening_balance_cents"`
	BalanceCents        int64      `json:"balance_cents"`
	ArchivedAt          *time.Time `json:"archived_at"`
}

func (s *Server) accounts(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodGet {
		rows, err := s.DB.Query(r.Context(), `SELECT id::text,name,type,opening_balance_cents,balance_cents,archived_at FROM account_balances WHERE user_id=$1 AND ($2 OR archived_at IS NULL) ORDER BY created_at,id`, user(r), r.URL.Query().Get("include_archived") == "true")
		if err != nil {
			databaseError(w, err)
			return
		}
		defer rows.Close()
		items := []Account{}
		for rows.Next() {
			var a Account
			if err = rows.Scan(&a.ID, &a.Name, &a.Type, &a.OpeningBalanceCents, &a.BalanceCents, &a.ArchivedAt); err != nil {
				databaseError(w, err)
				return
			}
			items = append(items, a)
		}
		if err = rows.Err(); err != nil {
			databaseError(w, err)
			return
		}
		reply(w, 200, map[string]any{"accounts": items})
		return
	}
	var in struct {
		Name    string `json:"name"`
		Type    string `json:"type"`
		Opening int64  `json:"opening_balance_cents"`
	}
	if !parse(w, r, &in) {
		return
	}
	in.Name = strings.TrimSpace(in.Name)
	if !validName(in.Name) || !validType(in.Type) || in.Opening < 0 || in.Opening > maxCents {
		fail(w, 422, "Informe nome, tipo e saldo inicial entre zero e R$ 100 milhões.")
		return
	}
	var id string
	err := s.DB.QueryRow(r.Context(), `INSERT INTO accounts(user_id,name,type,opening_balance_cents) VALUES($1,$2,$3,$4) RETURNING id::text`, user(r), in.Name, in.Type, in.Opening).Scan(&id)
	if err != nil {
		databaseError(w, err)
		return
	}
	reply(w, 201, Account{ID: id, Name: in.Name, Type: in.Type, OpeningBalanceCents: in.Opening, BalanceCents: in.Opening})
}
func (s *Server) updateAccount(w http.ResponseWriter, r *http.Request) {
	id, ok := resourceID(w, r)
	if !ok {
		return
	}
	var in struct {
		Name *string `json:"name"`
		Type *string `json:"type"`
	}
	if !parse(w, r, &in) {
		return
	}
	if in.Name != nil {
		v := strings.TrimSpace(*in.Name)
		in.Name = &v
	}
	if (in.Name == nil && in.Type == nil) || (in.Name != nil && !validName(*in.Name)) || (in.Type != nil && !validType(*in.Type)) {
		fail(w, 422, "Informe nome ou tipo válido.")
		return
	}
	var updated string
	err := s.DB.QueryRow(r.Context(), `UPDATE accounts SET name=COALESCE($3,name),type=COALESCE($4,type) WHERE id=$1 AND user_id=$2 AND archived_at IS NULL RETURNING id::text`, id, user(r), in.Name, in.Type).Scan(&updated)
	if err != nil {
		databaseError(w, err)
		return
	}
	reply(w, 200, map[string]string{"id": updated})
}
func (s *Server) archiveAccount(w http.ResponseWriter, r *http.Request) {
	id, ok := resourceID(w, r)
	if !ok {
		return
	}
	var updated string
	err := s.DB.QueryRow(r.Context(), `UPDATE accounts SET archived_at=COALESCE(archived_at,NOW()) WHERE id=$1 AND user_id=$2 RETURNING id::text`, id, user(r)).Scan(&updated)
	if err != nil {
		databaseError(w, err)
		return
	}
	reply(w, 200, map[string]string{"id": updated})
}
