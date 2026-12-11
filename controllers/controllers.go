package controllers

import (
	"NOPLP-Game/data"
	game "NOPLP-Game/routes/pages"
	"encoding/json"
	"html/template"
	"log"
	"net/http"

	"github.com/gorilla/mux"
)

func Index(w http.ResponseWriter, r *http.Request) {
	log.Printf("%s %s", r.Method, r.URL.Path)
	http.ServeFile(w, r, "index.html")

}
func WelcomeHandler(w http.ResponseWriter, r *http.Request) {
	log.Println("Welcome handler called")
	name := r.URL.Query().Get("name")
	if name == "" {
		name = "Visiteur"
	}
	tmpl := template.Must(template.ParseFiles("routes/pages/welcome.html"))
	tmpl.Execute(w, name)

}
func DuelpageHandler(w http.ResponseWriter, r *http.Request) {
	log.Println("Duel page called")

	data := game.ChallengernameData{}

	cname := r.FormValue("cname")
	name := r.FormValue("name")
	data.Cname = cname
	data.Maestro = name

	if cname != "" {
		data.Message1 = data.Cname

	} else {
		data.Message1 = "Challenger"
	}
	if name != "" {
		data.Message2 = data.Maestro
		data.Maestro = name
	} else {
		data.Message2 = "Visiteur"
	}
	s := game.NewSession(data.Message2, data.Message1) // maestro, challenger
	data.SessionID = s.ID

	tmpl := template.Must(template.ParseFiles("routes/pages/duel.html"))
	tmpl.Execute(w, data)
}

func SoloHandler(w http.ResponseWriter, r *http.Request) {
	log.Printf("%s %s", r.Method, r.URL.Path)
	http.ServeFile(w, r, "routes/pages/solo.html")
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(v)
}

func StateHandler(w http.ResponseWriter, r *http.Request) {
	s := game.GetSession(mux.Vars(r)["id"])
	if s == nil {
		http.Error(w, "session introuvable", http.StatusNotFound)
		return
	}
	writeJSON(w, s)
}

func ChooseHandler(w http.ResponseWriter, r *http.Request) {
	s := game.GetSession(mux.Vars(r)["id"])
	if s == nil {
		http.Error(w, "session introuvable", http.StatusNotFound)
		return
	}
	var req struct {
		Level int `json:"level"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "requête invalide", http.StatusBadRequest)
		return
	}
	if err := s.ChooseLevel(req.Level); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	writeJSON(w, s)
}

func AnswerHandler(w http.ResponseWriter, r *http.Request) {
	s := game.GetSession(mux.Vars(r)["id"])
	if s == nil {
		http.Error(w, "session introuvable", http.StatusNotFound)
		return
	}
	var req struct {
		Correct bool `json:"correct"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "requête invalide", http.StatusBadRequest)
		return
	}
	finished, err := s.Answer(req.Correct)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if finished {
		id, err := data.SaveDuel(r.Context(), s)
		if err != nil {
			log.Println("Erreur sauvegarde duel:", err)
		} else {
			s.SetSaved(id)
		}
	}
	writeJSON(w, s)
}
