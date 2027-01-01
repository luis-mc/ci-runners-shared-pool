package main

import "testing"

func TestReadVMConfigOffByDefault(t *testing.T) {
	c := readVMConfig(func(string) string { return "" })
	if c.Image != "" || c.Dir != "" || c.FloorGB != 10 || c.MemoryMB != 0 {
		t.Fatalf("%+v", c)
	}
	if b := agentWindowsVM(nil, "x"); b != nil {
		t.Fatal("a backend was built with nothing set")
	}
}

func TestReadVMConfigValues(t *testing.T) {
	env := map[string]string{envVMImage: " C:\\g.vhdx ", envVMDir: "D:\\vm", envVMAllow: "10.0.0.5:443, 10.0.0.6:8080,,",
		envVMPorts: "8080", envVMFloorGB: "20", envVMMemMB: "16384", envVMCPUs: "abc"}
	c := readVMConfig(func(k string) string { return env[k] })
	if c.Image != `C:\g.vhdx` || len(c.Allow) != 2 || c.FloorGB != 20 || c.MemoryMB != 16384 || c.CPUs != 0 {
		t.Fatalf("%+v", c)
	}
}
