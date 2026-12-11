package main

import (
	"NOPLP-Game/data"
	myhandlers "NOPLP-Game/handlers"
	"NOPLP-Game/routes"
	game "NOPLP-Game/routes/pages"
	"context"
	"fmt"

	"log"
	"net/http"

	"github.com/gorilla/handlers"
	"github.com/gorilla/mux"
	"github.com/joho/godotenv"
)

type core struct {
	port   string
	router *mux.Router
}

func (c *core) init() {
	c.port = "8080"
	c.router = mux.NewRouter()
	r := c.router.PathPrefix("/").Subrouter()

	routes.Init(c.router)

	fileServer := http.StripPrefix("/data/", http.FileServer(http.Dir("./data")))
	r.PathPrefix("/data/").Handler(fileServer)
	println("./data served")

	c.router.PathPrefix("/asset/").Handler(myhandlers.AssetHandler())
}

func main() {

	godotenv.Load()

	if err := data.Init(context.Background()); err != nil {
		log.Println("ATTENTION: BDD indisponible, les duels ne seront pas sauvegardés:", err)
	} else {
		defer data.Pool.Close()
	}

	if err := game.UpdateIndex(); err != nil {
		fmt.Println("Erreur initiale index.json:", err)
	}
	game.WatchIndex()
	server := new(core)
	server.init()

	println("Server runs on http://localhost:" + server.port)
	log.Fatal(
		http.ListenAndServe(":"+server.port,
			handlers.CORS(
				handlers.AllowedHeaders([]string{"X-Requested-With", "Content-Type", "Authorization"}),
				handlers.AllowedMethods([]string{"GET", "POST", "PUT", "DELETE", "HEAD", "OPTIONS"}),
				handlers.AllowedOrigins([]string{"*"}),
			)(server.router),
		),
	)
}
