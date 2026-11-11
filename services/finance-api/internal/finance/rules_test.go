package finance

import "testing"

func TestSigned(t *testing.T) {
	tests := []struct {
		kind   string
		amount int64
		want   int64
		err    bool
	}{
		{"income", 100, 100, false},
		{"expense", 40, -40, false},
		{"expense", 0, 0, true},
		{"transfer", 20, 0, true},
	}

	for _, tt := range tests {
		got, err := Signed(tt.kind, tt.amount)
		if got != tt.want || (err != nil) != tt.err {
			t.Fatalf("%v: got %d %v", tt, got, err)
		}
	}
}

func TestBalance(t *testing.T) {
	if got := Balance(1000, []int64{200, -50}); got != 1150 {
		t.Fatal(got)
	}
}

func TestTransferPreservesTotal(t *testing.T) {
	a, b := Balance(1000, []int64{-200}), Balance(300, []int64{200})
	if a+b != 1300 {
		t.Fatal(a, b)
	}
}
