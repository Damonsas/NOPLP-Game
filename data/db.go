package data

import (
	"context"
	"fmt"
	"os"

	"github.com/jackc/pgx/v5/pgxpool"
)

var Pool *pgxpool.Pool

func Init(ctx context.Context) error {
	url := os.Getenv("DATABASE_URL")
	if url == "" {
		return fmt.Errorf("DATABASE_URL non définie")
	}
	p, err := pgxpool.New(ctx, url)
	if err != nil {
		return err
	}
	if err := p.Ping(ctx); err != nil {
		return err
	}
	Pool = p
	return nil
}
