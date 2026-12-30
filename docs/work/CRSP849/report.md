# CRSP849 report

Cause: Docker mounts a `--tmpfs` with `noexec` unless `exec` is given, so `./run.sh` in `/home/runner/jobs/<name>` failed with Permission denied.

## The exact `docker run` change (workTmpfsArgs in apps/controller/internal/backend/container/pool.go)
Before / after, for uid U:
- `--tmpfs /home/runner:rw,nosuid,nodev,size=8g,uid=U,gid=U,mode=0755` becomes `--tmpfs /home/runner:rw,exec,nosuid,nodev,size=8g,uid=U,gid=U,mode=0755`
- `--tmpfs /tmp:rw,nosuid,nodev,size=2g,mode=1777` becomes `--tmpfs /tmp:rw,exec,nosuid,nodev,size=2g,mode=1777`
- `--tmpfs /var/tmp:rw,nosuid,nodev,size=1g,mode=1777` becomes `--tmpfs /var/tmp:rw,exec,nosuid,nodev,size=1g,mode=1777`
- `--tmpfs /opt/hostedtoolcache:rw,nosuid,nodev,size=4g,uid=U,gid=U,mode=0755` (only when no cache lane mounts it) becomes `...:rw,exec,nosuid,nodev,size=4g,...`
Check on the NUC inside a NEW pool container (existing ones keep the old mounts): `mount | grep /home/runner` must show `rw,nosuid,nodev,relatime,size=8388608k,mode=755,uid=...` WITHOUT `noexec`.

## Choices
/tmp, /var/tmp and the tool cache also get `exec`: builds, test binaries and installed tools run from them; a noexec /tmp breaks common builds. nosuid and nodev stay, so setuid files and devices still never work; the read-only root, cap-drop ALL and no-new-privileges are unchanged. The tmpfs are RAM-capped by the container memory limit as before.

## Other paths
Persistent Linux containers use the same workTmpfsArgs (persistent.go), so they are fixed too. images/persistent/compose.yaml had the same noexec default on its three tmpfs: `exec` added. CheckRunArgs has no tmpfs check, so nothing to change there.

## Tests / docs
New TestWorkTmpfsAllowsExec in pool_test.go (every work tmpfs has rw, exec, nosuid, nodev and not noexec; with and without a cache lane). Existing tests match `--tmpfs /dir:` prefixes only and still pass. Docs: runners spec R5.81 and change note docs/features/runners/changes/CRSP849.md.
Gate: PASS. CI: see PR.
