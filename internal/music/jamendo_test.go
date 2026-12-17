package music

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestSearchMusicPreviewReturnsTrackAndLicenseLinks(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		query := r.URL.Query()
		if query.Get("client_id") != "test-client" ||
			query.Get("namesearch") != "Titre" ||
			query.Get("artist_name") != "Artiste" ||
			query.Get("audioformat") != "mp31" ||
			query.Get("include") != "licenses" {
			t.Errorf("unexpected Jamendo query: %v", query)
		}

		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"headers": map[string]string{"status": "success"},
			"results": []map[string]string{{
				"name":          "Titre",
				"artist_name":   "Artiste",
				"audio":         "https://prod-1.storage.jamendo.com/?trackid=123",
				"shareurl":      "https://www.jamendo.com/track/123",
				"license_ccurl": "http://creativecommons.org/licenses/by-nc/4.0/",
			}},
		})
	}))
	defer server.Close()

	preview, err := searchMusicPreview(
		context.Background(), server.Client(), server.URL, "test-client", " Titre ", " Artiste ",
	)
	if err != nil {
		t.Fatalf("searchMusicPreview() error = %v", err)
	}
	if preview.TrackTitle != "Titre" || preview.ArtistName != "Artiste" ||
		preview.AudioURL == "" || preview.TrackURL == "" || preview.LicenseURL == "" {
		t.Fatalf("incomplete preview response: %+v", preview)
	}
}

func TestSearchMusicPreviewReturnsNotFoundWhenThereAreNoUsableTracks(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"headers":{"status":"success"},"results":[]}`))
	}))
	defer server.Close()

	_, err := searchMusicPreview(context.Background(), server.Client(), server.URL, "test-client", "Titre", "Artiste")
	if !errors.Is(err, ErrMusicPreviewNotFound) {
		t.Fatalf("searchMusicPreview() error = %v, want %v", err, ErrMusicPreviewNotFound)
	}
}

func TestSearchMusicPreviewRequiresClientID(t *testing.T) {
	t.Setenv("JAMENDO_CLIENT_ID", "")

	_, err := SearchMusicPreview(context.Background(), "Titre", "Artiste")
	if !errors.Is(err, ErrJamendoClientIDMissing) {
		t.Fatalf("SearchMusicPreview() error = %v, want %v", err, ErrJamendoClientIDMissing)
	}
}
