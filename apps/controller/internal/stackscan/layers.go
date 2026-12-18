package stackscan

import (
	"context"
	"path"
	"regexp"
	"sort"
	"strings"
)

// Needs layers (port P13, R2.7 group 4, F14). A mobile repository needs more
// than its package manager: an iOS app needs Xcode, an Android app the Android
// SDK. DetectLayers reads the tree of a commit and says which of the two a
// repository needs and which version, from the files that name it. It reads
// only what the rules below pick, like Scan; it never clones and never runs
// code. Layers are findings for the needs table; they are not stack files and
// do not change the stack hash.

// Layer ids, the same words the needs table uses.
const (
	LayerXcode      = "xcode"
	LayerAndroidSDK = "android-sdk"
)

// LayerNeed is one layer a repository needs.
type LayerNeed struct {
	ID      string // LayerXcode or LayerAndroidSDK
	Version string // "16" or "35"; "" when no file names one
	// DetectedBy is the repository-relative paths that told us, sorted.
	DetectedBy []string
	// OS is the system a job with this layer runs on: macos for Xcode,
	// linux for the Android SDK.
	OS string
}

const maxLayerFile = 256 << 10

var (
	reXcodeProj   = regexp.MustCompile(`(^|/)[^/]+\.xcodeproj/project\.pbxproj$`)
	reXcodeWS     = regexp.MustCompile(`(^|/)[^/]+\.xcworkspace/contents\.xcworkspacedata$`)
	reXcodeVer    = regexp.MustCompile(`^\s*(\d+)(?:\.\d+)*\s*$`)
	reCompileSdk  = regexp.MustCompile(`(?m)\b(?:compileSdk|compileSdkVersion|targetSdk|targetSdkVersion)\s*(?:=|\s)\s*\(?\s*(\d+)`)
	reCompileExpr = regexp.MustCompile(`(?m)\bcompileSdk\s*\{[^}]*?(?:version\s*=\s*)?release\((\d+)`)
)

func layerSkipped(p string) bool {
	dir := path.Dir(p)
	if dir == "." {
		return false
	}
	parts := strings.Split(dir, "/")
	if len(parts) > MaxDepth+2 {
		return true
	}
	for _, d := range parts {
		if skipDirs[d] || d == "Pods" || d == "Carthage" {
			return true
		}
	}
	return false
}

// DetectLayers returns the layers repository needs at commit, Xcode first. The
// commit is a full hex sha, as for Scan.
func DetectLayers(ctx context.Context, r Reader, repository, commit string) ([]LayerNeed, error) {
	commit = strings.ToLower(strings.TrimSpace(commit))
	if !reCommit.MatchString(commit) {
		return nil, ErrBadCommit
	}
	blobs, err := r.Blobs(ctx, repository, commit)
	if err != nil {
		return nil, wrapDelay(err)
	}
	sort.Slice(blobs, func(i, j int) bool { return blobs[i].Path < blobs[j].Path })

	xcode := LayerNeed{ID: LayerXcode, OS: "macos"}
	android := LayerNeed{ID: LayerAndroidSDK, OS: "linux"}
	var xcodeVersionFiles, gradleFiles []Blob
	for _, b := range blobs {
		if layerSkipped(b.Path) {
			continue
		}
		base := path.Base(b.Path)
		switch {
		case reXcodeProj.MatchString(b.Path), reXcodeWS.MatchString(b.Path):
			xcode.DetectedBy = append(xcode.DetectedBy, b.Path)
		case base == "Package.swift" && path.Dir(b.Path) == ".":
			// A Swift package at the root builds with Xcode on macOS. A Linux-only
			// server package has no project file, so a nested Package.swift is not read.
			xcode.DetectedBy = append(xcode.DetectedBy, b.Path)
		case base == ".xcode-version":
			xcode.DetectedBy = append(xcode.DetectedBy, b.Path)
			xcodeVersionFiles = append(xcodeVersionFiles, b)
		case base == "build.gradle" || base == "build.gradle.kts":
			gradleFiles = append(gradleFiles, b)
		}
	}

	// Xcode version: the first .xcode-version file that holds one.
	for _, b := range xcodeVersionFiles {
		if v := firstMatch(ctx, r, repository, b, commit, reXcodeVer); v != "" {
			xcode.Version = v
			break
		}
	}
	// Android SDK: a gradle file that names an SDK level, or the Android
	// application plugin, marks an Android project; a plain JVM build does not.
	best := 0
	for _, b := range gradleFiles {
		text, ok := readSmall(ctx, r, repository, b, commit)
		if !ok || !isAndroidGradle(text) {
			continue
		}
		android.DetectedBy = append(android.DetectedBy, b.Path)
		for _, m := range append(reCompileSdk.FindAllStringSubmatch(text, -1), reCompileExpr.FindAllStringSubmatch(text, -1)...) {
			if n := atoi(m[1]); n > best {
				best = n
			}
		}
	}
	if best > 0 {
		android.Version = itoa(best)
	}

	var out []LayerNeed
	for _, l := range []LayerNeed{xcode, android} {
		if len(l.DetectedBy) > 0 {
			sort.Strings(l.DetectedBy)
			out = append(out, l)
		}
	}
	return out, nil
}

func isAndroidGradle(text string) bool {
	return strings.Contains(text, "com.android.application") ||
		strings.Contains(text, "com.android.library") ||
		strings.Contains(text, "com.android.tools.build:gradle") ||
		strings.Contains(text, "android {") || strings.Contains(text, "android{")
}

func readSmall(ctx context.Context, r Reader, repository string, b Blob, commit string) (string, bool) {
	if b.Size > maxLayerFile {
		return "", false
	}
	raw, err := r.File(ctx, repository, b.Path, commit)
	if err != nil {
		return "", false
	}
	return strings.ReplaceAll(string(raw), "\r\n", "\n"), true
}

func firstMatch(ctx context.Context, r Reader, repository string, b Blob, commit string, re *regexp.Regexp) string {
	text, ok := readSmall(ctx, r, repository, b, commit)
	if !ok {
		return ""
	}
	if m := re.FindStringSubmatch(strings.TrimSpace(text)); m != nil {
		return m[1]
	}
	return ""
}

func atoi(s string) int {
	n := 0
	for _, c := range s {
		n = n*10 + int(c-'0')
	}
	return n
}

func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	var b []byte
	for ; n > 0; n /= 10 {
		b = append([]byte{byte('0' + n%10)}, b...)
	}
	return string(b)
}
