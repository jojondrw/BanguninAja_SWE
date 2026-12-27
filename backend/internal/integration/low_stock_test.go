//go:build integration

package integration

import (
	"context"
	"testing"

	"github.com/google/uuid"

	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/inventory"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/master"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/project"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/reporting"
)

func TestLowStockNamesTheProjectEvenWhenTheCompanyTotalIsEnough(t *testing.T) {
	ctx := context.Background()
	projects := project.NewService(project.NewRepository(db, project.NewBillingLedger))
	short, enough, finished := newProject(t, projects), newProject(t, projects), newProject(t, projects)
	if err := db.Exec("UPDATE project SET status = 'completed' WHERE id = ?", finished.ID).Error; err != nil {
		t.Fatalf("finish project: %v", err)
	}
	unit := master.UnitOfMeasure{Code: uniqueCode("U"), Name: "Sak uji"}
	if err := db.Create(&unit).Error; err != nil {
		t.Fatalf("create unit: %v", err)
	}
	material := inventory.Material{Code: uniqueCode("MAT"), Name: "Semen uji", UnitOfMeasureID: unit.ID, MinimumStock: 100}
	unstocked := inventory.Material{Code: uniqueCode("MAT"), Name: "Cat uji", UnitOfMeasureID: unit.ID, MinimumStock: 10}
	for _, row := range []*inventory.Material{&material, &unstocked} {
		if err := db.Create(row).Error; err != nil {
			t.Fatalf("create material: %v", err)
		}
	}
	store := func(projectID *uuid.UUID, quantity float64) {
		t.Helper()
		warehouse := inventory.Warehouse{Code: uniqueCode("GD"), Name: "Gudang uji", ProjectID: projectID}
		if err := db.Create(&warehouse).Error; err != nil {
			t.Fatalf("create warehouse: %v", err)
		}
		if err := db.Create(&inventory.Stock{MaterialID: material.ID, WarehouseID: warehouse.ID, Quantity: quantity}).Error; err != nil {
			t.Fatalf("create stock: %v", err)
		}
	}
	store(nil, 900)
	store(&short.ID, 20)
	store(&short.ID, 10)
	store(&enough.ID, 60)
	store(&enough.ID, 60)
	store(&finished.ID, 5)

	repository := inventory.NewRepository(db)
	levels, total, err := repository.ListLowStockMaterials(ctx, 0, 1000)
	if err != nil {
		t.Fatalf("list low stock: %v", err)
	}
	var low []inventory.StockLevel
	var missing []inventory.StockLevel
	for _, level := range levels {
		switch level.MaterialID {
		case material.ID:
			low = append(low, level)
		case unstocked.ID:
			missing = append(missing, level)
		}
	}
	if len(low) != 1 || low[0].ProjectID == nil || *low[0].ProjectID != short.ID || low[0].TotalQuantity != 30 || !low[0].Stocked {
		t.Fatalf("low stock = %+v, want only the short project with 30", low)
	}
	if len(missing) != 1 || missing[0].Stocked || missing[0].ProjectID != nil {
		t.Fatalf("unstocked material = %+v, want one row without a place", missing)
	}
	counted, err := repository.CountLowStock(ctx)
	if err != nil || counted.Places != total || counted.Materials > counted.Places {
		t.Fatalf("count = %+v (%v), want %d places", counted, err, total)
	}

	reports := reporting.NewRepository(db)
	all, err := reports.ListLowStock(ctx, reporting.DatasetFilter{})
	if err != nil || int64(len(all)) != total {
		t.Fatalf("report has %d rows (%v), inventory has %d", len(all), err, total)
	}
	scoped, err := reports.ListLowStock(ctx, reporting.DatasetFilter{ProjectID: &short.ID})
	if err != nil || len(scoped) != 1 || scoped[0].MaterialCode != material.Code || scoped[0].TotalQuantity != 30 {
		t.Fatalf("scoped report = %+v (%v)", scoped, err)
	}
}
