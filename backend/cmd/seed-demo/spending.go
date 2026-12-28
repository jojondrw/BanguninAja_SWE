package main

import (
	"strings"

	"github.com/nathanaelmosesES/BanguninAjaApp/backend/internal/shared/spending"
)

var workCategories = []struct {
	category string
	words    []string
}{
	{spending.Other, []string{"commissioning", "desain"}},
	{spending.Rental, []string{"pematangan", "cut and fill", "dewatering", "pancang", "perbaikan tanah", "bore pile", "persiapan"}},
	{spending.Subcontract, []string{"mep", "instalasi", "lift", "fasad", "dock leveler", "clubhouse"}},
	{spending.Labor, []string{"interior", "arsitektur", "taman", "lansekap", "lapangan", "fit-out", "finishing"}},
}

var spendingLabels = map[string]string{
	spending.Consumable:  "Pembelian material",
	spending.Labor:       "Upah tukang",
	spending.Rental:      "Sewa alat berat",
	spending.Subcontract: "Pekerjaan subkontraktor",
	spending.Other:       "Jasa uji dan perencanaan",
}

func workCategory(description string) string {
	lowered := strings.ToLower(description)
	for _, group := range workCategories {
		for _, word := range group.words {
			if strings.Contains(lowered, word) {
				return group.category
			}
		}
	}
	return spending.Consumable
}

func projectBudgetByCategory() map[string]map[string]int64 {
	budgets := map[string]map[string]int64{}
	for _, seed := range demoProjects() {
		totals := map[string]int64{}
		for _, item := range seed.items {
			totals[workCategory(item.description)] += int64(item.volume * float64(item.unitPrice))
		}
		budgets[seed.code] = totals
	}
	return budgets
}

func assignSpendingCategories(schedule []cashSeed) []cashPlan {
	budgets, spent := projectBudgetByCategory(), map[string]map[string]int64{}
	plans := make([]cashPlan, len(schedule))
	for index, seed := range schedule {
		plans[index].cashSeed = seed
		cash := &plans[index]
		if cash.kind != cashOut || cash.project == "" {
			continue
		}
		if cash.account != constructionAccount {
			cash.category = spending.Other
			continue
		}
		if spent[cash.project] == nil {
			spent[cash.project] = map[string]int64{}
		}
		cash.category = leastAbsorbed(budgets[cash.project], spent[cash.project])
		spent[cash.project][cash.category] += cash.amount
		cash.note = spendingLabels[cash.category] + strings.TrimPrefix(cash.note, constructionNote)
	}
	return plans
}

func leastAbsorbed(budget, spent map[string]int64) string {
	chosen, lowest := "", 0.0
	for _, category := range []string{spending.Consumable, spending.Labor, spending.Rental, spending.Other, spending.Subcontract} {
		if budget[category] == 0 || (category == spending.Subcontract && chosen != "") {
			continue
		}
		if share := float64(spent[category]) / float64(budget[category]); chosen == "" || share < lowest {
			chosen, lowest = category, share
		}
	}
	if chosen == "" {
		return spending.Consumable
	}
	return chosen
}
