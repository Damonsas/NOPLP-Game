package game

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"slices"
	"sync"
	"time"
)

var levels = []int{50, 40, 30, 20, 10}
var turnOrder = []int{1, 2, 1, 2} // maestro, challenger, maestro, challenger

type Turn struct {
	No      int  `json:"no"`
	Player  int  `json:"player"`
	Level   int  `json:"level"`
	Correct bool `json:"correct"`
}

var sessionsMu sync.RWMutex

func NewSession(maestro, challenger string) *GameSession {
	b := make([]byte, 8)
	rand.Read(b)
	s := &GameSession{
		ID:             hex.EncodeToString(b),
		MaestroName:    maestro,
		ChallengerName: challenger,
		UsedLevels:     map[int]bool{},
		Turns:          []Turn{},
		CurrentPlayer:  turnOrder[0],
		StartedAt:      time.Now(),
		Status:         "choosing",
	}
	sessionsMu.Lock()
	gameSessions[s.ID] = s
	sessionsMu.Unlock()
	return s
}

func GetSession(id string) *GameSession {
	sessionsMu.RLock()
	defer sessionsMu.RUnlock()
	return gameSessions[id]
}

// Le joueur qui choisit est déterminé PAR LE SERVEUR (turnOrder), pas par le client.
func (s *GameSession) ChooseLevel(level int) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	if s.Status != "choosing" {
		return errors.New("ce n'est pas le moment de choisir un palier")
	}
	if !slices.Contains(levels, level) {
		return errors.New("palier invalide")
	}
	if s.UsedLevels[level] { // palier déjà pris par l'autre joueur (réussi ou non)
		return errors.New("palier déjà joué")
	}
	s.UsedLevels[level] = true
	s.PendingLevel = level
	s.Status = "answering"
	return nil
}

func (s *GameSession) Answer(correct bool) (finished bool, err error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	if s.Status != "answering" {
		return false, errors.New("aucun palier en cours")
	}
	player := turnOrder[s.TurnIndex]
	if correct {
		if player == 1 {
			s.Joueur1Score += s.PendingLevel
		} else {
			s.Joueur2Score += s.PendingLevel
		}
	}
	s.Turns = append(s.Turns, Turn{s.TurnIndex + 1, player, s.PendingLevel, correct})
	s.PendingLevel = 0
	s.TurnIndex++

	if s.TurnIndex >= len(turnOrder) {
		s.Status = "finished"
		return true, nil
	}
	s.CurrentPlayer = turnOrder[s.TurnIndex]
	s.Status = "choosing"
	return false, nil
}

func (s *GameSession) SetSaved(id int) {
	s.mu.Lock()
	s.SavedDuelID = id
	s.mu.Unlock()
}
