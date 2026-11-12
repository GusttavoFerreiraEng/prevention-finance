package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// DB nil é intencional: dados inválidos devem ser rejeitados antes de qualquer INSERT.
func TestInvalidOpeningBalanceDoesNotAccessDatabase(t *testing.T) {
	for _, body := range []string{
		`{"name":"Conta teste","type":"checking","opening_balance_cents":-1}`,
		`{"name":"Conta teste","type":"checking","opening_balance_cents":10000000001}`,
	} {
		t.Run(body, func(t *testing.T) {
			r := httptest.NewRequest(http.MethodPost, "/api/v1/accounts", strings.NewReader(body))
			w := httptest.NewRecorder()
			(&Server{}).accounts(w, r)
			if w.Code != http.StatusUnprocessableEntity {
				t.Fatalf("expected 422 before DB access, got %d: %s", w.Code, w.Body.String())
			}
		})
	}
}
