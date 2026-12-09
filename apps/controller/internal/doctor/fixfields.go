package doctor

import "strings"

// FillFix gives every finding that is not ok the per-fix fields of its fix
// (CRSP749): What is one sentence about what the fix does, Target is the
// object it changes, Admin says it needs administrator rights. A check that
// set a field keeps it. The fill never invents a command.
func FillFix(f Finding) Finding {
	if f.Severity == OK || f.Severity == Info {
		return f
	}
	if f.Fix.What == "" {
		f.Fix.What = oneSentence(f.Fix.Text)
	}
	if f.Fix.Target == "" && f.Subject.Kind != "controller" {
		f.Fix.Target = f.Subject.Name
	}
	if f.NeedsAdmin {
		f.Fix.Admin = true
	}
	return f
}

// oneSentence cuts text at its first full stop, so the field holds one sentence.
func oneSentence(text string) string {
	text = strings.TrimSpace(text)
	if i := strings.Index(text, ". "); i > 0 {
		return text[:i+1]
	}
	return text
}
