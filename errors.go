package main

import (
	"net/http"
	"os"
	"path/filepath"
	"strings"
)

// for api rout errors 404
func apiNotFound(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusNotFound, APIResponse{
		OK:      false,
		Message: "API endpoint not found",
	})
}

func notFoundHandler(frontendDir string) http.HandlerFunc {
	fs := http.FileServer(http.Dir(frontendDir))

	return func(w http.ResponseWriter, r *http.Request) {

		// API route but not registered
		if strings.HasPrefix(r.URL.Path, "/api/") {
			apiNotFound(w, r)
			return
		}

		// Frontend (SPA fallback): serve file if it exists, else serve index.html
		reqPath := filepath.Clean(r.URL.Path)
		if reqPath == "/" {
			fs.ServeHTTP(w, r)
			return
		}
		fullPath := filepath.Join(frontendDir, reqPath)
		if info, err := os.Stat(fullPath); err == nil && !info.IsDir() {
			fs.ServeHTTP(w, r)
			return
		}

		http.ServeFile(w, r, filepath.Join(frontendDir, "index.html"))
	}
}


// 505 error handler 
func recoverMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {

		defer func() {
			if rec := recover(); rec != nil {

				// API error → JSON
				if strings.HasPrefix(r.URL.Path, "/api/") {
					writeJSON(w, http.StatusInternalServerError, APIResponse{
						OK:      false,
						Message: "Internal server error",
					})
					return
				}

				// Frontend error → simple HTTP error
				http.Error(w, "Internal Server Error", http.StatusInternalServerError)
			}
		}()

		next.ServeHTTP(w, r)
	})
}

