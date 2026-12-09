package audit

import (
	"bytes"
	"go/ast"
	"go/parser"
	"go/token"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"testing"
)

var actionShape = regexp.MustCompile(`^[a-z][a-z_]*(\.[a-z_]+)+$`)

// recordCalls are the calls whose third argument is an audit action.
var recordCalls = map[string]bool{"Record": true, "RecordRefused": true, "RecordTx": true, "Audit": true, "audit": true}

// actionHints are the words one of which a source must hold to emit an audit action (call names, Act, action).
var actionHints = [][]byte{[]byte("Record"), []byte("Audit"), []byte("audit"), []byte("Act"), []byte("action"), []byte("Action")}

func hasAny(src []byte, subs [][]byte) bool {
	for _, s := range subs {
		if bytes.Contains(src, s) {
			return true
		}
	}
	return false
}

// emittedActions walks the controller source and returns every audit action the
// code emits: literals passed as the action of a record call, constants named
// Act* or Action*, and Action: fields. A name built as "prefix." + x comes back
// as "prefix.*".
func emittedActions(t *testing.T) []string {
	t.Helper()
	root := filepath.Join("..", "..")
	seen := map[string]bool{}
	add := func(s string) {
		if actionShape.MatchString(strings.TrimSuffix(s, ".*")) {
			seen[s] = true
		}
	}
	lit := func(e ast.Expr) (string, bool) {
		switch x := e.(type) {
		case *ast.BasicLit:
			if x.Kind == token.STRING {
				s, err := strconv.Unquote(x.Value)
				return s, err == nil
			}
		case *ast.BinaryExpr:
			if x.Op == token.ADD {
				if l, ok := x.X.(*ast.BasicLit); ok && l.Kind == token.STRING {
					s, err := strconv.Unquote(l.Value)
					if err == nil && strings.HasSuffix(s, ".") {
						return s + "*", true
					}
				}
			}
		}
		return "", false
	}
	err := filepath.WalkDir(root, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.IsDir() {
			if d.Name() == "gen" || d.Name() == "sqlcgen" || d.Name() == "client" {
				return filepath.SkipDir
			}
			return nil
		}
		if !strings.HasSuffix(path, ".go") || strings.HasSuffix(path, "_test.go") {
			return nil
		}
		src, rerr := os.ReadFile(path)
		if rerr != nil {
			return rerr
		}
		// Every action comes from a record call, an Act*/action* value, an Action: field or an
		// action assignment; a source with none of these words has nothing to find.
		if !hasAny(src, actionHints) {
			return nil
		}
		f, perr := parser.ParseFile(token.NewFileSet(), path, src, parser.SkipObjectResolution)
		if perr != nil {
			return perr
		}
		ast.Inspect(f, func(n ast.Node) bool {
			switch x := n.(type) {
			case *ast.CallExpr:
				name := ""
				switch fn := x.Fun.(type) {
				case *ast.SelectorExpr:
					name = fn.Sel.Name
				case *ast.Ident:
					name = fn.Name
				}
				if recordCalls[name] && len(x.Args) > 2 {
					if s, ok := lit(x.Args[2]); ok {
						add(s)
					}
				}
			case *ast.ValueSpec:
				for i, id := range x.Names {
					if (strings.HasPrefix(id.Name, "Act") || strings.HasPrefix(id.Name, "action")) && i < len(x.Values) {
						if s, ok := lit(x.Values[i]); ok {
							add(s)
						}
					}
				}
			case *ast.KeyValueExpr:
				if k, ok := x.Key.(*ast.Ident); ok && k.Name == "Action" {
					if s, ok := lit(x.Value); ok {
						add(s)
					}
				}
			case *ast.AssignStmt:
				for i, l := range x.Lhs {
					if id, ok := l.(*ast.Ident); ok && id.Name == "action" && i < len(x.Rhs) {
						if s, ok := lit(x.Rhs[i]); ok {
							add(s)
						}
					}
				}
			}
			return true
		})
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	out := make([]string, 0, len(seen))
	for a := range seen {
		out = append(out, a)
	}
	sort.Strings(out)
	return out
}

func TestEveryEmittedActionHasASentence(t *testing.T) {
	actions := emittedActions(t)
	if len(actions) < 40 {
		t.Fatalf("scan found only %d actions; the scanner is broken", len(actions))
	}
	var missing []string
	for _, a := range actions {
		if !HasTemplate(a) {
			missing = append(missing, a)
		}
	}
	if len(missing) > 0 {
		t.Errorf("audit actions with no sentence template in words.go:\n  %s", strings.Join(missing, "\n  "))
	}
}
