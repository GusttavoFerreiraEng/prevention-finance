package auth

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

// The validator endpoint is simulated only to exercise its failure contract.
// Financial acceptance tests separately exercise the real C# service.
func TestSecurityAuditValidatorFailsClosed(t *testing.T) {
	for _, tc := range []struct {
		name   string
		body   string
		status int
		want   int
	}{
		{"malformed JSON", `{`, 200, 503},
		{"unexpected JSON type", `[]`, 200, 503},
		{"empty response", ``, 200, 503},
		{"oversized response", `{"active":true,"sub":"` + strings.Repeat("x", 4096) + `"}`, 200, 503},
		{"inactive identity", `{"active":false,"sub":"fixture"}`, 200, 401},
		{"missing subject", `{"active":true}`, 200, 401},
		{"null identity", `null`, 200, 401},
		{"upstream forbidden", `{}`, 403, 401},
		{"upstream rate limit", `{}`, 429, 503},
		{"upstream failure", `{}`, 500, 503},
		{"unexpected redirect", ``, 302, 503},
	} {
		t.Run(tc.name, func(t *testing.T) {
			upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				if tc.status == http.StatusFound {
					// A response without Location cannot be followed by net/http.
					// This checks the middleware status whitelist, not redirect policy.
					w.Header().Set("Location", "")
				}
				w.WriteHeader(tc.status)
				_, _ = w.Write([]byte(tc.body))
			}))
			defer upstream.Close()
			assertSecurityAuditDenied(t, Validator{URL: upstream.URL, Client: upstream.Client()}, tc.want)
		})
	}
}

func TestSecurityAuditValidatorTimeoutAndConnectionFailure(t *testing.T) {
	t.Run("timeout", func(t *testing.T) {
		upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			<-r.Context().Done()
		}))
		defer upstream.Close()
		assertSecurityAuditDenied(t, Validator{URL: upstream.URL, Client: &http.Client{Timeout: 30 * time.Millisecond}}, 503)
	})
	t.Run("closed local connection", func(t *testing.T) {
		upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {}))
		upstream.Close()
		assertSecurityAuditDenied(t, Validator{URL: upstream.URL, Client: &http.Client{Timeout: time.Second}}, 503)
	})
}

func assertSecurityAuditDenied(t *testing.T, validator Validator, want int) {
	t.Helper()
	called := false
	handler := validator.Middleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		called = true
		w.WriteHeader(http.StatusOK)
	}))
	r := httptest.NewRequest(http.MethodGet, "/api/v1/accounts", nil)
	// This is a synthetic test marker, not a JWT or user credential.
	r.Header.Set("Authorization", "Bearer disposable-test-marker")
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, r)
	if called || w.Code != want {
		t.Fatalf("upstream failure authorized=%t; status=%d, want=%d", called, w.Code, want)
	}
}
