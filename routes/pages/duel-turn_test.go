package game

import (
	"os"
	"testing"
)

func TestParseSameSongWordsUsesTimestampsAndSupportsMissingOnes(t *testing.T) {
	timedLyrics := []byte(`{"parole":{"refrain":[{"time":"00:02.00","text":"Été l'amour"}],"couplet":[{"time":"00:01.00","text":"Moi!"}]}}`)
	words, err := parseSameSongWords(timedLyrics, "timed fixture")
	if err != nil {
		t.Fatalf("parseSameSongWords() error = %v", err)
	}
	if len(words) != 3 || words[0] != "Moi!" || words[1] != "Été" || words[2] != "l'amour" {
		t.Fatalf("unexpected chronological words: %#v", words)
	}

	untimedLyrics := []byte(`{"parole":{"couplet1":[{"time":"","text":"C'est ici"}],"refrain1":[{"time":"","text":"La suite"}]}}`)
	words, err = parseSameSongWords(untimedLyrics, "untimed fixture")
	if err != nil {
		t.Fatalf("parseSameSongWords() with empty timestamps error = %v", err)
	}
	if len(words) != 4 || words[0] != "C'est" || words[2] != "La" {
		t.Fatalf("untimed section order was not preserved: %#v", words)
	}
}

func TestParseSameSongWordsHandlesProjectLyricsFiles(t *testing.T) {
	for _, file := range []string{
		"../../data/paroledata/Alizé - Moi Lolita.json",
		"../../data/paroledata/Anais Delva - 1,2,3.json",
	} {
		content, err := os.ReadFile(file)
		if err != nil {
			t.Fatalf("read lyrics fixture %q: %v", file, err)
		}
		words, err := parseSameSongWords(content, file)
		if err != nil {
			t.Fatalf("parse lyrics fixture %q: %v", file, err)
		}
		if len(words) == 0 {
			t.Errorf("lyrics fixture %q produced no words", file)
		}
	}
}

func TestLastTurnStartsSameSongWithLeadingPlayer(t *testing.T) {
	session := &GameSession{
		Status:        "answering",
		TurnIndex:     3,
		CurrentPlayer: 2,
		PendingLevel:  10,
		Joueur1Score:  12,
		Joueur2Score:  20,
	}
	session.SetSameSongWords([]string{"moi", "lolita"})

	finished, err := session.Answer(false)
	if err != nil {
		t.Fatalf("Answer() error = %v", err)
	}
	if !finished {
		t.Fatal("Answer() should report the end of the point turns")
	}
	if session.Status != "same-song" || session.CurrentPlayer != 2 || session.SameSongWordCount != 2 {
		t.Fatalf("unexpected same-song start state: status=%q player=%d words=%d",
			session.Status, session.CurrentPlayer, session.SameSongWordCount)
	}
}

func TestSameSongAwardsPointsAndStopsIfSecondCannotCatchUp(t *testing.T) {
	session := &GameSession{
		Status:              "same-song",
		CurrentPlayer:       1,
		SameSongFirstPlayer: 1,
		SameSongWordCount:   2,
		Joueur1Score:        10,
		Joueur2Score:        9,
		sameSongWords:       []string{"moi", "lolita"},
	}

	correctWords, _, fault, err := session.AnswerSameSong("moi")
	if err != nil || correctWords != 1 || fault {
		t.Fatalf("first word should be correct, got correctWords=%d fault=%v err=%v", correctWords, fault, err)
	}
	if session.Joueur1Score != 11 {
		t.Fatalf("first player's score = %d, want 11", session.Joueur1Score)
	}

	correctWords, _, fault, err = session.AnswerSameSong("faux")
	if err != nil || correctWords != 0 || !fault {
		t.Fatalf("wrong word should end the first run, got correctWords=%d fault=%v err=%v", correctWords, fault, err)
	}
	if session.Status != "finished" || session.SameSongWinner != 1 {
		t.Fatalf("first player should win when the second can only tie: status=%q winner=%d",
			session.Status, session.SameSongWinner)
	}
}

func TestSameSongAllowsSecondPlayerToOvertake(t *testing.T) {
	session := &GameSession{
		Status:              "same-song",
		CurrentPlayer:       1,
		SameSongFirstPlayer: 1,
		SameSongWordCount:   3,
		Joueur1Score:        10,
		Joueur2Score:        8,
		sameSongWords:       []string{"moi", "lolita", "danse"},
	}

	correctWords, _, fault, err := session.AnswerSameSong("faux")
	if err != nil || correctWords != 0 || !fault || session.CurrentPlayer != 2 || session.Status != "same-song" {
		t.Fatalf("second player should get a chance, got words=%d fault=%v player=%d status=%q err=%v",
			correctWords, fault, session.CurrentPlayer, session.Status, err)
	}

	correctWords, _, fault, err = session.AnswerSameSong("moi lolita danse")
	if err != nil || correctWords != 3 || fault {
		t.Fatalf("second player should correctly sing all words, got words=%d fault=%v err=%v",
			correctWords, fault, err)
	}
	if session.Status != "finished" || session.SameSongWinner != 2 || session.Joueur2Score != 11 {
		t.Fatalf("second player should win after passing the score: status=%q winner=%d score=%d",
			session.Status, session.SameSongWinner, session.Joueur2Score)
	}
}

func TestMissedSameSongPhrasesPassAttemptToSecondPlayer(t *testing.T) {
	session := &GameSession{
		Status:              "same-song",
		CurrentPlayer:       1,
		SameSongFirstPlayer: 1,
		SameSongWordIndex:   4,
		SameSongWordCount:   3,
		Joueur1Score:        10,
		Joueur2Score:        8,
	}

	if err := session.MissSameSongAttempt(); err != nil {
		t.Fatalf("MissSameSongAttempt() error = %v", err)
	}
	if session.Status != "same-song" || session.CurrentPlayer != 2 || session.SameSongWordIndex != 0 {
		t.Fatalf("missed first attempt should pass play to player 2: status=%q player=%d index=%d",
			session.Status, session.CurrentPlayer, session.SameSongWordIndex)
	}

	if err := session.MissSameSongAttempt(); err != nil {
		t.Fatalf("MissSameSongAttempt() for second player error = %v", err)
	}
	if session.Status != "finished" || session.SameSongWinner != 1 {
		t.Fatalf("missed second attempt should finish with player 1 winning: status=%q winner=%d",
			session.Status, session.SameSongWinner)
	}
}

func TestMissedSameSongAttemptStopsWhenSecondPlayerCannotOvertake(t *testing.T) {
	session := &GameSession{
		Status:              "same-song",
		CurrentPlayer:       1,
		SameSongFirstPlayer: 1,
		SameSongWordCount:   3,
		Joueur1Score:        10,
		Joueur2Score:        7,
	}

	if err := session.MissSameSongAttempt(); err != nil {
		t.Fatalf("MissSameSongAttempt() error = %v", err)
	}
	if session.Status != "finished" || session.SameSongWinner != 1 {
		t.Fatalf("second player cannot overtake, expected player 1 to win: status=%q winner=%d",
			session.Status, session.SameSongWinner)
	}
}
