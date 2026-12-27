//go:build integration

package integration

import (
	"bytes"
	"context"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/billing"
)

func TestPaymentProofIsStoredReplacedAndShownInTheHistory(t *testing.T) {
	ctx := context.Background()
	ensureAccount(t, "1110", "Kas", "asset")
	ensureAccount(t, "2100", "Utang Usaha", "liability")
	bills := billing.NewService(billing.NewRepository(db, billing.NewFinanceCashBook))
	payable, err := bills.CreatePayable(ctx, billing.PayableRequest{
		VendorID: newContractor(t), Reference: uniqueCode("UJI-BUKTI-"), DueDate: time.Now().AddDate(0, 0, 30), Amount: 900_000,
	})
	if err != nil {
		t.Fatalf("create payable: %v", err)
	}
	paid, err := bills.PayPayable(ctx, payable.ID, billing.PaymentRequest{Amount: 400_000}, nil)
	if err != nil || paid.PaymentID == nil {
		t.Fatalf("pay payable: id %v, err %v", paid.PaymentID, err)
	}
	proofOf := func() *billing.PaymentProofResponse {
		t.Helper()
		history, err := bills.PayablePayments(ctx, payable.ID, billing.PaymentQuery{})
		if err != nil || len(history.Items) != 1 {
			t.Fatalf("history: %d items, err %v", len(history.Items), err)
		}
		return history.Items[0].Proof
	}
	if proofOf() != nil {
		t.Fatal("a new payment must not have a proof")
	}

	first, second := []byte("%PDF-1.4 salah"), []byte("%PDF-1.4 nota benar")
	if _, err := bills.SavePaymentProof(ctx, *paid.PaymentID, billing.PaymentProofUpload{FileName: "salah.pdf", Content: first}, nil); err != nil {
		t.Fatalf("save proof: %v", err)
	}
	if _, err := bills.SavePaymentProof(ctx, *paid.PaymentID, billing.PaymentProofUpload{FileName: "nota.pdf", Content: second}, nil); err != nil {
		t.Fatalf("replace proof: %v", err)
	}
	if proof := proofOf(); proof == nil || proof.FileName != "nota.pdf" || proof.ContentType != "application/pdf" {
		t.Fatalf("got proof %+v", proof)
	}
	file, err := bills.PaymentProofFile(ctx, *paid.PaymentID)
	if err != nil || !bytes.Equal(file.Content, second) {
		t.Fatalf("got %q, err %v", file.Content, err)
	}
	if got := count(t, "SELECT COUNT(*) FROM billing_payment_proof WHERE payment_id = ?", *paid.PaymentID); got != 1 {
		t.Fatalf("got %d proofs for one payment", got)
	}
	if _, err := bills.SavePaymentProof(ctx, uuid.New(), billing.PaymentProofUpload{Content: second}, nil); appCode(err) != "payment_not_found" {
		t.Fatalf("unknown payment: err = %v", err)
	}
}
