---
name: sota-testing
description: >-
  Design test strategy, write unit/integration/e2e tests or audit suites. Covers TDD,
  BDD, acceptance criteria, determinism, mocks, fixtures, Testcontainers, contracts,
  UI selectors, property tests, fuzzing, mutation, snapshots, flaky tests, coverage,
  sharding, CI and security testing (WSTG, authorization, abuse cases, DAST).
license: CC-BY-4.0
metadata:
  source: martinholovsky/SOTA-skills@d5425a76c6ea9c2416bd42d3f031b5407a1f781d
  adapted-for: opencode
---

# SOTA Testing (2026)

Read repository instructions first. This skill owns language-agnostic test
strategy, design, doubles, test data, and suite health. Language skills own
runner mechanics, `debug-loop` owns the debugging sequence,
`deep-performance-audit` owns benchmarking methodology, and
`sota-code-security` owns the vulnerability knowledge security tests encode.

Expert-level, language-agnostic rules for producing and auditing production test
suites. Per-language runner/tooling details (pytest, go test, cargo test, bun test,
vitest/jest, and similar) live in the language skills ([`sota-python`](../sota-python/SKILL.md), [`sota-golang`](../sota-golang/SKILL.md),
[`sota-rust`](../sota-rust/SKILL.md), `sota-typescript`) — this skill defines the strategy,
design discipline, and quality bar those tools execute against. Every rule
states the *why*; every rules file ends with an audit checklist of yes/no
questions and grep-able smells.

Justify rule deviations in an explicit comment. Audit by checklist and report violations
by severity in the format below.

## BUILD mode

1. Before writing tests, read the rules files relevant to the layer you are
   testing (see index). A service touching HTTP + DB + a message queue needs
   `01`, `02`, `03`, `04`.
2. Apply the relevant **top-10 non-negotiables** (below); do not add unrelated
   test infrastructure outside the requested change.
3. Decide the suite shape FIRST ([`rules/01`](rules/01-strategy-and-shape.md)): what counts as a unit here, where
   the integration boundary is, which 3–10 flows deserve e2e. Write that
   decision down for new or materially restructured suites. A focused test
   change does not require new strategy documentation.
4. New test code is production code: same review bar, same lint rules, no
   `TODO: assert something` placeholders. A merged test with no assertion is
   worse than no test — it manufactures false confidence.
5. Write tests alongside the code, not after the PR is "done". For bug fixes,
   write the failing test first — it is the only proof the fix fixes anything.
6. Default to real dependencies in containers over mocks for anything with
   I/O semantics you don't own (DBs, brokers, caches) — see [`rules/04`](rules/04-integration-contract-system.md).
7. When generating code for a test that legitimately violates a rule (e.g. a
   sleep in a test that verifies a timeout), comment why inline.

## AUDIT mode

Apply every rules file’s audit checklist. Justify each N/A in the report; a missing
control can itself be a finding.

Audit the suite, not just the tests: shape, doubles discipline, data
management, CI health, and what is *missing* (untested risk) all count.

**Severity conventions:**

- **Critical** — the suite lies: assertion-free tests, tests that can't fail
  (always-green), mocks asserting mock behavior, disabled/skipped tests hiding
  known-broken production behavior, coverage gates gamed by meaningless tests.
- **High** — the suite is unreliable or unmaintainable at current trajectory:
  shared mutable state between tests, order-dependent tests, real
  time/network/randomness without injection, flaky tests un-quarantined and
  retried-to-green, e2e suite owning logic the unit layer should own,
  mocking internals so refactors break hundreds of tests.
- **Medium** — quality erosion: mystery-guest fixtures, multi-behavior tests,
  snapshot dumps nobody reviews, sleeps instead of waits, fixture data with
  irrelevant noise, missing negative-path tests on critical flows.
- **Low** — style/hygiene: weak names, redundant assertions, minor AAA
  violations, missing parameterization of near-duplicate tests.

**Finding format** (one per line):

```
file:line | rule-id | severity | finding and concrete fix
```

Example:

```
tests/orders_test.py:88 | 02-determinism | High | uses datetime.now(); inject a fixed clock so the test cannot fail at month boundaries
tests/api/user.spec.ts:12 | 03-mock-boundary | High | mocks internal UserValidator; test the real validator, mock only the HTTP gateway
```

End every audit with: findings table, top-3 risks, and a prioritized fix list
(quick wins vs structural).

## Rules index

| File | Read this when... |
|------|-------------------|
| [rules/01](rules/01-strategy-and-shape.md) | choosing pyramid/trophy/honeycomb, defining unit vs integration boundaries, deciding what NOT to test, risk-based prioritization, budgeting test cost |
| [rules/02](rules/02-test-design-quality.md) | writing or reviewing any test: behavior-over-implementation, AAA, naming, one logical assertion, determinism (clock/random/network — incl. **proving hermeticity by running the suite with egress blocked**, and tests that pass because a real call succeeded), test smells catalog (assertion-free, tautological, the liar, mystery guest, resource optimism), snapshot discipline |
| [rules/03](rules/03-doubles-and-test-data.md) | deciding mock vs fake vs stub, fixing over-mocked suites, building test data (builders/factories vs fixtures), seeding test DBs, using production data |
| [rules/04](rules/04-integration-contract-system.md) | testing against real DBs/brokers (Testcontainers-style), contract testing between services (Pact, schema-based), API testing, migrations, message/queue tests, ephemeral environments, and **a bench that fails silently — including a green run that quietly ran fewer tests** |
| [rules/05](rules/05-e2e-and-ui.md) | building or pruning an e2e suite: critical-path selection, selector strategy, auto-waiting, page objects/screenplay, visual regression, when to delete e2e tests |
| [rules/06](rules/06-property-fuzzing-mutation.md) | going beyond examples: property-based testing (what properties to encode), fuzzing parsers, mutation testing ROI — **including that the revert is part of the probe**, not cleanup — approval testing for legacy code, chaos pointer |
| [rules/07](rules/07-suite-health-and-ci.md) | flaky-test policy and quarantine, coverage philosophy (ratchets not targets), speed budgets, parallelization correctness **and the opposite case of two independent runs sharing one database**, CI sharding, failure triage, **a threshold measured on one population and asserted over a pooled one**, **a PR-diff check that routes deleted, skipped or weakened tests to human sign-off** |
| [rules/08](rules/08-bdd-spec-by-example.md) | BDD / specification by example: Given-When-Then done declaratively, the three-amigos value (and when there's no cross-role audience), outside-in double loop with TDD, scenario-explosion and UI-script anti-patterns, Gherkin tooling, and tracing scenarios to acceptance criteria |
| [rules/09](rules/09-security-testing.md) | security testing as a test type: WSTG as the verification map, the security-regression set (IDOR/BOLA, BFLA, authn/session, injection, mass-assignment, rate-limit, SSRF, tenant isolation run as the production DB role and pooler, cross-identity cache tests), **a role × method × path authz matrix, OpenAPI-derived auth negatives and a test that the enforcer is still wired**, independent authorship of security tests, business-logic/abuse-case tests from threat models, where SAST/DAST/fuzz fit and their ceiling, security-critical coverage floor, stack fingerprinting and external recon, WebSocket and message-size tests, the penetration-testing process and manual REST technique, security stress runs, logging kept on during security runs. Pairs with [`sota-code-security`](../sota-code-security/SKILL.md), threat-modeling guidance, and CI analysis-gate controls |

## Per-language detail

This skill holds test strategy and design. Each language skill carries the mechanics — its runner, fixtures, coverage, fuzzing and CI flags — in one file. Read it beside this one whenever the suite is in that language:

| Language | File |
|---|---|
| Python | [`sota-python` rules/07](../sota-python/rules/07-frameworks-testing.md) |
| Go | [`sota-golang` rules/07](../sota-golang/rules/07-tooling-ci.md) |
| Rust | [`sota-rust` rules/07](../sota-rust/rules/07-tooling-ci.md) |
| Swift | [`sota-swift` rules/08](../sota-swift/rules/08-tooling-ci-testing.md) |
| JavaScript / TypeScript | `sota-typescript` |
| Perl | `sota-perl` |
| Haskell | `sota-haskell` |

Other languages: use that ecosystem's own test-runner and CI guidance.

## Top-10 non-negotiables

1. Prove each test goes red during development. Passing after deletion or inversion of
   the subject is Critical.
2. Test behavior via public interfaces; pure refactors must preserve tests.
3. Unit tests inject clocks, seed/inject randomness and fake networks.
4. Require isolation: no shared mutable state; pass alone, reordered and in parallel.
5. Mock only owned architectural boundaries, never internals. Wrap external types and
   verify fakes against reality.
6. Name each test as a specification of one logical behavior.
7. Integration tests use real dependencies (DB, broker, cache), not semantic substitutes.
8. Keep E2E small: smoke and critical money paths. Push other cases down. Use
   role/testid selectors and auto-wait, never sleeps.
9. Quarantine flakes within a day with owner and expiry. No indefinite retries or
   deletion without root-cause label (order, async, time, infra, test or product bug).
10. Ratchet coverage without decreases. Inspect gaps; never test for numbers alone.
    Require higher coverage and negative security tests for identity/access, crypto,
    parsing, money/quotas, tenancy and untrusted data (rules/09).
