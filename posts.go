package main

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
)

type CreatePostRequest struct {
	Category string `json:"category"`
	Title    string `json:"title"`
	Content  string `json:"content"`
}

func getPostsHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// determine user (optional) to include youLiked/youDisliked
		userID := 0
		if c, err := r.Cookie("session_token"); err == nil && c.Value != "" {
			if uid, err := GetUserIDBySessionToken(db, c.Value); err == nil {
				userID = uid
			}
		}

		posts, err := GetPostsWithReactions(db, userID)
		if err != nil {
			writeJSON(w, 500, APIResponse{OK: false, Message: "Could not load posts"})
			return
		}

		writeJSON(w, 200, map[string]any{
			"ok":    true,
			"posts": posts,
		})
	}
}

// get logged-in user id from session cookie
// replaced by GetUserIDBySessionToken in queries.go

func createPostHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {

		// only POST
		if r.Method != http.MethodPost {
			writeJSON(w, http.StatusMethodNotAllowed, APIResponse{OK: false, Message: "Use POST"})
			return
		}

		// must be logged in
		c, err := r.Cookie("session_token")
		if err != nil || c.Value == "" {
			writeJSON(w, http.StatusUnauthorized, APIResponse{OK: false, Message: "Not logged in"})
			return
		}
		userID, err := GetUserIDBySessionToken(db, c.Value)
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

		// insert into DB (centralized in queries.go)
		postID, nickname, createdAt, err := InsertPost(db, userID, req.Category, req.Title, req.Content)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, APIResponse{OK: false, Message: "Could not create post"})
			return
		}

		// ✅ broadcast to everyone connected
		gender, _ := GetUserGenderByID(db, userID)
		hub.Broadcast(map[string]any{
			"type": "new_post",
			"post": map[string]any{
				"id":        postID,
				"userID":    userID,
				"nickname":  nickname,
				"gender":    gender,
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

// postActionHandler handles POST /api/posts/{id}/like and /api/posts/{id}/dislike
// and GET/POST /api/posts/{id}/comments
func postActionHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// path: /api/posts/{id}/action
		path := strings.TrimPrefix(r.URL.Path, "/api/posts/")
		parts := strings.Split(path, "/")
		if len(parts) < 2 {
			writeJSON(w, http.StatusNotFound, APIResponse{OK: false, Message: "Not found"})
			return
		}

		idStr := parts[0]
		action := parts[1]
		postID, err := strconv.Atoi(idStr)
		if err != nil || postID <= 0 {
			writeJSON(w, http.StatusBadRequest, APIResponse{OK: false, Message: "Invalid post id"})
			return
		}

		// comments endpoint: /api/posts/{id}/comments (allows GET and POST)
		if action == "comments" {
			// GET -> list comments (no auth required)
			if r.Method == http.MethodGet {
				comments, err := GetCommentsForPost(db, postID)
				if err != nil {
					writeJSON(w, http.StatusInternalServerError, APIResponse{OK: false, Message: "Could not load comments"})
					return
				}
				writeJSON(w, http.StatusOK, map[string]any{"ok": true, "comments": comments})
				return
			}

			// POST -> create comment (requires auth)
			if r.Method == http.MethodPost {
				// must be logged in
				c, err := r.Cookie("session_token")
				if err != nil || c.Value == "" {
					writeJSON(w, http.StatusUnauthorized, APIResponse{OK: false, Message: "Not logged in"})
					return
				}
				userID, err := GetUserIDBySessionToken(db, c.Value)
				if err != nil {
					writeJSON(w, http.StatusUnauthorized, APIResponse{OK: false, Message: "Not logged in"})
					return
				}

				var payload struct {
					Text string `json:"text"`
				}
				if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
					writeJSON(w, http.StatusBadRequest, APIResponse{OK: false, Message: "Invalid JSON"})
					return
				}
				if payload.Text == "" {
					writeJSON(w, http.StatusBadRequest, APIResponse{OK: false, Message: "Missing fields"})
					return
				}
				commentID, nickname, createdAt, err := CreateComment(db, userID, postID, payload.Text)
				if err != nil {
					writeJSON(w, http.StatusInternalServerError, APIResponse{OK: false, Message: "Could not create comment"})
					return
				}
				// return created comment meta
				writeJSON(w, http.StatusOK, map[string]any{"ok": true, "id": commentID, "nickname": nickname, "createdAt": createdAt})
				return
			}

			writeJSON(w, http.StatusMethodNotAllowed, APIResponse{OK: false, Message: "Use GET or POST"})
			return
		}

		// like/dislike endpoints (require POST and auth)
		if r.Method != http.MethodPost {
			writeJSON(w, http.StatusMethodNotAllowed, APIResponse{OK: false, Message: "Use POST"})
			return
		}

		// must be logged in
		c, err := r.Cookie("session_token")
		if err != nil || c.Value == "" {
			writeJSON(w, http.StatusUnauthorized, APIResponse{OK: false, Message: "Not logged in"})
			return
		}
		userID, err := GetUserIDBySessionToken(db, c.Value)
		if err != nil {
			writeJSON(w, http.StatusUnauthorized, APIResponse{OK: false, Message: "Not logged in"})
			return
		}

		// validate action is like or dislike
		if action != "like" && action != "dislike" {
			writeJSON(w, http.StatusNotFound, APIResponse{OK: false, Message: "Unknown action"})
			return
		}

		likes, dislikes, youLiked, youDisliked, err := ToggleReaction(db, userID, postID, action)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, APIResponse{OK: false, Message: "Could not update reaction"})
			return
		}

		// Broadcast reaction update to connected clients so counts refresh in real-time
		hub.Broadcast(map[string]any{
			"type": "reaction_update",
			"post": map[string]any{
				"id":       postID,
				"likes":    likes,
				"dislikes": dislikes,
			},
		})

		writeJSON(w, http.StatusOK, map[string]any{
			"ok":          true,
			"likes":       likes,
			"dislikes":    dislikes,
			"youLiked":    youLiked,
			"youDisliked": youDisliked,
		})
	}
}
