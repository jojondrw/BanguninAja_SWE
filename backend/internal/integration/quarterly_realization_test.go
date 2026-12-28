//go:build integration

package integration

import (
	"context"
	"testing"
	"time"

	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/finance"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/project"
)

func TestQuarterlyRealizationGroupsCashByCalendarQuarter(t *testing.T) {
	ctx := context.Background()
	repository := project.NewRepository(db, project.NewBillingLedger)
	created := newProject(t, project.NewService(repository))
	account := ensureAccount(t, "5110", "Beban Material", "expense")
	for _, cash := range []struct {
		day    *time.Time
		kind   string
		amount int64
	}{
		{date(2026, 1, 1), "in", 900}, {date(2026, 3, 31), "out", 100}, {date(2026, 4, 1), "out", 250}, {date(2026, 4, 2), "out", 50}, {date(2026, 7, 1), "out", 7},
	} {
		if err := db.Create(&finance.CashTransaction{Date: *cash.day, Type: cash.kind, AccountID: account, ProjectID: &created.ID, Amount: cash.amount}).Error; err != nil {
			t.Fatalf("create cash: %v", err)
		}
	}

	got, err := repository.SumByQuarter(ctx, created.ID, *date(2026, 6, 30))
	if err != nil {
		t.Fatalf("sum by quarter: %v", err)
	}
	want := []project.QuarterTotal{{Year: 2026, Quarter: 1, Received: 900, Realized: 100}, {Year: 2026, Quarter: 2, Realized: 300}}
	if len(got) != len(want) || got[0] != want[0] || got[1] != want[1] {
		t.Fatalf("got %+v, want %+v", got, want)
	}
}
