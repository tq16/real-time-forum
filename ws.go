package main

import (
	"database/sql"
	"net/http"

	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool { return true }, // dev only
}

// wsHandler handles WebSocket connections
func wsHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// ✅ Authenticate user via session cookie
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

		// Upgrade HTTP to WebSocket
		conn, err := upgrader.Upgrade(w, r, nil)
		if err != nil {
			return
		}

		// Register user connection
		hub.Add(userID, conn)

		// Broadcast updated online users list
		go userStatus(db)

		// Read loop to detect disconnects and handle incoming messages
		for {
			var msg map[string]any
			if err := conn.ReadJSON(&msg); err != nil {
				// Disconnect
				hub.Remove(userID, conn)
				conn.Close()

				// Update online status for all users
				go userStatus(db)
				break
			}

			
		}
	}
}

// userStatus sends the updated users list to all clients
func userStatus(db *sql.DB) {
	users, err := ListUsers(db, 0) // 0 = currentUserID not needed
	if err != nil {
		return
	}

	// Only send relevant data for online/offline display
	type statusMsg struct {
		Type  string       `json:"type"`
		Users []SimpleUser `json:"users"`
	}
	msg := statusMsg{
		Type:  "users_list",
		Users: users,
	}

	hub.Broadcast(msg)
}
