package main

import (
	"database/sql"
	"errors"
	"net/http"
	"strings"
)

func getSessionToken(r *http.Request) string {
	auth := r.Header.Get("Authorization")
	if strings.HasPrefix(auth, "Bearer ") {
		return strings.TrimSpace(strings.TrimPrefix(auth, "Bearer "))
	}

	if token := r.URL.Query().Get("token"); token != "" {
		return token
	}

	if c, err := r.Cookie("session_token"); err == nil && c.Value != "" {
		return c.Value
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
