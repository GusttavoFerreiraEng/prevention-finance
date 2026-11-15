
package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"strings"
)

func registerSwagger(mux *http.ServeMux) {
	if os.Getenv("SWAGGER_ENABLED") != "true" {
		return
	}

	type endpoint struct {
		method, path, summary string
	}

	endpoints := []endpoint{
		{"GET", "/accounts", "Listar contas"},
		{"POST", "/accounts", "Criar conta"},
		{"PATCH", "/accounts/{id}", "Editar conta"},
		{"PATCH", "/accounts/{id}/archive", "Arquivar conta"},
		{"GET", "/categories", "Listar categorias"},
		{"POST", "/categories", "Criar categoria"},
		{"PATCH", "/categories/{id}", "Editar categoria"},
		{"DELETE", "/categories/{id}", "Arquivar categoria"},
		{"GET", "/transactions", "Listar transações"},
		{"POST", "/transactions", "Criar transação"},
		{"PATCH", "/transactions/{id}", "Editar transação"},
		{"DELETE", "/transactions/{id}", "Excluir transação"},
		{"POST", "/transfers", "Realizar transferência"},
		{"GET", "/dashboard/summary", "Consultar resumo financeiro"},
	}

	paths := map[string]any{}

	for _, e := range endpoints {
		path := "/api/v1" + e.path
		methods, ok := paths[path].(map[string]any)
		if !ok {
			methods = map[string]any{}
			paths[path] = methods
		}

		operation := map[string]any{
			"summary": e.summary,
			"security": []any{
				map[string]any{"Bearer": []string{}},
			},
			"responses": map[string]any{
				"200": map[string]any{
					"description": "Operação realizada",
				},
				"401": map[string]any{
					"description": "Não autorizado",
				},
			},
		}

		if strings.Contains(path, "{id}") {
			operation["parameters"] = []any{
				map[string]any{
					"name":     "id",
					"in":       "path",
					"required": true,
					"schema": map[string]any{
						"type":   "string",
						"format": "uuid",
					},
				},
			}
		}

		if e.method == "POST" || e.method == "PATCH" {
			operation["requestBody"] = map[string]any{
				"required": e.method == "POST",
				"content": map[string]any{
					"application/json": map[string]any{
						"schema": map[string]any{
							"type": "object",
						},
					},
				},
			}
		}

		methods[strings.ToLower(e.method)] = operation
	}

	spec := map[string]any{
		"openapi": "3.0.3",
		"info": map[string]any{
			"title":   "Prevention Finance - API Go",
			"version": "0.1.0",
		},
		"paths": paths,
		"components": map[string]any{
			"securitySchemes": map[string]any{
				"Bearer": map[string]any{
					"type":         "http",
					"scheme":       "bearer",
					"bearerFormat": "JWT",
				},
			},
		},
	}

	mux.HandleFunc("GET /swagger/doc.json", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(spec)
	})

	mux.HandleFunc("GET /swagger/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		fmt.Fprint(w, `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Prevention Finance — API Go</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css">
</head>
<body>
<div id="swagger-ui"></div>
<script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
<script>
SwaggerUIBundle({
  url: "/swagger/doc.json",
  dom_id: "#swagger-ui",
  deepLinking: true,
  persistAuthorization: false
});
</script>
</body>
</html>`)
	})
}
