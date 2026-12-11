package data

import (
	"context"
	"errors"

	game "NOPLP-Game/routes/pages"

	"github.com/jackc/pgx/v5"
)

func lookupUser(ctx context.Context, tx pgx.Tx, name string) *int {
	var id int
	if err := tx.QueryRow(ctx, `SELECT id FROM users WHERE username=$1`, name).Scan(&id); err != nil {
		return nil
	}
	return &id
}

// SaveDuel enregistre le duel terminé et met à jour les points, en une seule transaction.
func SaveDuel(ctx context.Context, s *game.GameSession) (int, error) {
	if Pool == nil {
		return 0, errors.New("base de données non connectée")
	}
	tx, err := Pool.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)

	winner := 0
	if s.Joueur1Score > s.Joueur2Score {
		winner = 1
	} else if s.Joueur2Score > s.Joueur1Score {
		winner = 2
	}

	// Si le pseudo correspond à un compte existant, on le rattache (nil sinon)
	mID := lookupUser(ctx, tx, s.MaestroName)
	cID := lookupUser(ctx, tx, s.ChallengerName)

	var duelID int
	err = tx.QueryRow(ctx, `
		INSERT INTO duels (maestro_id, maestro_name, challenger_id, challenger_name,
		                   maestro_score, challenger_score, winner)
		VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
		mID, s.MaestroName, cID, s.ChallengerName, s.Joueur1Score, s.Joueur2Score, winner,
	).Scan(&duelID)
	if err != nil {
		return 0, err
	}

	for _, t := range s.Turns {
		if _, err = tx.Exec(ctx,
			`INSERT INTO duel_turns (duel_id, turn_no, player, level, correct) VALUES ($1,$2,$3,$4,$5)`,
			duelID, t.No, t.Player, t.Level, t.Correct); err != nil {
			return 0, err
		}
	}

	players := []struct {
		id    *int
		score int
		won   bool
	}{
		{mID, s.Joueur1Score, winner == 1},
		{cID, s.Joueur2Score, winner == 2},
	}
	for _, p := range players {
		if p.id == nil {
			continue
		}
		won := 0
		if p.won {
			won = 1
		}
		if _, err = tx.Exec(ctx,
			`UPDATE users SET total_points = total_points + $1, duels_won = duels_won + $2 WHERE id = $3`,
			p.score, won, *p.id); err != nil {
			return 0, err
		}
	}

	return duelID, tx.Commit(ctx)
}
