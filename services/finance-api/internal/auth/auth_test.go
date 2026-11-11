package auth

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestMiddleware(t *testing.T) {
	tests := []struct {
		name           string
		sentToken      string
		upstreamStatus int
		response       any
		want           int
		wantSubject    string
	}{
		{
			name:           "valid JWT accepted",
			sentToken:      "valid",
			upstreamStatus: 200,
			response:       map[string]any{"active": true, "sub": "42"},
			want:           200,
			wantSubject:    "42",
		},
		{
			name:           "invalid JWT rejected",
			sentToken:      "invalid",
			upstreamStatus: 401,
			response:       map[string]string{"error": "invalid"},
			want:           401,
		},
		{
			name:           "missing JWT rejected",
			sentToken:      "",
			upstreamStatus: 0,
			want:           401,
		},
		{
			name:           "auth service down is not invalid login",
			sentToken:      "valid",
			upstreamStatus: 503,
			response:       map[string]string{"error": "down"},
			want:           503,
		},
		{
			name:           "empty identity rejected",
			sentToken:      "valid",
			upstreamStatus: 200,
			response:       map[string]any{"active": true, "sub": ""},
			want:           401,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				if r.Header.Get("Authorization") != "Bearer "+tc.sentToken {
					t.Errorf("authorization header not forwarded")
				}
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(tc.upstreamStatus)
				_ = json.NewEncoder(w).Encode(tc.response)
			}))
			defer upstream.Close()

			validator := Validator{URL: upstream.URL, Client: upstream.Client()}
			protected := validator.Middleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				sub, ok := Subject(r.Context())
				if !ok || sub != tc.wantSubject {
					t.Errorf("wrong subject: %q", sub)
				}
				w.WriteHeader(http.StatusOK)
			}))
			request := httptest.NewRequest(http.MethodGet, "/api/v1/accounts", nil)
			if tc.sentToken != "" {
				request.Header.Set("Authorization", "Bearer "+tc.sentToken)
			}
			recorder := httptest.NewRecorder()
			protected.ServeHTTP(recorder, request)
			if recorder.Code != tc.want {
				t.Fatalf("HTTP got %d, want %d; body=%s", recorder.Code, tc.want, recorder.Body.String())
			}
		})
	}
}
