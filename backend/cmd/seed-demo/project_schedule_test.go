package main

import (
	"testing"
	"time"
)

func TestContractorPaymentsStartWithTheProject(t *testing.T) {
	starts := map[string]int{}
	for _, seed := range demoProjects() {
		starts[seed.code] = seed.startMonth
	}
	s := &seeder{today: time.Date(2026, time.December, 20, 0, 0, 0, 0, time.UTC)}
	for _, cash := range s.cashSchedule() {
		if cash.account != "5100" || cash.project == "" {
			continue
		}
		if start := starts[cash.project]; -cash.monthsAgo < start {
			t.Errorf("%s dibayar %d bulan lalu, sedangkan proyek mulai di bulan %d", cash.project, cash.monthsAgo, start)
		}
	}
}
