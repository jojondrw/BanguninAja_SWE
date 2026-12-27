package location

import (
	"fmt"
	"slices"

	"github.com/google/uuid"
)

const (
	minimumScore          = 50
	lowScoreBelow         = 35
	highScoreFrom         = 65
	physicalStudyBelow    = 34
	physicalDimensionCode = "fisik_lingkungan"
	outsideCoverageCode   = "di_luar_cakupan_data"
)

const (
	bandLow          = "Rendah"
	bandBelowMinimum = "Di bawah minimum"
	bandAdequate     = "Cukup"
	bandHigh         = "Tinggi"
)

const (
	verdictMeetsMinimum = "Memenuhi skor minimum"
	verdictNeedsStudy   = "Perlu kajian risiko fisik"
	verdictBelowMinimum = "Belum memenuhi skor minimum"
	verdictUnassessable = "Belum bisa disimpulkan"
)

func scoreBand(score int) string {
	switch {
	case score < lowScoreBelow:
		return bandLow
	case score < minimumScore:
		return bandBelowMinimum
	case score < highScoreFrom:
		return bandAdequate
	default:
		return bandHigh
	}
}

func suitabilityVerdict(location SavedLocation, physicalScore *int) string {
	switch {
	case location.ScoreSimulated || isOutsideCoverage(location):
		return verdictUnassessable
	case location.Score < minimumScore:
		return verdictBelowMinimum
	case physicalScore == nil || *physicalScore < physicalStudyBelow:
		return verdictNeedsStudy
	default:
		return verdictMeetsMinimum
	}
}

func isOutsideCoverage(location SavedLocation) bool {
	return slices.ContainsFunc(decodeRiskFlags(location.RiskFlags), func(flag RiskFlag) bool {
		return flag.Code == outsideCoverageCode
	})
}

func physicalScoreOf(dimensions []DimensionLabel, values map[uuid.UUID]int) *int {
	for _, dimension := range dimensions {
		if dimension.Code != physicalDimensionCode {
			continue
		}
		if value, ok := values[dimension.ID]; ok {
			return &value
		}
	}
	return nil
}

func minimumScoreText() string {
	return fmt.Sprintf("%s, dan skor Fisik & Lingkungan minimal %d", scoreText(minimumScore), physicalStudyBelow)
}

func suitabilityGuideText() string {
	return fmt.Sprintf("Skor minimum %d diambil dari titik tengah (median) skor titik sampel nasional, yaitu 51 sampai 52 "+
		"di semua profil bangunan. Kategori: di bawah %d rendah, %d–%d di bawah minimum, %d–%d cukup, %d ke atas tinggi. "+
		"Skor Fisik & Lingkungan di bawah %d berarti lokasi perlu kajian risiko fisik walaupun skor keseluruhannya cukup. "+
		"Batas ini menunjukkan posisi relatif terhadap titik lain, bukan jaminan keberhasilan bisnis.",
		minimumScore, lowScoreBelow, lowScoreBelow, minimumScore-1, minimumScore, highScoreFrom-1, highScoreFrom, physicalStudyBelow)
}
