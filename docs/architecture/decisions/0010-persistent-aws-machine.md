---
id: 0010-persistent-aws-machine
title: A persistent AWS machine that joins the pool (proposed, not built)
status: proposed
date: 2026-12-30
supersedes:
superseded_by:
type: explanation
---
# A persistent AWS machine that joins the pool (proposed, not built)

Task CRSP879, from the study CRSP864 (findings 3 and 4). **Status: proposed.** Nothing here is built and the owner has decided none of the open questions yet. If the owner accepts it, it supersedes the sentence "Cloud machines are a later option" of decision 0005 (and the non-goal "Cloud machines (later; decision 0005)" of the machines spec); 0005 stays as it is until then.

## Context and problem

Decision 0005 put self-hosted machines first and left cloud machines for later. Today an AWS machine in crsp is a settings row plus a disabled row in Add a machine; crsp starts nothing in AWS. The per-job overflow (spec `aws-overflow`, also proposed and not built) starts one EC2 instance for one waiting job and deletes it after.

A persistent AWS machine is different: crsp starts an EC2 instance that stays on, joins the pool like any machine and keeps its caches between jobs. The owner asked for the decision record (30 Dec 2026). It reuses the AWS connection of the per-job overflow, so that is built first.

Two facts shape every question below: an instance is billed while it exists, with or without jobs; and a stopped instance still bills for its disk.

## Options and recommendations

Every item marked OPEN QUESTION needs the owner. The recommendation is mine; it is not a decision.

### Q-A. OPEN QUESTION: how crsp proves who it is to AWS

1. **Certificate with IAM Roles Anywhere**, as the overflow spec says (R5.10 to R5.14): short-lived credentials, no stored AWS secret, one connection for both the per-job and the persistent machine. Cons: more steps for the owner in AWS (a CloudFormation stack), and a key store on every controller system.
2. **An access key** of an IAM user. Pros: simple. Cons: a long-lived secret on the controller; owners forget to rotate it; a leak means a bill. The overflow spec keeps it only as a marked-less-safe fallback (R5.15) when Roles Anywhere is blocked.

Recommendation: option 1, with the access key only as the same fallback as R5.15. One connection serves both features.

### Q-B. OPEN QUESTION: is the disk bill of a stopped instance accepted

A stopped instance costs no compute but its disk is still billed. Terminating removes the disk and the caches.

1. **Accept it.** Stop keeps the disk and the warm caches; the console says the disk is still billed and shows the amount a month.
2. **Stop means terminate.** No disk bill, but every start is a clean machine and the caches are lost, which is what the per-job machine already does.

Recommendation: option 1, with the console words naming the disk bill beside Stop, and a third action Terminate that removes the disk.

### Q-C. OPEN QUESTION: the cost guard

Unlike the per-job machine, this one bills with no job running. Without a guard a forgotten instance bills all month.

1. **Hourly cap and auto-stop together.** The owner sets a most-per-month sum (the existing money limit counts the instance hours). When the sum is reached crsp stops the instance and tells the owner. Also an idle rule: no job for N hours (default 8) stops the instance. A stopped instance only bills its disk.
2. **Cap only.** Simpler; a quiet instance still bills until the cap.
3. **No guard, a notice only.** Cheapest to build, and the riskiest.

Recommendation: option 1. Default off for idle auto-stop is not recommended: the default should protect the owner. The cap and the idle hours are the owner's values (default 20 USD a month and 8 idle hours are my proposal only).

### Q-D. OPEN QUESTION: caches on the instance disk

1. **Keep caches on the instance disk** (the point of a persistent machine). They live as long as the disk (see Q-B).
2. **No caches kept**, which defeats the reason to have a persistent machine.

Recommendation: option 1, on the root disk, no extra volume. The console says caches are lost when the instance is terminated.

### Q-E. OPEN QUESTION: what the instance may be

Linux x64 and Arm64 only in the first version (the overflow spec Q5 proposes the same). Windows and macOS instances later: Windows costs more and starts slower; macOS needs a dedicated host billed for at least 24 hours. Recommendation: Linux only first.

### Q-F. OPEN QUESTION: the order and an AWS test account

The persistent machine needs the AWS connection of the per-job overflow first. Building it needs an AWS test account that the owner supplies and a manual end-to-end run on it. Recommendation: build the connection, then the machine, and run one smoke on the test account before any release.

## Decision

Not decided. Status stays proposed until the owner answers Q-A to Q-F. Until then the Help topic says crsp cannot start AWS machines yet (CRSP878).

## Consequences if accepted

- The machines spec drops cloud machines from its non-goals and gains the machine kind `cloud`; the aws-overflow spec section 13 becomes normative.
- The Help topic is restored to describe both ways (LOOK479).
- A cost guard is a requirement, not an option, because an instance bills without jobs.
- About 50 hours of agent work remain (CRSP864 plan, steps 3 to 9).
