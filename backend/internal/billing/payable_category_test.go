package billing

import (
	"testing"

	"github.com/google/uuid"

	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/spending"
)

func TestPurchaseOrderPayableDefaultsToConsumable(t *testing.T) {
	order := uuid.New()
	for name, test := range map[string]struct {
		request PayableRequest
		want    string
	}{
		"dari pesanan":       {PayableRequest{PurchaseOrderID: &order}, spending.Consumable},
		"pilihan pengguna":   {PayableRequest{PurchaseOrderID: &order, Category: spending.Rental}, spending.Rental},
		"tanpa pesanan":      {PayableRequest{}, spending.Uncategorized},
		"manual berkategori": {PayableRequest{Category: spending.Labor}, spending.Labor},
	} {
		if got := payableCategory(test.request); got != test.want {
			t.Errorf("%s: got %q, want %q", name, got, test.want)
		}
	}
}
