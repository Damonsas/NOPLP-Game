package game

import (
	"fmt"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestCreateGameSessionRendersSameSongControls(t *testing.T) {
	originalDuels := duels
	duels = []Duel{{
		ID:   987654,
		Name: "Test",
		Points: map[string]PointLevel{
			"50": {}, "40": {}, "30": {}, "20": {}, "10": {},
		},
	}}
	session := NewSession("Maestro", "Challenger")
	session.DuelID = 987654
	t.Cleanup(func() {
		duels = originalDuels
		sessionsMu.Lock()
		delete(gameSessions, session.ID)
		sessionsMu.Unlock()
	})

	request := httptest.NewRequest("GET", fmt.Sprintf("/duel-game?id=%d&session=%s", session.DuelID, session.ID), nil)
	response := httptest.NewRecorder()
	CreateGameSession(response, request)

	if response.Code != 200 {
		t.Fatalf("CreateGameSession() status = %d, want 200: %s", response.Code, response.Body.String())
	}
	for _, expected := range []string{
		`id="turn-scores"`,
		`id="same-song-controls"`,
		`id="same-song-submit"`,
		`id="start-same-song"`,
	} {
		if !strings.Contains(response.Body.String(), expected) {
			t.Errorf("rendered session is missing %q", expected)
		}
	}
}
