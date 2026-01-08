package main

import (
	"sync"

	"github.com/gorilla/websocket"
)

type Hub struct {
	clients map[int]map[*websocket.Conn]bool // userID -> conns
	mu      sync.Mutex
}

var hub = &Hub{
	clients: make(map[int]map[*websocket.Conn]bool),
}

func (h *Hub) Add(userID int, c *websocket.Conn) {
	h.mu.Lock()
	defer h.mu.Unlock()

	if h.clients[userID] == nil {
		h.clients[userID] = make(map[*websocket.Conn]bool)
	}
	h.clients[userID][c] = true
}

func (h *Hub) Remove(userID int, c *websocket.Conn) {
	h.mu.Lock()
	defer h.mu.Unlock()

	if h.clients[userID] != nil {
		delete(h.clients[userID], c)
		if len(h.clients[userID]) == 0 {
			delete(h.clients, userID)
		}
	}
}

func (h *Hub) SendTo(userID int, v any) {
	h.mu.Lock()
	defer h.mu.Unlock()

	for c := range h.clients[userID] {
		if err := c.WriteJSON(v); err != nil {
			c.Close()
			delete(h.clients[userID], c)
		}
	}
}

func (h *Hub) Broadcast(v any) {
	h.mu.Lock()
	defer h.mu.Unlock()

	for _, conns := range h.clients {
		for c := range conns {
			if err := c.WriteJSON(v); err != nil {
				c.Close()
				delete(conns, c)
			}
		}
	}
}

// IsUserOnline checks if a user has any active connections
func (h *Hub) IsUserOnline(userID int) bool {
	h.mu.Lock()
	defer h.mu.Unlock()

	return len(h.clients[userID]) > 0
}

// GetOnlineUsers returns a list of currently online user IDs
func (h *Hub) GetOnlineUsers() []int {
	h.mu.Lock()
	defer h.mu.Unlock()

	var onlineUsers []int
	for userID := range h.clients {
		if len(h.clients[userID]) > 0 {
			onlineUsers = append(onlineUsers, userID)
		}
	}
	return onlineUsers
}
