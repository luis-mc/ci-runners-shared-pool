package agent_test

import (
	"go/ast"
	"go/parser"
	"go/token"
	"io/fs"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"testing"
)

// CRSP975, CRSP976: no code path writes .wslconfig or restarts WSL without the
// owner's approval. The source of the controller and the agent is read:
//   - the calls that change the file or restart WSL are made only by
//     ApplyWSLCap (which refuses without a WSLApproval, see
//     TestApplyWSLCapNeedsAnApproval), its write helper and its undo;
//   - only the consent keeper's apply calls ApplyWSLCap (it needs an approval
//     of the exact proposal, see wslconsent_test.go);
//   - the undo is called only for the change that approval started.
//   - "--shutdown" is written only in the two files below. The Docker disk
//     compact is the second: a person starts it with a confirm argument
//     (machines.StartCompact), and the automatic pass never runs it where it
//     restarts WSL (TestCompactPassNeverRestartsWSL).
func TestNoUnapprovedWSLWriteOrRestart(t *testing.T) {
	writes := []string{"WriteConfig", "WriteBackup", "RestoreBackup", "RemoveConfig"}
	allowed := []string{"ApplyWSLCap", "writeWSLCap", "undoWSLCap"}
	// The only callers of the calls that start or undo a change.
	only := map[string][]string{
		"ApplyWSLCap": {"internal/agent/wslconsent.go apply"},
		"undoWSLCap":  {"internal/agent/wslcap.go ApplyWSLCap", "internal/agent/wslconsent.go apply", "internal/agent/wslconsent.go readBack"},
	}
	var shutdownFiles, writeCallers []string
	root := filepath.Join("..", "..")
	err := filepath.WalkDir(root, func(path string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() || !strings.HasSuffix(path, ".go") || strings.HasSuffix(path, "_test.go") {
			return err
		}
		f, err := parser.ParseFile(token.NewFileSet(), path, nil, 0)
		if err != nil {
			return err
		}
		rel := filepath.ToSlash(strings.TrimPrefix(path, root+string(filepath.Separator)))
		if strings.HasSuffix(rel, ".gen.go") {
			return nil // the API client has its own RestoreBackup; it is not this one
		}
		for _, decl := range f.Decls {
			fn := ""
			if fd, ok := decl.(*ast.FuncDecl); ok {
				fn = fd.Name.Name
			}
			ast.Inspect(decl, func(n ast.Node) bool {
				switch n := n.(type) {
				case *ast.BasicLit:
					if v, err := strconv.Unquote(n.Value); err == nil && v == "--shutdown" {
						shutdownFiles = append(shutdownFiles, rel)
					}
				case *ast.CallExpr:
					name := calleeName(n.Fun)
					// Shutdown() with no argument is also how servers stop; only the WSL file's calls count.
					wsl := slices.Contains(writes, name) || (name == "Shutdown" && rel == "internal/agent/wslcap.go") || only[name] != nil
					if wsl {
						writeCallers = append(writeCallers, rel+" "+fn+" "+name)
						ok := slices.Contains(allowed, fn)
						if callers := only[name]; callers != nil {
							ok = slices.Contains(callers, rel+" "+fn)
						}
						if !ok {
							t.Errorf("%s: %s calls %s, which changes WSL without the owner's approval", rel, fn, name)
						}
					}
				}
				return true
			})
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	if len(writeCallers) == 0 {
		t.Fatal("the scan found no write call; it no longer reads the right source")
	}
	slices.Sort(shutdownFiles)
	// load/osprobe.go only recognises the argument of a command it is given.
	want := []string{"internal/agent/wslcap.go", "internal/dockercompact/windows.go", "internal/load/osprobe.go"}
	if got := slices.Compact(shutdownFiles); !slices.Equal(got, want) {
		t.Errorf("files that name --shutdown = %v, want %v", got, want)
	}
}

func calleeName(e ast.Expr) string {
	switch e := e.(type) {
	case *ast.Ident:
		return e.Name
	case *ast.SelectorExpr:
		return e.Sel.Name
	}
	return ""
}
