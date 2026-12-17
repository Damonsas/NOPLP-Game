package game

import "testing"

func TestDuelmemechansonMasksEightyPercentAndCountsUnicodeCharacters(t *testing.T) {
	got := Duelmemechanson([]string{"Été hello", "salut amour soleil"})
	want := "███ █████ █████ █████ soleil"

	if got != want {
		t.Errorf("Duelmemechanson() = %q, want %q", got, want)
	}
}

func TestDuelmemechansonHandlesEmptyLyrics(t *testing.T) {
	if got := Duelmemechanson(nil); got != "" {
		t.Errorf("Duelmemechanson(nil) = %q, want an empty string", got)
	}
}
