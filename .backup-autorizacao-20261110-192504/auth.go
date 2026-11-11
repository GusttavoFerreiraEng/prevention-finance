package auth

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

type subjectKey struct{}

// o que e isso? e uma chave para o contexto, para armazenar o subject do usuario autenticado.
func Subject(ctx context.Context) (string, bool) {
	s, ok := ctx.Value(subjectKey{}).(string)
	return s, ok && s != ""
}

// oq e isso? e uma struct que representa o validador de tokens, com a url do serviço de validação, a chave do serviço e o cliente http.
type Validator struct {
	URL, ServiceKey string
	Client          *http.Client
}
type validationResponse struct {
	Active bool   `json:"active"`
	Sub    string `json:"sub"`
}

func (v Validator) Middleware(next http.Handler) http.Handler {
	client := v.Client
	if client == nil {
		client = &http.Client{Timeout: 3 * time.Second}
	}  // se o cliente http nao for fornecido, cria um novo cliente com timeout de 3 segundos.
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := strings.Fields(r.Header.Get("Authorization"))
		if len(h) != 2 || !strings.EqualFold(h[0], "Bearer") || h[1] == "" {
			http.Error(w, "unauthorized", 401)
			return
		}
		if v.URL == "" || v.ServiceKey == "" {
			http.Error(w, "authentication unavailable", 503)
			return
		}
		req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, v.URL, nil)
		if err != nil {
			http.Error(w, "authentication unavailable", 503)
			return
		}
		req.Header.Set("Authorization", "Bearer "+h[1])
		req.Header.Set("X-Internal-Service-Key", v.ServiceKey)
		res, err := client.Do(req)
		if err != nil {
			http.Error(w, "authentication unavailable", 503)
			return
		}
		defer res.Body.Close()
		if res.StatusCode == 401 || res.StatusCode == 403 {
			http.Error(w, "unauthorized", 401)
			return
		}
		if res.StatusCode != 200 {
			http.Error(w, "authentication unavailable", 503)
			return
		}
		var identity validationResponse
		if err := json.NewDecoder(io.LimitReader(res.Body, 4096)).Decode(&identity); err != nil || !identity.Active || identity.Sub == "" {
			http.Error(w, "unauthorized", 401)
			return
		}
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), subjectKey{}, identity.Sub)))
	})
}  // Middleware é um middleware HTTP que valida tokens de autenticação usando um serviço externo. Ele verifica o cabeçalho Authorization, faz uma solicitação ao serviço de validação e, se o token for válido, adiciona o subject do usuário ao contexto da solicitação.
func (v Validator) Check() error {
	if v.URL == "" || v.ServiceKey == "" {
		return errors.New("AUTH_VALIDATE_URL and AUTH_SERVICE_KEY required")
	}
	if !strings.HasPrefix(v.URL, "http://") && !strings.HasPrefix(v.URL, "https://") {
		return fmt.Errorf("invalid AUTH_VALIDATE_URL")
	}
	return nil
}
