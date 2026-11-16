package main

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"prevention-finance/finance-api/internal/auth"
	"prevention-finance/finance-api/migrations"
)

type Server struct{ DB *pgxpool.Pool }

const maxCents int64 = 10_000_000_000 // R$ 100 milhões por lançamento.
var uuidPattern = regexp.MustCompile(`(?i)^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)

func validID(id string) bool { return uuidPattern.MatchString(id) }

// PostgreSQL text rejects NUL and invalid UTF-8; reject them as input errors.
func validDatabaseText(value string) bool {
	return utf8.ValidString(value) && !strings.ContainsRune(value, 0)
}
func validName(name string) bool {
	return validDatabaseText(name) && strings.TrimSpace(name) != "" && utf8.RuneCountInString(name) <= 100
}
func validKind(kind string) bool { return kind == "income" || kind == "expense" }
func validType(kind string) bool {
	return kind == "checking" || kind == "savings" || kind == "cash" || kind == "other"
}
func validDate(value string) bool {
	date, err := time.Parse("2006-01-02", value)
	return err == nil && date.Year() >= 1900 && date.Year() <= 9999
}
func reply(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}
func fail(w http.ResponseWriter, status int, message string) {
	reply(w, status, map[string]string{"error": message})
}
func parse(w http.ResponseWriter, r *http.Request, value any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	d := json.NewDecoder(r.Body)
	d.DisallowUnknownFields()
	if err := d.Decode(value); err != nil {
		fail(w, 400, "Dados JSON inválidos.")
		return false
	}
	if err := d.Decode(new(any)); err != io.EOF {
		fail(w, 400, "Envie apenas um objeto JSON.")
		return false
	}
	return true
}
func user(r *http.Request) string { sub, _ := auth.Subject(r.Context()); return sub }
func databaseError(w http.ResponseWriter, err error) {
	if errors.Is(err, pgx.ErrNoRows) {
		fail(w, 404, "Registro não encontrado.")
		return
	}
	var pgerr *pgconn.PgError
	if errors.As(err, &pgerr) && (pgerr.Code == "23503" || pgerr.Code == "23514" || pgerr.Code == "22P02") {
		fail(w, 422, "Dados inválidos ou recurso indisponível.")
		return
	}
	log.Printf("database operation failed: %v", err)
	fail(w, 500, "Não foi possível concluir a operação.")
}
func resourceID(w http.ResponseWriter, r *http.Request) (string, bool) {
	id := r.PathValue("id")
	if !validID(id) {
		fail(w, 400, "Identificador inválido.")
		return "", false
	}
	return id, true
}

type mutation func(pgx.Tx) (any, error)
type apiError struct {
	status  int
	message string
}

func (e apiError) Error() string { return e.message }
func mutationError(w http.ResponseWriter, err error) {
	var e apiError
	if errors.As(err, &e) {
		fail(w, e.status, e.message)
	} else {
		databaseError(w, err)
	}
}

// Idempotência obrigatória para lançamentos/transferências; repetição concorrente aguarda o COMMIT.
func (s *Server) create(w http.ResponseWriter, r *http.Request, scope string, input any, fn mutation) {
	key := r.Header.Get("Idempotency-Key")
	if len(key) < 8 || len(key) > 128 {
		fail(w, 400, "Envie Idempotency-Key com 8 a 128 caracteres.")
		return
	}
	data, _ := json.Marshal(input)
	hash := fmt.Sprintf("%x", sha256.Sum256(data))
	ctx := r.Context()
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		databaseError(w, err)
		return
	}
	defer tx.Rollback(ctx)
	tag, err := tx.Exec(ctx, `INSERT INTO request_keys(user_id,scope,key,payload_hash) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING`, user(r), scope, key, hash)
	if err != nil {
		databaseError(w, err)
		return
	}
	if tag.RowsAffected() == 0 {
		var savedHash string
		var saved json.RawMessage
		err = tx.QueryRow(ctx, `SELECT payload_hash,response FROM request_keys WHERE user_id=$1 AND scope=$2 AND key=$3`, user(r), scope, key).Scan(&savedHash, &saved)
		if err != nil {
			databaseError(w, err)
			return
		}
		if savedHash != hash {
			fail(w, 409, "Esta chave já foi usada com outros dados.")
			return
		}
		reply(w, 201, saved)
		return
	}
	output, err := fn(tx)
	if err != nil {
		mutationError(w, err)
		return
	}
	payload, err := json.Marshal(output)
	if err != nil {
		databaseError(w, err)
		return
	}
	if _, err = tx.Exec(ctx, `UPDATE request_keys SET response=$4 WHERE user_id=$1 AND scope=$2 AND key=$3`, user(r), scope, key, payload); err != nil {
		databaseError(w, err)
		return
	}
	if err = tx.Commit(ctx); err != nil {
		databaseError(w, err)
		return
	}
	reply(w, 201, output)
}

func (s *Server) routes(validator auth.Validator) http.Handler {
	mux := http.NewServeMux()
	registerSwagger(mux)
	mux.HandleFunc("GET /metrics", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/plain; version=0.0.4")
		fmt.Fprintf(w, "prevention_http_requests_total %d\nprevention_http_errors_total %d\n", requestCount.Load(), errorCount.Load())
	})
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if err := s.DB.Ping(ctx); err != nil {
			fail(w, 503, "Banco indisponível.")
			return
		}
		reply(w, 200, map[string]string{"status": "ok"})
	})
	protected := func(pattern string, handler http.HandlerFunc) { mux.Handle(pattern, validator.Middleware(handler)) }
	protected("GET /api/v1/accounts", s.accounts)
	protected("POST /api/v1/accounts", s.accounts)
	protected("PATCH /api/v1/accounts/{id}", s.updateAccount)
	protected("PATCH /api/v1/accounts/{id}/archive", s.archiveAccount)
	protected("GET /api/v1/categories", s.categories)
	protected("POST /api/v1/categories", s.categories)
	protected("PATCH /api/v1/categories/{id}", s.updateCategory)
	protected("DELETE /api/v1/categories/{id}", s.archiveCategory)
	protected("GET /api/v1/transactions", s.transactions)
	protected("POST /api/v1/transactions", s.transactions)
	protected("PATCH /api/v1/transactions/{id}", s.updateTransaction)
	protected("DELETE /api/v1/transactions/{id}", s.deleteTransaction)
	protected("POST /api/v1/transfers", s.createTransfer)
	protected("GET /api/v1/dashboard/summary", s.summary)
	return observe(mux)
}
func main() {
	ctx := context.Background()
	url := os.Getenv("DATABASE_URL")
	if url == "" {
		log.Fatal("DATABASE_URL required")
	}
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		log.Fatal(err)
	}
	defer pool.Close()
	startup, cancel := context.WithTimeout(ctx, 60*time.Second)
	defer cancel()
	if err = pool.Ping(startup); err != nil {
		log.Fatal(err)
	}
	if os.Getenv("AUTO_MIGRATE") != "false" || os.Getenv("MIGRATE_ONLY") == "true" {
		if err = migrations.Apply(startup, pool); err != nil {
			log.Fatal(err)
		}
	}
	if os.Getenv("MIGRATE_ONLY") == "true" {
		return
	}
	validator := auth.Validator{URL: os.Getenv("AUTH_VALIDATE_URL"), Client: &http.Client{Timeout: 8 * time.Second}}
	if err = validator.Check(); err != nil {
		log.Fatal(err)
	}
	port := os.Getenv("PORT")
	if port == "" {
		port = "8081"
	}
	server := &http.Server{Addr: ":" + port, Handler: (&Server{DB: pool}).routes(validator), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 15 * time.Second, WriteTimeout: 20 * time.Second, IdleTimeout: 60 * time.Second}
	log.Printf("finance API listening on %s", port)
	log.Fatal(server.ListenAndServe())
}
