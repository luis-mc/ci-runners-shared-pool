// CRSP750 (owner D389): Windows and macOS run only the Go packages with OS-specific code; Linux runs every
// package with -race. A package is OS-specific when one of its .go files (tests included):
//   - has an OS file suffix (_windows, _darwin, _linux, _unix, _other, ... optionally _<arch>, optionally _test),
//   - has a //go:build or // +build line that names an OS,
//   - reads runtime.GOOS,
//   - uses an OS-dependent call: syscall or golang.org/x/sys, file modes and owners (os.Chmod, os.Chown,
//     os.Lchown, os.Getuid, os.Geteuid, .Mode().Perm()), symbolic links (os.Symlink), path separators and volume
//     names (os.PathSeparator, os.PathListSeparator, filepath.Separator, filepath.ListSeparator,
//     filepath.VolumeName), or starts a process (exec.Command),
//   - or is an installer, packaging or service package: under installer/ or packaging/, or a directory named
//     service, packages or ending in installer(s) (they write files and folders the installers own).
// The scan reads the files themselves, so a new OS file or call is picked up with no list to edit.
// CLI: `go list ./... | node scripts/ci/go-os-packages.mjs` prints the OS-specific packages as ./relative paths.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OS =
  '(windows|darwin|linux|freebsd|openbsd|netbsd|dragonfly|solaris|illumos|aix|plan9|ios|android|unix)';
const SUFFIX = new RegExp(
  `_(${OS.slice(1, -1)}|other|posix|nonwindows|notwindows)(_(amd64|arm64|386|arm))?(_test)?\\.go$`,
);
const CONSTRAINT = new RegExp(`^//(go:build| \\+build) .*\\b${OS}\\b`, 'm');
const CALLS = [
  /\bruntime\.GOOS\b/,
  /"syscall"/,
  /"golang\.org\/x\/sys\//,
  /\bos\.(Chmod|Chown|Lchown|Getuid|Geteuid|Symlink|PathSeparator|PathListSeparator)\b/,
  /\bfilepath\.(VolumeName|Separator|ListSeparator)\b/,
  /\.Mode\(\)\.Perm\(\)/,
  /\bexec\.Command(Context)?\(/,
];
const PLACES =
  /^\.\/(installer|packaging)(\/|$)|(^|\/)(service|packages|[a-z]*installers?)(\/|$)/;

/** Whether the package in `dir` (a ./relative path from the repository root) has OS-specific code. */
export function isOsSpecific(dir, root = process.cwd()) {
  if (PLACES.test(dir)) return true;
  let names;
  try {
    names = readdirSync(join(root, dir)).filter((n) => n.endsWith('.go'));
  } catch {
    return true; // unreadable: keep it on every OS rather than drop it
  }
  for (const n of names) {
    if (SUFFIX.test(n)) return true;
    const src = readFileSync(join(root, dir, n), 'utf8');
    if (CONSTRAINT.test(src)) return true;
    if (CALLS.some((re) => re.test(src))) return true;
  }
  return false;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const mod = /^module\s+(\S+)/m.exec(readFileSync('go.mod', 'utf8'))?.[1] ?? '';
  const input = readFileSync(0, 'utf8');
  for (const raw of input.split(/\r?\n/)) {
    const p = raw.trim();
    if (!p) continue;
    const rel = p === mod ? '.' : `./${p.slice(mod.length + 1)}`;
    if (isOsSpecific(rel)) console.log(rel);
  }
}
