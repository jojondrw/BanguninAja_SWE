package project

import (
	"context"
	"math"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/apperror"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/database"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/entity"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/pagination"
)

const (
	budgetYearSelect = "budget.year, budget.value, COALESCE((SELECT SUM(cash_transaction.amount) FROM cash_transaction " +
		"WHERE cash_transaction.project_id = budget.project_id AND cash_transaction.type = 'out' AND cash_transaction.date <= ? " +
		"AND cash_transaction.date >= make_date(budget.year::int, 1, 1) " +
		"AND cash_transaction.date < make_date((budget.year + 1)::int, 1, 1)), 0) AS realized"
	unbudgetedCashCondition = "cash_transaction.project_id = ? AND cash_transaction.type = 'out' AND cash_transaction.date <= ? " +
		"AND NOT EXISTS (SELECT 1 FROM budget WHERE budget.project_id = cash_transaction.project_id " +
		"AND budget.year = EXTRACT(YEAR FROM cash_transaction.date))"
)

var (
	errEvaluationNotFound  = apperror.NotFound("evaluation_not_found", "Catatan monev tidak ditemukan")
	errEvaluationDateUsed  = apperror.Conflict("evaluation_date_used", "Monev hari ini sudah dicatat. Ubah catatan tersebut")
	errEvaluationTextEmpty = apperror.Unprocessable("evaluation_findings_empty", "Temuan wajib diisi")

	evaluationErrors = database.ErrorMap{NotFound: errEvaluationNotFound, Duplicate: errEvaluationDateUsed, Referenced: errProjectNotFound}
)

type ProjectEvaluation struct {
	entity.Base
	ProjectID       uuid.UUID  `gorm:"type:uuid;not null;index:idx_project_evaluation_project"`
	EvaluatedOn     time.Time  `gorm:"type:date;not null"`
	PlannedProgress *float64   `gorm:"type:numeric(4,1)"`
	ActualProgress  int        `gorm:"not null"`
	BudgetValue     int64      `gorm:"not null"`
	RealizedValue   int64      `gorm:"not null"`
	Findings        string     `gorm:"type:text;not null"`
	FollowUp        string     `gorm:"type:text;not null;default:''"`
	CreatedBy       *uuid.UUID `gorm:"type:uuid;index:idx_project_evaluation_created_by"`
}

func (ProjectEvaluation) TableName() string {
	return "project_evaluation"
}

type EvaluationRequest struct {
	Findings string `json:"findings" binding:"required,max=2000"`
	FollowUp string `json:"followUp" binding:"max=2000"`
}

type EvaluationPosition struct {
	Date            time.Time `json:"date"`
	PlannedProgress *float64  `json:"plannedProgress"`
	ActualProgress  int       `json:"actualProgress"`
	Budget          int64     `json:"budget"`
	Realized        int64     `json:"realized"`
	Absorption      *int64    `json:"absorption"`
}

type EvaluationResponse struct {
	ID uuid.UUID `json:"id"`
	EvaluationPosition
	Findings string `json:"findings"`
	FollowUp string `json:"followUp"`
}

type EvaluationOverview struct {
	Current EvaluationPosition   `json:"current"`
	Items   []EvaluationResponse `json:"items"`
}

type BudgetYear struct {
	Year     int
	Value    int64
	Realized int64
}

type projectPosition struct {
	project    Project
	phases     []ProjectPhase
	weights    phaseWeights
	budgets    []BudgetYear
	evaluation EvaluationPosition
}

func newEvaluationResponse(evaluation ProjectEvaluation) EvaluationResponse {
	return EvaluationResponse{
		ID: evaluation.ID,
		EvaluationPosition: EvaluationPosition{
			Date:            evaluation.EvaluatedOn,
			PlannedProgress: evaluation.PlannedProgress,
			ActualProgress:  evaluation.ActualProgress,
			Budget:          evaluation.BudgetValue,
			Realized:        evaluation.RealizedValue,
			Absorption:      budgetAbsorption(evaluation.RealizedValue, evaluation.BudgetValue),
		},
		Findings: evaluation.Findings,
		FollowUp: evaluation.FollowUp,
	}
}

func budgetAbsorption(realized, budget int64) *int64 {
	if budget <= 0 {
		return nil
	}
	percent := int64(math.Round(float64(realized) / float64(budget) * 100))
	return &percent
}

func (s *service) currentPosition(ctx context.Context, projectID uuid.UUID) (projectPosition, error) {
	project, err := s.repository.FindProject(ctx, projectID)
	if err != nil {
		return projectPosition{}, projectReadErrors.Resolve(err)
	}
	phases, err := s.repository.ListPhases(ctx, projectID)
	if err != nil {
		return projectPosition{}, apperror.Internal(err)
	}
	budgetByPhase, err := s.repository.SumBudgetByPhase(ctx, projectID)
	if err != nil {
		return projectPosition{}, apperror.Internal(err)
	}
	today := s.today()
	budgets, err := s.repository.ListBudgetYears(ctx, projectID, today)
	if err != nil {
		return projectPosition{}, apperror.Internal(err)
	}

	position := projectPosition{project: project, phases: phases, weights: weighPhases(phases, budgetByPhase), budgets: budgets}
	position.evaluation = EvaluationPosition{Date: today, ActualProgress: project.Progress}
	if undatedPhases(phases) < len(phases) {
		planned := plannedProgress(phases, position.weights, today)
		position.evaluation.PlannedProgress = &planned
	}
	for _, budget := range budgets {
		position.evaluation.Budget += budget.Value
		position.evaluation.Realized += budget.Realized
	}
	position.evaluation.Absorption = budgetAbsorption(position.evaluation.Realized, position.evaluation.Budget)
	return position, nil
}

func (s *service) ListEvaluations(ctx context.Context, projectID uuid.UUID) (EvaluationOverview, error) {
	position, err := s.currentPosition(ctx, projectID)
	if err != nil {
		return EvaluationOverview{}, err
	}
	evaluations, err := s.repository.ListEvaluations(ctx, projectID)
	if err != nil {
		return EvaluationOverview{}, apperror.Internal(err)
	}
	return EvaluationOverview{Current: position.evaluation, Items: pagination.Map(evaluations, newEvaluationResponse)}, nil
}

func (s *service) CreateEvaluation(ctx context.Context, projectID, actorID uuid.UUID, request EvaluationRequest) (EvaluationResponse, error) {
	findings, followUp, err := evaluationTexts(request)
	if err != nil {
		return EvaluationResponse{}, err
	}
	position, err := s.currentPosition(ctx, projectID)
	if err != nil {
		return EvaluationResponse{}, err
	}
	if err := ensureOpen(position.project); err != nil {
		return EvaluationResponse{}, err
	}

	evaluation := ProjectEvaluation{
		ProjectID:       projectID,
		EvaluatedOn:     position.evaluation.Date,
		PlannedProgress: position.evaluation.PlannedProgress,
		ActualProgress:  position.evaluation.ActualProgress,
		BudgetValue:     position.evaluation.Budget,
		RealizedValue:   position.evaluation.Realized,
		Findings:        findings,
		FollowUp:        followUp,
		CreatedBy:       &actorID,
	}
	if err := s.repository.CreateEvaluation(ctx, &evaluation); err != nil {
		return EvaluationResponse{}, evaluationErrors.Resolve(err)
	}
	return newEvaluationResponse(evaluation), nil
}

func (s *service) UpdateEvaluation(ctx context.Context, projectID, evaluationID uuid.UUID, request EvaluationRequest) (EvaluationResponse, error) {
	findings, followUp, err := evaluationTexts(request)
	if err != nil {
		return EvaluationResponse{}, err
	}
	if err := s.ensureOpenProject(ctx, projectID); err != nil {
		return EvaluationResponse{}, err
	}
	evaluation, err := s.repository.FindEvaluation(ctx, projectID, evaluationID)
	if err != nil {
		return EvaluationResponse{}, evaluationErrors.Resolve(err)
	}
	evaluation.Findings, evaluation.FollowUp = findings, followUp
	if err := s.repository.SaveEvaluation(ctx, &evaluation); err != nil {
		return EvaluationResponse{}, evaluationErrors.Resolve(err)
	}
	return newEvaluationResponse(evaluation), nil
}

func (s *service) DeleteEvaluation(ctx context.Context, projectID, evaluationID uuid.UUID) error {
	if err := s.ensureOpenProject(ctx, projectID); err != nil {
		return err
	}
	return evaluationErrors.Resolve(s.repository.DeleteEvaluation(ctx, projectID, evaluationID))
}

func evaluationTexts(request EvaluationRequest) (string, string, error) {
	findings := strings.TrimSpace(request.Findings)
	if findings == "" {
		return "", "", errEvaluationTextEmpty
	}
	return findings, strings.TrimSpace(request.FollowUp), nil
}

func (r *gormRepository) ListEvaluations(ctx context.Context, projectID uuid.UUID) ([]ProjectEvaluation, error) {
	var evaluations []ProjectEvaluation
	err := r.db.WithContext(ctx).Where("project_id = ?", projectID).Order("evaluated_on DESC").Find(&evaluations).Error
	return evaluations, database.Translate(err)
}

func (r *gormRepository) FindEvaluation(ctx context.Context, projectID, id uuid.UUID) (ProjectEvaluation, error) {
	var evaluation ProjectEvaluation
	err := r.db.WithContext(ctx).Where("id = ? AND project_id = ?", id, projectID).Take(&evaluation).Error
	return evaluation, database.Translate(err)
}

func (r *gormRepository) CreateEvaluation(ctx context.Context, evaluation *ProjectEvaluation) error {
	return database.Translate(r.db.WithContext(ctx).Create(evaluation).Error)
}

func (r *gormRepository) SaveEvaluation(ctx context.Context, evaluation *ProjectEvaluation) error {
	return database.Translate(r.db.WithContext(ctx).Save(evaluation).Error)
}

func (r *gormRepository) DeleteEvaluation(ctx context.Context, projectID, id uuid.UUID) error {
	return r.deleteWhere(ctx, &ProjectEvaluation{}, "id = ? AND project_id = ?", id, projectID)
}

func (r *gormRepository) ListBudgetYears(ctx context.Context, projectID uuid.UUID, until time.Time) ([]BudgetYear, error) {
	var years []BudgetYear
	err := r.db.WithContext(ctx).Table("budget").
		Select(budgetYearSelect, until).
		Where("budget.project_id = ?", projectID).
		Order("budget.year ASC").
		Scan(&years).Error
	return years, database.Translate(err)
}

func (r *gormRepository) SumUnbudgetedCashOut(ctx context.Context, projectID uuid.UUID, until time.Time) (int64, error) {
	var total int64
	err := r.db.WithContext(ctx).Table("cash_transaction").
		Select("COALESCE(SUM(cash_transaction.amount), 0)").
		Where(unbudgetedCashCondition, projectID, until).
		Scan(&total).Error
	return total, database.Translate(err)
}
