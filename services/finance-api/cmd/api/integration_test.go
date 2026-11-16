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
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"prevention-finance/finance-api/internal/auth"
	"prevention-finance/finance-api/migrations"
)

func TestFinancialIntegration(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL not set")
	}
	cfg, err := pgxpool.ParseConfig(url)
	if err != nil {
		t.Fatal(err)
	}
	if cfg.ConnConfig.Database != "prevention_finance_test" {
		t.Fatal("integration tests require the disposable prevention_finance_test database")
	}
	ctx := context.Background()
	admin, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		t.Fatal(err)
	}
	defer admin.Close()
	schema := fmt.Sprintf("test_%d", time.Now().UnixNano())
	quoted := pgx.Identifier{schema}.Sanitize()
	if _, err = admin.Exec(ctx, "CREATE SCHEMA "+quoted); err != nil {
		t.Fatal(err)
	}
	defer admin.Exec(ctx, "DROP SCHEMA "+quoted+" CASCADE")
	cfg.ConnConfig.RuntimeParams["search_path"] = schema + ",public"
	db, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	// Simula o volume existente inicializado pela versão anterior do MVP.
	initial, err := os.ReadFile("../../migrations/001_init.sql")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = db.Exec(ctx, string(initial)); err != nil {
		t.Fatal(err)
	}
	// Registro legado permitido antes de existir o limite monetário do MVP.
	var legacyAccount, legacyMovement string
	if err = db.QueryRow(ctx, `INSERT INTO accounts(user_id,name,type) VALUES('alice','Legada','cash') RETURNING id::text`).Scan(&legacyAccount); err != nil {
		t.Fatal(err)
	}
	if err = db.QueryRow(ctx, `INSERT INTO transactions(user_id,account_id,kind,amount_cents,description,occurred_on) VALUES('alice',$1,'expense',$2,'Legado','2026-11-10') RETURNING id::text`, legacyAccount, maxCents+1).Scan(&legacyMovement); err != nil {
		t.Fatal(err)
	}
	if err = migrations.Apply(ctx, db); err != nil {
		t.Fatal(err)
	}
	if err = migrations.Apply(ctx, db); err != nil {
		t.Fatalf("migrations are not repeatable: %v", err)
	}
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		token := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
		if token != "alice" && token != "bob" {
			w.WriteHeader(401)
			return
		}
		reply(w, 200, map[string]any{"active": true, "sub": token})
	}))
	defer upstream.Close()
	api := httptest.NewServer((&Server{DB: db}).routes(auth.Validator{URL: upstream.URL, Client: upstream.Client()}))
	defer api.Close()
	call := func(owner, method, path, body, key string, want int) map[string]any {
		t.Helper()
		req, _ := http.NewRequest(method, api.URL+path, strings.NewReader(body))
		req.Header.Set("Authorization", "Bearer "+owner)
		if key != "" {
			req.Header.Set("Idempotency-Key", key)
		}
		res, err := api.Client().Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		data, _ := io.ReadAll(res.Body)
		if res.StatusCode != want {
			t.Fatalf("%s %s got %d want %d: %s", method, path, res.StatusCode, want, data)
		}
		out := map[string]any{}
		_ = json.Unmarshal(data, &out)
		return out
	}
	account := func(owner, name string, amount int) string {
		return call(owner, "POST", "/api/v1/accounts", fmt.Sprintf(`{"name":%q,"type":"checking","opening_balance_cents":%d}`, name, amount), "", 201)["id"].(string)
	}
	balance := func(id string) int64 {
		t.Helper()
		var n int64
		if err := db.QueryRow(ctx, `SELECT balance_cents FROM account_balances WHERE id=$1`, id).Scan(&n); err != nil {
			t.Fatal(err)
		}
		return n
	}
	if balance(legacyAccount) != -maxCents-1 {
		t.Fatal("migration changed a legacy amount")
	}
	call("bob", "DELETE", "/api/v1/transactions/"+legacyMovement, "", "", 404)
	call("alice", "DELETE", "/api/v1/transactions/"+legacyMovement, "", "", 200)
	call("alice", "DELETE", "/api/v1/transactions/"+legacyMovement, "", "", 200)
	var legacyAmount int64
	if err = db.QueryRow(ctx, `SELECT amount_cents FROM transactions WHERE id=$1 AND deleted_at IS NOT NULL`, legacyMovement).Scan(&legacyAmount); err != nil || legacyAmount != maxCents+1 || balance(legacyAccount) != 0 {
		t.Fatal("legacy deletion must preserve its amount and recalculate balance", err)
	}
	if _, err = db.Exec(ctx, `INSERT INTO transactions(user_id,account_id,kind,amount_cents,description,occurred_on) VALUES('alice',$1,'expense',$2,'Inválido','2026-11-10')`, legacyAccount, maxCents+1); err == nil {
		t.Fatal("new active oversized transaction escaped the database limit")
	}
	a, b, foreign := account("alice", "Corrente", 10000), account("alice", "Poupança", 2000), account("bob", "Privada", 1000)
	call("alice", "PATCH", "/api/v1/accounts/"+a, `{"name":"Principal","type":"savings"}`, "", 200)
	call("bob", "PATCH", "/api/v1/accounts/"+a, `{"name":"Invasão"}`, "", 404)
	call("bob", "PATCH", "/api/v1/accounts/"+a+"/archive", `{}`, "", 404)
	defaults := call("alice", "GET", "/api/v1/categories", "", "", 200)["categories"].([]any)
	if len(defaults) != 7 {
		t.Fatalf("defaults: %d", len(defaults))
	}
	if len(call("alice", "GET", "/api/v1/categories", "", "", 200)["categories"].([]any)) != 7 {
		t.Fatal("defaults duplicated")
	}
	cat := call("alice", "POST", "/api/v1/categories", `{"name":"Lazer","kind":"expense"}`, "", 201)["id"].(string)
	bobCat := call("bob", "POST", "/api/v1/categories", `{"name":"Privada","kind":"expense"}`, "", 201)["id"].(string)
	body := fmt.Sprintf(`{"account_id":%q,"category_id":%q,"kind":"expense","amount_cents":2000,"description":"Mercado","occurred_on":"2026-11-10"}`, a, cat)
	first := call("alice", "POST", "/api/v1/transactions", body, "expense-1", 201)
	id := first["id"].(string)
	repeated := call("alice", "POST", "/api/v1/transactions", body, "expense-1", 201)
	if id != repeated["id"] || balance(a) != 8000 {
		t.Fatal("duplicate transaction was created")
	}
	call("alice", "POST", "/api/v1/transactions", strings.Replace(body, `"amount_cents":2000`, `"amount_cents":3000`, 1), "expense-1", 409)
	call("alice", "POST", "/api/v1/transactions", body, "", 400)
	call("alice", "POST", "/api/v1/transactions", strings.Replace(body, a, foreign, 1), "foreign-account", 404)
	call("alice", "POST", "/api/v1/transactions", strings.Replace(body, cat, bobCat, 1), "foreign-category", 404)
	call("bob", "PATCH", "/api/v1/transactions/"+id, `{"amount_cents":1}`, "", 404)
	call("bob", "DELETE", "/api/v1/transactions/"+id, "", "", 404)
	call("bob", "PATCH", "/api/v1/categories/"+cat, `{"name":"Invasão"}`, "", 404)
	call("bob", "DELETE", "/api/v1/categories/"+cat, "", "", 404)
	call("alice", "PATCH", "/api/v1/transactions/"+id, `{"amount_cents":2500}`, "", 200)
	call("alice", "PATCH", "/api/v1/categories/"+cat, `{"name":"Compras"}`, "", 200)
	if balance(a) != 7500 {
		t.Fatal("editing did not recalculate balance")
	}
	filters := "/api/v1/transactions?kind=expense&account_id=" + a + "&category_id=" + cat + "&from=2026-11-01&to=2026-11-30&search=Merc&page_size=1&page=1&sort=asc"
	page := call("alice", "GET", filters, "", "", 200)
	if page["total"] != float64(1) || page["transactions"].([]any)[0].(map[string]any)["category_name"] != "Compras" {
		t.Fatalf("history filters: %v", page)
	}
	empty := call("alice", "GET", strings.Replace(filters, "page=1", "page=2", 1), "", "", 200)
	if len(empty["transactions"].([]any)) != 0 || empty["total"] != float64(1) {
		t.Fatal("pagination total lost")
	}
	call("alice", "GET", "/api/v1/transactions?from=2026-12-01&to=2026-01-01", "", "", 400)
	summary := call("alice", "GET", "/api/v1/dashboard/summary?from=2026-11-01&to=2026-11-30", "", "", 200)
	if summary["balance_cents"] != float64(9500) || summary["expense_cents"] != float64(2500) || summary["income_cents"] != float64(0) {
		t.Fatalf("summary: %v", summary)
	}
	if summary["recent"].([]any)[0].(map[string]any)["category_name"] != "Compras" {
		t.Fatal("recent movements lost category information")
	}
	transfer := fmt.Sprintf(`{"source_account_id":%q,"destination_account_id":%q,"amount_cents":1000,"description":"Reserva","occurred_on":"2026-11-10"}`, a, b)
	tr := call("alice", "POST", "/api/v1/transfers", transfer, "transfer-1", 201)
	if call("alice", "POST", "/api/v1/transfers", transfer, "transfer-1", 201)["id"] != tr["id"] {
		t.Fatal("transfer duplicated")
	}
	if balance(a) != 6500 || balance(b) != 3000 || balance(a)+balance(b) != 9500 {
		t.Fatal("transfer did not conserve total")
	}
	call("alice", "POST", "/api/v1/transfers", strings.Replace(transfer, b, foreign, 1), "foreign-transfer", 404)
	call("alice", "POST", "/api/v1/transfers", strings.Replace(transfer, b, a, 1), "same-account", 422)
	call("alice", "POST", "/api/v1/transfers", strings.Replace(transfer, `"amount_cents":1000`, `"amount_cents":1000000`, 1), "overdraw", 409)
	if balance(a) != 6500 || balance(b) != 3000 {
		t.Fatal("failed transfer changed balances")
	}
	// A mesma chave em duas requisições simultâneas produz uma única movimentação.
	var wg sync.WaitGroup
	ids := make(chan string, 2)
	errs := make(chan string, 2)
	for i := 0; i < 2; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			req, _ := http.NewRequest("POST", api.URL+"/api/v1/transfers", strings.NewReader(transfer))
			req.Header.Set("Authorization", "Bearer alice")
			req.Header.Set("Idempotency-Key", "concurrent-transfer")
			res, err := api.Client().Do(req)
			if err != nil {
				errs <- err.Error()
				return
			}
			defer res.Body.Close()
			var out map[string]any
			json.NewDecoder(res.Body).Decode(&out)
			if res.StatusCode != 201 {
				errs <- fmt.Sprint(out)
				return
			}
			ids <- out["id"].(string)
		}()
	}
	wg.Wait()
	close(errs)
	for err := range errs {
		t.Error(err)
	}
	close(ids)
	var previous string
	for v := range ids {
		if previous != "" && previous != v {
			t.Error("concurrent duplicate")
		}
		previous = v
	}
	if balance(a) != 5500 || balance(b) != 4000 {
		t.Fatal("concurrent replay changed balances twice")
	}
	// Chaves diferentes disputando o mesmo saldo: somente uma pode consumir R$ 40.
	statuses := make(chan int, 2)
	for i := 0; i < 2; i++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			payload := strings.Replace(transfer, `"amount_cents":1000`, `"amount_cents":4000`, 1)
			req, _ := http.NewRequest("POST", api.URL+"/api/v1/transfers", strings.NewReader(payload))
			req.Header.Set("Authorization", "Bearer alice")
			req.Header.Set("Idempotency-Key", fmt.Sprintf("competing-transfer-%d", i))
			res, err := api.Client().Do(req)
			if err != nil {
				statuses <- 0
				return
			}
			defer res.Body.Close()
			io.Copy(io.Discard, res.Body)
			statuses <- res.StatusCode
		}(i)
	}
	wg.Wait()
	close(statuses)
	successes, conflicts := 0, 0
	for status := range statuses {
		if status == 201 {
			successes++
		}
		if status == 409 {
			conflicts++
		}
	}
	if successes != 1 || conflicts != 1 || balance(a) != 1500 || balance(b) != 8000 {
		t.Fatal("concurrent transfers overspent the available balance")
	}
	summary = call("alice", "GET", "/api/v1/dashboard/summary?from=2026-11-01&to=2026-11-30", "", "", 200)
	if summary["expense_cents"] != float64(2500) || summary["income_cents"] != float64(0) {
		t.Fatal("transfer counted as income/expense")
	}
	call("alice", "DELETE", "/api/v1/categories/"+cat, "", "", 200)
	if call("alice", "GET", filters, "", "", 200)["total"] != float64(1) {
		t.Fatal("archiving category destroyed history")
	}
	call("alice", "PATCH", "/api/v1/transactions/"+id, `{"description":"Historical category revised"}`, "", 200)
	if balance(a) != 1500 {
		t.Fatal("editing a historical category reference changed its balance")
	}
	call("alice", "POST", "/api/v1/transactions", body, "archived-category", 404)
	activeCat := call("alice", "POST", "/api/v1/categories", `{"name":"Active category","kind":"expense"}`, "", 201)["id"].(string)
	probeBody := fmt.Sprintf(`{"account_id":%q,"category_id":%q,"kind":"expense","amount_cents":1,"description":"Archive assignment guard","occurred_on":"2026-11-10"}`, a, activeCat)
	probeID := call("alice", "POST", "/api/v1/transactions", probeBody, "category-assignment", 201)["id"].(string)
	call("alice", "PATCH", "/api/v1/transactions/"+probeID, fmt.Sprintf(`{"category_id":%q}`, cat), "", 404)
	call("alice", "DELETE", "/api/v1/transactions/"+probeID, "", "", 200)
	call("alice", "DELETE", "/api/v1/transactions/"+id, "", "", 200)
	call("alice", "DELETE", "/api/v1/transactions/"+id, "", "", 200)
	if balance(a) != 4000 || balance(a)+balance(b) != 12000 {
		t.Fatal("soft delete balance incorrect")
	}
	archivedBody := fmt.Sprintf(`{"account_id":%q,"kind":"expense","amount_cents":100,"description":"Historical account","occurred_on":"2026-11-10"}`, b)
	archivedID := call("alice", "POST", "/api/v1/transactions", archivedBody, "archived-existing", 201)["id"].(string)
	call("alice", "PATCH", "/api/v1/accounts/"+b+"/archive", `{}`, "", 200)
	call("alice", "PATCH", "/api/v1/transactions/"+archivedID, `{"description":"Historical account revised"}`, "", 200)
	if balance(b) != 7900 {
		t.Fatal("editing a historical account reference changed its balance")
	}
	call("bob", "PATCH", "/api/v1/transactions/"+archivedID, `{"description":"Foreign"}`, "", 404)
	call("alice", "PATCH", "/api/v1/transactions/"+archivedID, fmt.Sprintf(`{"account_id":%q}`, a), "", 200)
	call("alice", "PATCH", "/api/v1/transactions/"+archivedID, fmt.Sprintf(`{"account_id":%q}`, b), "", 404)
	call("alice", "DELETE", "/api/v1/transactions/"+archivedID, "", "", 200)
	call("alice", "POST", "/api/v1/transfers", transfer, "archived-transfer", 404)
	if call("alice", "GET", "/api/v1/transactions?kind=transfer", "", "", 200)["total"] != float64(3) {
		t.Fatal("archive destroyed transfers")
	}
	private := call("bob", "GET", "/api/v1/transactions", "", "", 200)
	if private["total"] != float64(0) {
		t.Fatal("cross-user history leak")
	}
}
