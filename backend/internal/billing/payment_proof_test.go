package billing

import (
	"bytes"
	"context"
	"errors"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/config"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/database"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/databasetest"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/middleware"
	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/token"
)

var pdfProof = []byte("%PDF-1.4 nota uji")

type proofStore struct {
	Repository
	saved   *PaymentProof
	failure error
}

func (f *proofStore) SavePaymentProof(_ context.Context, proof *PaymentProof) error {
	if f.failure != nil {
		return f.failure
	}
	f.saved = proof
	return nil
}

func (f *proofStore) FindPaymentProof(context.Context, uuid.UUID) (PaymentProof, error) {
	return PaymentProof{}, database.ErrNotFound
}

func TestPaymentProofRejectsFilesThatAreNotAReceipt(t *testing.T) {
	cases := map[string]struct {
		content []byte
		want    error
	}{
		"empty":     {nil, errPaymentProofEmpty},
		"too large": {append(bytes.Clone(pdfProof), make([]byte, PaymentProofMaxBytes)...), errPaymentProofTooLarge},
		"html":      {[]byte("<html><script>alert(1)</script></html>"), errPaymentProofType},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			store := &proofStore{}
			_, err := NewService(store).SavePaymentProof(context.Background(), uuid.New(), PaymentProofUpload{FileName: "nota.pdf", Content: tc.content}, nil)
			if !errors.Is(err, tc.want) || store.saved != nil {
				t.Fatalf("got %v, saved %v", err, store.saved != nil)
			}
		})
	}
}

func TestPaymentProofKeepsWhoUploadedItAndACleanName(t *testing.T) {
	store, paymentID, actor := &proofStore{}, uuid.New(), uuid.New()
	response, err := NewService(store).SavePaymentProof(context.Background(), paymentID,
		PaymentProofUpload{FileName: `C:\nota\kuitansi termin 1.pdf`, Content: pdfProof}, &actor)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if response.FileName != "kuitansi termin 1.pdf" || response.ContentType != "application/pdf" || response.UploadedAt.IsZero() {
		t.Fatalf("got %+v", response)
	}
	if store.saved.PaymentID != paymentID || *store.saved.CreatedBy != actor || store.saved.Size != len(pdfProof) {
		t.Fatalf("got %+v", store.saved)
	}
}

func TestPaymentProofNameIsNeverEmptyOrTooLong(t *testing.T) {
	if got := paymentProofName("  "); got != paymentProofDefaultName {
		t.Fatalf("got %q", got)
	}
	long := paymentProofName(strings.Repeat("é", 300) + ".pdf")
	if len([]rune(long)) != paymentProofNameMax || !strings.HasSuffix(long, ".pdf") {
		t.Fatalf("got %d runes: %q", len([]rune(long)), long)
	}
}

func TestPaymentProofReportsMissingPaymentAndMissingProof(t *testing.T) {
	service := NewService(&proofStore{failure: database.ErrReferenceViolated})
	if _, err := service.SavePaymentProof(context.Background(), uuid.New(), PaymentProofUpload{Content: pdfProof}, nil); !errors.Is(err, errPaymentNotFound) {
		t.Fatalf("got %v", err)
	}
	if _, err := service.PaymentProofFile(context.Background(), uuid.New()); !errors.Is(err, errPaymentProofNotFound) {
		t.Fatalf("got %v", err)
	}
}

func TestPaymentReturnsItsIDSoAProofCanBeAttached(t *testing.T) {
	store := newLedgerStore()
	invoice := store.addInvoice("INV-UJI", uuid.New(), 1000, 0)
	response, err := NewService(store).PayInvoice(context.Background(), invoice.ID, PaymentRequest{Amount: 400}, nil)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if response.PaymentID == nil || *response.PaymentID != store.payments[0].ID {
		t.Fatalf("got payment id %v", response.PaymentID)
	}
}

func TestPaymentProofRouteRejectsOversizedBodyBeforeTheDatabase(t *testing.T) {
	gin.SetMode(gin.TestMode)
	db, recorder := databasetest.Open(t)
	tokens := token.NewManager(config.Token{AccessSecret: "proof-test", AccessTTL: time.Minute, Issuer: "proof-test"})
	access, err := tokens.IssueAccess(uuid.New())
	if err != nil {
		t.Fatalf("issue access token: %v", err)
	}
	router := gin.New()
	router.Use(middleware.ErrorHandler())
	NewModule(db, tokens, config.Onchain{}, config.Gateway{}).RegisterRoutes(router.Group("/api"))

	var body bytes.Buffer
	form := multipart.NewWriter(&body)
	part, err := form.CreateFormFile("file", "nota.pdf")
	if err != nil {
		t.Fatalf("create form file: %v", err)
	}
	if _, err := part.Write(make([]byte, PaymentProofMaxBytes+paymentProofFormSlack)); err != nil {
		t.Fatalf("write form file: %v", err)
	}
	if err := form.Close(); err != nil {
		t.Fatalf("close form: %v", err)
	}
	send := func(authorization string) int {
		request := httptest.NewRequest(http.MethodPut, "/api/billing/payments/"+uuid.NewString()+"/proof", bytes.NewReader(body.Bytes()))
		request.Header.Set("Content-Type", form.FormDataContentType())
		request.Header.Set("Authorization", authorization)
		response := httptest.NewRecorder()
		router.ServeHTTP(response, request)
		return response.Code
	}
	if got := send(""); got != http.StatusUnauthorized {
		t.Fatalf("without a token: got %d", got)
	}
	if got := send("Bearer " + access.Value); got != http.StatusUnprocessableEntity {
		t.Fatalf("oversized: got %d", got)
	}
	if len(recorder.Queries()) != 0 {
		t.Fatalf("got %d queries", len(recorder.Queries()))
	}
}
