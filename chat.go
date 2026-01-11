package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
)

// GET /api/chat?userId=123  -> returns chatId + messages
func chatOpenHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		c, err := r.Cookie("session_token")
		if err != nil || c.Value == "" {
			writeJSON(w, http.StatusUnauthorized, APIResponse{OK: false, Message: "Not logged in"})
			return
		}
		me, err := GetUserIDBySessionToken(db, c.Value)
		if err != nil {
			writeJSON(w, http.StatusUnauthorized, APIResponse{OK: false, Message: "Not logged in"})
			return
		}

		otherStr := r.URL.Query().Get("userId")
		if otherStr == "" {
			writeJSON(w, 400, APIResponse{OK: false, Message: "Missing userId"})
			return
		}
		var other int
		_, _ = fmt.Sscanf(otherStr, "%d", &other)
		if other <= 0 {
			writeJSON(w, 400, APIResponse{OK: false, Message: "Invalid userId"})
			return
		}
		if !hub.IsUserOnline(other) {
			writeJSON(w, http.StatusConflict, APIResponse{OK: false, Message: "User is offline"})
			return
		}

		chatID, err := GetOrCreateChat(db, me, other)
		if err != nil {
			writeJSON(w, 500, APIResponse{OK: false, Message: "Could not open chat"})
			return
		}
		msgs, err := GetMessages(db, chatID)
		if err != nil {
			writeJSON(w, 500, APIResponse{OK: false, Message: "Could not load messages"})
			return
		}

		writeJSON(w, 200, map[string]any{"ok": true, "chatId": chatID, "messages": msgs})
	}
}

// POST /api/chat/send  { toUserId, text }
func chatSendHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			writeJSON(w, http.StatusMethodNotAllowed, APIResponse{OK: false, Message: "Use POST"})
			return
		}

		c, err := r.Cookie("session_token")
		if err != nil || c.Value == "" {
			writeJSON(w, http.StatusUnauthorized, APIResponse{OK: false, Message: "Not logged in"})
			return
		}
		me, err := GetUserIDBySessionToken(db, c.Value)
		if err != nil {
			writeJSON(w, http.StatusUnauthorized, APIResponse{OK: false, Message: "Not logged in"})
			return
		}

		var payload struct {
			ToUserID int    `json:"toUserId"`
			Text     string `json:"text"`
		}
		if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
			writeJSON(w, 400, APIResponse{OK: false, Message: "Invalid JSON"})
			return
		}
		if payload.ToUserID <= 0 || payload.Text == "" {
			writeJSON(w, 400, APIResponse{OK: false, Message: "Missing fields"})
			return
		}
		if !hub.IsUserOnline(payload.ToUserID) {
			writeJSON(w, http.StatusConflict, APIResponse{OK: false, Message: "User is offline"})
			return
		}

		chatID, err := GetOrCreateChat(db, me, payload.ToUserID)
		if err != nil {
			fmt.Println("GetOrCreateChat ERROR:", err)
			writeJSON(w, 500, APIResponse{OK: false, Message: err.Error()})
			return
		}

		msg, err := InsertMessage(db, chatID, me, payload.Text, 0)
		if err != nil {
			fmt.Println("InsertMessage ERROR:", err)
			writeJSON(w, 500, APIResponse{OK: false, Message: err.Error()})
			return
		}

		// ✅ push to BOTH users live
		hub.SendTo(me, map[string]any{"type": "chat_message", "message": msg})
		hub.SendTo(payload.ToUserID, map[string]any{"type": "chat_message", "message": msg})

		// send updated users list to both participants so their sidebar reorders in realtime
		if users, err := ListUsers(db, me); err == nil {
			hub.SendTo(me, map[string]any{"type": "users_list", "users": users})
		}
		if users, err := ListUsers(db, payload.ToUserID); err == nil {
			hub.SendTo(payload.ToUserID, map[string]any{"type": "users_list", "users": users})
		}

		writeJSON(w, 200, map[string]any{"ok": true})
	}

}

// POST /api/chat/read  { chat_id }
func chatReadHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			writeJSON(w, http.StatusMethodNotAllowed, APIResponse{OK: false, Message: "Use POST"})
			return
		}

		var payload struct {
			ChatID int `json:"chat_id"`
		}
		if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
			writeJSON(w, 400, APIResponse{OK: false, Message: "Invalid JSON"})
			return
		}

		c, err := r.Cookie("session_token")
		if err != nil || c.Value == "" {
			writeJSON(w, http.StatusUnauthorized, APIResponse{OK: false, Message: "Not logged in"})
			return
		}

		me, err := GetUserIDBySessionToken(db, c.Value)
		if err != nil {
			writeJSON(w, http.StatusUnauthorized, APIResponse{OK: false, Message: "Not logged in"})
			return
		}

		_, err = db.Exec(`
			UPDATE messages
			SET is_read = 1
			WHERE chat_id = ? AND sender_id != ?`,
			payload.ChatID, me,
		)
		if err != nil {
			writeJSON(w, 500, APIResponse{OK: false, Message: "Could not mark messages as read"})
			return
		}

		// notify both participants with updated users lists (unread counts may have changed)
		var u1, u2 int
		if err := db.QueryRow(`SELECT user1_id, user2_id FROM chats WHERE id = ?`, payload.ChatID).Scan(&u1, &u2); err == nil {
			if users, err := ListUsers(db, u1); err == nil {
				hub.SendTo(u1, map[string]any{"type": "users_list", "users": users})
			}
			if users, err := ListUsers(db, u2); err == nil {
				hub.SendTo(u2, map[string]any{"type": "users_list", "users": users})
			}
		}

		writeJSON(w, 200, APIResponse{OK: true, Message: "Messages marked read"})
	}
}
