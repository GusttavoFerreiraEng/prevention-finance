package main

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
)

type TransactionInput struct {
	AccountID   string  `json:"account_id"`
	CategoryID  *string `json:"category_id"`
	Kind        string  `json:"kind"`
	AmountCents int64   `json:"amount_cents"`
	Description string  `json:"description"`
	OccurredOn  string  `json:"occurred_on"`
}
type Movement struct {
	ID              string  `json:"id"`
	AccountID       string  `json:"account_id"`
	AccountName     string  `json:"account_name"`
	CategoryID      *string `json:"category_id"`
	CategoryName    *string `json:"category_name"`
	Kind            string  `json:"kind"`
	AmountCents     int64   `json:"amount_cents"`
	Description     string  `json:"description"`
	OccurredOn      string  `json:"occurred_on"`
	DestinationID   *string `json:"destination_account_id"`
	DestinationName *string `json:"destination_account_name"`
}

func validTransaction(in TransactionInput) bool {
	return validID(in.AccountID) && (in.CategoryID == nil || validID(*in.CategoryID)) && validKind(in.Kind) && in.AmountCents > 0 && in.AmountCents <= maxCents && validDatabaseText(in.Description) && strings.TrimSpace(in.Description) != "" && utf8.RuneCountInString(in.Description) <= 255 && validDate(in.OccurredOn)
}
func lockAccount(r *http.Request, tx pgx.Tx, id string, preserveArchived bool) error {
	var found string
	err := tx.QueryRow(r.Context(), `SELECT id::text FROM accounts WHERE id=$1 AND user_id=$2 AND ($3 OR archived_at IS NULL) FOR UPDATE`, id, user(r), preserveArchived).Scan(&found)
	return err
}
func lockCategory(r *http.Request, tx pgx.Tx, id *string, kind string, preserveArchived bool) error {
	if id == nil {
		return nil
	}
	var found string
	return tx.QueryRow(r.Context(), `SELECT id::text FROM categories WHERE id=$1 AND user_id=$2 AND kind=$3 AND ($4 OR archived_at IS NULL) FOR SHARE`, *id, user(r), kind, preserveArchived).Scan(&found)
}
func (s *Server) transactions(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodGet {
		s.history(w, r)
		return
	}
	var in TransactionInput
	if !parse(w, r, &in) {
		return
	}
	in.Description = strings.TrimSpace(in.Description)
	if !validTransaction(in) {
		fail(w, 422, "Informe conta, categoria, tipo, valor, data e descrição válidos.")
		return
	}
	s.create(w, r, "transactions", in, func(tx pgx.Tx) (any, error) {
		if err := lockAccount(r, tx, in.AccountID, false); err != nil {
			return nil, err
		}
		if err := lockCategory(r, tx, in.CategoryID, in.Kind, false); err != nil {
			return nil, err
		}
		var id string
		err := tx.QueryRow(r.Context(), `INSERT INTO transactions(user_id,account_id,category_id,kind,amount_cents,description,occurred_on) VALUES($1,$2,$3,$4,$5,$6,$7::date) RETURNING id::text`, user(r), in.AccountID, in.CategoryID, in.Kind, in.AmountCents, in.Description, in.OccurredOn).Scan(&id)
		return struct {
			ID string `json:"id"`
			TransactionInput
		}{id, in}, err
	})
}
func (s *Server) updateTransaction(w http.ResponseWriter, r *http.Request) {
	id, ok := resourceID(w, r)
	if !ok {
		return
	}
	var patch struct {
		AccountID   *string         `json:"account_id"`
		Category    json.RawMessage `json:"category_id"`
		Kind        *string         `json:"kind"`
		Amount      *int64          `json:"amount_cents"`
		Description *string         `json:"description"`
		Date        *string         `json:"occurred_on"`
	}
	if !parse(w, r, &patch) {
		return
	}
	if patch.AccountID == nil && len(patch.Category) == 0 && patch.Kind == nil && patch.Amount == nil && patch.Description == nil && patch.Date == nil {
		fail(w, 400, "Informe os campos para editar.")
		return
	}
	tx, err := s.DB.Begin(r.Context())
	if err != nil {
		databaseError(w, err)
		return
	}
	defer tx.Rollback(r.Context())
	var in TransactionInput
	err = tx.QueryRow(r.Context(), `SELECT account_id::text,category_id::text,kind,amount_cents,description,occurred_on::text FROM transactions WHERE id=$1 AND user_id=$2 AND deleted_at IS NULL FOR UPDATE`, id, user(r)).Scan(&in.AccountID, &in.CategoryID, &in.Kind, &in.AmountCents, &in.Description, &in.OccurredOn)
	if err != nil {
		databaseError(w, err)
		return
	}
	originalAccount, originalKind := in.AccountID, in.Kind
	originalCategory := ""
	if in.CategoryID != nil {
		originalCategory = *in.CategoryID
	}
	if patch.AccountID != nil {
		in.AccountID = *patch.AccountID
	}
	if patch.Kind != nil {
		in.Kind = *patch.Kind
	}
	if patch.Amount != nil {
		in.AmountCents = *patch.Amount
	}
	if patch.Description != nil {
		in.Description = strings.TrimSpace(*patch.Description)
	}
	if patch.Date != nil {
		in.OccurredOn = *patch.Date
	}
	if len(patch.Category) > 0 {
		if err = json.Unmarshal(patch.Category, &in.CategoryID); err != nil {
			fail(w, 422, "Categoria inválida.")
			return
		}
	}
	if !validTransaction(in) {
		fail(w, 422, "Dados do lançamento inválidos.")
		return
	}
	// Arquivamento impede novas referências, sem impedir a edição do histórico.
	if err = lockAccount(r, tx, in.AccountID, in.AccountID == originalAccount); err != nil {
		databaseError(w, err)
		return
	}
	preserveCategory := in.CategoryID != nil && *in.CategoryID == originalCategory && in.Kind == originalKind
	if err = lockCategory(r, tx, in.CategoryID, in.Kind, preserveCategory); err != nil {
		databaseError(w, err)
		return
	}
	_, err = tx.Exec(r.Context(), `UPDATE transactions SET account_id=$3,category_id=$4,kind=$5,amount_cents=$6,description=$7,occurred_on=$8::date WHERE id=$1 AND user_id=$2`, id, user(r), in.AccountID, in.CategoryID, in.Kind, in.AmountCents, in.Description, in.OccurredOn)
	if err != nil {
		databaseError(w, err)
		return
	}
	if err = tx.Commit(r.Context()); err != nil {
		databaseError(w, err)
		return
	}
	reply(w, 200, map[string]string{"id": id})
}
func (s *Server) deleteTransaction(w http.ResponseWriter, r *http.Request) {
	id, ok := resourceID(w, r)
	if !ok {
		return
	}
	var updated string
	err := s.DB.QueryRow(r.Context(), `UPDATE transactions SET deleted_at=COALESCE(deleted_at,NOW()) WHERE id=$1 AND user_id=$2 RETURNING id::text`, id, user(r)).Scan(&updated)
	if err != nil {
		databaseError(w, err)
		return
	}
	reply(w, 200, map[string]string{"id": updated})
}

const movementCTE = `WITH movements AS (
 SELECT t.id,t.user_id,t.account_id,a.name account_name,t.category_id,c.name category_name,t.kind,t.amount_cents,t.description,t.occurred_on,t.created_at,NULL::uuid destination_account_id,NULL::varchar destination_account_name
 FROM transactions t JOIN accounts a ON a.id=t.account_id AND a.user_id=t.user_id LEFT JOIN categories c ON c.id=t.category_id AND c.user_id=t.user_id WHERE t.deleted_at IS NULL
 UNION ALL
 SELECT t.id,t.user_id,t.source_account_id,a.name,NULL::uuid,NULL::varchar,'transfer',t.amount_cents,t.description,t.occurred_on,t.created_at,t.destination_account_id,b.name
 FROM transfers t JOIN accounts a ON a.id=t.source_account_id AND a.user_id=t.user_id JOIN accounts b ON b.id=t.destination_account_id AND b.user_id=t.user_id
)`

func (s *Server) history(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	kind, account, category, from, to, search := q.Get("kind"), q.Get("account_id"), q.Get("category_id"), q.Get("from"), q.Get("to"), strings.TrimSpace(q.Get("search"))
	if (kind != "" && !validKind(kind) && kind != "transfer") || (account != "" && !validID(account)) || (category != "" && !validID(category)) || (from != "" && !validDate(from)) || (to != "" && !validDate(to)) || (from != "" && to != "" && from > to) || !validDatabaseText(search) || utf8.RuneCountInString(search) > 100 {
		fail(w, 400, "Filtros inválidos.")
		return
	}
	page, size := 1, 20
	var err error
	if q.Has("page") {
		page, err = strconv.Atoi(q.Get("page"))
		if err != nil || page < 1 || page > 1_000_000 {
			fail(w, 400, "Página inválida.")
			return
		}
	}
	if q.Has("page_size") {
		size, err = strconv.Atoi(q.Get("page_size"))
		if err != nil || size < 1 || size > 100 {
			fail(w, 400, "Tamanho da página inválido.")
			return
		}
	}
	order := "DESC"
	if q.Get("sort") == "asc" {
		order = "ASC"
	} else if q.Get("sort") != "" && q.Get("sort") != "desc" {
		fail(w, 400, "Ordenação inválida.")
		return
	}
	where := ` WHERE user_id=$1 AND ($2='' OR kind=$2) AND ($3='' OR account_id::text=$3 OR destination_account_id::text=$3) AND ($4='' OR category_id::text=$4) AND (NULLIF($5,'') IS NULL OR occurred_on>=NULLIF($5,'')::date) AND (NULLIF($6,'') IS NULL OR occurred_on<=NULLIF($6,'')::date) AND ($7='' OR description ILIKE '%'||$7||'%' OR account_name ILIKE '%'||$7||'%' OR category_name ILIKE '%'||$7||'%')`
	args := []any{user(r), kind, account, category, from, to, search}
	// Uma única instrução mantém a contagem e a página no mesmo snapshot.
	sql := movementCTE + `, filtered AS (SELECT * FROM movements` + where + `), paged AS (SELECT * FROM filtered ORDER BY occurred_on ` + order + `,created_at ` + order + `,id ` + order + ` LIMIT $8 OFFSET $9) SELECT (SELECT COUNT(*) FROM filtered),COALESCE(jsonb_agg(jsonb_build_object('id',id,'account_id',account_id,'account_name',account_name,'category_id',category_id,'category_name',category_name,'kind',kind,'amount_cents',amount_cents,'description',description,'occurred_on',occurred_on,'destination_account_id',destination_account_id,'destination_account_name',destination_account_name) ORDER BY occurred_on ` + order + `,created_at ` + order + `,id ` + order + `),'[]'::jsonb) FROM paged`
	var total int64
	var items json.RawMessage
	err = s.DB.QueryRow(r.Context(), sql, append(args, size, (page-1)*size)...).Scan(&total, &items)
	if err != nil {
		databaseError(w, err)
		return
	}
	reply(w, 200, map[string]any{"transactions": items, "total": total, "page": page, "page_size": size})
}
