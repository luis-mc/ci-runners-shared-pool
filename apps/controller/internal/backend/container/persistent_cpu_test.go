package container

import "testing"

// OPS111: the pool supervisor's note on a listener it started again because it
// kept a CPU core busy with no job.

func TestParsePersistentFoundReadsARestartNote(t *testing.T) {
	note := "its listener kept a CPU core busy for 5 minutes with no job, so crsp started it again at 21:58 UTC; busiest threads: .NET TP Worker (R, 290 s)"
	got := ParsePersistentFound("a|1|||" + note + "\r\nb|1||its listener could not connect to GitHub|\nc|1|\nd|0\n")
	if len(got) != 4 {
		t.Fatalf("%+v", got)
	}
	if got[0].RestartNote != note || got[0].Problem != "" || got[0].RegistrationLost || !got[0].Running {
		t.Errorf("a: %+v", got[0])
	}
	if got[1].RestartNote != "" || got[1].Problem != "its listener could not connect to GitHub" {
		t.Errorf("b: %+v", got[1])
	}
	if got[2].RestartNote != "" || got[3].RestartNote != "" || got[3].Running {
		t.Errorf("an older list.sh line has no note: %+v %+v", got[2], got[3])
	}
}
