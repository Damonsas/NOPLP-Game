package music

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"
)

const jamendoTrackSearchURL = "https://api.jamendo.com/v3.0/tracks/"

var (
	ErrJamendoClientIDMissing = errors.New("JAMENDO_CLIENT_ID non définie")
	ErrMusicPreviewNotFound   = errors.New("aucun aperçu Jamendo trouvé")
)

type MusicPreview struct {
	TrackTitle string `json:"trackTitle"`
	ArtistName string `json:"artistName"`
	AudioURL   string `json:"audioUrl"`
	TrackURL   string `json:"trackUrl"`
	LicenseURL string `json:"licenseUrl"`
}

type jamendoResponse struct {
	Headers struct {
		Status       string `json:"status"`
		ErrorMessage string `json:"error_message"`
	} `json:"headers"`
	Results []struct {
		Name       string `json:"name"`
		ArtistName string `json:"artist_name"`
		Audio      string `json:"audio"`
		ShareURL   string `json:"shareurl"`
		LicenseURL string `json:"license_ccurl"`
	} `json:"results"`
}

func SearchMusicPreview(ctx context.Context, title, artist string) (MusicPreview, error) {
	clientID := strings.TrimSpace(os.Getenv("JAMENDO_CLIENT_ID"))
	if clientID == "" {
		return MusicPreview{}, ErrJamendoClientIDMissing
	}

	client := &http.Client{Timeout: 8 * time.Second}
	return searchMusicPreview(ctx, client, jamendoTrackSearchURL, clientID, title, artist)
}

func searchMusicPreview(
	ctx context.Context,
	client *http.Client,
	endpoint, clientID, title, artist string,
) (MusicPreview, error) {
	query := url.Values{
		"client_id":   {clientID},
		"format":      {"json"},
		"namesearch":  {strings.TrimSpace(title)},
		"artist_name": {strings.TrimSpace(artist)},
		"audioformat": {"mp31"},
		"include":     {"licenses"},
		"limit":       {"5"},
	}

	request, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint+"?"+query.Encode(), nil)
	if err != nil {
		return MusicPreview{}, fmt.Errorf("créer la requête Jamendo: %w", err)
	}

	response, err := client.Do(request)
	if err != nil {
		return MusicPreview{}, fmt.Errorf("requête Jamendo: %w", err)
	}
	defer response.Body.Close()

	if response.StatusCode != http.StatusOK {
		return MusicPreview{}, fmt.Errorf("Jamendo a répondu avec le statut %d", response.StatusCode)
	}

	var result jamendoResponse
	if err := json.NewDecoder(io.LimitReader(response.Body, 1<<20)).Decode(&result); err != nil {
		return MusicPreview{}, fmt.Errorf("décoder la réponse Jamendo: %w", err)
	}
	if result.Headers.Status != "" && result.Headers.Status != "success" {
		return MusicPreview{}, fmt.Errorf("erreur de recherche Jamendo: %s", result.Headers.ErrorMessage)
	}

	for _, track := range result.Results {
		if track.Name == "" || track.ArtistName == "" ||
			!isJamendoAudioURL(track.Audio) || !isJamendoTrackURL(track.ShareURL) ||
			!isCreativeCommonsURL(track.LicenseURL) {
			continue
		}

		return MusicPreview{
			TrackTitle: track.Name,
			ArtistName: track.ArtistName,
			AudioURL:   track.Audio,
			TrackURL:   track.ShareURL,
			LicenseURL: track.LicenseURL,
		}, nil
	}

	return MusicPreview{}, ErrMusicPreviewNotFound
}

func isJamendoAudioURL(rawURL string) bool {
	parsed, err := url.Parse(rawURL)
	return err == nil && parsed.Scheme == "https" &&
		(strings.EqualFold(parsed.Hostname(), "jamendo.com") ||
			strings.HasSuffix(strings.ToLower(parsed.Hostname()), ".jamendo.com"))
}

func isJamendoTrackURL(rawURL string) bool {
	parsed, err := url.Parse(rawURL)
	return err == nil && parsed.Scheme == "https" &&
		(strings.EqualFold(parsed.Hostname(), "jamendo.com") ||
			strings.EqualFold(parsed.Hostname(), "www.jamendo.com"))
}

func isCreativeCommonsURL(rawURL string) bool {
	parsed, err := url.Parse(rawURL)
	return err == nil && (parsed.Scheme == "https" || parsed.Scheme == "http") &&
		strings.EqualFold(parsed.Hostname(), "creativecommons.org")
}
