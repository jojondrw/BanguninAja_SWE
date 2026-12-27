package inventory

import (
	"context"
	"database/sql/driver"
	"testing"

	"github.com/google/uuid"

	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/databasetest"
)

func TestListLowStockMaterialsCarriesTheUnitCodeAndProject(t *testing.T) {
	materialID, unitID, projectID := uuid.New(), uuid.New(), uuid.New()
	db, recorder := databasetest.Open(t, countResult, databasetest.Result{
		Columns: []string{"material_id", "code", "name", "unit_of_measure_id", "unit_of_measure_code", "minimum_stock", "total_quantity", "project_id", "project_name", "stocked"},
		Rows:    [][]driver.Value{{materialID.String(), "UJI-SMN", "Semen", unitID.String(), "sak", float64(50), float64(12), projectID.String(), "Sekolah Depok", true}},
	})

	levels, total, err := NewRepository(db).ListLowStockMaterials(context.Background(), 0, 20)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if total != 1 || len(levels) != 1 {
		t.Fatalf("got total %d, levels %+v", total, levels)
	}
	if levels[0].UnitOfMeasureCode != "sak" || levels[0].UnitOfMeasureID != unitID {
		t.Fatalf("got %+v", levels[0])
	}

	queries := recorder.Queries()
	assertContains(t, queries[1].SQL,
		"LEFT JOIN unit_of_measure u ON u.id = m.unit_of_measure_id",
		"COALESCE(u.code, '') AS unit_of_measure_code",
		"project.status NOT IN ('completed','cancelled')",
		"GROUP BY stock.material_id, warehouse.project_id",
		lowStockCondition,
	)

	response := newLowStockResponse(levels[0])
	if response.UnitOfMeasureCode != "sak" || response.TotalQuantity != 12 {
		t.Fatalf("got response %+v", response)
	}
	if response.ProjectID == nil || *response.ProjectID != projectID || response.ProjectName != "Sekolah Depok" || !response.Stocked {
		t.Fatalf("got project %+v", response)
	}
}
