package output_test

import (
	"bytes"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/cli/output"
)

func TestTableAndFormats(t *testing.T) {
	var b bytes.Buffer
	output.Table(&b, 80, []string{"NAME", "N"}, [][]string{{"alpha", "1"}, {"b", "22"}})
	want := "NAME   N\nalpha  1\nb      22\n"
	if b.String() != want {
		t.Fatalf("%q", b.String())
	}
	if output.Number(12345) != "12 345" || output.Number(-1234567) != "-1 234 567" || output.Number(7) != "7" {
		t.Error("number format")
	}
	p := float32(44.6)
	if output.Percent(&p) != "45%" || output.Percent(nil) != "-" {
		t.Error("percent")
	}
	ts := time.Date(2026, 11, 2, 14, 30, 59, 0, time.UTC)
	if output.Time(&ts) != "2026-11-02 14:30" || output.Time(nil) != "-" {
		t.Error("time")
	}
}

func TestFits80Columns(t *testing.T) {
	var b bytes.Buffer
	long := strings.Repeat("x", 120)
	output.Table(&b, 80, []string{"REPOSITORY", "POOL", "LABELS", "MAX"}, [][]string{{"luis-mc/" + long, "on", "self-hosted,linux,x64", "2"}})
	for _, l := range strings.Split(strings.TrimRight(b.String(), "\n"), "\n") {
		if n := len([]rune(l)); n > 80 {
			t.Errorf("%d columns: %q", n, l)
		}
	}
	if !strings.Contains(b.String(), "…") {
		t.Error("no ellipsis")
	}
}

func TestNoColor(t *testing.T) {
	var b bytes.Buffer
	output.Table(&b, 80, []string{"A"}, [][]string{{"x"}})
	if strings.Contains(b.String(), "\x1b[") {
		t.Fatal("colour in table output")
	}
}

func TestJSONGolden(t *testing.T) {
	var b bytes.Buffer
	if err := output.JSON(&b, map[string]any{"items": []int{1}}); err != nil {
		t.Fatal(err)
	}
	if b.String() != "{\n  \"items\": [\n    1\n  ]\n}\n" {
		t.Fatalf("%q", b.String())
	}
	b.Reset()
	_ = output.Line(&b, map[string]int{"a": 1})
	if b.String() != "{\"a\":1}\n" {
		t.Fatalf("%q", b.String())
	}
}

// CRSP667: the width comes from the terminal; a pipe is never cut.
func TestTableWidthGolden(t *testing.T) {
	headers := []string{"NAME", "STATE", "MACHINE", "KIND", "LABELS"}
	rows := [][]string{
		{"gameroompc-persistent-1", "idle", "GameRoomPC", "persistent", "self-hosted,crsp-home,linux,x64"},
		{"gameroompc-persistent-2", "offline", "GameRoomPC", "persistent", "self-hosted,crsp-home,linux,x64"},
	}
	for _, tc := range []struct {
		name  string
		width int
		want  string
	}{
		{"piped", 0, "NAME                     STATE    MACHINE     KIND        LABELS\n" +
			"gameroompc-persistent-1  idle     GameRoomPC  persistent  self-hosted,crsp-home,linux,x64\n" +
			"gameroompc-persistent-2  offline  GameRoomPC  persistent  self-hosted,crsp-home,linux,x64\n"},
		{"tty 200", 200, "NAME                     STATE    MACHINE     KIND        LABELS\n" +
			"gameroompc-persistent-1  idle     GameRoomPC  persistent  self-hosted,crsp-home,linux,x64\n" +
			"gameroompc-persistent-2  offline  GameRoomPC  persistent  self-hosted,crsp-home,linux,x64\n"},
		{"tty 80", 80, "NAME                     STATE    MACHINE     KIND        LABELS\n" +
			"gameroompc-persistent-1  idle     GameRoomPC  persistent  self-hosted,crsp-home,linux,x64\n" +
			"gameroompc-persistent-2  offline  GameRoomPC  persistent  self-hosted,crsp-home,linux,x64\n"},
	} {
		var b bytes.Buffer
		output.Table(&b, tc.width, headers, rows)
		if tc.name == "tty 80" {
			// 80 columns: the longest other column gives way, the name never does.
			if !strings.Contains(b.String(), "gameroompc-persistent-2") || !strings.Contains(b.String(), "…") {
				t.Errorf("%s:\n%s", tc.name, b.String())
			}
			continue
		}
		if b.String() != tc.want {
			t.Errorf("%s:\n%s\nwant:\n%s", tc.name, b.String(), tc.want)
		}
	}
}
