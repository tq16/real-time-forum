package main

import (
	"database/sql"
	"net/http"
)

func profileHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		c, err := r.Cookie("session_token")
		if err != nil || c.Value == "" {
			writeJSON(w, http.StatusUnauthorized, APIResponse{OK: false, Message: "Not logged in"})
			return
		}

		userID, err := GetUserIDBySessionToken(db, c.Value)
		if err != nil || userID <= 0 {
			writeJSON(w, http.StatusUnauthorized, APIResponse{OK: false, Message: "Not logged in"})
			return
		}

		user, err := GetUserProfile(db, userID)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, APIResponse{OK: false, Message: "Could not load profile"})
			return
		}

		posts, err := GetUserPostsWithComments(db, userID)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, APIResponse{OK: false, Message: "Could not load posts"})
			return
		}

		totalLikes, err := GetTotalLikesForUserPosts(db, userID)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, APIResponse{OK: false, Message: "Could not load likes"})
			return
		}

		writeJSON(w, http.StatusOK, map[string]any{
			"ok":   true,
			"user": user,
			"stats": map[string]any{
				"postCount":  len(posts),
				"totalLikes": totalLikes,
			},
			"posts": posts,
		})
	}
}
