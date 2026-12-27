package billing

import (
	"context"
	"net/http"
	"path"
	"strings"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm/clause"

	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/apperror"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/database"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/entity"
)

const (
	PaymentProofMaxBytes    = 5 << 20
	paymentProofNameMax     = 160
	paymentProofDefaultName = "bukti-bayar"
)

var paymentProofTypes = map[string]bool{
	"image/jpeg": true, "image/png": true, "image/webp": true, "application/pdf": true,
}

var (
	errPaymentNotFound      = apperror.NotFound("payment_not_found", "Pembayaran tidak ditemukan")
	errPaymentProofNotFound = apperror.NotFound("payment_proof_not_found", "Bukti bayar tidak ditemukan")
	errPaymentProofEmpty    = apperror.Unprocessable("payment_proof_empty", "Pilih berkas bukti bayar yang akan diunggah")
	errPaymentProofTooLarge = apperror.Unprocessable("payment_proof_too_large", "Ukuran bukti bayar paling besar 5 MB")
	errPaymentProofType     = apperror.Unprocessable("payment_proof_type", "Bukti bayar harus berformat JPG, PNG, WebP, atau PDF")

	paymentProofReadErrors  = database.ErrorMap{NotFound: errPaymentProofNotFound}
	paymentProofWriteErrors = database.ErrorMap{Referenced: errPaymentNotFound}
)

type PaymentProof struct {
	entity.Base
	PaymentID   uuid.UUID  `gorm:"type:uuid;not null;uniqueIndex:uq_billing_payment_proof_payment"`
	FileName    string     `gorm:"type:varchar(160);not null"`
	ContentType string     `gorm:"type:varchar(20);not null"`
	Size        int        `gorm:"not null"`
	Content     []byte     `gorm:"type:bytea;not null"`
	CreatedBy   *uuid.UUID `gorm:"type:uuid;index:idx_billing_payment_proof_created_by"`
}

func (PaymentProof) TableName() string {
	return "billing_payment_proof"
}

type PaymentProofUpload struct {
	FileName string
	Content  []byte
}

type PaymentProofResponse struct {
	FileName    string    `json:"fileName"`
	ContentType string    `json:"contentType"`
	UploadedAt  time.Time `json:"uploadedAt"`
}

type PaymentProofFile struct {
	ContentType string
	Content     []byte
}

func newPaymentProofResponse(row PaymentRow) *PaymentProofResponse {
	if row.ProofName == nil || row.ProofType == nil || row.ProofUploadedAt == nil {
		return nil
	}
	return &PaymentProofResponse{FileName: *row.ProofName, ContentType: *row.ProofType, UploadedAt: *row.ProofUploadedAt}
}

func (s *service) SavePaymentProof(ctx context.Context, paymentID uuid.UUID, upload PaymentProofUpload, actor *uuid.UUID) (PaymentProofResponse, error) {
	contentType, err := paymentProofType(upload.Content)
	if err != nil {
		return PaymentProofResponse{}, err
	}
	now := s.now()
	proof := PaymentProof{
		Base:        entity.Base{CreatedAt: now, UpdatedAt: now},
		PaymentID:   paymentID,
		FileName:    paymentProofName(upload.FileName),
		ContentType: contentType,
		Size:        len(upload.Content),
		Content:     upload.Content,
		CreatedBy:   actor,
	}
	if err := s.repository.SavePaymentProof(ctx, &proof); err != nil {
		return PaymentProofResponse{}, paymentProofWriteErrors.Resolve(err)
	}
	return PaymentProofResponse{FileName: proof.FileName, ContentType: proof.ContentType, UploadedAt: proof.UpdatedAt}, nil
}

func (s *service) PaymentProofFile(ctx context.Context, paymentID uuid.UUID) (PaymentProofFile, error) {
	proof, err := s.repository.FindPaymentProof(ctx, paymentID)
	if err != nil {
		return PaymentProofFile{}, paymentProofReadErrors.Resolve(err)
	}
	return PaymentProofFile{ContentType: proof.ContentType, Content: proof.Content}, nil
}

func paymentProofType(content []byte) (string, error) {
	if len(content) == 0 {
		return "", errPaymentProofEmpty
	}
	if len(content) > PaymentProofMaxBytes {
		return "", errPaymentProofTooLarge
	}
	contentType := http.DetectContentType(content)
	if !paymentProofTypes[contentType] {
		return "", errPaymentProofType
	}
	return contentType, nil
}

func paymentProofName(raw string) string {
	name := strings.TrimSpace(path.Base(strings.ReplaceAll(strings.ToValidUTF8(raw, ""), `\`, "/")))
	if name == "" || name == "." || name == "/" {
		return paymentProofDefaultName
	}
	runes := []rune(name)
	if len(runes) > paymentProofNameMax {
		return string(runes[len(runes)-paymentProofNameMax:])
	}
	return name
}

func (r *gormRepository) SavePaymentProof(ctx context.Context, proof *PaymentProof) error {
	return database.Translate(r.db.WithContext(ctx).
		Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "payment_id"}},
			DoUpdates: clause.AssignmentColumns([]string{"file_name", "content_type", "size", "content", "created_by", "updated_at"}),
		}).
		Create(proof).Error)
}

func (r *gormRepository) FindPaymentProof(ctx context.Context, paymentID uuid.UUID) (PaymentProof, error) {
	var proof PaymentProof
	err := r.db.WithContext(ctx).Where("payment_id = ?", paymentID).Take(&proof).Error
	return proof, database.Translate(err)
}
