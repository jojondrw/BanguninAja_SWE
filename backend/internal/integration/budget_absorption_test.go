//go:build integration

package integration

import (
	"context"
	"testing"
	"time"

	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/billing"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/finance"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/master"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/procurement"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/project"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/spending"
)

func TestBudgetAbsorptionFollowsTheCategoryOfThePaidPayable(t *testing.T) {
	ctx := context.Background()
	projects := project.NewService(project.NewRepository(db, project.NewBillingLedger))
	created := newProject(t, projects)
	account := ensureAccount(t, "5110", "Beban Material", "expense")
	today := time.Now()

	unit := master.UnitOfMeasure{Code: uniqueCode("K"), Name: "Satuan uji"}
	if err := db.Create(&unit).Error; err != nil {
		t.Fatalf("create unit: %v", err)
	}
	if err := db.Create(&project.BudgetItem{ProjectID: created.ID, Code: "1", Description: "Semen", Category: spending.Consumable, UnitOfMeasureID: unit.ID, Total: 1_000}).Error; err != nil {
		t.Fatalf("create budget item: %v", err)
	}

	vendor := procurement.Vendor{Code: uniqueCode("V"), Name: "Vendor uji", Category: "Material", Active: true}
	if err := db.Create(&vendor).Error; err != nil {
		t.Fatalf("create vendor: %v", err)
	}
	payable := billing.Payable{VendorID: vendor.ID, ProjectID: &created.ID, Reference: "KAT-1", DueDate: today, Amount: 300, PaidAmount: 300, Status: "paid", Category: spending.Consumable}
	if err := db.Create(&payable).Error; err != nil {
		t.Fatalf("create payable: %v", err)
	}
	payment := billing.Payment{PayableID: &payable.ID, Amount: 300, PaidAt: today, Method: "transfer"}
	if err := db.Create(&payment).Error; err != nil {
		t.Fatalf("create payment: %v", err)
	}
	for _, cash := range []finance.CashTransaction{
		{Type: "out", Amount: 300, BillingPaymentID: &payment.ID, Date: today},
		{Type: "out", Amount: 150, Category: spending.Consumable, Date: today},
		{Type: "out", Amount: 70, Category: spending.Rental, Date: today},
		{Type: "out", Amount: 5, Date: today},
		{Type: "in", Amount: 900, Date: today},
		{Type: "out", Amount: 500, Category: spending.Rental, Date: today.AddDate(0, 0, 3)},
	} {
		cash.AccountID, cash.ProjectID = account, &created.ID
		if err := db.Create(&cash).Error; err != nil {
			t.Fatalf("create cash: %v", err)
		}
	}

	rows, err := projects.BudgetAbsorption(ctx, created.ID)
	if err != nil {
		t.Fatalf("budget absorption: %v", err)
	}
	got := map[string][2]int64{}
	for _, row := range rows {
		got[row.Category] = [2]int64{row.Planned, row.Realized}
	}
	want := map[string][2]int64{spending.Consumable: {1_000, 450}, spending.Rental: {0, 70}, spending.Uncategorized: {0, 5}}
	if len(got) != len(want) {
		t.Fatalf("got %v, want %v", got, want)
	}
	for category, totals := range want {
		if got[category] != totals {
			t.Errorf("%q = %v, want %v", category, got[category], totals)
		}
	}

	if err := db.Create(&finance.CashTransaction{Date: today, Type: "in", Amount: 1, AccountID: account, Category: spending.Rental}).Error; err == nil {
		t.Fatal("cash in must not carry a category")
	}
}
