package auth

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
	"time"
)

type subjectKey struct{}

func Subject(ctx context.Context) (string, bool) {
	sub, ok := ctx.Value(subjectKey{}).(string)
	return sub, ok && sub != ""
}

// Validator delegates JWT signature, expiration and SecurityStamp checks to
// the existing ASP.NET Core Auth API. Go never trusts a client-supplied user ID.
// /internal/auth/validate itself is protected with [Authorize] in C#.
type Validator struct {
	URL    string
	Client *http.Client
}

type validationResponse struct {
	Active bool   `json:"active"`
	Sub    string `json:"sub"`
}

func (v Validator) Check() error {
	if v.URL == "" {
		return errors.New("AUTH_VALIDATE_URL required")
	}
	if !strings.HasPrefix(v.URL, "http://") && !strings.HasPrefix(v.URL, "https://") {
		return fmt.Errorf("invalid AUTH_VALIDATE_URL")
	}
	return nil
}

func (v Validator) Middleware(next http.Handler) http.Handler {
	client := v.Client
	if client == nil {
		client = &http.Client{Timeout: 8 * time.Second}
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		parts := strings.Fields(r.Header.Get("Authorization"))
		if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") || parts[1] == "" {
			http.Error(w, "unauthorized: bearer token missing", http.StatusUnauthorized)
			return
		}
		if err := v.Check(); err != nil {
			log.Printf("auth service configuration error: %v", err)
			http.Error(w, "authentication service unavailable", http.StatusServiceUnavailable)
			return
		}

		request, err := http.NewRequestWithContext(r.Context(), http.MethodGet, v.URL, nil)
		if err != nil {
			http.Error(w, "authentication service unavailable", http.StatusServiceUnavailable)
			return
		}
		request.Header.Set("Authorization", "Bearer "+parts[1])
		// No shared secret: C# [Authorize] + JWT validation + SecurityStamp
		// are the authorization boundary for this identity-only endpoint.
		response, err := client.Do(request)
		if err != nil {
			log.Printf("auth service request failed: %T", err) // never log JWT
			http.Error(w, "authentication service unavailable", http.StatusServiceUnavailable)
			return
		}
		defer response.Body.Close()

		switch response.StatusCode {
		case http.StatusUnauthorized, http.StatusForbidden:
			http.Error(w, "unauthorized: access token rejected", http.StatusUnauthorized)
			return
		case http.StatusOK:
			// continue below
		default:
			log.Printf("auth service unexpected HTTP status: %d", response.StatusCode)
			http.Error(w, "authentication service unavailable", http.StatusServiceUnavailable)
			return
		}

		var identity validationResponse
		if err := json.NewDecoder(io.LimitReader(response.Body, 4096)).Decode(&identity); err != nil {
			log.Printf("auth service invalid response: %T", err)
			http.Error(w, "authentication service unavailable", http.StatusServiceUnavailable)
			return
		}
		if !identity.Active || identity.Sub == "" {
			http.Error(w, "unauthorized: session inactive", http.StatusUnauthorized)
			return
		}
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), subjectKey{}, identity.Sub)))
	})
}
