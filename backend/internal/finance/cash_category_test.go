package finance

import (
	"testing"

	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/spending"
)

func TestOnlyCashOutKeepsACategory(t *testing.T) {
	var transaction CashTransaction
	applyCashTransactionRequest(&transaction, CashTransactionRequest{Type: cashOut, Category: spending.Rental})
	if transaction.Category != spending.Rental {
		t.Fatalf("cash out category = %q", transaction.Category)
	}
	applyCashTransactionRequest(&transaction, CashTransactionRequest{Type: cashIn, Category: spending.Rental})
	if transaction.Category != spending.Uncategorized {
		t.Fatalf("cash in category = %q", transaction.Category)
	}
}
