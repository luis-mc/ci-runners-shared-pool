package container

import (
	"crypto/sha256"
	"encoding/hex"
	"io/fs"
	"os"
	"sort"
)

// BuildHash is the hash of the image build files: the Dockerfile of the base
// and the layer files in fsys (the images.FS embedded in crsp). It goes into
// the image key, so a crsp update that fixes a build file builds the fixed
// image and never reuses the old tag (IMG6, runners R5.33). The same files
// give the same hash on every run and every machine. One changed byte gives
// another hash.
func BuildHash(fsys fs.FS) (string, error) {
	var files []string
	for _, root := range []string{"linux-base", "layers"} {
		err := fs.WalkDir(fsys, root, func(p string, d fs.DirEntry, err error) error {
			if err != nil {
				return err
			}
			if !d.IsDir() {
				files = append(files, p)
			}
			return nil
		})
		if err != nil && !os.IsNotExist(err) {
			return "", err
		}
	}
	sort.Strings(files)
	h := sha256.New()
	for _, p := range files {
		body, err := fs.ReadFile(fsys, p)
		if err != nil {
			return "", err
		}
		h.Write([]byte(p))
		h.Write([]byte{0})
		sum := sha256.Sum256(body)
		h.Write(sum[:])
	}
	return hex.EncodeToString(h.Sum(nil))[:16], nil
}

// buildHashOf is the build hash of this backend's config: the explicit
// BuildHash, else the assets, else the Dockerfile file. An unreadable source
// gives the empty hash and the key is then as before.
func buildHashOf(cfg Config) string {
	switch {
	case cfg.BuildHash != "":
		return cfg.BuildHash
	case cfg.Assets != nil:
		h, _ := BuildHash(cfg.Assets)
		return h
	case cfg.Dockerfile != "":
		body, err := os.ReadFile(cfg.Dockerfile)
		if err != nil {
			return ""
		}
		sum := sha256.Sum256(body)
		return hex.EncodeToString(sum[:])[:16]
	}
	return ""
}
