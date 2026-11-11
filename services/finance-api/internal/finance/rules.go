package finance

import "errors"

var ErrAmount = errors.New("amount_cents must be positive")

func Signed(kind string, amount int64) (int64, error) {
	if amount <= 0 {
		return 0, ErrAmount
	}

	switch kind {
	case "income":
		return amount, nil
	case "expense":
		return -amount, nil
	default:
		return 0, errors.New("invalid kind")
	}
}

func Balance(opening int64, movements []int64) int64 {
	n := opening
	for _, m := range movements {
		n += m
	}
	return n
}
