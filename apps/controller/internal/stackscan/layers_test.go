package stackscan

import (
	"context"
	"errors"
	"reflect"
	"testing"
)

type tree struct {
	files map[string]string
	err   error
}

func (t tree) Blobs(context.Context, string, string) ([]Blob, error) {
	if t.err != nil {
		return nil, t.err
	}
	var out []Blob
	for p, c := range t.files {
		out = append(out, Blob{Path: p, SHA: "x", Size: int64(len(c))})
	}
	return out, nil
}

func (t tree) File(_ context.Context, _, p, _ string) ([]byte, error) {
	return []byte(t.files[p]), nil
}

func layers(t *testing.T, files map[string]string) []LayerNeed {
	t.Helper()
	got, err := DetectLayers(context.Background(), tree{files: files}, "acme/mobile", commit)
	if err != nil {
		t.Fatal(err)
	}
	return got
}

func TestLayersXcode(t *testing.T) { // F14, P13
	got := layers(t, map[string]string{
		"App.xcodeproj/project.pbxproj": "// !$*UTF8*$!\n",
		".xcode-version":                "16.2\r\n",
		"README.md":                     "x",
	})
	want := []LayerNeed{{ID: LayerXcode, Version: "16", OS: "macos", DetectedBy: []string{".xcode-version", "App.xcodeproj/project.pbxproj"}}}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("%+v", got)
	}
}

func TestLayersXcodeNoVersionFile(t *testing.T) {
	got := layers(t, map[string]string{"Package.swift": "// swift-tools-version:5.9\n"})
	if len(got) != 1 || got[0].ID != LayerXcode || got[0].Version != "" {
		t.Fatalf("%+v", got)
	}
}

func TestLayersAndroidSDK(t *testing.T) {
	got := layers(t, map[string]string{
		"app/build.gradle.kts": "plugins { id(\"com.android.application\") }\nandroid {\n  compileSdk = 35\n  defaultConfig { targetSdk = 34 }\n}\n",
		"lib/build.gradle":     "android {\n  compileSdkVersion 33\n}\n",
	})
	if len(got) != 1 || got[0].ID != LayerAndroidSDK || got[0].Version != "35" || got[0].OS != "linux" {
		t.Fatalf("%+v", got)
	}
	if !reflect.DeepEqual(got[0].DetectedBy, []string{"app/build.gradle.kts", "lib/build.gradle"}) {
		t.Fatalf("%v", got[0].DetectedBy)
	}
}

func TestLayersPlainJVMAndLinuxSwiftAreNot(t *testing.T) {
	got := layers(t, map[string]string{
		"build.gradle":                       "plugins { id 'java' }\n",
		"server/Package.swift":               "// a Linux server package\n",
		"Pods/Foo.xcodeproj/project.pbxproj": "x",
		"node_modules/x/build.gradle":        "android {\n compileSdk = 30 }\n",
	})
	if len(got) != 0 {
		t.Fatalf("%+v", got)
	}
}

func TestLayersBothAndOrder(t *testing.T) {
	got := layers(t, map[string]string{
		"ios/App.xcodeproj/project.pbxproj": "x",
		"android/build.gradle":              "android { compileSdk 35 }\n",
	})
	if len(got) != 2 || got[0].ID != LayerXcode || got[1].ID != LayerAndroidSDK {
		t.Fatalf("%+v", got)
	}
}

func TestLayersErrors(t *testing.T) {
	if _, err := DetectLayers(context.Background(), tree{}, "a/b", "main"); !errors.Is(err, ErrBadCommit) {
		t.Fatalf("%v", err)
	}
	boom := errors.New("boom")
	if _, err := DetectLayers(context.Background(), tree{err: boom}, "a/b", commit); !errors.Is(err, boom) {
		t.Fatalf("%v", err)
	}
}
