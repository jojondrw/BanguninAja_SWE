package project

import (
	"context"
	"fmt"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/reporting/export"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/apperror"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/database"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/httprequest"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/httpresponse"
)

const (
	quartersPerYear  = 4
	monthsPerQuarter = 3
	quarterSelect    = "EXTRACT(YEAR FROM cash_transaction.date)::int AS year, EXTRACT(QUARTER FROM cash_transaction.date)::int AS quarter, " +
		"COALESCE(SUM(cash_transaction.amount) FILTER (WHERE cash_transaction.type = 'in'), 0)::bigint AS received, " +
		"COALESCE(SUM(cash_transaction.amount) FILTER (WHERE cash_transaction.type = 'out'), 0)::bigint AS realized"
)

type QuarterTotal struct {
	Year     int
	Quarter  int
	Received int64
	Realized int64
}

type QuarterRealization struct {
	Year        int    `json:"year"`
	Quarter     int    `json:"quarter"`
	Received    int64  `json:"received"`
	Realized    int64  `json:"realized"`
	Balance     int64  `json:"balance"`
	BudgetShare *int64 `json:"budgetShare"`
	Current     bool   `json:"current"`
}

func (t QuarterTotal) index() int {
	return t.Year*quartersPerYear + t.Quarter - 1
}

func quarterOf(day time.Time) QuarterTotal {
	return QuarterTotal{Year: day.Year(), Quarter: (int(day.Month())-1)/monthsPerQuarter + 1}
}

func (s *service) QuarterlyRealization(ctx context.Context, projectID uuid.UUID) ([]QuarterRealization, error) {
	project, err := s.repository.FindProject(ctx, projectID)
	if err != nil {
		return nil, projectReadErrors.Resolve(err)
	}
	budgets, err := s.repository.ListBudgetYears(ctx, projectID, s.today())
	if err != nil {
		return nil, apperror.Internal(err)
	}
	return s.quarterlyRealization(ctx, project, budgets)
}

func (s *service) quarterlyRealization(ctx context.Context, project Project, budgets []BudgetYear) ([]QuarterRealization, error) {
	totals, err := s.repository.SumByQuarter(ctx, project.ID, s.today())
	if err != nil {
		return nil, apperror.Internal(err)
	}
	return quarterRealizations(totals, budgets, s.today(), ensureOpen(project) == nil), nil
}

func quarterRealizations(totals []QuarterTotal, budgets []BudgetYear, today time.Time, open bool) []QuarterRealization {
	if len(totals) == 0 {
		return []QuarterRealization{}
	}
	found := make(map[int]QuarterTotal, len(totals))
	for _, total := range totals {
		found[total.index()] = total
	}
	budgetByYear := make(map[int]int64, len(budgets))
	for _, budget := range budgets {
		budgetByYear[budget.Year] += budget.Value
	}

	current := quarterOf(today).index()
	last := totals[len(totals)-1].index()
	if open {
		last = max(last, current)
	}
	rows := make([]QuarterRealization, 0, last-totals[0].index()+1)
	var balance int64
	for index := totals[0].index(); index <= last; index++ {
		total, year := found[index], index/quartersPerYear
		balance += total.Received - total.Realized
		rows = append(rows, QuarterRealization{
			Year: year, Quarter: index%quartersPerYear + 1,
			Received: total.Received, Realized: total.Realized, Balance: balance,
			BudgetShare: budgetAbsorption(total.Realized, budgetByYear[year]),
			Current:     open && index == current,
		})
	}
	return rows
}

func finalQuarterSection(rows []QuarterRealization) export.Section {
	section := export.Section{Title: "Realisasi per kuartal"}
	if len(rows) == 0 {
		section.Paragraphs = []string{"Belum ada transaksi kas."}
		return section
	}
	section.Columns = []export.Column{
		{Header: "Kuartal", Kind: export.Text}, {Header: "Dana masuk (Rp)", Kind: export.Money}, {Header: "Realisasi (Rp)", Kind: export.Money},
		{Header: "Saldo (Rp)", Kind: export.Money}, {Header: "Dari anggaran tahun", Kind: export.Percent},
	}
	var received, realized int64
	for _, row := range rows {
		received, realized = received+row.Received, realized+row.Realized
		section.Rows = append(section.Rows, []any{
			fmt.Sprintf("Q%d %d", row.Quarter, row.Year), row.Received, row.Realized, row.Balance, percentValue(row.BudgetShare),
		})
	}
	section.Total = []any{"Total", received, realized, received - realized, nil}
	return section
}

func (r *gormRepository) SumByQuarter(ctx context.Context, projectID uuid.UUID, until time.Time) ([]QuarterTotal, error) {
	var totals []QuarterTotal
	err := r.db.WithContext(ctx).Table("cash_transaction").
		Select(quarterSelect).
		Where("cash_transaction.project_id = ? AND cash_transaction.date <= ?", projectID, until).
		Group("1, 2").Order("1, 2").
		Scan(&totals).Error
	return totals, database.Translate(err)
}

func (c *Controller) QuarterlyRealization(ctx *gin.Context) {
	projectID, err := httprequest.PathID(ctx, projectParam)
	if err != nil {
		_ = ctx.Error(err)
		return
	}
	rows, err := c.service.QuarterlyRealization(ctx.Request.Context(), projectID)
	httpresponse.Respond(ctx, rows, err)
}
