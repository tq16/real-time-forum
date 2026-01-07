package main

import (
	"database/sql"
	"net/http"

	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool { return true }, // dev only
}

func wsHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// ✅ auth (session cookie)
		c, err := r.Cookie("session_token")
		if err != nil || c.Value == "" {
			http.Error(w, "not logged in", http.StatusUnauthorized)
			return
		}
		userID, err := GetUserIDBySessionToken(db, c.Value)
		if err != nil || userID <= 0 {
			http.Error(w, "not logged in", http.StatusUnauthorized)
			return
		}

		// upgrade
		conn, err := upgrader.Upgrade(w, r, nil)
		if err != nil {
			return
		}

		// register
		hub.Add(userID, conn)

		// wait until disconnect
		for {
			if _, _, err := conn.ReadMessage(); err != nil {
				hub.Remove(userID, conn)
				conn.Close()
				break
			}
		}
	}
}
