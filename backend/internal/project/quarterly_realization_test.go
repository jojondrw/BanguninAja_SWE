package project

import (
	"context"
	"testing"

	"github.com/google/uuid"
)

func TestQuarterlyRealizationFillsGapsAndCarriesTheBalance(t *testing.T) {
	repository, evaluator := evaluationFixture(statusOngoing)
	repository.quarters = []QuarterTotal{
		{Year: 2025, Quarter: 4, Received: 500, Realized: 100},
		{Year: 2026, Quarter: 2, Realized: 450},
	}
	rows, err := evaluator.QuarterlyRealization(context.Background(), uuid.New())
	if err != nil {
		t.Fatalf("quarterly realization: %v", err)
	}
	want := []struct {
		year, quarter  int
		balance, share int64
		currentQuarter bool
	}{{2025, 4, 400, 25, false}, {2026, 1, 400, 0, false}, {2026, 2, -50, 75, false}, {2026, 3, -50, 0, true}}
	if len(rows) != len(want) {
		t.Fatalf("got %+v", rows)
	}
	for index, expected := range want {
		row := rows[index]
		if row.Year != expected.year || row.Quarter != expected.quarter || row.Balance != expected.balance || *row.BudgetShare != expected.share || row.Current != expected.currentQuarter {
			t.Errorf("row %d = %+v, want %+v", index, row, expected)
		}
	}
	if section := finalQuarterSection(rows); section.Rows[0][0] != "Q4 2025" || section.Total[3] != int64(-50) {
		t.Fatalf("got section %+v", section)
	}
}

func TestQuartersOfAClosedProjectStopAtItsLastTransaction(t *testing.T) {
	totals := []QuarterTotal{{Year: 2025, Quarter: 1, Realized: 10}}
	rows := quarterRealizations(totals, nil, date(2026, 7, 5), false)
	if len(rows) != 1 || rows[0].Current || rows[0].BudgetShare != nil {
		t.Fatalf("got %+v", rows)
	}
	if empty := quarterRealizations(nil, nil, date(2026, 7, 5), true); empty == nil || len(empty) != 0 {
		t.Fatalf("got %+v", empty)
	}
	if section := finalQuarterSection(nil); len(section.Paragraphs) != 1 {
		t.Fatalf("got section %+v", section)
	}
}
