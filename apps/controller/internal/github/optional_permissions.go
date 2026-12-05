package github

// OptionalPermission is an App permission crsp never needs to run: it is asked
// for on first use of the feature that needs it, through the grant flow
// (github-integration R5.86), and it is never shown as missing in App health.
type OptionalPermission struct {
	// GitHub is the permission as GitHub names it in an installation.
	GitHub string
	// Level is the level the feature needs.
	Level string
}

// OptionalPermissions maps the names the contract uses (OptionalPermissionGrant)
// to the GitHub permission and level. None of them is in RequiredPermissions.
var OptionalPermissions = map[string]OptionalPermission{
	"contents_write":      {GitHub: "contents", Level: "write"},
	"pull_requests_write": {GitHub: "pull_requests", Level: "write"},
	"workflows_write":     {GitHub: "workflows", Level: "write"},
}

// PermissionsForRunsOnPR are the optional permissions the runs-on pull request
// needs (Part 4 port, owner decision of 4 Dec 2026). A pull request that edits
// files under .github/workflows also needs workflows: write (CRSP640).
var PermissionsForRunsOnPR = []string{"contents_write", "pull_requests_write", "workflows_write"}
