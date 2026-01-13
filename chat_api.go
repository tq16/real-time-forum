package main

import (
	"database/sql"
	"net/http"
)

func usersHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		me, _, err := requireUserID(db, r)
		if err != nil {
			writeJSON(w, http.StatusUnauthorized, APIResponse{OK: false, Message: "Not logged in"})
			return
		}

		users, err := ListUsers(db, me)
		if err != nil {
			writeJSON(w, 500, APIResponse{OK: false, Message: "Could not load users"})
			return
		}

		writeJSON(w, 200, map[string]any{"ok": true, "users": users})
	}
}
