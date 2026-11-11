package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"prevention-finance/finance-api/internal/auth"
	"prevention-finance/finance-api/internal/finance"
)

type Server struct {
	DB *pgxpool.Pool
}
type Account struct {
	ID                  string `json:"id"`
	Name                string `json:"name"`
	Type                string `json:"type"`
	OpeningBalanceCents int64  `json:"opening_balance_cents"`
	BalanceCents        int64  `json:"balance_cents"`
}
type Transaction struct {
	ID          string `json:"id"`
	AccountID   string `json:"account_id"`
	Kind        string `json:"kind"`
	AmountCents int64  `json:"amount_cents"`
	Description string `json:"description"`
	OccurredOn  string `json:"occurred_on"`
}

func reply(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
func parse(w http.ResponseWriter, r *http.Request, v any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	d := json.NewDecoder(r.Body)
	d.DisallowUnknownFields()
	if err := d.Decode(v); err != nil {
		reply(w, 400, map[string]string{"error": "invalid JSON payload"})
		return false
	}
	return true
}
func user(r *http.Request) string {
	s, _ := auth.Subject(r.Context())
	return s
}
func (s *Server) accounts(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodGet {
		rows, err := s.DB.Query(
			r.Context(),
			`SELECT
				a.id::text,
				a.name,
				a.type,
				a.opening_balance_cents,
				a.opening_balance_cents + COALESCE(
					SUM(
						CASE
							WHEN t.kind = 'income' THEN t.amount_cents
							ELSE -t.amount_cents
						END
					),
					0
				) AS balance
			FROM accounts a
			LEFT JOIN transactions t
				ON t.account_id = a.id
				AND t.user_id = a.user_id
				AND t.deleted_at IS NULL
			WHERE a.user_id = $1
				AND a.archived_at IS NULL
			GROUP BY a.id
			ORDER BY a.created_at DESC`,
			user(r),
		)
		if err != nil {
			log.Printf("accounts query: %v", err)
			reply(w, 500, map[string]string{"error": "database error"})
			return
		}
		defer rows.Close()
		accounts := []Account{}
		for rows.Next() {
			var a Account
			if err = rows.Scan(&a.ID, &a.Name, &a.Type, &a.OpeningBalanceCents, &a.BalanceCents); err != nil {
				reply(w, 500, map[string]string{"error": "database error"})
				return
			}
			accounts = append(accounts, a)
		}
		if rows.Err() != nil {
			reply(w, 500, map[string]string{"error": "database error"})
			return
		}
		reply(w, 200, map[string]any{"accounts": accounts})
		return
	}
	var in struct {
		Name                string `json:"name"`
		Type                string `json:"type"`
		OpeningBalanceCents int64  `json:"opening_balance_cents"`
	}
	if !parse(w, r, &in) {
		return
	}
	in.Name = strings.TrimSpace(in.Name)
	if in.Name == "" || len(in.Name) > 100 || (in.Type != "checking" && in.Type != "savings" && in.Type != "cash" && in.Type != "other") {
		reply(w, 422, map[string]string{"error": "invalid account name or type"})
		return
	}
	var id string
	err := s.DB.QueryRow(r.Context(), `INSERT INTO accounts(user_id,name,type,opening_balance_cents) VALUES($1,$2,$3,$4) RETURNING id::text`, user(r), in.Name, in.Type, in.OpeningBalanceCents).Scan(&id)
	if err != nil {
		log.Printf("create account: %v", err)
		reply(w, 500, map[string]string{"error": "database error"})
		return
	}

	const maxOpeningBalanceCents int64 = 100_000_000_00 // $1,000,000.00

	if in.OpeningBalanceCents < 0 {
		reply(w, 422, map[string]string{"error": "Saldo inicial não pode ser negativo"})

		return
	}

	if in.OpeningBalanceCents > maxOpeningBalanceCents {
		reply(w, 422, map[string]string{"error": "Saldo inicial acima do limite permitido"})
		return
	}

	reply(w, 201, Account{ID: id, Name: in.Name, Type: in.Type, OpeningBalanceCents: in.OpeningBalanceCents, BalanceCents: in.OpeningBalanceCents})
}
func (s *Server) transactions(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodGet {
		rows, err := s.DB.Query(
			r.Context(),
			`SELECT
				t.id::text,
				t.account_id::text,
				t.kind,
				t.amount_cents,
				t.description,
				t.occurred_on::text
			FROM transactions t
			WHERE t.user_id = $1
				AND t.deleted_at IS NULL
			ORDER BY t.occurred_on DESC, t.created_at DESC
			LIMIT 100`,
			user(r),
		)
		if err != nil {
			reply(w, 500, map[string]string{"error": "database error"})
			return
		}
		defer rows.Close()
		items := []Transaction{}
		for rows.Next() {
			var t Transaction
			if err = rows.Scan(&t.ID, &t.AccountID, &t.Kind, &t.AmountCents, &t.Description, &t.OccurredOn); err != nil {
				reply(w, 500, map[string]string{"error": "database error"})
				return
			}
			items = append(items, t)
		}
		if rows.Err() != nil {
			reply(w, 500, map[string]string{"error": "database error"})
			return
		}
		reply(w, 200, map[string]any{"transactions": items})
		return
	}
	var in Transaction
	if !parse(w, r, &in) {
		return
	}
	if _, err := finance.Signed(in.Kind, in.AmountCents); err != nil || strings.TrimSpace(in.Description) == "" || len(in.Description) > 255 {
		reply(w, 422, map[string]string{"error": "invalid transaction"})
		return
	}
	if _, err := time.Parse("2006-01-02", in.OccurredOn); err != nil {
		reply(w, 422, map[string]string{"error": "date must be YYYY-MM-DD"})
		return
	}
	err := s.DB.QueryRow(
		r.Context(),
		`INSERT INTO transactions (
			user_id,
			account_id,
			kind,
			amount_cents,
			description,
			occurred_on
		)
		SELECT $1, a.id, $3, $4, $5, $6::date
		FROM accounts a
		WHERE a.id = $2::uuid
			AND a.user_id = $1
			AND a.archived_at IS NULL
		RETURNING id::text`,
		user(r),
		in.AccountID,
		in.Kind,
		in.AmountCents,
		in.Description,
		in.OccurredOn,
	).Scan(&in.ID)
	if errors.Is(err, context.Canceled) {
		return
	}
	if err != nil {
		log.Printf("insert transaction: %v", err)
		reply(w, 422, map[string]string{"error": "account not found or invalid data"})
		return
	}
	reply(w, 201, in)
}
func main() {
	ctx := context.Background()
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		log.Fatal("DATABASE_URL required")
	}
	pool, err := pgxpool.New(ctx, dbURL)
	if err != nil {
		log.Fatal(err)
	}
	defer pool.Close()
	pingCtx, cancel := context.WithTimeout(ctx, 8*time.Second)
	defer cancel()
	if err = pool.Ping(pingCtx); err != nil {
		log.Fatal(err)
	}
	validator := auth.Validator{URL: os.Getenv("AUTH_VALIDATE_URL"), Client: &http.Client{Timeout: 15 * time.Second}}
	if err = validator.Check(); err != nil {
		log.Fatal(err)
	}
	s := &Server{DB: pool}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		reply(w, 200, map[string]string{"status": "ok"})
	})
	mux.Handle("GET /api/v1/accounts", validator.Middleware(http.HandlerFunc(s.accounts)))
	mux.Handle("POST /api/v1/accounts", validator.Middleware(http.HandlerFunc(s.accounts)))
	mux.Handle("GET /api/v1/transactions", validator.Middleware(http.HandlerFunc(s.transactions)))
	mux.Handle("POST /api/v1/transactions", validator.Middleware(http.HandlerFunc(s.transactions)))
	port := os.Getenv("PORT")
	if port == "" {
		port = "8081"
	}
	log.Printf("finance API listening on %s", port)
	srv := &http.Server{Addr: fmt.Sprintf(":%s", port), Handler: mux, ReadHeaderTimeout: 5 * time.Second}
	log.Fatal(srv.ListenAndServe())
}
