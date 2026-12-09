# LOOK255 report (G13, OPT-34)

Status: started. Plan: merge the 12 short packaging jobs of release.yml (installers-unix x4, agent-installers x6, agent-pkg x2) into 2 jobs: `packages-ubuntu` and `packages-macos`. Artifact names unchanged, so publish downloads and asset counts (8, 6, 12, 26, 32) are unchanged. MSI job stays on Windows.
