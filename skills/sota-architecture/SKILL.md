---
name: sota-architecture
description: >-
  Design, extend, refactor or review system architecture for reliability and scale:
  monoliths vs microservices, DDD, bounded contexts, hexagonal/clean architecture,
  distributed systems, event-driven messaging, Kafka, saga/outbox, caching, sharding,
  multi-tenancy, resilience, circuit breakers, retries, 12-factor, feature flags, ADRs
  and anti-patterns.
license: CC-BY-4.0
metadata:
  source: martinholovsky/SOTA-skills@d5425a76c6ea9c2416bd42d3f031b5407a1f781d
  adapted-for: opencode
---

# SOTA Architecture (2026)

## Local integration policy

Read repository instructions and existing architecture decisions first. Don't
propose re-architecture outside the requested change. This skill owns style,
boundaries, distributed-systems, and resilience design. `sota-data-engineering`
owns pipelines and CDC. `sota-async-concurrency` owns in-process concurrency.
`sota-observability` owns telemetry.

Use the rules index for both design and review.

## BUILD mode — designing or writing code

1. **Identify the decision surface.** Before writing code, list the architectural
   decisions in play (style, boundaries, sync/async, datastore, tenancy, caching).
   Use the index below to read the relevant rules files *before* committing to a
   design — minimum: 01 for any new system/service, 03 for anything crossing a
   network, 07 as relevant (know what failure looks like).
2. **Default to boring.** Modular monolith, one database, sync calls within the
   deadline budget, queues only where semantics are async. Escalate complexity
   only when a rule's stated forces apply, and record it.
3. **Write the ADR first** for any Type 1 (hard to reverse) decision: context,
   decision, consequences (must include downsides), rejected alternatives. Put it
   in `docs/adr/`.
4. **Apply rules as you code, not after.** Timeouts/retries/idempotency at every
   integration point as you create it; ports before adapters; tenant_id and trace
   context plumbed from the first commit. Retrofitting these is 10x the cost.
5. **Encode the rules you adopted as fitness functions** (import-rule tests,
   contract tests in CI, SLO alerts) so they survive you.
6. **Before finishing**, run the relevant "Audit checklist" sections from each
   rules file you used against your own output. Fix what fails or document why
   it's accepted (in the ADR).

## AUDIT mode — reviewing existing code or designs

Apply every rules file’s audit checklist. Justify each N/A in the report; a missing
control can itself be a finding.

1. **Scope first.** Identify what you're auditing (whole system, one service, one
   PR) and read the matching rules files from the index. For a full architecture
   audit, work through every rules file; for a PR, pick by topic.
2. **Drive from the checklists.** Every rules file ends with an "Audit checklist"
   of yes/no questions — answer each with evidence (file:line, config, trace),
   never from the README's claims. Use [rules/07](rules/07-anti-patterns-catalog.md) detection signals as concrete
   grep/inspection targets.
3. **Verify mechanically where possible:** grep for client construction without
   timeouts, imports crossing layers, queries missing tenant scoping, `latest`
   image tags, dual-writes (DB write + publish in the same function without an
   outbox), shared DB credentials.
4. **Report every violation as a finding** in this exact format:

   ```
   [SEVERITY] file:line — Rule violated: <rules-file §section, short rule name>
   Evidence: <what you observed>
   Impact: <what fails and when>
   Fix: <specific, smallest correct remediation>
   Effort: trivial | small | medium | large
   ```

5. **Severity conventions:**
   - **Critical** — data loss/corruption, cross-tenant leak, full-outage mechanism, money/security path failing open: missing idempotency on payments, business data only in cache, shared-DB writes, liveness probe checking the DB, secrets in git, no owning team.
   - **High** — outage-magnifier or rollback-blocker: missing timeouts on hot paths, retry multiplication, lockstep deploys, breaking schema changes, sync chains > 2 on revenue paths, DLQ without alerting, missing read-your-writes on user-visible saves.
   - **Medium** — erodes evolvability/operability: leaky abstractions, anemic core domain, stale feature flags, missing ADRs, event spaghetti without cycles, unscoped shared libs.
   - **Low** — hygiene: naming drifting from ubiquitous language, missing runbook sections, unjittered crons that haven't yet caused incidents.
   - When in doubt between two severities on a revenue-, security-, or data-touching path, pick the higher.
6. **Summarize** findings by severity with counts, then list the top 3 structural
   themes (not symptoms) and the order to fix them (Critical correctness →
   rollback/deploy safety → evolvability).

## Rules index

| File | Read this when... | Topics |
|---|---|---|
| [rules/01](rules/01-architecture-styles-and-decisions.md) | System style, splits/merges and CI gates | Monolith, services, serverless, extraction/retirement, Conway, strangler, buy/build, ADRs, fitness functions, Type 1/2 decisions. Monorepos: enforced visibility and CODEOWNERS, workspace locks, affected CI and global inputs. |
| [rules/02](rules/02-domain-modeling-and-boundaries.md) | Domain design, layering and vendors | Context maps, ubiquitous language, aggregates, invariants, ports/adapters, inward dependencies, ACLs, events, value objects, absence/sentinel probes, repositories, optimistic concurrency, anemic or god models. |
| [rules/03](rules/03-distributed-systems-and-events.md) | Any network or queue boundary | CAP/PACELC, idempotency, duplicates, exactly-once, outbox/inbox, saga orchestration and ordering, external reconciliation, events vs commands, CQRS/event sourcing, DLQs, backpressure, schema evolution and contract tests, IDs/time, leases/locks, protocol model checking (TLA+/TLC, P, Quint). |
| [rules/04](rules/04-resilience-and-failure-design.md) | Integrations, incidents and production readiness | Deadlines, jitter/retry budgets, breakers, bulkheads, degradation, fail open/closed, shedding, health probes, chaos, SLOs, rollback/restart, stampedes and RTO/RPO. |
| [rules/05](rules/05-scalability-state-and-data.md) | Scale, isolation and read-after-write | Statelessness, autoscaling, DB scaling, replica lag, cache tiers/invalidation, shard keys, retention, tenancy, workload separation, async jobs and presigned blobs. |
| [rules/06](rules/06-cloud-native-config-and-delivery.md) | Operations, deployment and migration safety | 12-factor, immutable builds, config/secrets, GitOps, disposability, logs/metrics/traces/SLOs, backing services, parity, flags, progressive delivery, expand/contract, runbooks and costs. |
| [rules/07](rules/07-anti-patterns-catalog.md) | Every audit and build prevention | Signals, fixes and severity for distributed monoliths, shared DBs/libs, god services, premature splits, leaky abstractions, sync chains, tangled events, cache-as-truth and resume-driven design. |

## Top-10 non-negotiables

Check these on every build and every audit, regardless of scope:

1. **Every remote call has an explicit timeout**, sized from measured latency, fitting the edge deadline budget. (04 §1)
2. **Every message handler and retried operation is idempotent**, with dedupe state committed atomically with the state change. (03 §2)
3. **No dual-writes**: DB state change + event publish happen via outbox/CDC, never as two independent writes. (03 §4)
4. **One writer-owner per table**; services never integrate through a shared database. (07 §2)
5. **Dependencies point inward**: domain imports no framework/ORM/vendor/transport types — enforced by an automated architecture test, not convention. (02 §5)
6. **Retries are bounded, jittered, idempotent-only, and owned by exactly one layer** per edge. (04 §2)
7. **Every queue has bounded size, a DLQ with alerting, and a tested redrive procedure.** (03 §7)
8. **Tenant/user scoping is enforced below application code** (RLS or mandatory scoped layer) and present in every query, cache key, message, and log line. (05 §7)
9. **Cross-service contracts (APIs and events) are versioned with CI compatibility checks**; changes are expand/contract; previous code version must still run (rollback-safe). (03 §8, 06 §7)
10. **Every Type 1 decision has an ADR with consequences and rejected alternatives**, and every prod component has exactly one owning team. (01 §4, §7)

A violation of any of these is at minimum High severity; most are Critical on
data-, money-, or security-touching paths.
