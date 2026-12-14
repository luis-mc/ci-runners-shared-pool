package runnerfit

import (
	"errors"
	"testing"
)

var table = []Class{
	{Name: "small", CPUs: 2, MemoryGiB: 4},
	{Name: "medium", CPUs: 4, MemoryGiB: 8},
	{Name: "large", CPUs: 8, MemoryGiB: 16},
	{Name: "xl", CPUs: 16, MemoryGiB: 32},
}

func measured(cpus int, mem float64) Budget {
	return Budget{Known: true, CPUs: cpus, MemoryGiB: mem, Basis: BasisMeasured}
}

func base() Inputs {
	return Inputs{MachineName: "pc-a", HostOS: "linux", OS: "linux", Kind: "persistent", Class: "medium", Table: table, Budget: measured(16, 32)}
}

func held(class, os string, n int) []Runner {
	out := make([]Runner, n)
	for i := range out {
		out[i] = Runner{Class: class, OS: os}
	}
	return out
}

func TestAnswerTable(t *testing.T) {
	cases := []struct {
		name      string
		mod       func(*Inputs)
		fits, rec int
		short     string
		basis     string
		reason    string
	}{
		{"empty machine, no history", func(in *Inputs) {}, 4, 2, "", BasisMeasured, ReasonNoHistory},
		{"empty machine, small cap", func(in *Inputs) { in.Budget = measured(8, 16) }, 2, 2, "", BasisMeasured, ReasonNoHistory},
		{"partly full", func(in *Inputs) { in.Runners = append(held("medium", "linux", 1), held("small", "linux", 1)...) }, 2, 2, "", BasisMeasured, ReasonNoHistory},
		{"full by memory", func(in *Inputs) { in.Budget = measured(16, 16); in.Runners = held("medium", "linux", 2) }, 0, 0, ShortMemory, BasisMeasured, ReasonNoRoom},
		{"full by cpu", func(in *Inputs) { in.Budget = measured(8, 64); in.Runners = held("medium", "linux", 2) }, 0, 0, ShortCPU, BasisMeasured, ReasonNoRoom},
		{"full by both", func(in *Inputs) { in.Budget = measured(8, 16); in.Runners = held("medium", "linux", 2) }, 0, 0, ShortBoth, BasisMeasured, ReasonNoRoom},
		{"over budget reads as full, never negative", func(in *Inputs) { in.Budget = measured(4, 8); in.Runners = held("medium", "linux", 3) }, 0, 0, ShortBoth, BasisMeasured, ReasonNoRoom},
		{"measuring basis is passed on", func(in *Inputs) { in.Budget.Basis = BasisMeasuring }, 4, 2, "", BasisMeasuring, ReasonNoHistory},
		{"history peak below room", func(in *Inputs) { in.Jobs = History{PeakJobs: 3} }, 4, 3, "", BasisMeasured, ReasonHistory},
		{"history peak above room", func(in *Inputs) { in.Jobs = History{PeakJobs: 9} }, 4, 4, "", BasisMeasured, ReasonHistory},
		{"history peak 1", func(in *Inputs) { in.Jobs = History{PeakJobs: 1} }, 4, 1, "", BasisMeasured, ReasonHistory},
		{"a size that is larger fits fewer", func(in *Inputs) { in.Class = "large" }, 2, 2, "", BasisMeasured, ReasonNoHistory},
		{"ephemeral slots reserve one size each", func(in *Inputs) {
			in.Kind = "ephemeral"
			in.Runners = []Runner{{Class: "medium", OS: "linux", Ephemeral: true}, {Class: "medium", OS: "linux", Ephemeral: true}}
		}, 2, 2, "", BasisMeasured, ReasonNoHistory},
		{"ephemeral full", func(in *Inputs) {
			in.Kind = "ephemeral"
			in.Runners = []Runner{{Class: "xl", OS: "linux", Ephemeral: true}}
		}, 0, 0, ShortBoth, BasisMeasured, ReasonNoRoom},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			in := base()
			c.mod(&in)
			a := Compute(in)
			if !a.Known || a.FitsMore != c.fits || a.Recommended != c.rec || a.Short != c.short || a.Basis != c.basis || a.ReasonCode != c.reason {
				t.Fatalf("got known=%v fits=%d rec=%d short=%q basis=%q reason=%q; want fits=%d rec=%d short=%q basis=%q reason=%q",
					a.Known, a.FitsMore, a.Recommended, a.Short, a.Basis, a.ReasonCode, c.fits, c.rec, c.short, c.basis, c.reason)
			}
			if a.Reason == "" {
				t.Fatal("the recommendation has no reason text")
			}
		})
	}
}

func TestNeedAndHeldTotals(t *testing.T) {
	in := base()
	in.Runners = append(held("medium", "linux", 2), held("small", "linux", 1)...)
	a := Compute(in)
	if a.Need.CPUs != 4 || a.Need.MemoryGiB != 8 {
		t.Fatalf("need %+v", a.Need)
	}
	if a.HeldCPUs != 10 || a.HeldMemoryGiB != 20 {
		t.Fatalf("held totals %d CPUs %v GiB", a.HeldCPUs, a.HeldMemoryGiB)
	}
	if len(a.Held) != 2 || a.Held[0].Class != "small" || a.Held[0].Count != 1 || a.Held[1].Class != "medium" || a.Held[1].Count != 2 || a.Held[1].MemoryGiB != 16 {
		t.Fatalf("held by size, smallest first: %+v", a.Held)
	}
	if a.CapCPUs != 16 || a.CapMemoryGiB != 32 {
		t.Fatalf("capacity %d / %v", a.CapCPUs, a.CapMemoryGiB)
	}
}

func TestDiskIsReportedOnlyWhenKnown(t *testing.T) {
	in := base()
	if a := Compute(in); a.Need.DiskGiB != 0 {
		t.Fatalf("disk %v", a.Need.DiskGiB)
	}
	in.Table = []Class{{Name: "medium", CPUs: 4, MemoryGiB: 8, DiskGiB: 40}}
	if a := Compute(in); a.Need.DiskGiB != 40 {
		t.Fatalf("disk %v", a.Need.DiskGiB)
	}
}

func TestUnknownBudgetIsNotACheck(t *testing.T) {
	in := base()
	in.Budget = Budget{}
	a := Compute(in)
	if a.Known || a.Basis != BasisUnknown || a.Recommended != 0 || a.Reason == "" {
		t.Fatalf("%+v", a)
	}
	if err := Check(in, 50); err != nil {
		t.Fatalf("an unknown budget refuses nothing: %v", err)
	}
}

func TestUnknownClassIsAnError(t *testing.T) {
	in := base()
	in.Class = "huge"
	if a := Compute(in); a.Known {
		t.Fatalf("%+v", a)
	}
	if err := Check(in, 1); err == nil {
		t.Fatal("an unknown size must be refused")
	}
}

func TestIgnoredRunnersAreNotCounted(t *testing.T) {
	in := base()
	in.Runners = []Runner{{Class: "medium", OS: "linux", Skip: true}, {Class: "medium", OS: "linux", Skip: true}}
	if a := Compute(in); a.FitsMore != 4 || a.HeldCPUs != 0 {
		t.Fatalf("%+v", a)
	}
}

// A Windows host whose Docker runs Linux containers: Linux runners share the
// Docker VM budget with each other; Windows runners do not use it.
func TestWindowsHostWithLinuxContainers(t *testing.T) {
	win := func(mod func(*Inputs)) Answer {
		in := base()
		in.HostOS = "windows"
		in.Budget = measured(16, 32)
		in.Budget.DockerMemoryGiB = 16
		mod(&in)
		return Compute(in)
	}
	t.Run("linux runner is limited by the Docker VM", func(t *testing.T) {
		a := win(func(in *Inputs) {})
		if a.FitsMore != 2 {
			t.Fatalf("fits %d, want 2 (16 GiB VM / 8 GiB)", a.FitsMore)
		}
	})
	t.Run("windows runners do not use the VM and linux ones do", func(t *testing.T) {
		a := win(func(in *Inputs) { in.Runners = held("medium", "windows", 2) })
		if a.FitsMore != 2 { // machine: 32-16=16 GiB left, VM: 16 GiB, no Linux runner yet
			t.Fatalf("fits %d, want 2", a.FitsMore)
		}
	})
	t.Run("linux runners fill the VM before the machine", func(t *testing.T) {
		a := win(func(in *Inputs) { in.Runners = held("medium", "linux", 2) })
		if a.FitsMore != 0 || a.Short != ShortDocker {
			t.Fatalf("fits %d short %q", a.FitsMore, a.Short)
		}
	})
	t.Run("a windows runner asked for ignores the VM", func(t *testing.T) {
		a := win(func(in *Inputs) {
			in.OS = "windows"
			in.Runners = held("medium", "linux", 2)
		})
		if a.FitsMore != 2 { // 32-16 GiB left on the machine
			t.Fatalf("fits %d, want 2", a.FitsMore)
		}
	})
	t.Run("the machine budget still limits a linux runner", func(t *testing.T) {
		a := win(func(in *Inputs) {
			in.Budget.MemoryGiB = 8
			in.Budget.DockerMemoryGiB = 64
		})
		if a.FitsMore != 1 {
			t.Fatalf("fits %d, want 1", a.FitsMore)
		}
	})
	t.Run("no VM cap declared means the machine budget only", func(t *testing.T) {
		a := win(func(in *Inputs) { in.Budget.DockerMemoryGiB = 0 })
		if a.FitsMore != 4 {
			t.Fatalf("fits %d, want 4", a.FitsMore)
		}
	})
	t.Run("on a linux host the VM cap is not used", func(t *testing.T) {
		in := base()
		in.Budget.DockerMemoryGiB = 8
		if a := Compute(in); a.FitsMore != 4 {
			t.Fatalf("fits %d, want 4", a.FitsMore)
		}
	})
}

func TestCheckRefusesAboveFitsMore(t *testing.T) {
	in := base()
	in.Budget = measured(8, 16)
	for _, n := range []int{1, 2} {
		if err := Check(in, n); err != nil {
			t.Fatalf("%d: %v", n, err)
		}
	}
	err := Check(in, 4)
	var nf *DoesNotFit
	if !errors.As(err, &nf) {
		t.Fatalf("got %v", err)
	}
	if nf.FitsMore != 2 || nf.Asked != 4 {
		t.Fatalf("%+v", nf)
	}
	if want := "pc-a has room for 2 more medium runners; asked for 4"; nf.Error() != want {
		t.Fatalf("message %q, want %q", nf.Error(), want)
	}
}

func TestCheckWordsForZeroAndOne(t *testing.T) {
	in := base()
	in.Budget = measured(4, 8)
	err := Check(in, 2)
	if err == nil || err.Error() != "pc-a has room for 1 more medium runner; asked for 2" {
		t.Fatalf("%v", err)
	}
	in.Runners = held("medium", "linux", 1)
	err = Check(in, 1)
	var nf *DoesNotFit
	if !errors.As(err, &nf) || nf.Answer.Short != ShortBoth {
		t.Fatalf("%v", err)
	}
	if want := "pc-a has no room for another medium runner"; !contains(nf.Error(), want) {
		t.Fatalf("message %q", nf.Error())
	}
}

func contains(s, sub string) bool {
	for i := 0; i+len(sub) <= len(s); i++ {
		if s[i:i+len(sub)] == sub {
			return true
		}
	}
	return false
}

func TestNoRoomSaysWhyAndWhatFreesRoom(t *testing.T) {
	in := base()
	in.Budget = measured(16, 20)
	in.Runners = held("medium", "linux", 2)
	a := Compute(in)
	if a.FitsMore != 0 || a.Short != ShortMemory {
		t.Fatalf("%+v", a)
	}
	if !contains(a.Reason, "memory") || contains(a.Reason, "CPU is short") {
		t.Fatalf("reason %q", a.Reason)
	}
	want := map[string]bool{FreesSmaller: false, FreesRemove: false, FreesBudget: false}
	for _, f := range a.Frees {
		if _, ok := want[f.Kind]; !ok {
			t.Fatalf("unknown frees kind %q", f.Kind)
		}
		want[f.Kind] = true
		if f.Text == "" {
			t.Fatalf("%q has no text", f.Kind)
		}
		if f.Kind == FreesSmaller && f.Class != "small" {
			t.Fatalf("smaller size is %q", f.Class)
		}
	}
	for k, ok := range want {
		if !ok {
			t.Fatalf("missing %s in %+v", k, a.Frees)
		}
	}
}

func TestNoSmallerSizeIsOfferedForTheSmallest(t *testing.T) {
	in := base()
	in.Class = "small"
	in.Budget = measured(2, 4)
	in.Runners = held("small", "linux", 1)
	a := Compute(in)
	for _, f := range a.Frees {
		if f.Kind == FreesSmaller {
			t.Fatalf("offered %+v", f)
		}
	}
}

func TestFreesNothingWhenThereIsRoom(t *testing.T) {
	if a := Compute(base()); len(a.Frees) != 0 {
		t.Fatalf("%+v", a.Frees)
	}
}

func TestResizeCountsTheRunnerOnlyOnce(t *testing.T) {
	in := base()
	in.Budget = measured(12, 24)
	in.Runners = held("medium", "linux", 2)
	// medium to large: the medium goes, the large needs 8 CPUs and 16 GiB: fits.
	if err := CheckResize(in, "medium", "large"); err != nil {
		t.Fatalf("%v", err)
	}
	// medium to xl never fits.
	err := CheckResize(in, "medium", "xl")
	var nf *DoesNotFit
	if !errors.As(err, &nf) {
		t.Fatalf("%v", err)
	}
	// smaller or equal always fits.
	if err := CheckResize(in, "medium", "small"); err != nil {
		t.Fatalf("%v", err)
	}
	// large to xl with 1 large held, 2 others
	in2 := base()
	in2.Budget = measured(24, 48)
	in2.Runners = append(held("large", "linux", 1), held("medium", "linux", 2)...)
	if err := CheckResize(in2, "large", "xl"); err != nil {
		t.Fatalf("%v", err)
	}
	if err := CheckResize(in2, "ghost", "xl"); err == nil {
		t.Fatal("a size no runner has is refused")
	}
}

func TestOverBudgetOnlyReports(t *testing.T) {
	in := base()
	in.Budget = measured(8, 16)
	in.Runners = held("medium", "linux", 3)
	o, over := Over(in)
	if !over || o.CPUs != 4 || o.MemoryGiB != 8 {
		t.Fatalf("%+v over=%v", o, over)
	}
	if o.Text == "" {
		t.Fatal("no words")
	}
	in.Runners = held("medium", "linux", 2)
	if _, over := Over(in); over {
		t.Fatal("exactly full is not over")
	}
	in.Budget = Budget{}
	if _, over := Over(in); over {
		t.Fatal("unknown budget is not over")
	}
}

func TestAnswerSaysWhenTheBudgetIsBelowTheReservations(t *testing.T) {
	in := base()
	in.Budget = measured(8, 16)
	in.Runners = held("medium", "linux", 3)
	a := Compute(in)
	if !a.IsOver || a.Over.CPUs != 4 || a.FitsMore != 0 {
		t.Fatalf("%+v", a)
	}
	if Compute(base()).IsOver {
		t.Fatal("an empty machine is not over")
	}
}
