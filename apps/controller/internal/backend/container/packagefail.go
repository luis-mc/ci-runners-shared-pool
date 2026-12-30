package container

import (
	"fmt"
	"regexp"
	"strings"
)

// packageFailedRe finds, at the start of a log line (the build also echoes the
// command text, which holds the marker mid-line), the line the extra-packages layer prints before it
// ends the build, naming the package that did not install (CRSP860).
var packageFailedRe = regexp.MustCompile(`(?m)^(?:#\d+ [\d.]+ )?CRSP_PACKAGE_FAILED: ([A-Za-z0-9+.() ,-]{1,120})$`)

// PackageFailure turns a failed build's log into a plain message when the
// extra-packages layer failed, so the job fails with the name of the package
// and not with a missing tool later. It returns cause unchanged for any other
// failure.
func PackageFailure(log string, cause error) error {
	all := packageFailedRe.FindAllStringSubmatch(log, -1)
	if len(all) == 0 || cause == nil {
		return cause
	}
	what := strings.TrimSpace(all[len(all)-1][1])
	if strings.HasPrefix(what, "apt-get update") {
		return fmt.Errorf("the tools layer could not be built: the package list could not be read (%s). The job did not start; crsp tries again with the next job: %w", what, cause)
	}
	return fmt.Errorf("the tools layer could not be built: the package %s did not install. The job did not start; install it by hand or remove it from the repository's extra packages: %w", what, cause)
}
