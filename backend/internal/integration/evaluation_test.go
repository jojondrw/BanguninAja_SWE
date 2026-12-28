//go:build integration

package integration

import (
	"bytes"
	"context"
	"testing"
	"time"

	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/finance"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/project"
)

func TestEvaluationStoresTheBudgetPositionAndIsUniquePerDay(t *testing.T) {
	ctx := context.Background()
	projects := project.NewService(project.NewRepository(db, project.NewBillingLedger))
	created := newProject(t, projects)
	account := ensureAccount(t, "5110", "Beban Material", "expense")
	today := time.Now()
	budget := finance.Budget{ProjectID: created.ID, Year: today.Year(), Value: 1_000}
	if err := db.Create(&budget).Error; err != nil {
		t.Fatalf("create budget: %v", err)
	}
	for _, cash := range []struct {
		date   time.Time
		kind   string
		amount int64
	}{
		{today.AddDate(0, 0, 0), "out", 250},
		{today, "in", 900},
		{today.AddDate(-2, 0, 0), "out", 70},
		{today.AddDate(0, 0, 3), "out", 500},
	} {
		if err := db.Create(&finance.CashTransaction{Date: cash.date, Type: cash.kind, AccountID: account, ProjectID: &created.ID, Amount: cash.amount}).Error; err != nil {
			t.Fatalf("create cash: %v", err)
		}
	}

	author := newUser(t)
	request := project.EvaluationRequest{Findings: "Sesuai rencana"}
	first, err := projects.CreateEvaluation(ctx, created.ID, author, request)
	if err != nil {
		t.Fatalf("create evaluation: %v", err)
	}
	if first.Budget != 1_000 || first.Realized != 250 {
		t.Fatalf("got %d of %d, want 250 of 1000", first.Realized, first.Budget)
	}
	if _, err := projects.CreateEvaluation(ctx, created.ID, author, request); appCode(err) != "evaluation_date_used" {
		t.Fatalf("second evaluation today: %v", err)
	}
	unbudgeted, err := project.NewRepository(db, project.NewBillingLedger).SumUnbudgetedCashOut(ctx, created.ID, today)
	if err != nil || unbudgeted != 70 {
		t.Fatalf("unbudgeted = %d, err %v, want 70", unbudgeted, err)
	}
	report, err := projects.FinalReport(ctx, created.ID)
	if err != nil || !bytes.HasPrefix(report.Content, []byte("%PDF-")) {
		t.Fatalf("final report: %d bytes, err %v", len(report.Content), err)
	}

	if err := projects.DeleteProject(ctx, created.ID); err != nil {
		t.Fatalf("delete project: %v", err)
	}
	if count(t, "SELECT COUNT(*) FROM project_evaluation WHERE project_id = ?", created.ID) != 0 {
		t.Fatal("evaluations outlived their project")
	}
}
