package project

import (
	"mime"
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/access"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/apperror"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/httprequest"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/httpresponse"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/middleware"
)

func (c *Controller) RequireFinanceRead(ctx *gin.Context) {
	role, _ := middleware.AuthenticatedRole(ctx)
	if !access.Allows(role, access.ModuleFinance, access.LevelRead) {
		_ = ctx.Error(apperror.Forbidden("forbidden", access.DeniedMessage(access.ModuleFinance, access.LevelRead)))
		ctx.Abort()
		return
	}
	ctx.Next()
}

func (c *Controller) ListEvaluations(ctx *gin.Context) {
	projectID, err := httprequest.PathID(ctx, projectParam)
	if err != nil {
		_ = ctx.Error(err)
		return
	}
	overview, err := c.service.ListEvaluations(ctx.Request.Context(), projectID)
	httpresponse.Respond(ctx, overview, err)
}

func (c *Controller) CreateEvaluation(ctx *gin.Context) {
	projectID, err := httprequest.PathID(ctx, projectParam)
	if err != nil {
		_ = ctx.Error(err)
		return
	}
	actorID, err := httprequest.UserID(ctx)
	if err != nil {
		_ = ctx.Error(err)
		return
	}
	var request EvaluationRequest
	if err := httprequest.BindJSON(ctx, &request); err != nil {
		_ = ctx.Error(err)
		return
	}
	evaluation, err := c.service.CreateEvaluation(ctx.Request.Context(), projectID, actorID, request)
	httpresponse.RespondCreated(ctx, evaluation, err)
}

func (c *Controller) UpdateEvaluation(ctx *gin.Context) {
	projectID, evaluationID, err := nestedIDs(ctx)
	if err != nil {
		_ = ctx.Error(err)
		return
	}
	var request EvaluationRequest
	if err := httprequest.BindJSON(ctx, &request); err != nil {
		_ = ctx.Error(err)
		return
	}
	evaluation, err := c.service.UpdateEvaluation(ctx.Request.Context(), projectID, evaluationID, request)
	httpresponse.Respond(ctx, evaluation, err)
}

func (c *Controller) DeleteEvaluation(ctx *gin.Context) {
	projectID, evaluationID, err := nestedIDs(ctx)
	if err != nil {
		_ = ctx.Error(err)
		return
	}
	httpresponse.RespondNoContent(ctx, c.service.DeleteEvaluation(ctx.Request.Context(), projectID, evaluationID))
}

func (c *Controller) FinalReport(ctx *gin.Context) {
	projectID, err := httprequest.PathID(ctx, projectParam)
	if err != nil {
		_ = ctx.Error(err)
		return
	}
	file, err := c.service.FinalReport(ctx.Request.Context(), projectID)
	if err != nil {
		_ = ctx.Error(err)
		return
	}
	ctx.Header("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": file.Name}))
	ctx.Header("Access-Control-Expose-Headers", "Content-Disposition")
	ctx.Header("Cache-Control", "private, no-store")
	ctx.Data(http.StatusOK, "application/pdf", file.Content)
}
