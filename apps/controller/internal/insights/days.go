package insights

// RangeDays are the ranges every analytics route accepts (owner decisions D167, D177, D186): one shared
// Days parameter in the contract.
var RangeDays = []int{1, 7, 14, 30, 90}

// DefaultDays is the range when the caller names none.
const DefaultDays = 14

// ValidDays says whether d is one of RangeDays.
func ValidDays(d int) bool {
	for _, v := range RangeDays {
		if v == d {
			return true
		}
	}
	return false
}
