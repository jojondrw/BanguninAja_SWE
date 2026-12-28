package project

import (
	"context"
	"testing"

	"github.com/google/uuid"

	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/spending"
)

func TestBudgetAbsorptionKeepsCategoryOrderAndSkipsEmptyOnes(t *testing.T) {
	repository, evaluator := evaluationFixture(statusOngoing)
	repository.categories = []CategoryTotal{
		{Category: spending.Uncategorized, Realized: 40},
		{Category: spending.Rental, Planned: 200, Realized: 250},
		{Category: spending.Consumable, Planned: 1_000, Realized: 455},
		{Category: spending.Other},
	}
	rows, err := evaluator.BudgetAbsorption(context.Background(), uuid.New())
	if err != nil {
		t.Fatalf("budget absorption: %v", err)
	}
	if len(rows) != 3 || rows[0].Category != spending.Consumable || rows[1].Category != spending.Rental || rows[2].Category != spending.Uncategorized {
		t.Fatalf("got %+v", rows)
	}
	if *rows[0].Absorption != 46 || *rows[1].Absorption != 125 || rows[2].Absorption != nil {
		t.Fatalf("absorption is wrong: %+v", rows)
	}

	section := finalCategorySection(rows)
	if section.Total[1] != int64(1_200) || section.Total[2] != int64(745) || section.Rows[2][0] != "Belum dikategorikan" {
		t.Fatalf("got section %+v", section)
	}
	if empty := finalCategorySection(nil); len(empty.Paragraphs) != 1 || empty.Columns != nil {
		t.Fatalf("got empty section %+v", empty)
	}
}
