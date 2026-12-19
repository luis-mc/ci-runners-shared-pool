# RES25 report: Add a machine fully from the controller

Status: DONE (sections 0 to 6). Research only; no code, no test, no spec edit outside `docs/work/RES25/`.

Owner goal (verbatim): "research how knowing the machines ip and system can be used to further automate the add machine wizard with the goal of user being able to do all the process from the controller wizard".

Inputs: owner decision D696 (15 Dec: Add a machine > Local machine leads to a new step *Scanning*; a Settings permission asked once; found machines stream in with progress; picking one fills System and How it joins) and the standing rule (every crsp setup step happens in the web console; a terminal, a trip to the target or GitHub settings is a defect).

Every address in this report is an RFC 5737 example (`192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`).

## 0. What exists today (read from `origin/main`, 15 Dec 2026)

| Piece | Where | What it does | Gap for this goal |
|---|---|---|---|
| Wizard Add a machine | `apps/controller-console/src/screens/machines/AddMachine.tsx` (801 lines) | Steps Machine, Review, Joining, Done. Ways: Run a command, This PC, Over SSH, Installer file (LOOK186). The owner picks the system by hand. Live progress waiting, connected, runners ready, ready (R5.4a) | No discovery. The owner must know the address, the system and the user name, and have a key file |
| Join code | machines R5.3, R5.4, R5.6 | One-time, 15 min (ceiling 24 h), a new one voids the old; the agent pins the controller certificate (R5.5) | Fine; reuse as is |
| SSH join | `apps/controller/internal/machines/sshjoin.go`, `sshunix.go`, `sshwin.go`, `sshexec.go`; machines R5.3a | Key only (no password, D59). First call reads the host key, owner confirms its fingerprint, second call runs the install with `sudo -n` and `--yes`. Windows: checks `net session` (admin), installs MSI or agent zip with SHA-256 check, encoded PowerShell. Key bytes zeroed, never stored or logged. Code withdrawn on failure | `sudo -n` fails on a stock Ubuntu, Fedora or macOS user (sudo asks for a password). A key file is rare for a home owner. Needs `sshd` running, which is off by default on Windows, macOS and desktop Linux |
| Agent installers | operations R5.130, R5.131; `internal/agentinstallers` | Picks the installer by `uname -m` (Unix) or the CPU (Windows), x64 and arm64 for win, linux, macos; pinned download from the controller's LAN link, release fallback | 32-bit Raspberry Pi OS (armv7) has no installer: must be told "not supported" in plain words |
| Installer file | machines R5.65 (`.cmd`, `.sh`, `.command`) | One file with code, fingerprint, SHA-256s; asks admin once on the target | Needs a trip to the target and the file carried there |
| This PC | machines R5.1, R5.90 (CRSP496) | Add this PC is one press | Done; stays first in Where |
| Console address | operations R5.90 (`internal/listenaddr`): choices this PC, Docker, other | Default listen is loopback: other machines cannot reach the controller at all (CRSP818 note) | A scan or a remote join is useless until the console listens on a LAN address. The wizard must check this first |
| Dependency setup | `docs/features/dependency-setup/spec.md` (status building) | Proposed: detect, explain, offer, consent, install, reboot hold with a saved plan, verify, prepare | Not built for engines or WSL2; Add machine should hand over to it after the join |
| Agent fixed actions | machines R5.91 | Fixed commands only (Start engine, Clean disk, Peer reconnect); no free text | Pattern to copy for "Restart this computer" and "Run the health check" |
| Remove | machines R5.40 to R5.42, R5.90 | Drains, deregisters runners, revokes the machine key; never uninstalls | No SSH key is left on the machine today, so nothing else to revoke |
| Secret store | `internal/secrets` | OS store or 0600 file; the redactor learns every value it passes | A credential typed in the wizard can stay out of it entirely (see 2.4) |

Takeaway: install and join are already automatic once the controller can sign in. The two gaps are (1) knowing the machine (address, system, arch, which door is open) and (2) a door that a normal home machine has open by default. The scan fixes (1). For (2), SSH with a password once fixes Linux and any machine with Remote Login or OpenSSH on; Windows and macOS out of the box have no door, and no safe remote method can open one (section 2.5).

## 1. Discovery

### 1.1 Methods, ranked

All of them run from the controller's host (or from the controller's own built-in agent when the controller runs in Docker, see 1.4). None needs admin or root.

| # | Method | What it gives | Cost on a /24 | Keep? |
|---|---|---|---|---|
| 1 | TCP connect probe to a short port list: 22, 445, 5985, 5986, 3389, 135, 8461 (an existing crsp agent never listens, so 8461 only finds another controller) | Live host plus which doors are open. A plain `connect()`: no raw socket, no privilege, nothing crafted | 254 hosts x 7 ports = 1 778 connects; at 100 connects/s and a 1 s timeout, ~20 s | Yes, the backbone |
| 2 | Neighbour table read after the probes: Linux `/proc/net/arp` or `ip neigh`, Windows `Get-NetNeighbor`, macOS `arp -an` | Every IPv4 host that answered ARP, with its MAC. A Windows PC whose firewall drops all inbound still answers ARP, so it is seen as "alive, no door open" | Free; read once at the end and once mid-way | Yes |
| 3 | mDNS / DNS-SD one-shot queries (RFC 6762 5.1) from an ephemeral port: `_ssh._tcp`, `_sftp-ssh._tcp`, `_device-info._tcp`, `_workstation._tcp`, `_smb._tcp`, `_services._dns-sd._udp`, and the reverse PTR of each live address | Host name (`name.local`). macOS: the model identifier in `_device-info` (for example `Mac14,3` = Apple silicon, `MacBookPro16,1` = Intel). Linux with Avahi (Raspberry Pi OS, Ubuntu desktop, Fedora): `_workstation._tcp` and often `_ssh._tcp`. Windows 10/11 answers the `.local` name only | 3 queries, 2 s listen | Yes |
| 4 | NetBIOS node status (UDP 137, one unicast packet per live host) | Windows or Samba computer name and workgroup | 1 packet per host | Yes, Windows names |
| 5 | SMB2 negotiate plus the anonymous NTLM challenge on 445 (the same exchange every file explorer does; no login) | Windows build number (10.0.19045 = Windows 10, 10.0.22000 and later = Windows 11), DNS and NetBIOS computer names | 1 short session per host with 445 open | Yes, the reliable Windows 10 vs 11 signal |
| 6 | SSH banner on 22 (read the first line, then close) | `OpenSSH_for_Windows_*` = Windows; `*Ubuntu*`, `*Debian*`, `*Raspbian*`, `*Fedora*` suffixes = Linux distro; bare `OpenSSH_9.x` plus an mDNS model = macOS | 1 read per host with 22 open | Yes |
| 7 | WinRM probe: one unauthenticated `POST /wsman` on 5985 | A `401` with `WWW-Authenticate: Negotiate` = WinRM is on | 1 request per host with 5985 open | Yes, signal only |
| 8 | SSDP M-SEARCH (UDP 1900) | Mostly routers, TVs, printers | 1 multicast, 2 s | Only to label non-computers; optional |
| 9 | MAC vendor (OUI) from the neighbour table | Raspberry Pi Ltd prefixes, Apple, Intel NICs. Useless when the MAC is random (locally administered bit set, common on Wi-Fi) | Free | Hint only |
| - | ICMP ping sweep | Windows drops echo on every profile by default; Linux needs `CAP_NET_RAW` or `ping_group_range` | - | No; connect plus ARP already finds the host |
| - | Active OS fingerprinting (nmap `-O`, TTL and window probes, SYN scans) | Raw packets, privileges, looks like an attack to an IDS | - | No |

Arch is only known for certain after sign-in (`uname -m`, `PROCESSOR_ARCHITECTURE`), which the SSH join already does. The scan gives a guess shown as a guess.

### 1.2 What the scan can say per system

| Target | Typical open doors (out of the box) | What the scan learns | Verdict in the list |
|---|---|---|---|
| Windows 10/11, Private profile | 445, 135 (139/137 when NetBIOS is on); 3389 only on Pro with Remote Desktop on; 22 only if OpenSSH Server was added; 5985 only if WinRM was enabled | Name (NetBIOS, SMB), version 10 vs 11 (SMB NTLM build), arch unknown | Windows 10/11; join way by door: Over SSH if 22, else Open on that computer |
| Windows 10/11, Public profile | Nothing inbound | Only ARP: address and MAC | "A device that does not answer" (shown folded); Open on that computer |
| macOS (Intel or Apple silicon) | Nothing unless Remote Login (22) or File Sharing (445) is on; mDNS always | Name and model (mDNS), so Intel vs Apple silicon; 22 if Remote Login is on | macOS, chip from model; Over SSH if 22, else Open on that computer |
| Linux x64 server (Ubuntu Server, Debian, Fedora Server) | 22 usually | Banner distro, name via mDNS or reverse DNS | Linux; Over SSH |
| Linux desktop (Ubuntu, Fedora Workstation) | 22 closed (not installed on Ubuntu desktop, off on Fedora); mDNS on | Name via Avahi | Linux; Open on that computer (or Over SSH once enabled) |
| Raspberry Pi | 22 when SSH was ticked in Raspberry Pi Imager (common); mDNS `raspberrypi.local` | Name, Pi OUI, banner `Debian`/`Raspbian`; arm64 vs 32-bit only after sign-in | Linux arm64 (guess); 32-bit OS answered "not supported" after sign-in |

### 1.3 Time and cost on a /24

- 254 addresses, 7 ports, a polite cap of 100 new connects per second and 64 at once, 1 s connect timeout: probes end in about 20 s; mDNS, NetBIOS and SMB/SSH reads overlap and add about 5 s. Expect 25 to 30 s, results streaming from the first second (D696).
- Traffic: under 200 KB total. No host gets more than 7 connects plus one short read per open door.
- A /23 doubles it; anything wider is refused (1.5).

### 1.4 Where the scan runs, privileges and firewall

- **Controller as a Windows service (LocalSystem)**: connects, UDP and the neighbour table need no extra right. The Windows Firewall allows the unicast answers to a multicast or broadcast query for 3 s by default (`AllowUnicastResponseToMulticast`), so mDNS and NetBIOS answers come back without a new inbound rule. No rule is added.
- **Controller on Linux or macOS as root**: same; mDNS uses an ephemeral port with the QU bit (no bind to 5353, no clash with Avahi or mDNSResponder).
- **Controller in Docker** (listen choice `docker`): a bridge container sees no LAN ARP and no multicast. The scan must run on the host: the controller asks its own built-in agent (R5.1) through a new fixed action `ScanLocalNetwork` (no free text, like R5.91). Then every joined agent can also scan its own subnet later, which covers a second VLAN.
- **Network profile of the controller host**: outbound probes work on Public, but the console port 8460 and agent port 8461 are then blocked inbound, so a found machine could not join anyway. The scan step checks the profile first and says so in plain words with the fix in Settings > Networking (operations R5.90 already moves the address there).
- **Network profile of targets**: a Windows target on Public answers nothing; the list shows it as "does not answer" with the shortest human step (2.5).

### 1.5 What to avoid (hard limits for the spec)

- Only the subnets of the controller host's own interfaces, private or link-local ranges only (RFC 1918, RFC 6598, `fe80::/10`, `fd00::/8` neighbours), at most a /23 per interface; never a public range, never a typed range.
- No login try, no default-password try, no vulnerability check, no crafted or raw packets, no SYN scan, no UDP sweep beyond 137, 5353 and 1900.
- Rate cap 100 connects per second, one scan at a time, Stop always offered, results kept in memory for 1 hour (never in the database), one audit row per scan (who, which subnets, how many found; no addresses in logs that leave the machine).
- Off until the owner allows it once in a question card (the Settings permission, 6.3).

## 2. Reach and credentials

### 2.1 Doors, per system

| Door | Windows 10/11 | macOS | Linux x64/arm64, Pi | Can the wizard open it remotely? |
|---|---|---|---|---|
| SSH (key or password) | OpenSSH Server is an optional feature, off by default; adding it needs local admin (`Add-WindowsCapability` or Settings > Optional features) | Remote Login, off by default; System Settings > General > Sharing; from a shell it needs Full Disk Access | Server distros: on. Desktop: off or absent. Pi: on when ticked in Imager | No. Turning it on needs a local admin session |
| WinRM / PowerShell remoting | Off on client editions; `Enable-PSRemoting` needs local admin and refuses on a Public network; local accounts need NTLM over HTTP 5985 (message encrypted) | n/a | n/a | No |
| SMB + service install (PsExec-style: copy to `ADMIN$`, create a service over RPC) | Blocked by default for local and Microsoft accounts by UAC remote restrictions (`LocalAccountTokenFilterPolicy`); Defender and ASR flag it as lateral movement | n/a | n/a | No, and must not try |
| RDP | Pro only, off by default; interactive only | n/a | n/a | Not an automation door |
| Agent link of an already joined machine | - | - | - | Only for that machine (dependency setup, reboot) |

### 2.2 Ways the controller can act, with the owner's consent

1. **SSH with a key** (built, R5.3a). Keep.
2. **SSH with a password once** (new; changes D59). The owner types the user and password in the console form; the controller signs in with `password` or `keyboard-interactive`, and feeds the same password to `sudo -S` on Linux and macOS (no `-n`). Covers stock Ubuntu, Fedora, Debian, macOS with Remote Login, Pi with a password, and Windows with OpenSSH Server (an admin user's OpenSSH session already has the full token; `net session` check stays). A separate "sudo password" field only when the first answer says it differs.
3. **WinRM with a password once** (optional, later). Only when the scan saw 5985 answer with Negotiate. NTLM over HTTP with message encryption, or HTTPS on 5986 with the certificate shown for a yes. Useful in offices where WinRM is on by policy; rare at home.
4. **No door: Open on that computer** (new, replaces "copy a command" as the fallback). See 2.5.

Not offered: SMB service install, RDP, any exploit or default credential.

### 2.3 Key placement: recommended not to

Placing a controller key in `authorized_keys` after a password sign-in buys nothing: after the join every later action (update, restart, dependency setup, remove) goes through the agent link, which already has its own revocable key (R5.8). A key left behind is a second, standing way in that Remove must clean up and that survives a database restore. Recommendation: password or key used for one session, nothing left on the target. If the owner wants a standing key anyway (owner question Q3): a per-machine ed25519 key made by the controller, kept in the secret store, written with `from="<controller address>",restrict` options, deleted by the agent on Remove and revoked from the store at once.

### 2.4 How credentials are entered and kept

- Typed in the wizard's Sign in step (password field, or a key file picked from disk; never pasted into a chat or a URL), sent once over the console's TLS to the controller.
- Held in process memory for the length of one join (at most the 2-minute SSH deadline, plus the install), zeroed after, as the key is today. Never written to the database, the secret store, a log, an audit row or the answer. The redactor is taught the value for the session so a remote error that echoes it is masked.
- The join code made for the run is withdrawn on any failure (as today).
- Host key: the first call reads it and the owner confirms the fingerprint (as today). The scan's banner read can also fetch the host key, so the Sign in step can show "same key as when it was found" and the confirm becomes one press.

### 2.5 When no door is open (Windows and macOS out of the box, desktop Linux)

A computer that accepts no remote sign-in cannot be made to run code from the network without exploiting it, so one action on the target is the floor. The goal becomes: one action, no terminal, no typing, and the wizard turns green by itself.

Recommended: **Open on that computer**.

1. The wizard shows a short link on the console address, for example `https://192.0.2.10:8460/add/7KQ-2MD`, plus a QR code, and the name of the machine it waits for. The link carries a one-time code (R5.4 rules, 15 minutes) and nothing else.
2. On the target, the owner opens the link in a browser (it can be typed: 8 characters after `/add/`). The page needs no sign-in, shows "Add {name} to {controller} pool", detects the OS and CPU from the browser (User-Agent Client Hints give the arch on Chromium; Safari on Apple silicon reports Intel, so macOS uses the universal `.pkg`), and offers one button: the installer file of R5.65 for that system.
3. The owner opens the file; the OS asks for admin once (UAC, macOS password, `pkexec` or the terminal on Linux). Nothing to type.
4. The wizard on the controller already waits on that code (R5.4a) and turns green: connected, runners created, ready.

The browser shows a certificate warning for the controller's self-signed certificate, the same one the owner sees when opening the console from another computer. The file the page serves pins the controller certificate for every later download (R5.65), so a swapped page cannot point the install at another controller without changing the fingerprint the owner can compare on screen. An owner who prefers it keeps the existing Copy command and Installer file ways, folded under "Other ways".

Alternative fallbacks, weaker: copy the command (needs a terminal on the target, a defect by the standing rule); carry the installer file (needs a USB stick or mail); enable SSH first (a trip plus a settings page, then still a sign-in).

## 3. Install and join

Given a door, the install is mostly built. What changes:

| Step | Today | Proposed |
|---|---|---|
| System and arch | Owner picks the system; arch read on the target (`uname -m`, `PROCESSOR_ARCHITECTURE`) | System pre-filled from the scan; arch confirmed after sign-in; a mismatch (scan said Windows, sign-in says Linux) wins for the sign-in and is said in one line |
| Admin | `sudo -n` (fails when sudo asks); Windows `net session` | `sudo -S` fed the typed password once (Linux, macOS); Windows unchanged. Not an admin: stop before anything runs (as today), say "{user} is not an administrator on {name}. Sign in as one." |
| Installer | Picked by OS and CPU from the controller's agent installers, SHA-256 checked, cert pinned (R5.130, R5.131) | Unchanged. 32-bit Linux (armv7, i686) answered at once: "crsp needs a 64-bit system. This Raspberry Pi runs the 32-bit Raspberry Pi OS." |
| Join | One-time code, `agent install --yes`, service started (R5.45, R5.46) | Unchanged |
| Backends | Detected and reported after the join (R5.11, R5.59); nothing installed | Hand over to dependency setup in the same wizard: step *Get ready* shows what is missing for the runner types the owner wants (Docker on Linux, Docker in WSL2 on Windows, Tart only on Apple silicon, Hyper-V only on Pro and up), with size, time, reboot, licence note, Install for me or Not now |
| Reboot | None needed for the agent | WSL2 enable (`wsl --install --no-distribution`) needs one restart. The wizard shows *Restart {name} now* (with "someone may be using it; unsaved work there is lost" when a user session is active) or *Later*. Restart is a new fixed agent action `RestartComputer` (no free text, R5.91 pattern). The plan is saved on the controller; the agent service starts at boot (R5.46), sends its first heartbeat, and the wizard (or the machine page, if the browser was closed) resumes at Verify by itself |
| Progress | waiting, connected, runners ready, ready | sign in, check admin, download, install, join, connected, get ready (each install line), restart (waiting for {name} to come back, since {time}), verify |

Per system, what the agent already can do after the join (LocalSystem or root, R5.44) and what still needs the target user:

| Item | Windows 10/11 | macOS Intel | macOS Apple silicon | Linux x64 | Linux arm64 / Pi |
|---|---|---|---|---|---|
| Agent install | yes, remote | yes, remote over SSH (`installer -pkg`) | same | yes | yes (64-bit OS only) |
| Docker engine | Docker in WSL2: remote, one restart; Docker Desktop needs a signed-in user and a licence check: offer, never pick | Colima (Homebrew) or Docker Desktop: a user session is needed for Desktop; Colima remote | same | distro packages, remote | same |
| VM backend | Hyper-V: Pro/Enterprise only, a restart | none (no Tart on Intel) | Tart, remote | KVM if `/dev/kvm` | KVM rarely on Pi |
| Reboot needed | WSL2, Hyper-V | no | no | no (group change only) | no |

## 4. Verify and Done

Today the wizard ends at *Machine ready* (first heartbeat, R5.4a). Proposed: one more step, **Check**, that proves the machine can run a job without GitHub:

1. Heartbeat and facts arrived (exists).
2. The agent runs a fixed health check (new fixed action `SelfTest`): its pool image or a tiny one is present or pulled, one container (or the persistent runner's shell) runs `true` and exits 0 within 60 s, the disk floor is met.
3. The runners the wizard made show *Idle* at GitHub (runners already read this).
4. Done says what was proven: "{name} joined and ran a test job in 4 s. It can take jobs now." plus the next action (Add runners or Turn on the pool).

An optional *Run a real job* (a `workflow_dispatch` on a pool repository) stays a Doctor or Pool action, not part of Add a machine: it needs a repository turned on, which is the next setup step.

Failure modes and the plain words (one recovery each, no terminal):

| What failed | Words | Recovery in the wizard |
|---|---|---|
| Console listens on loopback only | "Other computers cannot reach crsp yet. crsp listens on this PC only." | Choose an address (Settings > Networking, opened in place), then Scan again |
| Controller host on a Public network | "This PC is on a public network, so other computers are blocked from reaching crsp." | Link to the Windows network setting is not ours to change; offer the plain instruction once (one Windows setting on the controller host, not the target) |
| Scan found nothing | "No computer answered on 192.0.2.0/24." | Scan again; Type an address; Open on that computer |
| Host does not answer on any door | "{name} is on, but accepts no sign-in from the network." | Open on that computer |
| Wrong password | "The user name or password is not right for {name}." | Try again (field keeps the user) |
| Not an admin | "{user} is not an administrator on {name}." | Sign in as another user |
| Host key changed since the scan | "{name} answered with another key than a minute ago. Do not go on unless you know why." | Cancel (default), Confirm the new key |
| 32-bit or unsupported OS | "crsp needs a 64-bit system." | Back to the list |
| Installer download failed or SHA-256 differs | "The download to {name} failed: {reason}. Nothing was installed." | Try again |
| Agent cannot reach the controller (firewall on the target blocks outbound 8461, or the controller's inbound) | "crsp was installed on {name} but it cannot reach this controller on port 8461." | Check again; the Doctor names the side that blocks |
| Restart never came back (15 min) | "{name} has not come back since {time}." | Wait longer; Open on that computer to start it again |
| Self test failed | "{name} joined but could not run a test job: {reason}." | Get ready again (dependency setup) or Done anyway (machine stays, not taking jobs) |

## 5. Security

- **Consent**: the scan is off until the owner allows it once (6.3); every sign-in needs the owner to pick the machine, type the credential and confirm the host key; the install lists every admin action before it runs (R5.45 list, shown in Review because nobody can type the yes over SSH).
- **Least privilege**: the scan needs no privilege; the sign-in needs one admin session for the install only; after the join the agent's own key is the only standing credential (R5.8). No account is created on the target for crsp's access.
- **Credential lifetime**: one join, in memory, zeroed (2.4). No standing SSH key (2.3). The join code lives 15 minutes and is withdrawn on failure.
- **Revocation on Remove**: unchanged (R5.41: agent key revoked, runners deregistered). If Q3 adds a standing key: the agent deletes its `authorized_keys` line on Remove, and the controller deletes the private key from the store at once even when the machine is offline.
- **LAN trust**: everything the scan learns is untrusted (any host can claim to be "Mac mini" over mDNS). It only pre-fills choices; it never sends a credential. Credentials go only to the host the owner picked, after the host key confirm. WinRM over HTTP with NTLM is exposed to relay on a hostile LAN: offer it last and prefer HTTPS 5986 when present. The target's agent pins the controller certificate (R5.5), so a rogue controller on the LAN cannot take the machine.
- **Public repository**: tests use RFC 5737 addresses and fake hosts; no captured scan output, host names or MACs in the repo; planted fake credentials built at run time (AGENTS.md). Scan results are never in the database or exported logs.
- **Audit**: `network_scan.start`, `network_scan.end` (subnets, counts), `join_code.ssh` (exists), `machine.restart_computer`, `machine.selftest`; never a credential, never a join code.

### 5.1 Prior art, and what crsp should copy

| Product | How a new node joins | Copy |
|---|---|---|
| Tailscale | Admin console *Add device* page per OS; auth key (one-off, expiring, pre-approved, tagged); device approval list | The per-OS add page and an optional *approve new machine* list for machines that join from Open on that computer |
| Portainer Edge Agent | Agent dials out with an edge key holding the server URL; server shows it as *waiting*; auto-onboarding with an edge group | Outbound-only agent (crsp has it); a waiting state with the machine name before it is trusted |
| Ansible | Agentless: SSH (`-k` password once, `--ask-become-pass` for sudo) or WinRM; Windows needed a local bootstrap script to turn on WinRM | Password once for login and a separate become/sudo password; fact gathering right after sign-in; the lesson that Windows has no default door |
| Proxmox VE cluster join | `pvecm add` or the web *Join cluster* with the peer's fingerprint and the root password once; key trust after | Fingerprint confirm then password once, nothing typed again |
| GitHub Actions runner | Short-lived registration token, then the runner holds its own credential; JIT config | Already copied (join code, machine key) |
| Fleet / osquery | `fleetctl package` builds per-OS packages with the server URL, certificate and enroll secret baked in | Already copied (installer file R5.65); serve it from Open on that computer |
| Kubernetes `kubeadm join` | Bootstrap token with TTL plus `--discovery-token-ca-cert-hash sha256:...` | Already copied (code plus certificate fingerprint) |
| Jamf / Intune | Zero-touch needs the device registered with Apple Business Manager or Autopilot (not for a home); user enrolment opens an enrolment URL on the device that serves the right profile | The enrolment URL opened on the device, OS detected, one download |
| Home Assistant discovery | Zeroconf, SSDP and DHCP discovery; found devices appear as *Discovered* cards; Add or Ignore | The UX of found items: one card per machine, Add, Ignore (remembered), streamed as found |

## 6. Proposed wizard

### 6.1 Steps, Where to Done

Shared wizard part; the page passes data only. `A` = automatic (no press), `P` = one press by the owner, `H` = a human action that cannot be removed.

| Step | What happens | SSH door (key or password) | WinRM door (later) | No door: Open on that computer | This PC |
|---|---|---|---|---|---|
| 1 Where | This PC (when it can be added, R5.90), Local machine, Other ways (Copy a command, Installer file) | P | P | P | P (then straight to Joining) |
| 2 Scanning (D696) | First time: the permission question card (6.3). Checks first that the console listens on a LAN address and the host is not on a Public network. Streams found machines as cards (name, address, system guess with chip, doors, "already in the pool" folded); Stop; Scan again; *Type an address* for a machine the scan missed | A, then P to pick | A, P | A, P | - |
| 3 Sign in | System and How it joins filled from the pick. SSH: user, password or key file, host key shown ("same key as when found"). WinRM: user, password. No door: this step is replaced by *Open on that computer* | P (type credential, confirm key) | P | H: open the link on the target, open the file, approve admin once | - |
| 4 Review | Lists each admin action (R5.45), the installer it will use (system, arch, version), the runner types it will prepare, and "Nothing has changed yet." | P | P | (skipped: the target's own admin prompt is the yes) | - |
| 5 Joining | Live: sign in, admin check, download, SHA-256, install, join, connected (R5.4a) | A | A | A (waits on the code) | A |
| 6 Get ready | Dependency setup for what the chosen runner types need; Install for me or Not now; reboot: Restart now or Later; resumes by itself after the reboot | P (consent), A, P for restart | same | same | same |
| 7 Check | Self test (section 4) | A | A | A | A |
| 8 Done | What was proven, next action | - | - | - | - |

Human actions left, and why each cannot go:

| Human action | Why it stays |
|---|---|
| Allow the scan once | It touches every device on the LAN; consent per controller (D696) |
| Pick the machine | Only the owner knows which computer is meant to join |
| Type a credential once (SSH or WinRM) | Proof that the owner controls the target; never stored, so it cannot be reused later |
| Confirm the host key | Stops a LAN impostor taking the credential; one press when it matches the scan |
| Open the link on the target and approve admin once (no door) | A machine with no remote sign-in cannot be made to run code from the network without exploiting it; the OS admin prompt is the owner's consent on that machine |
| Restart now | A restart can lose someone's unsaved work on that computer |
| Accept a licence (Docker Desktop) | crsp never accepts a licence for the owner (dependency-setup D-DEP-4) |

Per system, the shortest path out of the box:

| Target | Out of the box | Fully from the console? |
|---|---|---|
| Linux server, Pi with SSH ticked | SSH open | Yes: pick, password once, done |
| Windows 10/11 with OpenSSH Server added | SSH open | Yes |
| macOS with Remote Login on | SSH open | Yes |
| Windows 10/11 default | No door | One trip: open the link, approve UAC |
| macOS default | No door | One trip: open the link, open the `.pkg`, password |
| Linux desktop default | No door | One trip: open the link, run the `.sh` file (the file manager or a terminal) |

### 6.2 Options ranked

1. **Scan (D696) by connect probes, neighbour table, mDNS, NetBIOS, SMB and SSH greetings**, local subnets only, rate-capped, from the host (the built-in agent when the controller is in Docker). Recommend: build first; it removes typing the address and picking the system for every path.
2. **SSH with a password once, plus `sudo -S`**. Recommend: build second; it turns "needs a key file and NOPASSWD sudo" into "type the password you already know", which covers every machine with SSH on. Needs the owner to change D59 (Q1).
3. **Open on that computer**: a short link with a one-time code that serves the right installer file and auto-waits. Recommend: build third; it is the only path for default Windows and macOS and replaces the terminal command as the fallback.
4. **Get ready, Restart and Check inside the wizard** (dependency setup hand-over, fixed actions `RestartComputer` and `SelfTest`, resume after reboot). Recommend: build with or right after 3; without it a Windows machine joins but cannot run container jobs.
5. **Pre-check of the console address and network profile** at the start of Scanning. Recommend: build with 1; cheap, and the commonest reason nothing works.
6. **WinRM with a password once** when 5985 answers. Recommend: later, only if an owner has WinRM machines; rare at home, NTLM relay risk.
7. **Standing controller SSH key on the target**. Recommend: do not build (2.3); the agent link already covers every later action.
8. **SMB service install (PsExec-style), RDP automation, default-credential tries, OS fingerprinting by raw packets**. Recommend: never; blocked by default on Windows, flagged by Defender, and outside the "no exploitation, no aggressive scanning" line.

### 6.3 The Settings permission

Settings > Networking > *Find computers on this network* (owner or admin; off until the first Scanning asks; the question card is the same switch):

- Covers: the subnets of the controller host's own network interfaces (named on the card, for example `192.0.2.0/24`), private ranges only, at most a /23 each; the probes in 1.1 (TCP connects to 7 ports, mDNS, NetBIOS name, SMB and SSH greetings, optional SSDP); 100 connects per second; one scan at a time; results kept 1 hour in memory.
- Does not cover: any sign-in, any credential, any scan outside those subnets, any scan without the owner pressing Scan (no background scanning).
- Words: "crsp looks for computers on {subnet} by knocking on a few ports. It signs in to none and keeps no list. Allow once for this controller?" Allow, Not now.
- Turning it off hides Scanning; Add a machine then starts at *Type an address* or Other ways.

### 6.4 Spec changes needed (IDs are the next free ones at write time; the agent who builds re-checks)

Machines spec (`docs/features/machines/spec.md`):

| ID | Change |
|---|---|
| R5.3a (change) | Add the password way: user and password typed once, `password` and `keyboard-interactive`, `sudo -S` fed the same password (or a second sudo password field), held in memory for the join only, zeroed, never stored or logged; key way unchanged. Replaces "There is no password option" (needs Q1) |
| R5.96 (new) | Scan the local network: methods, ports, scope (own subnets, private, at most /23), rate cap, Stop, results streamed, kept 1 hour in memory, audit rows, never a sign-in |
| R5.97 (new) | System guess from the scan (SMB build, SSH greeting, mDNS model, NetBIOS) shown as a guess; sign-in result wins; 32-bit and unsupported systems refused in plain words |
| R5.98 (new) | Open on that computer: short link `/add/{code}` on the console address, one-time code (R5.4 rules), no sign-in page that detects OS and CPU and serves the R5.65 file; the wizard waits on the code (R5.4a) |
| R5.99 (new) | Fixed agent actions `ScanLocalNetwork`, `RestartComputer`, `SelfTest` (R5.91 pattern: no free text; audit rows) |
| R5.100 (new) | Resume after a restart: the plan is kept on the controller; the first heartbeat after the restart resumes it at Check, from the wizard or the machine page |
| R5.101 (new) | Check step: the self test and the Done words |
| R5.102 (new) | Pre-checks before a scan: console on a LAN address, controller host network not Public |
| Section 4 table | New rows: Scanning, Sign in, Open on that computer, Get ready, Restarting, Check |
| Section 8 | The failure table of section 4 of this report |
| 2 Goals | "Add a machine with one command and one approval" becomes "Add a machine from the console: pick it, sign in once, done; one trip to the target only when it has no remote sign-in" |

Web-console spec: R5.17 (Add a machine wizard) and R5.66 (installer download) re-stated for the new step list; a new requirement for the scan's found-machine cards (Add, Ignore, already in the pool). Operations spec: the Settings > Networking permission row (next to R5.90). Dependency-setup spec: Add a machine as a caller, with the resume after restart. Design system `next-version`: content words for the scan, the permission card, Open on that computer and every failure line; CHANGES entry.

### 6.5 Owner questions (each with the recommended answer)

| # | Question | Recommended answer |
|---|---|---|
| Q1 | May the SSH join take a password once (and feed it to sudo), changing D59 "no password option"? | Yes; used for one join in memory, never stored, never logged |
| Q2 | When a target has no door, is one trip to it (open a link, approve admin once) acceptable as the floor, or must the wizard never offer it? | Accept it as the floor; no safe remote way exists for default Windows and macOS |
| Q3 | Leave a controller SSH key on the target after the join? | No; the agent link covers every later action and Remove then has nothing extra to revoke |
| Q4 | Scan scope: only the controller host's own subnets, private ranges, at most /23 each, no typed ranges? | Yes; plus *Type an address* for one machine outside it |
| Q5 | When the controller runs in Docker, scan through the controller's built-in agent on the host? | Yes; a bridge container cannot see the LAN |
| Q6 | Should joined agents later scan their own subnets (a second VLAN)? | Later, behind the same permission, after the first scan ships |
| Q7 | Show non-computers (printers, phones, TVs) in the scan list? | Folded under "N other devices"; never offered to add |
| Q8 | Build WinRM now? | No; later, only when an owner has WinRM machines |
| Q9 | May the wizard restart the target computer (for WSL2) after a yes, warning when someone is signed in? | Yes; Restart now or Later, never on its own |
| Q10 | Check step: local self test only, or also a real GitHub job? | Local self test in the wizard; a real job stays a Pool or Doctor action |
| Q11 | Open on that computer: serve on the console port with its self-signed certificate (browser warning) rather than a plain HTTP port? | Console port, HTTPS; the file inside pins the certificate |
| Q12 | Keep an *Ignore* list of found machines the owner dismissed? | Yes, stored as the device's host name and MAC hash only, removable in Settings |
| Q13 | Order of build | Scan plus pre-checks, then SSH password, then Open on that computer, then Get ready, Restart and Check |
