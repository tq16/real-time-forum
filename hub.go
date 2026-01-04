package main

import (
	"sync"
	"github.com/gorilla/websocket"
)

// global websocket hub
type Hub struct {
	clients map[*websocket.Conn]bool
	mu      sync.Mutex
}

// create one shared hub instance
var hub = &Hub{
	clients: make(map[*websocket.Conn]bool),
}

// add client
func (h *Hub) Add(c *websocket.Conn) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.clients[c] = true
}

// remove client
func (h *Hub) Remove(c *websocket.Conn) {
	h.mu.Lock()
	defer h.mu.Unlock()
	delete(h.clients, c)
}

// broadcast JSON to all clients
// we can call the borodcast function when any post is created 
func (h *Hub) Broadcast(v any) {
	h.mu.Lock()
	defer h.mu.Unlock()

	for c := range h.clients {
		if err := c.WriteJSON(v); err != nil {
			c.Close()
			delete(h.clients, c)
		}
	}
}
