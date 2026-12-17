package controllers

import (
	"NOPLP-Game/data"
	musicAPI "NOPLP-Game/internal/music"
	game "NOPLP-Game/routes/pages"
	"encoding/json"
	"errors"
	"html/template"
	"log"
	"net/http"
	"strings"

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
	if finished && s.IsFinished() {
		saveFinishedDuel(r, s)
	}
	writeJSON(w, s)
}

func SameSongAnswerHandler(w http.ResponseWriter, r *http.Request) {
	s := game.GetSession(mux.Vars(r)["id"])
	if s == nil {
		http.Error(w, "session introuvable", http.StatusNotFound)
		return
	}

	var req struct {
		Word string `json:"word"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "requête invalide", http.StatusBadRequest)
		return
	}

	correctWords, expected, fault, err := s.AnswerSameSong(req.Word)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if s.IsFinished() {
		saveFinishedDuel(r, s)
	}
	writeJSON(w, map[string]interface{}{
		"session":      s,
		"correctWords": correctWords,
		"fault":        fault,
		"expected":     expected,
	})
}

func SameSongMissHandler(w http.ResponseWriter, r *http.Request) {
	s := game.GetSession(mux.Vars(r)["id"])
	if s == nil {
		http.Error(w, "session introuvable", http.StatusNotFound)
		return
	}

	if err := s.MissSameSongAttempt(); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if s.IsFinished() {
		saveFinishedDuel(r, s)
	}
	writeJSON(w, s)
}

func MusicPreviewHandler(w http.ResponseWriter, r *http.Request) {
	title := strings.TrimSpace(r.URL.Query().Get("title"))
	artist := strings.TrimSpace(r.URL.Query().Get("artist"))
	if title == "" || artist == "" || len(title) > 200 || len(artist) > 200 {
		http.Error(w, "Titre et artiste valides requis", http.StatusBadRequest)
		return
	}

	preview, err := musicAPI.SearchMusicPreview(r.Context(), title, artist)
	if err != nil {
		switch {
		case errors.Is(err, musicAPI.ErrJamendoClientIDMissing):
			http.Error(w, err.Error(), http.StatusServiceUnavailable)
		case errors.Is(err, musicAPI.ErrMusicPreviewNotFound):
			http.Error(w, err.Error(), http.StatusNotFound)
		default:
			log.Printf("Erreur de recherche d'aperçu Jamendo: %v", err)
			http.Error(w, "Le service d'aperçu musical est indisponible", http.StatusBadGateway)
		}
		return
	}

	writeJSON(w, preview)
}

func saveFinishedDuel(r *http.Request, s *game.GameSession) {
	id, err := data.SaveDuel(r.Context(), s)
	if err != nil {
		log.Println("Erreur sauvegarde duel:", err)
		return
	}
	s.SetSaved(id)
}
