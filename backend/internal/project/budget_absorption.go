package project

import (
	"context"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/reporting/export"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/apperror"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/database"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/httprequest"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/httpresponse"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/spending"
)

const (
	categoryTotalsQuery = `SELECT category, SUM(planned)::bigint AS planned, SUM(realized)::bigint AS realized FROM (
	SELECT budget_item.category, budget_item.total AS planned, 0 AS realized
	FROM budget_item WHERE budget_item.project_id = @project
	UNION ALL
	SELECT COALESCE(payable.category, cash_transaction.category), 0, cash_transaction.amount
	FROM cash_transaction
	LEFT JOIN billing_payment ON billing_payment.id = cash_transaction.billing_payment_id
	LEFT JOIN payable ON payable.id = billing_payment.payable_id
	WHERE cash_transaction.project_id = @project AND cash_transaction.type = 'out' AND cash_transaction.date <= @until
) AS spending GROUP BY category`
)

type CategoryTotal struct {
	Category string
	Planned  int64
	Realized int64
}

type CategoryAbsorption struct {
	Category   string `json:"category"`
	Planned    int64  `json:"planned"`
	Realized   int64  `json:"realized"`
	Absorption *int64 `json:"absorption"`
}

func (s *service) BudgetAbsorption(ctx context.Context, projectID uuid.UUID) ([]CategoryAbsorption, error) {
	if _, err := s.repository.FindProject(ctx, projectID); err != nil {
		return nil, projectReadErrors.Resolve(err)
	}
	totals, err := s.repository.SumByCategory(ctx, projectID, s.today())
	if err != nil {
		return nil, apperror.Internal(err)
	}
	return categoryAbsorptions(totals), nil
}

func categoryAbsorptions(totals []CategoryTotal) []CategoryAbsorption {
	found := make(map[string]CategoryTotal, len(totals))
	for _, total := range totals {
		found[total.Category] = total
	}
	rows := make([]CategoryAbsorption, 0, len(totals))
	for _, category := range spending.Categories() {
		total := found[category]
		if total.Planned == 0 && total.Realized == 0 {
			continue
		}
		rows = append(rows, CategoryAbsorption{
			Category: category, Planned: total.Planned, Realized: total.Realized,
			Absorption: budgetAbsorption(total.Realized, total.Planned),
		})
	}
	return rows
}

func finalCategorySection(rows []CategoryAbsorption) export.Section {
	section := export.Section{Title: "Serapan RAB per kategori"}
	if len(rows) == 0 {
		section.Paragraphs = []string{"Belum ada RAB atau pengeluaran."}
		return section
	}
	section.Columns = []export.Column{
		{Header: "Kategori", Kind: export.Text}, {Header: "RAB (Rp)", Kind: export.Money}, {Header: "Realisasi (Rp)", Kind: export.Money},
		{Header: "Sisa (Rp)", Kind: export.Money}, {Header: "Serapan", Kind: export.Percent},
	}
	var planned, realized int64
	for _, row := range rows {
		planned, realized = planned+row.Planned, realized+row.Realized
		section.Rows = append(section.Rows, []any{
			spending.Label(row.Category), row.Planned, row.Realized, row.Planned - row.Realized, percentValue(row.Absorption),
		})
	}
	section.Total = []any{"Total", planned, realized, planned - realized, percentValue(budgetAbsorption(realized, planned))}
	return section
}

func (r *gormRepository) SumByCategory(ctx context.Context, projectID uuid.UUID, until time.Time) ([]CategoryTotal, error) {
	var totals []CategoryTotal
	err := r.db.WithContext(ctx).
		Raw(categoryTotalsQuery, map[string]any{"project": projectID, "until": until}).
		Scan(&totals).Error
	return totals, database.Translate(err)
}

func (c *Controller) BudgetAbsorption(ctx *gin.Context) {
	projectID, err := httprequest.PathID(ctx, projectParam)
	if err != nil {
		_ = ctx.Error(err)
		return
	}
	rows, err := c.service.BudgetAbsorption(ctx.Request.Context(), projectID)
	httpresponse.Respond(ctx, rows, err)
}
