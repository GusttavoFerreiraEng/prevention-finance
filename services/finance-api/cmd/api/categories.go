package main

import (
	"net/http"
	"strings"
	"time"
)

type Category struct {
	ID         string     `json:"id"`
	Name       string     `json:"name"`
	Kind       string     `json:"kind"`
	ArchivedAt *time.Time `json:"archived_at"`
}

func (s *Server) categories(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodGet {
		_, err := s.DB.Exec(r.Context(), `INSERT INTO categories(user_id,name,kind,seed_key) SELECT $1,v.name,v.kind,v.key FROM (VALUES ('Alimentação','expense','food'),('Transporte','expense','transport'),('Moradia','expense','housing'),('Saúde','expense','health'),('Outros','expense','other-expense'),('Salário','income','salary'),('Outros','income','other-income')) AS v(name,kind,key) ON CONFLICT(user_id,seed_key) DO NOTHING`, user(r))
		if err != nil {
			databaseError(w, err)
			return
		}
		rows, err := s.DB.Query(r.Context(), `SELECT id::text,name,kind,archived_at FROM categories WHERE user_id=$1 AND ($2 OR archived_at IS NULL) ORDER BY kind,name,id`, user(r), r.URL.Query().Get("include_archived") == "true")
		if err != nil {
			databaseError(w, err)
			return
		}
		defer rows.Close()
		items := []Category{}
		for rows.Next() {
			var c Category
			if err = rows.Scan(&c.ID, &c.Name, &c.Kind, &c.ArchivedAt); err != nil {
				databaseError(w, err)
				return
			}
			items = append(items, c)
		}
		if err = rows.Err(); err != nil {
			databaseError(w, err)
			return
		}
		reply(w, 200, map[string]any{"categories": items})
		return
	}
	var in struct {
		Name string `json:"name"`
		Kind string `json:"kind"`
	}
	if !parse(w, r, &in) {
		return
	}
	in.Name = strings.TrimSpace(in.Name)
	if !validName(in.Name) || !validKind(in.Kind) {
		fail(w, 422, "Informe nome e tipo de categoria válidos.")
		return
	}
	var id string
	err := s.DB.QueryRow(r.Context(), `INSERT INTO categories(user_id,name,kind) VALUES($1,$2,$3) RETURNING id::text`, user(r), in.Name, in.Kind).Scan(&id)
	if err != nil {
		databaseError(w, err)
		return
	}
	reply(w, 201, Category{ID: id, Name: in.Name, Kind: in.Kind})
}
func (s *Server) updateCategory(w http.ResponseWriter, r *http.Request) {
	id, ok := resourceID(w, r)
	if !ok {
		return
	}
	var in struct {
		Name string `json:"name"`
	}
	if !parse(w, r, &in) {
		return
	}
	in.Name = strings.TrimSpace(in.Name)
	if !validName(in.Name) {
		fail(w, 422, "Informe um nome válido.")
		return
	}
	var updated string
	err := s.DB.QueryRow(r.Context(), `UPDATE categories SET name=$3 WHERE id=$1 AND user_id=$2 AND archived_at IS NULL RETURNING id::text`, id, user(r), in.Name).Scan(&updated)
	if err != nil {
		databaseError(w, err)
		return
	}
	reply(w, 200, map[string]string{"id": updated})
}
func (s *Server) archiveCategory(w http.ResponseWriter, r *http.Request) {
	id, ok := resourceID(w, r)
	if !ok {
		return
	}
	var updated string
	err := s.DB.QueryRow(r.Context(), `UPDATE categories SET archived_at=COALESCE(archived_at,NOW()) WHERE id=$1 AND user_id=$2 RETURNING id::text`, id, user(r)).Scan(&updated)
	if err != nil {
		databaseError(w, err)
		return
	}
	reply(w, 200, map[string]string{"id": updated})
}
