package billing

import (
	"errors"
	"io"
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/apperror"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/httprequest"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/httpresponse"
)

const (
	paymentProofField     = "file"
	paymentProofFormSlack = 64 << 10
)

func (c *Controller) SavePaymentProof(ctx *gin.Context) {
	paymentID, err := httprequest.PathID(ctx, idParam)
	if err != nil {
		_ = ctx.Error(err)
		return
	}
	upload, err := readPaymentProof(ctx)
	if err != nil {
		_ = ctx.Error(err)
		return
	}
	proof, err := c.service.SavePaymentProof(ctx.Request.Context(), paymentID, upload, actorOf(ctx))
	httpresponse.Respond(ctx, proof, err)
}

func (c *Controller) PaymentProofFile(ctx *gin.Context) {
	paymentID, err := httprequest.PathID(ctx, idParam)
	if err != nil {
		_ = ctx.Error(err)
		return
	}
	file, err := c.service.PaymentProofFile(ctx.Request.Context(), paymentID)
	if err != nil {
		_ = ctx.Error(err)
		return
	}
	ctx.Header("Cache-Control", "private, no-store")
	ctx.Header("X-Content-Type-Options", "nosniff")
	ctx.Data(http.StatusOK, file.ContentType, file.Content)
}

func readPaymentProof(ctx *gin.Context) (PaymentProofUpload, error) {
	ctx.Request.Body = http.MaxBytesReader(ctx.Writer, ctx.Request.Body, PaymentProofMaxBytes+paymentProofFormSlack)
	header, err := ctx.FormFile(paymentProofField)
	if err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			return PaymentProofUpload{}, errPaymentProofTooLarge
		}
		return PaymentProofUpload{}, errPaymentProofEmpty
	}
	file, err := header.Open()
	if err != nil {
		return PaymentProofUpload{}, apperror.Internal(err)
	}
	defer file.Close()
	content, err := io.ReadAll(io.LimitReader(file, PaymentProofMaxBytes+1))
	if err != nil {
		return PaymentProofUpload{}, apperror.Internal(err)
	}
	return PaymentProofUpload{FileName: header.Filename, Content: content}, nil
}
