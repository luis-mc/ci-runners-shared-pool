// Package output prints tables and JSON for the CLI (cli R5.10, R5.11, R5.13,
// R6.7). It never writes colour: no meaning rests on colour alone, so the
// no-colour rule holds on every terminal.
package output

import (
	"encoding/json"
	"fmt"
	"io"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

// MaxWidth is the width default list output must fit (cli R6.7).
const MaxWidth = 80

// Table writes an aligned table with a header row. With width 0 (output that
// is not a terminal) nothing is cut. With a terminal width, the widest column
// other than the first shrinks until the row fits and its cells end in an
// ellipsis; the first column (the name) keeps its width unless it is wider than
// the terminal less 20, so two rows never look the same.
func Table(w io.Writer, width int, headers []string, rows [][]string) {
	cols := len(headers)
	widths := make([]int, cols)
	for i, h := range headers {
		widths[i] = utf8.RuneCountInString(h)
	}
	for _, r := range rows {
		for i := 0; i < cols && i < len(r); i++ {
			if n := utf8.RuneCountInString(r[i]); n > widths[i] {
				widths[i] = n
			}
		}
	}
	// A first column wider than the terminal less 20 would leave nothing for
	// the rest; only then is it cut.
	if width > 0 && cols > 1 {
		if limit := max(width-20, 20); widths[0] > limit {
			widths[0] = limit
		}
	}
	// Shrink the widest column (never the first) until the row fits. When the
	// others are at their floor the row stays wide and the terminal wraps it.
	for width > 0 && cols > 1 {
		total := 2 * (cols - 1)
		widest := 1
		for i, n := range widths {
			total += n
			if i > 0 && n > widths[widest] {
				widest = i
			}
		}
		if total <= width || widths[widest] <= 4 {
			break
		}
		widths[widest]--
	}
	line := func(cells []string) {
		var b strings.Builder
		for i := 0; i < cols; i++ {
			c := ""
			if i < len(cells) {
				c = cells[i]
			}
			if width > 0 {
				c = Cut(c, widths[i])
			}
			b.WriteString(c)
			if i < cols-1 {
				b.WriteString(strings.Repeat(" ", widths[i]-utf8.RuneCountInString(c)+2))
			}
		}
		_, _ = fmt.Fprintln(w, b.String())
	}
	line(headers)
	for _, r := range rows {
		line(r)
	}
}

// Natural is the width of the table when nothing is cut.
func Natural(headers []string, rows [][]string) int {
	total := 2 * (len(headers) - 1)
	for i, h := range headers {
		n := utf8.RuneCountInString(h)
		for _, r := range rows {
			if i < len(r) {
				n = max(n, utf8.RuneCountInString(r[i]))
			}
		}
		total += n
	}
	return total
}

// DropToFit removes the columns named in drop, in that order, until the table
// fits width without a cut. width 0 (not a terminal) removes nothing. What is
// left may still be cut by Table when even that does not fit.
func DropToFit(width int, headers []string, rows [][]string, drop ...string) ([]string, [][]string) {
	for _, name := range drop {
		if width <= 0 || Natural(headers, rows) <= width {
			break
		}
		at := -1
		for i, h := range headers {
			if h == name {
				at = i
			}
		}
		if at < 0 {
			continue
		}
		cut := func(s []string) []string {
			if at >= len(s) {
				return s
			}
			return append(append([]string(nil), s[:at]...), s[at+1:]...)
		}
		headers = cut(headers)
		nr := make([][]string, len(rows))
		for i, r := range rows {
			nr[i] = cut(r)
		}
		rows = nr
	}
	return headers, rows
}

// Cut shortens s to n runes, ending in an ellipsis when it had to cut.
func Cut(s string, n int) string {
	if utf8.RuneCountInString(s) <= n {
		return s
	}
	if n <= 1 {
		return "…"
	}
	r := []rune(s)
	return string(r[:n-1]) + "…"
}

// JSON writes v as one indented JSON document (cli R5.11).
func JSON(w io.Writer, v any) error {
	enc := json.NewEncoder(w)
	enc.SetIndent("", "  ")
	return enc.Encode(v)
}

// Line writes v as one compact JSON line, for job watch --json.
func Line(w io.Writer, v any) error {
	return json.NewEncoder(w).Encode(v)
}

// Time formats a time as 2026-11-02 14:30 in UTC, or "-" when absent.
func Time(t *time.Time) string {
	if t == nil || t.IsZero() {
		return "-"
	}
	return t.UTC().Format("2006-01-02 15:04")
}

// Number formats n with a thin space between thousands: 12 345.
func Number(n int64) string {
	s := strconv.FormatInt(n, 10)
	neg := strings.HasPrefix(s, "-")
	s = strings.TrimPrefix(s, "-")
	var parts []string
	for len(s) > 3 {
		parts = append([]string{s[len(s)-3:]}, parts...)
		s = s[:len(s)-3]
	}
	parts = append([]string{s}, parts...)
	out := strings.Join(parts, " ")
	if neg {
		out = "-" + out
	}
	return out
}

// Percent formats a load as 45%, or "-" when unknown.
func Percent(p *float32) string {
	if p == nil {
		return "-"
	}
	return strconv.Itoa(int(*p+0.5)) + "%"
}

// Age formats how long ago t was, as 5 min, 3 h or 2 d.
func Age(t *time.Time, now time.Time) string {
	if t == nil || t.IsZero() {
		return "-"
	}
	d := now.Sub(*t)
	switch {
	case d < time.Minute:
		return "now"
	case d < time.Hour:
		return fmt.Sprintf("%d min", int(d.Minutes()))
	case d < 48*time.Hour:
		return fmt.Sprintf("%d h", int(d.Hours()))
	default:
		return fmt.Sprintf("%d d", int(d.Hours()/24))
	}
}

// Dash returns "-" for an empty string.
func Dash(s string) string {
	if s == "" {
		return "-"
	}
	return s
}
