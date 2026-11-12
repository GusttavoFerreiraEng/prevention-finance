package main

import (
	"encoding/json"
	"net/http"
	"time"
)

func (s *Server) summary(w http.ResponseWriter, r *http.Request) {
	now := time.Now().UTC()
	start := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.UTC)
	from, to := r.URL.Query().Get("from"), r.URL.Query().Get("to")
	if from == "" {
		from = start.Format("2006-01-02")
	}
	if to == "" {
		to = start.AddDate(0, 1, -1).Format("2006-01-02")
	}
	first, _ := time.Parse("2006-01-02", from)
	last, _ := time.Parse("2006-01-02", to)
	if !validDate(from) || !validDate(to) || from > to || last.Sub(first) > 732*24*time.Hour {
		fail(w, 400, "Escolha um período de até dois anos.")
		return
	}
	var result json.RawMessage
	sql := movementCTE + `, period AS (
 SELECT * FROM transactions WHERE user_id=$1 AND deleted_at IS NULL AND occurred_on BETWEEN $2::date AND $3::date
 ), totals AS (
 SELECT COALESCE(SUM(amount_cents) FILTER(WHERE kind='income'),0)::bigint income,
 COALESCE(SUM(amount_cents) FILTER(WHERE kind='expense'),0)::bigint expense FROM period
 ), groups AS (
 SELECT COALESCE(c.name,'Sem categoria') name,COALESCE(SUM(p.amount_cents),0)::bigint amount_cents
 FROM period p LEFT JOIN categories c ON c.id=p.category_id AND c.user_id=p.user_id
 WHERE p.kind='expense' GROUP BY c.id,c.name
 ), months AS (
 SELECT d::date AS month_date FROM generate_series(date_trunc('month',$2::date),date_trunc('month',$3::date),interval '1 month') d
 ), series AS (
 SELECT to_char(m.month_date,'YYYY-MM') AS "month",
 COALESCE(SUM(p.amount_cents) FILTER(WHERE p.kind='income'),0)::bigint income_cents,
 COALESCE(SUM(p.amount_cents) FILTER(WHERE p.kind='expense'),0)::bigint expense_cents
 FROM months m LEFT JOIN period p ON date_trunc('month',p.occurred_on)=m.month_date
 GROUP BY m.month_date ORDER BY m.month_date
 ), recent AS (
 SELECT id,account_id,category_id,category_name,kind,description,amount_cents,occurred_on,account_name,destination_account_id,destination_account_name
 FROM movements WHERE user_id=$1 AND occurred_on BETWEEN $2::date AND $3::date
 ORDER BY occurred_on DESC,created_at DESC,id DESC LIMIT 5
 ) SELECT jsonb_build_object(
 'from',$2::text,'to',$3::text,
 'balance_cents',(SELECT COALESCE(SUM(balance_cents),0) FROM account_balances WHERE user_id=$1 AND archived_at IS NULL),
 'income_cents',income,'expense_cents',expense,'net_cents',income-expense,
 'by_category',COALESCE((SELECT jsonb_agg(to_jsonb(g) ORDER BY amount_cents DESC,name) FROM groups g),'[]'::jsonb),
 'series',COALESCE((SELECT jsonb_agg(to_jsonb(s) ORDER BY "month") FROM series s),'[]'::jsonb),
 'recent',COALESCE((SELECT jsonb_agg(to_jsonb(v)) FROM recent v),'[]'::jsonb)) FROM totals`
	err := s.DB.QueryRow(r.Context(), sql, user(r), from, to).Scan(&result)
	if err != nil {
		databaseError(w, err)
		return
	}
	reply(w, 200, result)
}
