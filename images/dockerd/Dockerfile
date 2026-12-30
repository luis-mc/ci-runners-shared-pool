# syntax=docker/dockerfile:1
# The per-job Docker daemon (runners R5.230 to R5.235, CRSP873): rootless
# dockerd in its own container, beside the job container, never privileged and
# never the host socket. The crsp agent starts it with the exact flags of
# internal/backend/container/dockerjob.go.
#   docker build -t crsp-dockerd images/dockerd
#
# Built on Docker's rootless image, pinned by digest (the multi-arch index of
# docker:29.10.2-dind-rootless).
FROM docker:29.10.2-dind-rootless@sha256:e56c5ebc87cf108b571f65b11955793eeeda593c7ef40565e368a222c28f9ad9

# The pool's uid range (runners R5.72; the default is 64000-64999, or what
# CRSP_RUNNER_ID_RANGE sets on the machine, which then builds this image itself).
# Every uid of it gets a passwd line and its own range of 65536 subordinate ids
# starting at 2000000000 + (uid - ID_LOW) * 65536, so two pools never share host
# ids. The sums are in internal/runnerid/subid.go, which a test keeps equal.
ARG ID_LOW=64000
ARG ID_HIGH=64999

USER root
COPY --chmod=0755 crsp-ids.sh /usr/local/bin/crsp-ids
COPY --chmod=0755 crsp-dockerd-entry.sh /usr/local/bin/crsp-dockerd-entry
RUN set -eu; \
    crsp-ids "${ID_LOW}" "${ID_HIGH}"; \
    rm -f /usr/local/bin/crsp-ids; \
    # Any pool uid starts with a writable home and data folder: a new named
    # volume takes the mode of the folder it is mounted on.
    mkdir -p /home/rootless/.local/share/docker; \
    chmod 1777 /home/rootless; \
    chmod 0777 /home/rootless/.local /home/rootless/.local/share /home/rootless/.local/share/docker; \
    # The self-check: the daemon, rootlesskit and the id tools are there.
    command -v dockerd rootlesskit slirp4netns newuidmap newgidmap >/dev/null; \
    dockerd --version | grep -F 29.10.2 >/dev/null; \
    grep -c . /etc/subuid >/dev/null

# The stock entry point of the image also listens on 0.0.0.0:2375 or 2376: it is not used.
ENTRYPOINT ["/usr/local/bin/crsp-dockerd-entry"]
