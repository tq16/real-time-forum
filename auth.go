package main

import (
	"database/sql"
	"errors"
	"net/http"
	"strings"
)

func getSessionToken(r *http.Request) string {
	auth := r.Header.Get("Authorization")
	var authToken string
	if strings.HasPrefix(auth, "Bearer ") {
		authToken = strings.TrimSpace(strings.TrimPrefix(auth, "Bearer "))
	}

	queryToken := strings.TrimSpace(r.URL.Query().Get("token"))

	var cookieToken string
	if c, err := r.Cookie("session_token"); err == nil && c.Value != "" {
		cookieToken = c.Value
	}

	// If auth header and query token both exist but differ, treat as invalid.
	if authToken != "" && queryToken != "" && authToken != queryToken {
		return ""
	}
	// If auth header and cookie both exist but differ, treat as invalid.
	if authToken != "" && cookieToken != "" && authToken != cookieToken {
		return ""
	}
	// If query token and cookie both exist but differ, treat as invalid.
	if queryToken != "" && cookieToken != "" && queryToken != cookieToken {
		return ""
	}

	// For API requests, require an explicit token header or query param.
	// This prevents stale cookies from keeping a session alive after local changes.
	if strings.HasPrefix(r.URL.Path, "/api/") && authToken == "" && queryToken == "" {
		return ""
	}

	if authToken != "" {
		return authToken
	}
	if queryToken != "" {
		return queryToken
	}
	if cookieToken != "" {
		return cookieToken
	}

	return ""
}

func requireUserID(db *sql.DB, r *http.Request) (int, string, error) {
	token := getSessionToken(r)
	if token == "" {
		return 0, "", errors.New("not logged in")
	}
	userID, err := GetUserIDBySessionToken(db, token)
	if err != nil || userID <= 0 {
		return 0, token, errors.New("not logged in")
	}
	return userID, token, nil
}
