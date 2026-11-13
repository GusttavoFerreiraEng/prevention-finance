package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"log"
	"net/http"
	"sync/atomic"
	"time"
)

var requestCount atomic.Int64
var errorCount atomic.Int64

type observedResponse struct {
	http.ResponseWriter
	status int
}

func (w *observedResponse) WriteHeader(code int) {
	if w.status != 0 {
		return
	}
	w.status = code
	w.ResponseWriter.WriteHeader(code)
}
func (w *observedResponse) Write(data []byte) (int, error) {
	if w.status == 0 {
		w.WriteHeader(200)
	}
	return w.ResponseWriter.Write(data)
}
func observe(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var bytes [12]byte
		_, _ = rand.Read(bytes[:])
		id := hex.EncodeToString(bytes[:])
		w.Header().Set("X-Request-ID", id)
		begin := time.Now()
		out := &observedResponse{ResponseWriter: w}
		next.ServeHTTP(out, r)
		if out.status == 0 {
			out.status = 200
		}
		requestCount.Add(1)
		if out.status >= 500 {
			errorCount.Add(1)
		}
		value, _ := json.Marshal(map[string]any{"event": "http_request", "request_id": id, "method": r.Method, "path": r.URL.Path, "status": out.status, "duration_ms": time.Since(begin).Milliseconds()})
		log.Print(string(value))
	})
}
