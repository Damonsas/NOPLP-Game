package game

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode"

	"golang.org/x/text/unicode/norm"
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
		if len(s.sameSongWords) > 0 {
			s.startSameSongLocked()
		} else {
			s.Status = "finished"
		}
		return true, nil
	}
	s.CurrentPlayer = turnOrder[s.TurnIndex]
	s.Status = "choosing"
	return false, nil
}

func (s *GameSession) SetSameSongWords(words []string) {
	s.mu.Lock()
	defer s.mu.Unlock()

	s.sameSongWords = append([]string(nil), words...)
	s.SameSongWordCount = len(s.sameSongWords)
}

func (s *GameSession) startSameSongLocked() {
	s.SameSongFirstPlayer = 1
	if s.Joueur2Score > s.Joueur1Score {
		s.SameSongFirstPlayer = 2
	}
	s.CurrentPlayer = s.SameSongFirstPlayer
	s.SameSongWordIndex = 0
	s.Status = "same-song"
}

func normalizeLyricsWord(word string) string {
	word = strings.ReplaceAll(strings.ToLower(word), "œ", "oe")
	var normalized strings.Builder
	for _, character := range norm.NFD.String(word) {
		if unicode.Is(unicode.Mn, character) {
			continue
		}
		if unicode.IsLetter(character) || unicode.IsDigit(character) {
			normalized.WriteRune(character)
		}
	}
	return normalized.String()
}

func (s *GameSession) playerScore(player int) int {
	if player == 1 {
		return s.Joueur1Score
	}
	return s.Joueur2Score
}

func (s *GameSession) addPlayerPoint(player int) {
	if player == 1 {
		s.Joueur1Score++
	} else {
		s.Joueur2Score++
	}
}

func (s *GameSession) finishSameSongLocked(winner int) {
	s.SameSongWinner = winner
	s.Status = "finished"
}

func (s *GameSession) MissSameSongAttempt() error {
	s.mu.Lock()
	defer s.mu.Unlock()

	if s.Status != "same-song" {
		return errors.New("la même chanson n'est pas en cours")
	}

	if s.CurrentPlayer == s.SameSongFirstPlayer {
		secondPlayer := 3 - s.SameSongFirstPlayer
		s.CurrentPlayer = secondPlayer
		s.SameSongWordIndex = 0
		if s.playerScore(secondPlayer)+s.SameSongWordCount <= s.playerScore(s.SameSongFirstPlayer) {
			s.finishSameSongLocked(s.SameSongFirstPlayer)
		}
		return nil
	}

	s.finishSameSongLocked(s.SameSongFirstPlayer)
	return nil
}

func (s *GameSession) AnswerSameSong(words string) (correctWords int, expected string, fault bool, err error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	if s.Status != "same-song" {
		return 0, "", false, errors.New("la même chanson n'est pas en cours")
	}
	if s.SameSongWordIndex < 0 || s.SameSongWordIndex >= len(s.sameSongWords) {
		return 0, "", false, errors.New("aucun mot disponible dans la même chanson")
	}
	givenWords := strings.Fields(words)
	if len(givenWords) == 0 {
		return 0, "", false, errors.New("saisissez au moins un mot")
	}

	secondPlayer := 3 - s.SameSongFirstPlayer
	for _, givenWord := range givenWords {
		expected = s.sameSongWords[s.SameSongWordIndex]
		if normalizeLyricsWord(givenWord) != normalizeLyricsWord(expected) {
			fault = true
			if s.CurrentPlayer == s.SameSongFirstPlayer {
				s.CurrentPlayer = secondPlayer
				s.SameSongWordIndex = 0
				if s.playerScore(secondPlayer)+s.SameSongWordCount <= s.playerScore(s.SameSongFirstPlayer) {
					s.finishSameSongLocked(s.SameSongFirstPlayer)
				}
			} else {
				s.finishSameSongLocked(s.SameSongFirstPlayer)
			}
			return correctWords, expected, fault, nil
		}

		s.addPlayerPoint(s.CurrentPlayer)
		s.SameSongWordIndex++
		correctWords++

		if s.CurrentPlayer == s.SameSongFirstPlayer {
			if s.SameSongWordIndex == s.SameSongWordCount {
				s.finishSameSongLocked(s.SameSongFirstPlayer)
			}
		} else if s.playerScore(s.CurrentPlayer) > s.playerScore(s.SameSongFirstPlayer) {
			s.finishSameSongLocked(s.CurrentPlayer)
		} else if s.SameSongWordIndex == s.SameSongWordCount ||
			s.playerScore(s.CurrentPlayer)+s.SameSongWordCount-s.SameSongWordIndex <= s.playerScore(s.SameSongFirstPlayer) {
			s.finishSameSongLocked(s.SameSongFirstPlayer)
		}

		if s.Status == "finished" {
			return correctWords, "", false, nil
		}
	}
	return correctWords, "", false, nil
}

func (s *GameSession) SetSaved(id int) {
	s.mu.Lock()
	s.SavedDuelID = id
	s.mu.Unlock()
}

func (s *GameSession) IsFinished() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.Status == "finished"
}
