package project

import (
	"bytes"
	"context"
	"errors"
	"net/http"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/access"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/database"
)

type evaluationRepository struct {
	fakeRepository
	budgets    []BudgetYear
	unbudgeted int64
	categories []CategoryTotal
	quarters   []QuarterTotal
	stored     []ProjectEvaluation
	createErr  error
	saved      *ProjectEvaluation
	budgetDay  time.Time
}

func (f *evaluationRepository) FindProject(context.Context, uuid.UUID) (Project, error) {
	return f.project, nil
}

func (f *evaluationRepository) ListPhases(context.Context, uuid.UUID) ([]ProjectPhase, error) {
	return f.phases, nil
}

func (f *evaluationRepository) ListBudgetYears(_ context.Context, _ uuid.UUID, until time.Time) ([]BudgetYear, error) {
	f.budgetDay = until
	return f.budgets, nil
}

func (f *evaluationRepository) SumUnbudgetedCashOut(context.Context, uuid.UUID, time.Time) (int64, error) {
	return f.unbudgeted, nil
}

func (f *evaluationRepository) SumByCategory(context.Context, uuid.UUID, time.Time) ([]CategoryTotal, error) {
	return f.categories, nil
}

func (f *evaluationRepository) SumByQuarter(context.Context, uuid.UUID, time.Time) ([]QuarterTotal, error) {
	return f.quarters, nil
}

func (f *evaluationRepository) ListEvaluations(context.Context, uuid.UUID) ([]ProjectEvaluation, error) {
	return f.stored, nil
}

func (f *evaluationRepository) FindEvaluation(context.Context, uuid.UUID, uuid.UUID) (ProjectEvaluation, error) {
	return f.stored[0], nil
}

func (f *evaluationRepository) CreateEvaluation(_ context.Context, evaluation *ProjectEvaluation) error {
	if f.createErr != nil {
		return f.createErr
	}
	f.stored = append(f.stored, *evaluation)
	return nil
}

func (f *evaluationRepository) SaveEvaluation(_ context.Context, evaluation *ProjectEvaluation) error {
	f.saved = evaluation
	return nil
}

func evaluationFixture(status string) (*evaluationRepository, *service) {
	start, end := date(2026, 7, 1), date(2026, 7, 10)
	repository := &evaluationRepository{
		fakeRepository: fakeRepository{
			project: Project{Code: "PRJ-UJI", Name: "Proyek Uji", Status: status, Progress: 30, ContractValue: 2_000},
			phases:  []ProjectPhase{{Name: "Struktur", StartDate: &start, TargetEndDate: &end, Progress: 30}},
		},
		budgets: []BudgetYear{{Year: 2025, Value: 400, Realized: 300}, {Year: 2026, Value: 600, Realized: 150}},
	}
	evaluator := NewService(repository).(*service)
	evaluator.now = func() time.Time { return time.Date(2026, 7, 5, 9, 0, 0, 0, time.UTC) }
	return repository, evaluator
}

func TestEvaluationKeepsTheFiguresOfTheDayItWasWritten(t *testing.T) {
	repository, evaluator := evaluationFixture(statusOngoing)
	actor := uuid.New()

	created, err := evaluator.CreateEvaluation(context.Background(), uuid.New(), actor, EvaluationRequest{Findings: "  Terlambat  ", FollowUp: " Tambah regu "})
	if err != nil {
		t.Fatalf("create evaluation: %v", err)
	}
	if created.PlannedProgress == nil || *created.PlannedProgress != 50 || created.ActualProgress != 30 {
		t.Fatalf("got planned %v actual %d, want 50 and 30", created.PlannedProgress, created.ActualProgress)
	}
	if created.Budget != 1_000 || created.Realized != 450 || created.Absorption == nil || *created.Absorption != 45 {
		t.Fatalf("got %+v, want 450 of 1000 (45%%)", created.EvaluationPosition)
	}
	if created.Findings != "Terlambat" || created.FollowUp != "Tambah regu" || *repository.stored[0].CreatedBy != actor {
		t.Fatalf("got %+v", repository.stored[0])
	}

	repository.project.Progress, repository.budgets[1].Realized = 80, 600
	overview, err := evaluator.ListEvaluations(context.Background(), uuid.New())
	if err != nil {
		t.Fatalf("list evaluations: %v", err)
	}
	if overview.Current.ActualProgress != 80 || overview.Current.Realized != 900 {
		t.Fatalf("current position did not move: %+v", overview.Current)
	}
	if overview.Items[0].ActualProgress != 30 || overview.Items[0].Realized != 450 {
		t.Fatalf("a recorded evaluation must not change: %+v", overview.Items[0])
	}
}

func TestEditingAnEvaluationOnlyChangesItsText(t *testing.T) {
	repository, evaluator := evaluationFixture(statusOngoing)
	repository.stored = []ProjectEvaluation{{ActualProgress: 12, BudgetValue: 500, RealizedValue: 50, Findings: "lama"}}

	if _, err := evaluator.UpdateEvaluation(context.Background(), uuid.New(), uuid.New(), EvaluationRequest{Findings: "baru"}); err != nil {
		t.Fatalf("update evaluation: %v", err)
	}
	if saved := repository.saved; saved.Findings != "baru" || saved.ActualProgress != 12 || saved.RealizedValue != 50 {
		t.Fatalf("got %+v", saved)
	}
}

func TestEvaluationIsRejectedWhenItCannotBeRecorded(t *testing.T) {
	cases := map[string]struct {
		status   string
		findings string
		stored   error
		want     error
	}{
		"blank findings":  {statusOngoing, "   ", nil, errEvaluationTextEmpty},
		"closed project":  {statusCompleted, "Temuan", nil, errProjectClosed},
		"second same day": {statusOngoing, "Temuan", database.ErrDuplicate, errEvaluationDateUsed},
	}
	for name, tc := range cases {
		repository, evaluator := evaluationFixture(tc.status)
		repository.createErr = tc.stored
		_, err := evaluator.CreateEvaluation(context.Background(), uuid.New(), uuid.New(), EvaluationRequest{Findings: tc.findings})
		if !errors.Is(err, tc.want) {
			t.Errorf("%s: err = %v, want %v", name, err, tc.want)
		}
	}
}

func TestPositionWithoutScheduleOrBudgetHasNoPlanOrAbsorption(t *testing.T) {
	repository, evaluator := evaluationFixture(statusPlanning)
	repository.phases, repository.budgets = nil, nil

	overview, err := evaluator.ListEvaluations(context.Background(), uuid.New())
	if err != nil {
		t.Fatalf("list evaluations: %v", err)
	}
	if overview.Current.PlannedProgress != nil || overview.Current.Absorption != nil || overview.Items == nil {
		t.Fatalf("got %+v", overview)
	}
}

func TestFinalReportComparesPlanWithRealization(t *testing.T) {
	repository, evaluator := evaluationFixture(statusCompleted)
	planned := 40.5
	repository.stored = []ProjectEvaluation{
		{EvaluatedOn: date(2026, 7, 4), ActualProgress: 25, BudgetValue: 1_000, RealizedValue: 400, Findings: "Kedua", FollowUp: "Lembur"},
		{EvaluatedOn: date(2026, 7, 2), PlannedProgress: &planned, ActualProgress: 10, BudgetValue: 1_000, RealizedValue: 100, Findings: "Pertama"},
	}
	position, err := evaluator.currentPosition(context.Background(), uuid.New())
	if err != nil {
		t.Fatalf("position: %v", err)
	}
	report := newFinalReport(position, 75, nil, nil, repository.stored, evaluator.now())

	if report.Title != "Laporan Akhir Proyek" || report.Filters != "PRJ-UJI Proyek Uji" {
		t.Fatalf("got %q %q", report.Title, report.Filters)
	}
	fields := map[string]string{}
	for _, field := range report.Sections[0].Fields {
		fields[field.Label] = field.Value
	}
	for label, want := range map[string]string{"Status": "Selesai", "Progres rencana": "50%", "Progres nyata": "30%", "Anggaran": "Rp 1.000", "Realisasi": "Rp 450", "Sisa anggaran": "Rp 550", "Serapan": "45%"} {
		if fields[label] != want {
			t.Errorf("%s = %q, want %q", label, fields[label], want)
		}
	}
	budget := report.Sections[1]
	if len(budget.Rows) != 2 || budget.Total[1] != int64(1_000) || len(budget.Paragraphs) != 1 {
		t.Fatalf("got budget section %+v", budget)
	}
	monev := report.Sections[5].Rows
	if monev[0][4] != "Pertama" || monev[0][1] != "40,5%" || monev[0][5] != "-" || monev[1][3] != "40%" {
		t.Fatalf("evaluations must run from the oldest: %+v", monev)
	}
}

func TestReportOfAnOpenProjectIsMarkedInterim(t *testing.T) {
	for _, empty := range []bool{false, true} {
		repository, evaluator := evaluationFixture(statusOngoing)
		if empty {
			repository.phases, repository.budgets = nil, nil
		}
		file, err := evaluator.FinalReport(context.Background(), uuid.New())
		if err != nil {
			t.Fatalf("final report: %v", err)
		}
		if file.Name != "laporan-sementara-prj-uji-2026-07-05.pdf" || !bytes.HasPrefix(file.Content, []byte("%PDF-")) {
			t.Fatalf("got %q with %d bytes", file.Name, len(file.Content))
		}
		if !repository.budgetDay.Equal(date(2026, 7, 5)) {
			t.Fatalf("realization must stop at today, got %s", repository.budgetDay)
		}
	}
}

func TestEvaluationRoutesNeedFinanceReadAndProjectAccess(t *testing.T) {
	path := membersPath(uuid.New(), "/evaluations")
	report := membersPath(uuid.New(), "/final-report")

	for _, target := range []string{path, report} {
		response, recorder := serveProjects(t, projectCall{method: http.MethodGet, path: target, role: access.RoleHR}, membership(true))
		requireStatus(t, response, http.StatusForbidden, "forbidden")
		if len(recorder.Queries()) != 1 {
			t.Fatalf("%s: project data was read without finance access", target)
		}
		response, _ = serveProjects(t, projectCall{method: http.MethodGet, path: target, role: access.RoleProjectManager}, membership(false))
		requireStatus(t, response, http.StatusForbidden, "project_member_required")
	}

	response, recorder := serveProjects(t, projectCall{method: http.MethodPost, path: path, role: access.RoleObserver, body: `{"findings":"x"}`})
	requireStatus(t, response, http.StatusForbidden, "forbidden")
	if len(recorder.Queries()) != 0 {
		t.Fatal("a read-only role reached the database with a write")
	}
}

func TestReportTextForEmptyScheduleAndOverspend(t *testing.T) {
	if got := reportSchedule(nil, nil); got != emptyValue {
		t.Errorf("jadwal kosong tertulis %q", got)
	}
	if got := reportMoney(-50_000_000); got != "-Rp 50.000.000" {
		t.Errorf("nilai minus tertulis %q", got)
	}
}
