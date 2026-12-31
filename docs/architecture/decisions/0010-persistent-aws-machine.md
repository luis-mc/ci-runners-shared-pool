---
id: 0010-persistent-aws-machine
title: A persistent AWS machine that joins the pool (decided in part, not built)
status: accepted
date: 2026-12-31
supersedes:
superseded_by:
type: explanation
---
# A persistent AWS machine that joins the pool (decided in part, not built)

Task CRSP879, from the study CRSP864 (findings 3 and 4). **Status: accepted in part; nothing is built.** The owner decided the points marked DECIDED on 30 and 31 Dec 2026. The points marked OPEN QUESTION still need the owner; my recommendation is given and is not a decision. This record supersedes only the sentence "Cloud machines are a later option" of decision 0005 (and the non-goal "Cloud machines (later; decision 0005)" of the machines spec); the rest of 0005 stands.

## Context and problem

Decision 0005 put self-hosted machines first and left cloud machines for later. Today an AWS machine in crsp is a settings row plus a disabled row in Add a machine; crsp starts nothing in AWS. The per-job overflow (spec `aws-overflow`, also proposed and not built) starts one EC2 instance for one waiting job and deletes it after.

A persistent AWS machine is different: crsp starts an EC2 instance that stays on, joins the pool like any machine and keeps its caches between jobs. The owner asked for the decision record (30 Dec 2026). It reuses the AWS connection of the per-job overflow, so that is built first.

Two facts shape every question below: an instance is billed while it exists, with or without jobs; and a stopped instance still bills for its disk.

## Decisions and open questions

### Q-A. DECIDED: credential is a certificate with IAM Roles Anywhere

As the overflow spec says (R5.10 to R5.14): short-lived credentials, no stored AWS secret, one connection for the per-job and the persistent machine. The access key stays only the marked-less-safe fallback of R5.15 when Roles Anywhere is blocked.

### Q-B. DECIDED: no stopped instance, so no disk bill

The owner chose against Stop. An idle persistent AWS machine is always terminated (see Q-C); it is never kept stopped. So there is no disk bill, and anything on the instance root disk is lost at terminate. The machine page has Terminate (and Start a new machine), no Stop.

### Q-C. DECIDED: monthly cap and idle auto-stop

An instance bills with or without jobs, so the guard is part of the design. The hours of the instance count in the monthly money limit; when the limit is reached crsp terminates the instance and tells the owner; an instance with no job for N idle hours is terminated. Defaults 20 USD a month and 8 idle hours; the owner can change both.

### Q-D. DECIDED: caches are an opt-in S3 cache, off by default

Because the instance is terminated when idle, caches cannot live on its disk. The owner decided (31 Dec 2026): an S3 cache is an opt-in feature in the AWS setup for the pool (the AWS tab). It is off by default. The switch asks for a bucket name and a region and shows its monthly cost in plain words. When on, the git mirror, the dependency downloads and the build caches are pulled from the bucket when an AWS machine starts and pushed back when it ends, so they survive terminate. When off, AWS machines start with no caches. The same switch serves the per-job machine of the aws-overflow spec.

#### Q-D1. OPEN QUESTION: the permissions on the bucket

1. **Same role, one bucket, prefix per pool** (recommended): the Roles Anywhere role may read and write only that bucket and prefix, and nothing else in S3; crsp creates no bucket, the owner names an existing one (or crsp makes one with the stack file). Pros: least privilege, nothing new to manage.
2. A separate role for the cache only. More steps for little gain.

#### Q-D2. OPEN QUESTION: lifecycle expiry

1. **Expire cache objects after 30 days without use** (recommended), as a lifecycle rule written into the stack file. Keeps the bill from growing.
2. Never expire; the owner cleans by hand.

#### Q-D3. OPEN QUESTION: size cap

1. **A cap of 20 GB, with the oldest caches dropped first** (recommended; shown in the switch's cost line). The owner can change it.
2. No cap.

### Q-E. DECIDED: Linux x64 and Arm64 only first

Windows and macOS instances come later: Windows costs more and starts slower; macOS needs a dedicated host billed for at least 24 hours.

### Q-F. OPEN QUESTION: order and an AWS test account (recommended default stands)

The persistent machine needs the AWS connection of the per-job overflow first, and an AWS test account that the owner supplies for a manual end-to-end run. Recommendation, still the default: build the connection, then the machine, then one smoke test on the test account before any release.

## Decision

Q-A to Q-E are decided as above. Q-D1 to Q-D3 and Q-F are open; until the owner answers, their recommendations are the working default. Until the machine is built, the Help topic says crsp cannot start AWS machines yet (CRSP878).

## Consequences if accepted

- The machines spec drops cloud machines from its non-goals and gains the machine kind `cloud`; the aws-overflow spec section 13 becomes normative.
- The Help topic is restored to describe both ways (LOOK479).
- A cost guard is a requirement, not an option, because an instance bills without jobs.
- The AWS tab gains the opt-in S3 cache switch (bucket, region, monthly cost line); its words go to `next-version/content.md` when it is built.
- About 50 hours of agent work remain (CRSP864 plan, steps 3 to 9).
