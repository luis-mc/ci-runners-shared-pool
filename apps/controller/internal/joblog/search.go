package joblog

// Search inside the log of one job (CRSP729). It reads the parsed, redacted log that Get serves, so a hit never
// shows a secret the log view hides, and the work is bounded by that log (at most MaxLogBytes) and by the caps.

import (
	"context"
	"unicode"
	"unicode/utf16"
)

// Caps of one search. A line is cut around the match to MaxHitText characters.
const (
	MaxHitText = 400
	// checkEvery is how many lines are scanned between looks at the context.
	checkEvery = 512
)

// SearchQuery is what the caller asks for.
type SearchQuery struct {
	// Text is the plain text to find, case-insensitive; it must not be empty.
	Text string
	// MaxHits stops the search of this job after that many hits; zero or less finds none.
	MaxHits int
}

// Hit is one line that holds the text. Start and End are UTF-16 offsets into Text (End exclusive), so a
// browser can slice with them.
type Hit struct {
	Step      int
	StepName  string
	Line      int
	Text      string
	Start     int
	End       int
	Truncated bool // the line was cut: Text is the part around the match
}

// SearchResult is the answer for one job.
type SearchResult struct {
	// Available is true when the log was searched; else Reason says why not (running, expired).
	Available bool
	Reason    string
	Hits      []Hit
	// Capped is true when the search stopped at MaxHits, so more lines may match.
	Capped bool
	// LogCut is true when GitHub's log was longer than the read limit, so the end was not searched.
	LogCut bool
}

// Search finds the lines of the job's log that hold the text. A running or expired log answers
// Available=false with the reason, like Get.
func (s *Service) Search(ctx context.Context, jobID int64, q SearchQuery) (SearchResult, error) {
	e, res, err := s.open(ctx, jobID)
	if err != nil {
		return SearchResult{}, err
	}
	if e == nil {
		return SearchResult{Reason: res.Reason}, nil
	}
	out := SearchResult{Available: true, LogCut: e.over, Hits: []Hit{}}
	needle := fold([]rune(q.Text))
	if len(needle) == 0 || q.MaxHits <= 0 {
		return out, nil
	}
	scanned := 0
	for i, st := range e.steps {
		if i >= len(e.lines) {
			break
		}
		for _, l := range e.lines[i] {
			if scanned++; scanned%checkEvery == 0 && ctx.Err() != nil {
				return out, ctx.Err()
			}
			at := indexFold([]rune(l.Text), needle)
			if at < 0 {
				continue
			}
			if len(out.Hits) >= q.MaxHits {
				out.Capped = true
				return out, nil
			}
			out.Hits = append(out.Hits, makeHit(st, l, at, len(needle)))
		}
	}
	return out, nil
}

func makeHit(st Step, l Line, at, n int) Hit {
	rs := []rune(l.Text)
	lo, hi := 0, len(rs)
	h := Hit{Step: st.Number, StepName: st.Name, Line: l.N}
	if len(rs) > MaxHitText {
		h.Truncated = true
		lo = max(0, at-(MaxHitText-n)/2)
		hi = min(len(rs), lo+MaxHitText)
		lo = max(0, hi-MaxHitText)
	}
	h.Text = string(rs[lo:hi])
	h.Start = len(utf16.Encode(rs[lo:at]))
	h.End = h.Start + len(utf16.Encode(rs[at:at+n]))
	return h
}

// fold lowers every rune one to one, so an index in the folded text is an index in the original.
func fold(rs []rune) []rune {
	out := make([]rune, len(rs))
	for i, r := range rs {
		out[i] = unicode.ToLower(r)
	}
	return out
}

// indexFold returns the rune index of the first case-insensitive match of the folded needle, or -1.
func indexFold(hay, needle []rune) int {
	if len(needle) == 0 || len(hay) < len(needle) {
		return -1
	}
	first := needle[0]
	for i := 0; i+len(needle) <= len(hay); i++ {
		if unicode.ToLower(hay[i]) != first {
			continue
		}
		j := 1
		for j < len(needle) && unicode.ToLower(hay[i+j]) == needle[j] {
			j++
		}
		if j == len(needle) {
			return i
		}
	}
	return -1
}
