package main

import (
	"database/sql"
	"encoding/json"
	"net/http"
)

type CreatePostRequest struct {
	Category string `json:"category"`
	Title    string `json:"title"`
	Content  string `json:"content"`
}
func getPostsHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {

		rows, err := db.Query(`
			SELECT p.id, u.nickname, p.category, p.title, p.content, p.created_at
			FROM posts p
			JOIN users u ON u.id = p.user_id
			ORDER BY p.id DESC
		`)
		if err != nil {
			writeJSON(w, 500, APIResponse{OK: false, Message: "Could not load posts"})
			return
		}
		defer rows.Close()

		type Post struct {
			ID        int    `json:"id"`
			Nickname  string `json:"nickname"`
			Category  string `json:"category"`
			Title     string `json:"title"`
			Content   string `json:"content"`
			CreatedAt string `json:"createdAt"`
		}

		posts := []Post{}
		for rows.Next() {
			var p Post
			if err := rows.Scan(&p.ID, &p.Nickname, &p.Category, &p.Title, &p.Content, &p.CreatedAt); err == nil {
				posts = append(posts, p)
			}
		}

		writeJSON(w, 200, map[string]any{
			"ok":    true,
			"posts": posts,
		})
	}
}

// get logged-in user id from session cookie
func getUserIDFromSession(db *sql.DB, r *http.Request) (int, error) {
	c, err := r.Cookie("session_token")
	if err != nil || c.Value == "" {
		return 0, sql.ErrNoRows
	}

	var userID int
	err = db.QueryRow(`SELECT user_id FROM sessions WHERE token = ?`, c.Value).Scan(&userID)
	return userID, err
}

func createPostHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {

		// only POST
		if r.Method != http.MethodPost {
			writeJSON(w, http.StatusMethodNotAllowed, APIResponse{OK: false, Message: "Use POST"})
			return
		}

		// must be logged in
		userID, err := getUserIDFromSession(db, r)
		if err != nil {
			writeJSON(w, http.StatusUnauthorized, APIResponse{OK: false, Message: "Not logged in"})
			return
		}

		// read json body
		var req CreatePostRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, http.StatusBadRequest, APIResponse{OK: false, Message: "Invalid JSON"})
			return
		}

		// validate
		if req.Category == "" || req.Title == "" || req.Content == "" {
			writeJSON(w, http.StatusBadRequest, APIResponse{OK: false, Message: "Missing fields"})
			return
		}

		// insert into DB
		res, err := db.Exec(`
			INSERT INTO posts (user_id, category, title, content)
			VALUES (?, ?, ?, ?)
		`, userID, req.Category, req.Title, req.Content)

		if err != nil {
			writeJSON(w, http.StatusInternalServerError, APIResponse{OK: false, Message: "Could not create post"})
			return
		}

		postID, _ := res.LastInsertId()

		// (optional) get nickname + created_at for UI
		var nickname, createdAt string
		_ = db.QueryRow(`
			SELECT u.nickname, p.created_at
			FROM posts p
			JOIN users u ON u.id = p.user_id
			WHERE p.id = ?
		`, postID).Scan(&nickname, &createdAt)

		// ✅ broadcast to everyone connected
		hub.Broadcast(map[string]any{
			"type": "new_post",
			"post": map[string]any{
				"id":        postID,
				"userID":    userID,
				"nickname":  nickname,
				"category":  req.Category,
				"title":     req.Title,
				"content":   req.Content,
				"createdAt": createdAt,
			},
		})

		// return normal response
		writeJSON(w, http.StatusOK, APIResponse{OK: true, Message: "Post created ✅"})
	}

	
}
