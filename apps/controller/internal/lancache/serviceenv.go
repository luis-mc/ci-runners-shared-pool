package lancache

import "net/url"

// ServiceEnv is what a job of a pool gets to use the cache service of its
// machine (CRSP971). The service is on the job's own network only, so plain
// HTTP. A tool that cannot use it keeps its public registry: npm has no second
// registry, so its values are set only when the service answered at job start.
func ServiceEnv(base, repoKey, token string) map[string]string {
	root := base + ProxyPrefix
	tail := repoKey + "/" + token
	u, err := url.Parse(base)
	if err != nil {
		return nil
	}
	return map[string]string{
		EnvNpmRegistry:     root + "npm/" + tail + "/",
		EnvPipIndex:        root + "pypi/" + tail + "/simple/",
		EnvPipExtraIndex:   PublicPypiIndex,
		"PIP_TRUSTED_HOST": u.Hostname(),
		EnvCargoProtocol:   "sparse",
		EnvCargoIndex:      root + "crates/" + tail + "/",
		EnvToolURL:         base + ToolPrefix + tail,
	}
}
