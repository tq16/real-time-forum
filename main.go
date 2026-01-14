package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
)

type RegisterRequest struct {
	Nickname  string `json:"nickname"`
	Age       int    `json:"age"`
	Gender    string `json:"gender"`
	FirstName string `json:"firstName"`
	LastName  string `json:"lastName"`
	Email     string `json:"email"`
	Password  string `json:"password"`
}

type AuthRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

type APIResponse struct {
	OK      bool   `json:"ok"`
	Message string `json:"message"`
}

type LoginRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

// the function make the go response as a JSON to send it
func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func isAllowedOrigin(origin string) bool {
	return strings.HasPrefix(origin, "http://localhost:") ||
		strings.HasPrefix(origin, "http://127.0.0.1:")
}

func corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if origin != "" && isAllowedOrigin(origin) {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Access-Control-Allow-Credentials", "true")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
			w.Header().Set("Vary", "Origin")
		}

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		next.ServeHTTP(w, r)
	})
}

// func healthHandler(w http.ResponseWriter, r *http.Request) {
// 	if r.Method != http.MethodGet {
// 		writeJSON(w, http.StatusMethodNotAllowed, APIResponse{OK: false, Message: "Method not allowed"})
// 		return
// 	}
// 	writeJSON(w, http.StatusOK, APIResponse{OK: true, Message: "Server is running ✅"})
// }

// func loginHandler(w http.ResponseWriter, r *http.Request) {

// 	if r.Method == http.MethodOptions {
// 		w.Header().Set("Access-Control-Allow-Origin", "*")
// 		w.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS")
// 		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
// 		w.WriteHeader(http.StatusNoContent)
// 		return
// 	}

// 	if r.Method != http.MethodPost {
// 		writeJSON(w, http.StatusMethodNotAllowed, APIResponse{OK: false, Message: "Use POST"})
// 		return
// 	}

// 	var req LoginRequest
// 	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
// 		writeJSON(w, http.StatusBadRequest, APIResponse{OK: false, Message: "Invalid JSON"})
// 		return
// 	}

// 	if req.Username == "" || req.Password == "" {
// 		writeJSON(w, http.StatusBadRequest, APIResponse{OK: false, Message: "Missing username or password"})
// 		return
// 	}

// 	if req.Username == "admin" && req.Password == "1234" {
// 		writeJSON(w, http.StatusOK, APIResponse{OK: true, Message: "Login success 🎉"})
// 		return
// 	}

// 	writeJSON(w, http.StatusUnauthorized, APIResponse{OK: false, Message: "Wrong credentials"})
// }

func registerHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {

		if r.Method != http.MethodPost {
			writeJSON(w, http.StatusMethodNotAllowed, APIResponse{OK: false, Message: "Use POST"})
			return
		}

		var req RegisterRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, http.StatusBadRequest, APIResponse{OK: false, Message: "Invalid JSON"})
			return
		}

		if req.Nickname == "" || req.Email == "" || req.Password == "" ||
			req.FirstName == "" || req.LastName == "" || req.Age <= 0 || req.Gender == "" {
			writeJSON(w, http.StatusBadRequest, APIResponse{OK: false, Message: "Missing fields"})
			return
		}
		hashed, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, APIResponse{OK: false, Message: "Could not secure password"})
			return
		}

		err = CreateUser(db, req.Nickname, req.Age, req.Gender, req.FirstName, req.LastName, req.Email, string(hashed))
		if err != nil {
			writeJSON(w, http.StatusBadRequest, APIResponse{OK: false, Message: "Nickname or email already exists"})
			return
		}

		writeJSON(w, http.StatusOK, APIResponse{OK: true, Message: "Registered ✅"})
	}
}

func loginHandlerDB(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {

		if r.Method != http.MethodPost {
			writeJSON(w, http.StatusMethodNotAllowed, APIResponse{OK: false, Message: "Use POST"})
			return
		}

		var req AuthRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, http.StatusBadRequest, APIResponse{OK: false, Message: "Invalid JSON"})
			return
		}

		if req.Username == "" || req.Password == "" {
			writeJSON(w, http.StatusBadRequest, APIResponse{OK: false, Message: "Missing username or password"})
			return
		}

		// Get user id + hashed password by nickname OR email
		var userID int
		var storedHash string
		userID, storedHash, err := GetUserIDAndHashByUsername(db, req.Username)
		if err != nil {
			writeJSON(w, http.StatusUnauthorized, APIResponse{OK: false, Message: "User not found. Please register first."})
			return
		}

		// bcrypt check
		if err := bcrypt.CompareHashAndPassword([]byte(storedHash), []byte(req.Password)); err != nil {
			writeJSON(w, http.StatusUnauthorized, APIResponse{OK: false, Message: "Wrong password"})
			return
		}

		// Enforce single active session: close any existing sockets first.
		hub.CloseUser(userID)

		// Create session token
		token := uuid.NewString()
		if err := UpsertSession(db, userID, token); err != nil {
			writeJSON(w, http.StatusInternalServerError, APIResponse{OK: false, Message: "Could not create session"})
			return
		}

		// Set cookie
		http.SetCookie(w, &http.Cookie{
			Name:     "session_token",
			Value:    token,
			Path:     "/",
			HttpOnly: true,
			SameSite: http.SameSiteLaxMode,
			Expires:  time.Now().Add(24 * time.Hour),
		})

		writeJSON(w, http.StatusOK, map[string]any{
			"ok":      true,
			"message": "Login success 🎉",
			"token":   token,
		})

		// push updated users list to all connected websocket clients (so presence/order updates)
		for _, uid := range hub.GetOnlineUsers() {
			if users, err := ListUsers(db, uid); err == nil {
				hub.SendTo(uid, map[string]any{"type": "users_list", "users": users})
			}
		}
	}
}

func meHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		userID, token, err := requireUserID(db, r)
		if err != nil {
			writeJSON(w, http.StatusUnauthorized, APIResponse{OK: false, Message: "Not logged in"})
			return
		}

		nickname, err := GetNicknameBySessionToken(db, token)
		if err != nil {
			writeJSON(w, http.StatusUnauthorized, APIResponse{OK: false, Message: "Not logged in"})
			return
		}

		writeJSON(w, http.StatusOK, map[string]any{
			"ok":       true,
			"nickname": nickname,
			"userId":   userID,
		})
	}
}

func logoutHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {

		var token string
		auth := r.Header.Get("Authorization")
		if strings.HasPrefix(auth, "Bearer ") {
			token = strings.TrimSpace(strings.TrimPrefix(auth, "Bearer "))
		}
		if token == "" {
			if c, err := r.Cookie("session_token"); err == nil && c.Value != "" {
				token = c.Value
			}
		}
		log.Println(token)
		if token != "" {
			userID, _ := GetUserIDBySessionToken(db, token)

			_ = DeleteSessionByToken(db, token)

			if userID > 0 {
				hub.CloseUser(userID)
			}

			// notify connected clients about presence change
			for _, uid := range hub.GetOnlineUsers() {
				if users, err := ListUsers(db, uid); err == nil {
					hub.SendTo(uid, map[string]any{"type": "users_list", "users": users})
				}
			}
		}

		// Delete cookie in browser
		http.SetCookie(w, &http.Cookie{
			Name:     "session_token",
			Value:    "",
			Path:     "/",
			HttpOnly: true,
			MaxAge:   -1,
		})

		writeJSON(w, http.StatusOK, APIResponse{OK: true, Message: "Logged out ✅"})
	}
}

func main() {
	db := initDB()
	defer db.Close()

	// ensure reactions table exists (core schema created by db.go)
	if err := EnsureReactionsTable(db); err != nil {
		log.Fatal("could not ensure reactions table:", err)
	}

	mux := http.NewServeMux()

	mux.HandleFunc("/api/register", registerHandler(db))
	mux.HandleFunc("/api/login", loginHandlerDB(db))
	mux.HandleFunc("/api/me", meHandler(db))
	mux.HandleFunc("/api/logout", logoutHandler(db))
	mux.HandleFunc("/api/users", usersHandler(db))
	mux.HandleFunc("/api/profile", profileHandler(db))
	mux.HandleFunc("/api/chat", chatOpenHandler(db))
	mux.HandleFunc("/api/chat/send", chatSendHandler(db))
	mux.HandleFunc("/api/chat/read", chatReadHandler(db))

	mux.HandleFunc("/api/posts", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet {
			getPostsHandler(db)(w, r)
			return
		}
		if r.Method == http.MethodPost {
			createPostHandler(db)(w, r)
			return
		}
		writeJSON(w, http.StatusMethodNotAllowed, APIResponse{OK: false, Message: "Use GET or POST"})
	})

	mux.HandleFunc("/api/posts/", postActionHandler(db))

	mux.HandleFunc("/ws", wsHandler(db)) // send the connection to the upgrader

	// ✅ fallback: API 404 as JSON, frontend served normally
	mux.HandleFunc("/", notFoundHandler("./public"))

	fmt.Println("Server running on http://localhost:8080")

	// ✅ start server with recovery middleware (500 protection)
	log.Fatal(http.ListenAndServe(":8080", corsMiddleware(recoverMiddleware(mux))))

}
