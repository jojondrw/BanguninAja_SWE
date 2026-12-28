package project

import (
	"bytes"
	"context"
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/reporting/export"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/apperror"
)

const (
	finalReportTitle   = "Laporan Akhir Proyek"
	interimReportTitle = "Laporan Sementara Proyek"
	emptyValue         = "-"
)

var projectStatusLabels = map[string]string{
	statusPlanning: "Perencanaan", statusOngoing: "Berjalan", statusOnHold: "Tertunda", statusCompleted: "Selesai", statusCancelled: "Batal",
}

type FinalReportFile struct {
	Name    string
	Content []byte
}

func (s *service) FinalReport(ctx context.Context, projectID uuid.UUID) (FinalReportFile, error) {
	position, err := s.currentPosition(ctx, projectID)
	if err != nil {
		return FinalReportFile{}, err
	}
	unbudgeted, err := s.repository.SumUnbudgetedCashOut(ctx, projectID, position.evaluation.Date)
	if err != nil {
		return FinalReportFile{}, apperror.Internal(err)
	}
	evaluations, err := s.repository.ListEvaluations(ctx, projectID)
	if err != nil {
		return FinalReportFile{}, apperror.Internal(err)
	}

	totals, err := s.repository.SumByCategory(ctx, projectID, position.evaluation.Date)
	if err != nil {
		return FinalReportFile{}, apperror.Internal(err)
	}

	quarters, err := s.quarterlyRealization(ctx, position.project, position.budgets)
	if err != nil {
		return FinalReportFile{}, err
	}

	var content bytes.Buffer
	if err := export.WritePDF(&content, newFinalReport(position, unbudgeted, quarters, categoryAbsorptions(totals), evaluations, s.now())); err != nil {
		return FinalReportFile{}, apperror.Internal(err)
	}
	return FinalReportFile{Name: finalReportName(position), Content: content.Bytes()}, nil
}

func finalReportName(position projectPosition) string {
	kind := "sementara"
	if position.project.Status == statusCompleted {
		kind = "akhir"
	}
	return fmt.Sprintf("laporan-%s-%s-%s.pdf", kind, strings.ToLower(position.project.Code), position.evaluation.Date.Format(time.DateOnly))
}

func newFinalReport(position projectPosition, unbudgeted int64, quarters []QuarterRealization, categories []CategoryAbsorption, evaluations []ProjectEvaluation, generatedAt time.Time) export.Document {
	title := interimReportTitle
	if position.project.Status == statusCompleted {
		title = finalReportTitle
	}
	return export.Document{
		Title:       title,
		Filters:     position.project.Code + " " + position.project.Name,
		GeneratedAt: generatedAt,
		Sections: []export.Section{
			finalSummarySection(position),
			finalBudgetSection(position, unbudgeted),
			finalQuarterSection(quarters),
			finalCategorySection(categories),
			finalPhaseSection(position),
			finalEvaluationSection(evaluations),
		},
	}
}

func finalSummarySection(position projectPosition) export.Section {
	project, current := position.project, position.evaluation
	return export.Section{Title: "Rencana dan realisasi", Fields: []export.Field{
		{Label: "Status", Value: projectStatusLabels[project.Status]},
		{Label: "Jadwal", Value: reportSchedule(project.StartDate, project.TargetEndDate)},
		{Label: "Nilai kontrak", Value: reportMoney(project.ContractValue)},
		{Label: "Progres rencana", Value: reportPlanned(current.PlannedProgress)},
		{Label: "Progres nyata", Value: strconv.Itoa(current.ActualProgress) + "%"},
		{Label: "Anggaran", Value: reportMoney(current.Budget)},
		{Label: "Realisasi", Value: reportMoney(current.Realized)},
		{Label: "Sisa anggaran", Value: reportMoney(current.Budget - current.Realized)},
		{Label: "Serapan", Value: reportAbsorption(current.Absorption)},
	}}
}

func finalBudgetSection(position projectPosition, unbudgeted int64) export.Section {
	section := export.Section{
		Title: "Anggaran per tahun",
		Columns: []export.Column{
			{Header: "Tahun", Kind: export.Text}, {Header: "Anggaran (Rp)", Kind: export.Money}, {Header: "Realisasi (Rp)", Kind: export.Money},
			{Header: "Sisa (Rp)", Kind: export.Money}, {Header: "Serapan", Kind: export.Percent},
		},
		Rows: make([][]any, 0, len(position.budgets)),
	}
	if len(position.budgets) == 0 {
		section.Columns = nil
		section.Paragraphs = []string{"Belum ada anggaran untuk proyek ini."}
	}
	for _, budget := range position.budgets {
		section.Rows = append(section.Rows, []any{
			strconv.Itoa(budget.Year), budget.Value, budget.Realized, budget.Value - budget.Realized, percentValue(budgetAbsorption(budget.Realized, budget.Value)),
		})
	}
	if len(position.budgets) > 0 {
		current := position.evaluation
		section.Total = []any{"Total", current.Budget, current.Realized, current.Budget - current.Realized, percentValue(current.Absorption)}
	}
	if unbudgeted > 0 {
		section.Paragraphs = append(section.Paragraphs, "Kas keluar di tahun tanpa anggaran: "+reportMoney(unbudgeted)+". Nilai ini belum termasuk realisasi di atas.")
	}
	return section
}

func finalPhaseSection(position projectPosition) export.Section {
	section := export.Section{Title: "Tahap pekerjaan"}
	if len(position.phases) == 0 {
		section.Paragraphs = []string{"Belum ada tahap pekerjaan."}
		return section
	}
	section.Columns = []export.Column{
		{Header: "Tahap", Kind: export.Text, Wrap: true}, {Header: "Mulai", Kind: export.Text}, {Header: "Target selesai", Kind: export.Text},
		{Header: "Bobot (%)", Kind: export.Decimal}, {Header: "Progres", Kind: export.Percent},
	}
	for _, phase := range position.phases {
		section.Rows = append(section.Rows, []any{
			phase.Name, reportDate(phase.StartDate), reportDate(phase.TargetEndDate), roundTenth(position.weights.fraction[phase.ID] * 100), int64(phase.Progress),
		})
	}
	return section
}

func finalEvaluationSection(evaluations []ProjectEvaluation) export.Section {
	section := export.Section{Title: "Monitoring dan evaluasi"}
	if len(evaluations) == 0 {
		section.Paragraphs = []string{"Belum ada catatan monev."}
		return section
	}
	section.Columns = []export.Column{
		{Header: "Tanggal", Kind: export.Text}, {Header: "Rencana", Kind: export.Text}, {Header: "Nyata", Kind: export.Text}, {Header: "Serapan", Kind: export.Text},
		{Header: "Temuan", Kind: export.Text, Wrap: true}, {Header: "Tindak lanjut", Kind: export.Text, Wrap: true},
	}
	for index := len(evaluations) - 1; index >= 0; index-- {
		evaluation := evaluations[index]
		followUp := evaluation.FollowUp
		if followUp == "" {
			followUp = emptyValue
		}
		section.Rows = append(section.Rows, []any{
			reportDate(&evaluation.EvaluatedOn), reportPlanned(evaluation.PlannedProgress), strconv.Itoa(evaluation.ActualProgress) + "%",
			reportAbsorption(budgetAbsorption(evaluation.RealizedValue, evaluation.BudgetValue)), evaluation.Findings, followUp,
		})
	}
	return section
}

func reportSchedule(start, end *time.Time) string {
	if start == nil && end == nil {
		return emptyValue
	}
	return reportDate(start) + " sampai " + reportDate(end)
}

func reportMoney(value int64) string {
	if value < 0 {
		return "-" + reportMoney(-value)
	}
	return "Rp " + export.DisplayText(export.Money, value)
}

func reportDate(value *time.Time) string {
	if value == nil {
		return emptyValue
	}
	return value.Format("02/01/2006")
}

func reportPlanned(value *float64) string {
	if value == nil {
		return emptyValue
	}
	return strings.Replace(strconv.FormatFloat(*value, 'f', -1, 64), ".", ",", 1) + "%"
}

func reportAbsorption(value *int64) string {
	if value == nil {
		return emptyValue
	}
	return strconv.FormatInt(*value, 10) + "%"
}

func percentValue(value *int64) any {
	if value == nil {
		return nil
	}
	return *value
}
