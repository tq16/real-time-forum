package main

import (
	"net/http"
	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool { return true }, // dev only
}

func wsHandler(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}

	// register client
	hub.Add(conn)

	// wait until disconnect
	for {
		if _, _, err := conn.ReadMessage(); err != nil {
			hub.Remove(conn)
			conn.Close()
			break
		}
	}
}
