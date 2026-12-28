package spending

const (
	Uncategorized = ""
	Consumable    = "consumable"
	Labor         = "labor"
	Rental        = "rental"
	Subcontract   = "subcontract"
	Other         = "other"

	CheckExpression = "category IN ('','consumable','labor','rental','subcontract','other')"
)

var labels = map[string]string{
	Consumable:    "Bahan habis pakai",
	Labor:         "Upah tenaga kerja",
	Rental:        "Sewa alat",
	Subcontract:   "Subkontraktor",
	Other:         "Lainnya",
	Uncategorized: "Belum dikategorikan",
}

func Categories() []string {
	return []string{Consumable, Labor, Rental, Subcontract, Other, Uncategorized}
}

func Label(category string) string {
	return labels[category]
}
