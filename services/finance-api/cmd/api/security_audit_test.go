package main

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"prevention-finance/finance-api/internal/auth"
	"prevention-finance/finance-api/migrations"
)

func TestSecurityAuditProtectedFieldsRejectedBeforeDatabase(t *testing.T) {
	server := &Server{} // Parsing must reject these fields without a database.
	id := "10000000-0000-0000-0000-000000000001"
	for _, tc := range []struct {
		name    string
		method  string
		body    string
		handler http.HandlerFunc
	}{
		{"account owner", "POST", `{"name":"Fixture","type":"cash","user_id":"other"}`, server.accounts},
		{"account balance", "PATCH", `{"balance_cents":999999}`, server.updateAccount},
		{"category owner", "POST", `{"name":"Fixture","kind":"expense","user_id":"other"}`, server.categories},
		{"category kind edit", "PATCH", `{"name":"Fixture","kind":"income"}`, server.updateCategory},
		{"transaction owner", "POST", `{"user_id":"other"}`, server.transactions},
		{"transaction deletion state", "PATCH", `{"deleted_at":null}`, server.updateTransaction},
		{"transfer owner", "POST", `{"user_id":"other"}`, server.createTransfer},
	} {
		t.Run(tc.name, func(t *testing.T) {
			r := httptest.NewRequest(tc.method, "/api/v1/fixture/"+id, strings.NewReader(tc.body))
			r.SetPathValue("id", id)
			w := httptest.NewRecorder()
			tc.handler(w, r)
			if w.Code != http.StatusBadRequest {
				t.Fatalf("protected field returned %d, want 400", w.Code)
			}
		})
	}
}

// A real PostgreSQL database is required to reproduce invalid UTF-8 text paths.
// The strict database-name guard and a unique schema protect persistent data.
func TestSecurityAuditNULTextRejected(t *testing.T) {
	db, closeDB := securityAuditDatabase(t)
	defer closeDB()
	ctx := context.Background()
	var account, destination, category, movement string
	if err := db.QueryRow(ctx, `INSERT INTO accounts(user_id,name,type,opening_balance_cents) VALUES('security-fixture','Source','cash',1000) RETURNING id::text`).Scan(&account); err != nil {
		t.Fatal(err)
	}
	if err := db.QueryRow(ctx, `INSERT INTO accounts(user_id,name,type) VALUES('security-fixture','Destination','cash') RETURNING id::text`).Scan(&destination); err != nil {
		t.Fatal(err)
	}
	if err := db.QueryRow(ctx, `INSERT INTO categories(user_id,name,kind) VALUES('security-fixture','Category','expense') RETURNING id::text`).Scan(&category); err != nil {
		t.Fatal(err)
	}
	if err := db.QueryRow(ctx, `INSERT INTO transactions(user_id,account_id,kind,amount_cents,description,occurred_on) VALUES('security-fixture',$1,'expense',1,'Original','2026-11-15') RETURNING id::text`, account).Scan(&movement); err != nil {
		t.Fatal(err)
	}
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		reply(w, 200, map[string]any{"active": true, "sub": "security-fixture"})
	}))
	defer upstream.Close()
	api := httptest.NewServer((&Server{DB: db}).routes(auth.Validator{URL: upstream.URL, Client: upstream.Client()}))
	defer api.Close()
	text := "Before\x00After"
	for _, tc := range []struct {
		name   string
		method string
		path   string
		body   map[string]any
	}{
		{"create account", "POST", "/accounts", map[string]any{"name": text, "type": "cash"}},
		{"edit account", "PATCH", "/accounts/" + account, map[string]any{"name": text}},
		{"create category", "POST", "/categories", map[string]any{"name": text, "kind": "expense"}},
		{"edit category", "PATCH", "/categories/" + category, map[string]any{"name": text}},
		{"create transaction", "POST", "/transactions", map[string]any{"account_id": account, "kind": "expense", "amount_cents": 1, "description": text, "occurred_on": "2026-11-15"}},
		{"edit transaction", "PATCH", "/transactions/" + movement, map[string]any{"description": text}},
		{"create transfer", "POST", "/transfers", map[string]any{"source_account_id": account, "destination_account_id": destination, "amount_cents": 1, "description": text, "occurred_on": "2026-11-15"}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			body, err := json.Marshal(tc.body)
			if err != nil {
				t.Fatal(err)
			}
			r, err := http.NewRequest(tc.method, api.URL+"/api/v1"+tc.path, strings.NewReader(string(body)))
			if err != nil {
				t.Fatal(err)
			}
			r.Header.Set("Authorization", "Bearer disposable-test-marker")
			r.Header.Set("Idempotency-Key", "nul-validation-"+tc.name)
			res, err := api.Client().Do(r)
			if err != nil {
				t.Fatal(err)
			}
			defer res.Body.Close()
			_, _ = io.Copy(io.Discard, res.Body)
			if res.StatusCode != http.StatusUnprocessableEntity {
				t.Errorf("NUL text returned %d, want controlled validation 422", res.StatusCode)
			}
		})
	}
	for _, query := range []struct{ name, value string }{
		{"NUL", "Before%00After"},
		{"invalid UTF-8", "%FF"},
	} {
		t.Run("history search/"+query.name, func(t *testing.T) {
			r, err := http.NewRequest(http.MethodGet, api.URL+"/api/v1/transactions?search="+query.value, nil)
			if err != nil {
				t.Fatal(err)
			}
			r.Header.Set("Authorization", "Bearer disposable-test-marker")
			res, err := api.Client().Do(r)
			if err != nil {
				t.Fatal(err)
			}
			defer res.Body.Close()
			_, _ = io.Copy(io.Discard, res.Body)
			if res.StatusCode != http.StatusBadRequest {
				t.Errorf("invalid text search returned %d, want controlled validation 400", res.StatusCode)
			}
		})
	}
	var name, description string
	var keyCount, transferCount int
	if err := db.QueryRow(ctx, `SELECT name FROM accounts WHERE id=$1`, account).Scan(&name); err != nil {
		t.Fatal(err)
	}
	if err := db.QueryRow(ctx, `SELECT description FROM transactions WHERE id=$1`, movement).Scan(&description); err != nil {
		t.Fatal(err)
	}
	if err := db.QueryRow(ctx, `SELECT COUNT(*) FROM request_keys`).Scan(&keyCount); err != nil {
		t.Fatal(err)
	}
	if err := db.QueryRow(ctx, `SELECT COUNT(*) FROM transfers`).Scan(&transferCount); err != nil {
		t.Fatal(err)
	}
	if name != "Source" || description != "Original" || keyCount != 0 || transferCount != 0 {
		t.Fatal("invalid text mutated a fixture or consumed an idempotency key")
	}
}

func securityAuditDatabase(t *testing.T) (*pgxpool.Pool, func()) {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL not set")
	}
	cfg, err := pgxpool.ParseConfig(url)
	if err != nil {
		t.Fatal(err)
	}
	if cfg.ConnConfig.Database != "prevention_finance_test" {
		t.Fatal("security tests require the disposable prevention_finance_test database")
	}
	ctx := context.Background()
	admin, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		t.Fatal(err)
	}
	schema := fmt.Sprintf("security_%d", time.Now().UnixNano())
	quoted := pgx.Identifier{schema}.Sanitize()
	if _, err = admin.Exec(ctx, "CREATE SCHEMA "+quoted); err != nil {
		admin.Close()
		t.Fatal(err)
	}
	cleanup := func() { _, _ = admin.Exec(ctx, "DROP SCHEMA "+quoted+" CASCADE"); admin.Close() }
	cfg.ConnConfig.RuntimeParams["search_path"] = schema + ",public"
	db, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		cleanup()
		t.Fatal(err)
	}
	if err = migrations.Apply(ctx, db); err != nil {
		db.Close()
		cleanup()
		t.Fatal(err)
	}
	return db, func() { db.Close(); cleanup() }
}
