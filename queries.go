package main

import (
	"database/sql"
	"errors"
	"time"
)

// EnsureReactionsTable creates the reactions table if it doesn't exist.
func EnsureReactionsTable(db *sql.DB) error {
	_, err := db.Exec(`
  CREATE TABLE IF NOT EXISTS reactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    post_id INTEGER NOT NULL,
    kind TEXT NOT NULL CHECK(kind IN ('like','dislike')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, post_id),
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(post_id) REFERENCES posts(id)
  );
  CREATE INDEX IF NOT EXISTS idx_reactions_post ON reactions(post_id);
  `)
	return err
}

// (Schema creation lives in `db.go` — keep queries.go focused on query helpers.)

// ToggleReaction ensures a user can only have one reaction per post.
// If the user has no reaction, this inserts the given kind.
// If the user has the same kind, it removes it (toggle off).
// If the user has the opposite kind, it updates to the new kind.
// Returns current likes/dislikes counts and whether the user currently
// likes/dislikes the post.
func ToggleReaction(db *sql.DB, userID, postID int, kind string) (likes int, dislikes int, youLiked bool, youDisliked bool, err error) {
	if kind != "like" && kind != "dislike" {
		return 0, 0, false, false, errors.New("invalid reaction kind")
	}

	tx, err := db.Begin()
	if err != nil {
		return
	}
	defer func() {
		if err != nil {
			tx.Rollback()
		} else {
			tx.Commit()
		}
	}()

	var existing string
	err = tx.QueryRow(`SELECT kind FROM reactions WHERE user_id = ? AND post_id = ?`, userID, postID).Scan(&existing)
	if err == sql.ErrNoRows {
		// insert
		_, err = tx.Exec(`INSERT INTO reactions (user_id, post_id, kind, created_at) VALUES (?, ?, ?, ?)`,
			userID, postID, kind, time.Now())
		if err != nil {
			return
		}
	} else if err != nil {
		return
	} else {
		// existing found
		if existing == kind {
			// toggle off
			_, err = tx.Exec(`DELETE FROM reactions WHERE user_id = ? AND post_id = ?`, userID, postID)
			if err != nil {
				return
			}
		} else {
			// switch kind
			_, err = tx.Exec(`UPDATE reactions SET kind = ?, created_at = ? WHERE user_id = ? AND post_id = ?`, kind, time.Now(), userID, postID)
			if err != nil {
				return
			}
		}
	}

	// after change, fetch counts and user state
	err = tx.QueryRow(`SELECT COUNT(*) FROM reactions WHERE post_id = ? AND kind = 'like'`, postID).Scan(&likes)
	if err != nil {
		return
	}
	err = tx.QueryRow(`SELECT COUNT(*) FROM reactions WHERE post_id = ? AND kind = 'dislike'`, postID).Scan(&dislikes)
	if err != nil {
		return
	}

	var k string
	err = tx.QueryRow(`SELECT kind FROM reactions WHERE post_id = ? AND user_id = ?`, postID, userID).Scan(&k)
	if err == nil {
		youLiked = (k == "like")
		youDisliked = (k == "dislike")
		err = nil
	} else if err == sql.ErrNoRows {
		youLiked = false
		youDisliked = false
		err = nil
	}

	return
}

// GetReactionCounts returns like/dislike counts for a post.
func GetReactionCounts(db *sql.DB, postID int) (likes int, dislikes int, err error) {
	err = db.QueryRow(`SELECT COUNT(*) FROM reactions WHERE post_id = ? AND kind = 'like'`, postID).Scan(&likes)
	if err != nil {
		return
	}
	err = db.QueryRow(`SELECT COUNT(*) FROM reactions WHERE post_id = ? AND kind = 'dislike'`, postID).Scan(&dislikes)
	return
}

// GetUserReaction returns the reaction kind the user has on the post ("like","dislike" or "").
func GetUserReaction(db *sql.DB, userID, postID int) (kind string, err error) {
	err = db.QueryRow(`SELECT kind FROM reactions WHERE user_id = ? AND post_id = ?`, userID, postID).Scan(&kind)
	if err == sql.ErrNoRows {
		err = nil
		kind = ""
	}
	return
}

// -- User & session queries
func CreateUser(db *sql.DB, nickname string, age int, gender, firstName, lastName, email, hashedPassword string) error {
	_, err := db.Exec(`INSERT INTO users (nickname, age, gender, first_name, last_name, email, password) VALUES (?, ?, ?, ?, ?, ?, ?)`,
		nickname, age, gender, firstName, lastName, email, hashedPassword)
	return err
}

func GetUserIDAndHashByUsername(db *sql.DB, username string) (userID int, hash string, err error) {
	err = db.QueryRow(`SELECT id, password FROM users WHERE nickname = ? OR email = ?`, username, username).Scan(&userID, &hash)
	return
}

func UpsertSession(db *sql.DB, userID int, token string) error {
	// Single active session per user: invalidate older sessions.
	if _, err := db.Exec(`DELETE FROM sessions WHERE user_id = ?`, userID); err != nil {
		return err
	}
	_, err := db.Exec(`INSERT INTO sessions (token, user_id) VALUES (?, ?)`, token, userID)
	return err
}

func DeleteSessionByToken(db *sql.DB, token string) error {
	_, err := db.Exec(`DELETE FROM sessions WHERE token = ?`, token)
	return err
}

func GetNicknameBySessionToken(db *sql.DB, token string) (nickname string, err error) {
	err = db.QueryRow(`SELECT u.nickname FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`, token).Scan(&nickname)
	return
}

func GetUserIDBySessionToken(db *sql.DB, token string) (userID int, err error) {
	err = db.QueryRow(`SELECT user_id FROM sessions WHERE token = ?`, token).Scan(&userID)
	return
}

func IsUserSessionActive(db *sql.DB, userID int) (bool, error) {
	var exist int
	err := db.QueryRow(`SELECT 1 FROM sessions WHERE user_id = ? LIMIT 1`, userID).Scan(&exist)
	if err == sql.ErrNoRows {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	return exist == 1, nil
}

// -- Posts
type QueryPost struct {
	ID        int    `json:"id"`
	Nickname  string `json:"nickname"`
	Category  string `json:"category"`
	Title     string `json:"title"`
	Content   string `json:"content"`
	CreatedAt string `json:"createdAt"`
}

func GetPosts(db *sql.DB) ([]QueryPost, error) {
	rows, err := db.Query(`SELECT p.id, u.nickname, p.category, p.title, p.content, p.created_at FROM posts p JOIN users u ON u.id = p.user_id ORDER BY p.id DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var posts []QueryPost
	for rows.Next() {
		var p QueryPost
		if err := rows.Scan(&p.ID, &p.Nickname, &p.Category, &p.Title, &p.Content, &p.CreatedAt); err == nil {
			posts = append(posts, p)
		}
	}
	return posts, nil
}

// ExtendedPost includes reaction counts and whether the current user reacted.
type ExtendedPost struct {
	ID          int    `json:"id"`
	Nickname    string `json:"nickname"`
	Gender      string `json:"gender"`
	Category    string `json:"category"`
	Title       string `json:"title"`
	Content     string `json:"content"`
	CreatedAt   string `json:"createdAt"`
	Likes       int    `json:"likes"`
	Dislikes    int    `json:"dislikes"`
	YouLiked    bool   `json:"youLiked"`
	YouDisliked bool   `json:"youDisliked"`
}

// GetPostsWithReactions returns posts with aggregated reaction counts
// and whether the provided userID has liked/disliked each post.
// If userID == 0, YouLiked/YouDisliked will be false for all posts.
func GetPostsWithReactions(db *sql.DB, userID int) ([]ExtendedPost, error) {
	// aggregate reactions per post; subquery picks user's reaction if any
	rows, err := db.Query(`
    SELECT
      p.id, u.nickname, u.gender, p.category, p.title, p.content, p.created_at,
      COALESCE(SUM(CASE WHEN r.kind = 'like' THEN 1 ELSE 0 END), 0) AS likes,
      COALESCE(SUM(CASE WHEN r.kind = 'dislike' THEN 1 ELSE 0 END), 0) AS dislikes,
      (SELECT kind FROM reactions rr WHERE rr.user_id = ? AND rr.post_id = p.id LIMIT 1) as youkind
    FROM posts p
    JOIN users u ON u.id = p.user_id
    LEFT JOIN reactions r ON r.post_id = p.id
    GROUP BY p.id
    ORDER BY p.id DESC
  `, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []ExtendedPost
	for rows.Next() {
		var p ExtendedPost
		var youkind sql.NullString
		if err := rows.Scan(&p.ID, &p.Nickname, &p.Gender, &p.Category, &p.Title, &p.Content, &p.CreatedAt, &p.Likes, &p.Dislikes, &youkind); err == nil {
			if youkind.Valid {
				p.YouLiked = (youkind.String == "like")
				p.YouDisliked = (youkind.String == "dislike")
			}
			out = append(out, p)
		}
	}
	return out, nil
}

func GetUserGenderByID(db *sql.DB, userID int) (string, error) {
	var gender string
	err := db.QueryRow(`SELECT gender FROM users WHERE id = ?`, userID).Scan(&gender)
	return gender, err
}

func InsertPost(db *sql.DB, userID int, category, title, content string) (postID int64, nickname, createdAt string, err error) {
	res, err := db.Exec(`INSERT INTO posts (user_id, category, title, content) VALUES (?, ?, ?, ?)`, userID, category, title, content)
	if err != nil {
		return
	}
	postID, _ = res.LastInsertId()
	err = db.QueryRow(`SELECT u.nickname, p.created_at FROM posts p JOIN users u ON u.id = p.user_id WHERE p.id = ?`, postID).Scan(&nickname, &createdAt)
	if err != nil {
		return
	}
	return
}

// Comments
type Comment struct {
	ID        int    `json:"id"`
	PostID    int    `json:"postId"`
	UserID    int    `json:"userId"`
	Nickname  string `json:"nickname"`
	Gender    string `json:"gender"`
	Text      string `json:"text"`
	CreatedAt string `json:"createdAt"`
}

func CreateComment(db *sql.DB, userID, postID int, text string) (commentID int64, nickname, createdAt string, err error) {
	res, err := db.Exec(`INSERT INTO comments (post_id, user_id, text) VALUES (?, ?, ?)`, postID, userID, text)
	if err != nil {
		return
	}
	commentID, _ = res.LastInsertId()
	err = db.QueryRow(`SELECT u.nickname, c.created_at FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = ?`, commentID).Scan(&nickname, &createdAt)
	if err != nil {
		return
	}
	return
}

func GetCommentsForPost(db *sql.DB, postID int) ([]Comment, error) {
	rows, err := db.Query(`SELECT c.id, c.post_id, c.user_id, u.nickname, u.gender, c.text, c.created_at FROM comments c JOIN users u ON u.id = c.user_id WHERE c.post_id = ? ORDER BY c.id DESC`, postID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Comment
	for rows.Next() {
		var c Comment
		if err := rows.Scan(&c.ID, &c.PostID, &c.UserID, &c.Nickname, &c.Gender, &c.Text, &c.CreatedAt); err == nil {
			out = append(out, c)
		}
	}
	return out, nil
}

// --- Users list (for chat sidebar)
type SimpleUser struct {
	ID        int    `json:"id"`
	Nickname  string `json:"nickname"`
	HasUnread bool   `json:"hasUnread"`
	IsOnline  bool   `json:"isOnline"`
}

// ProfileUser contains basic details for the profile modal.
type ProfileUser struct {
	ID        int    `json:"id"`
	Nickname  string `json:"nickname"`
	Age       int    `json:"age"`
	Gender    string `json:"gender"`
	FirstName string `json:"firstName"`
	LastName  string `json:"lastName"`
}

// ProfilePost represents a user's post with reactions and comments.
type ProfilePost struct {
	ID        int       `json:"id"`
	Nickname  string    `json:"nickname"`
	Category  string    `json:"category"`
	Title     string    `json:"title"`
	Content   string    `json:"content"`
	CreatedAt string    `json:"createdAt"`
	Likes     int       `json:"likes"`
	Dislikes  int       `json:"dislikes"`
	Comments  []Comment `json:"comments"`
}

func GetUserProfile(db *sql.DB, userID int) (ProfileUser, error) {
	var u ProfileUser
	err := db.QueryRow(`
		SELECT id, nickname, age, gender, first_name, last_name
		FROM users
		WHERE id = ?
	`, userID).Scan(&u.ID, &u.Nickname, &u.Age, &u.Gender, &u.FirstName, &u.LastName)
	return u, err
}

func GetUserPostsWithComments(db *sql.DB, userID int) ([]ProfilePost, error) {
	rows, err := db.Query(`
		SELECT
			p.id, u.nickname, p.category, p.title, p.content, p.created_at,
			COALESCE(SUM(CASE WHEN r.kind = 'like' THEN 1 ELSE 0 END), 0) AS likes,
			COALESCE(SUM(CASE WHEN r.kind = 'dislike' THEN 1 ELSE 0 END), 0) AS dislikes
		FROM posts p
		JOIN users u ON u.id = p.user_id
		LEFT JOIN reactions r ON r.post_id = p.id
		WHERE p.user_id = ?
		GROUP BY p.id
		ORDER BY p.id DESC
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []ProfilePost
	for rows.Next() {
		var p ProfilePost
		if err := rows.Scan(&p.ID, &p.Nickname, &p.Category, &p.Title, &p.Content, &p.CreatedAt, &p.Likes, &p.Dislikes); err != nil {
			return nil, err
		}

		comments, err := GetCommentsForPost(db, p.ID)
		if err != nil {
			return nil, err
		}
		p.Comments = comments
		out = append(out, p)
	}

	return out, nil
}

func GetTotalLikesForUserPosts(db *sql.DB, userID int) (int, error) {
	var total int
	err := db.QueryRow(`
		SELECT COALESCE(SUM(CASE WHEN r.kind = 'like' THEN 1 ELSE 0 END), 0)
		FROM posts p
		LEFT JOIN reactions r ON r.post_id = p.id
		WHERE p.user_id = ?
	`, userID).Scan(&total)
	return total, err
}

// GetOnlineUserIDs returns a list of user IDs that have active sessions
func GetOnlineUserIDs(db *sql.DB) ([]int, error) {
	rows, err := db.Query(`
		SELECT DISTINCT user_id FROM sessions
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var onlineUserIDs []int
	for rows.Next() {
		var userID int
		if err := rows.Scan(&userID); err != nil {
			return nil, err
		}
		onlineUserIDs = append(onlineUserIDs, userID)
	}

	return onlineUserIDs, nil
}

func ListUsers(db *sql.DB, currentUserID int) ([]SimpleUser, error) {
	rows, err := db.Query(`
		SELECT u.id, u.nickname,
		       EXISTS (
		           SELECT 1
		           FROM messages m
		           JOIN chats c ON m.chat_id = c.id
		           WHERE m.sender_id = u.id
		             AND m.is_read = 0
		             AND (c.user1_id = ? OR c.user2_id = ?)
		       ) AS has_unread,
		       COALESCE(
		           (SELECT MAX(m.created_at) 
		            FROM messages m 
		            JOIN chats c ON m.chat_id = c.id 
		            WHERE (c.user1_id = ? AND c.user2_id = u.id) 
		               OR (c.user1_id = u.id AND c.user2_id = ?)), 
		           '1900-01-01'
		       ) AS last_message_time,
		       EXISTS (
		           SELECT 1 FROM messages m 
		           JOIN chats c ON m.chat_id = c.id 
		           WHERE (c.user1_id = ? AND c.user2_id = u.id) 
		              OR (c.user1_id = u.id AND c.user2_id = ?)
		       ) AS has_chat
		FROM users u
		WHERE u.id != ?
		ORDER BY has_chat DESC, last_message_time DESC, LOWER(u.nickname) ASC
	`, currentUserID, currentUserID, currentUserID, currentUserID, currentUserID, currentUserID, currentUserID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []SimpleUser
	for rows.Next() {
		var u SimpleUser
		var hasUnread int
		var lastMessageTime string
		var hasChat int
		if err := rows.Scan(&u.ID, &u.Nickname, &hasUnread, &lastMessageTime, &hasChat); err != nil {
			return nil, err
		}
		u.HasUnread = hasUnread == 1
		// ✅ use hub to check if user is online
		u.IsOnline = hub.IsUserOnline(u.ID)
		out = append(out, u)
	}

	return out, nil
}

// --- Chat + messages
func GetOrCreateChat(db *sql.DB, a, b int) (chatID int, err error) {
	// enforce ordering so (a,b) and (b,a) are same
	u1, u2 := a, b
	if u1 > u2 {
		u1, u2 = u2, u1
	}

	// try get existing
	err = db.QueryRow(`SELECT id FROM chats WHERE user1_id = ? AND user2_id = ?`, u1, u2).Scan(&chatID)
	if err == nil {
		return chatID, nil
	}
	if err != sql.ErrNoRows {
		return 0, err
	}

	// create
	res, err := db.Exec(`INSERT INTO chats (user1_id, user2_id) VALUES (?, ?)`, u1, u2)
	if err != nil {
		return 0, err
	}
	id64, _ := res.LastInsertId()
	return int(id64), nil
}

type ChatMessage struct {
	ID        int    `json:"id"`
	ChatID    int    `json:"chatId"`
	SenderID  int    `json:"senderId"`
	Text      string `json:"text"`
	CreatedAt string `json:"createdAt"`
	IsRead    int    `json:"IsRead"`
}

func GetMessages(db *sql.DB, chatID int) ([]ChatMessage, error) {
	rows, err := db.Query(`SELECT id, chat_id, sender_id, text, created_at FROM messages WHERE chat_id = ? ORDER BY id ASC`, chatID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []ChatMessage
	for rows.Next() {
		var m ChatMessage
		if err := rows.Scan(&m.ID, &m.ChatID, &m.SenderID, &m.Text, &m.CreatedAt); err == nil {
			out = append(out, m)
		}
	}
	return out, nil
}

func InsertMessage(db *sql.DB, chatID, senderID int, text string, isRead int) (ChatMessage, error) {
	res, err := db.Exec(
		`INSERT INTO messages (chat_id, sender_id, text, is_read)
		 VALUES (?, ?, ?, ?)`,
		chatID, senderID, text, isRead,
	)
	if err != nil {
		return ChatMessage{}, err
	}

	id64, _ := res.LastInsertId()

	var m ChatMessage
	err = db.QueryRow(
		`SELECT id, chat_id, sender_id, text, created_at, is_read
		 FROM messages WHERE id = ?`,
		id64,
	).Scan(&m.ID, &m.ChatID, &m.SenderID, &m.Text, &m.CreatedAt, &m.IsRead)

	return m, err
}

func MarkChatAsRead(db *sql.DB, chatID int, userID int) error {
	_, err := db.Exec(
		`UPDATE messages
		 SET is_read = 1
		 WHERE chat_id = ?
		 AND sender_id != ?`,
		chatID, userID,
	)
	return err
}
