package routes

import (
	"NOPLP-Game/controllers"
	game "NOPLP-Game/routes/pages"
	"net/http"

	"github.com/gorilla/mux"
)

func Init(r *mux.Router) {
	r.HandleFunc("/", controllers.Index).Methods("GET")
	r.HandleFunc("/welcome", controllers.WelcomeHandler).Methods("GET")
	r.HandleFunc("/duel", controllers.DuelpageHandler).Methods("GET", "POST")
	r.HandleFunc("/solo", controllers.SoloHandler).Methods("GET")

	r.HandleFunc("/api/duel/{id}/state", controllers.StateHandler).Methods("GET")
	r.HandleFunc("/api/duel/{id}/choose", controllers.ChooseHandler).Methods("POST")
	r.HandleFunc("/api/duel/{id}/answer", controllers.AnswerHandler).Methods("POST")

	game.SetupDuelRoutes(r)

	game.SetupSoloRoutes(r)

	r.PathPrefix("/asset/").Handler(http.StripPrefix("/asset/", http.FileServer(http.Dir("asset"))))

}
