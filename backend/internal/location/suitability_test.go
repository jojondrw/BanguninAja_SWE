package location

import (
	"strings"
	"testing"
)

func TestScoreBandBoundaries(t *testing.T) {
	cases := map[int]string{
		0: bandLow, 34: bandLow, 35: bandBelowMinimum, 49: bandBelowMinimum,
		50: bandAdequate, 64: bandAdequate, 65: bandHigh, 100: bandHigh,
	}
	for score, want := range cases {
		if got := scoreBand(score); got != want {
			t.Errorf("score %d: got %q, want %q", score, got, want)
		}
	}
}

func TestSuitabilityVerdict(t *testing.T) {
	physical := func(value int) *int { return &value }
	outside := stored(`[{"code":"di_luar_cakupan_data","severity":"high","message":"Di luar cakupan."}]`)
	cases := []struct {
		name     string
		location SavedLocation
		physical *int
		want     string
	}{
		{"below minimum", SavedLocation{Score: 49}, physical(90), verdictBelowMinimum},
		{"at minimum", SavedLocation{Score: 50}, physical(34), verdictMeetsMinimum},
		{"good score on risky land", SavedLocation{Score: 80}, physical(33), verdictNeedsStudy},
		{"physical score missing", SavedLocation{Score: 80}, nil, verdictNeedsStudy},
		{"below minimum on risky land", SavedLocation{Score: 20}, physical(10), verdictBelowMinimum},
		{"simulated", SavedLocation{Score: 80, ScoreSimulated: true}, physical(90), verdictUnassessable},
		{"outside data coverage", SavedLocation{Score: 80, RiskFlags: outside}, physical(50), verdictUnassessable},
	}
	for _, test := range cases {
		t.Run(test.name, func(t *testing.T) {
			if got := suitabilityVerdict(test.location, test.physical); got != test.want {
				t.Fatalf("got %q, want %q", got, test.want)
			}
		})
	}
}

func TestSiteDocumentStatesTheMinimumScore(t *testing.T) {
	report := fullSiteReport()
	report.Scores[0].Value = 20
	document := newSiteDocument(report)

	score := sectionTitled(t, document, "Skor kelayakan")
	expectations := map[string]string{
		"Kategori skor": bandHigh,
		"Kesimpulan":    verdictNeedsStudy,
		"Batas minimum": "50 dari 100, dan skor Fisik & Lingkungan minimal 34",
	}
	for label, want := range expectations {
		if got := fieldValue(t, score, label); got != want {
			t.Errorf("%s: got %q, want %q", label, got, want)
		}
	}
	guide := strings.Join(sectionTitled(t, document, "Cara membaca skor").Paragraphs, " ")
	if !strings.Contains(guide, "35–49 di bawah minimum, 50–64 cukup") {
		t.Fatalf("reading guide does not explain the bands: %s", guide)
	}
}
