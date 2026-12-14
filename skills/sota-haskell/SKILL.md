---
name: sota-haskell
description: >-
  Write or audit Haskell source, .cabal files, cabal.project and dependencies. Covers
  GHCup, GHC extensions, HLS, types, totality, laziness, strictness, exceptions,
  async/STM, FFI, security, profiling, Hspec, Tasty, QuickCheck, Haddock, HLint,
  Fourmolu, Hackage and CI.
license: MIT
metadata:
  source: local synthesis from GHC, Cabal, GHCup, Hackage, and ecosystem documentation
  maintained-for: opencode
---

# SOTA Haskell (2026)

## Local integration policy

Read `AGENTS.md`, `.cabal` files, `cabal.project*`, CI, formatter/linter config,
and the declared compiler range before changing code. For greenfield work,
prefer **GHCup** for GHC, Cabal, and HLS installation; **Cabal** for builds,
dependency solving, tests, benchmarks, and packaging; **Fourmolu** for
formatting; and **HLint** for reviewed suggestions. Do not introduce Stack or
Nix as the default package/build interface. Preserve an effective established
Stack, Nix, Ormolu, stylish-haskell, test framework, or CI workflow unless the
user requests migration. A different working toolchain is not an audit finding.

Determine the latest stable compiler from current official GHC/GHCup metadata
at the time of the task. Do not infer it from this file or silently install or
switch compilers. As verified in July 2026, GHC 9.14.1 is latest stable; this is
a dated example, not a permanent pin. For an existing repository, honor its
declared GHC and `base` compatibility. Confirm HLS and dependency support before
adopting a newly released GHC.

This skill owns Haskell semantics, compiler/package mechanics, and runner
syntax. `sota-testing` owns language-neutral test strategy and suite health;
`sota-code-security` owns cross-language trust-boundary architecture;
`sota-sandboxing` owns isolation for hostile compilation/execution; and
`deep-performance-audit` owns baseline/profile/equivalence methodology.

Read this entry fully, then only relevant rules. Verify checklist hits against
surrounding code, evaluation, ownership, compatibility and data flow.

## BUILD mode

1. Check GHC/base bounds, `tested-with`, project/freeze files, flags, CI matrix and
   installed GHC/Cabal versions. Use verified stable GHC via GHCup and Cabal for new
   projects; confirm ecosystem support. Align docs and CI with tested bounds. Review app
   plans; test published library ranges.
2. Use ADTs, validated newtypes, private/smart constructors, explicit exports and small
   capability classes. Require lawful instances and documented coherence for
   orphans/overlaps. Minimize APIs; document strictness, exceptions, effects and
   complexity.
3. At public or hostile boundaries require total functions and typed failures unless a
   local invariant is proved and tested. Catch narrowly. Bracket resources under sync
   and async exceptions; stream instead of lazy I/O. Require ownership or measurements
   for strictness.
4. Scope threads with `withAsync` or structured combinators, observe failures, preserve
   async exceptions, keep STM invariants atomic, bound queues/fan-out and test finite
   shutdown.
5. Review and isolate `unsafePerformIO`, `unsafeCoerce`, FFI, Template Haskell, plugins
   and custom setup. Use tiny safe wrappers, prove ABI/lifetimes and sandbox untrusted
   builds beyond Safe Haskell. Bound bytes, depth, counts, decompression, allocations,
   process output and parsing time before expensive work. Require argv, capability-safe
   paths and connect-time destination checks.

6. **Test behavior.** Use the established Hspec/Tasty/HUnit suite, QuickCheck
   for laws and state machines, deterministic regression tests for shrunk
   failures, and build/test of the exact clean distribution before release. Load
   `sota-testing` for non-trivial test design.
7. **Measure performance.** Start with optimized representative baselines and
   `+RTS -s`; use eventlogs, cost-centre/heap profiles, and Criterion as the
   hypothesis requires. Justify `INLINE`; benchmark before and after with
   equivalent forcing and outputs before claiming improvement.
8. **Verify with project gates.** Use repository commands first. Greenfield
   baseline: Fourmolu check, HLint, `cabal check`, `cabal build all`, `cabal
   test all`, and `cabal haddock all`; run benchmarks, coverage, source-tarball,
   lower-bound, FFI sanitizer, or compiler-matrix gates when scope warrants.

## AUDIT mode

1. **Recon first.** Inventory `.hs`/`.lhs`/`.hsc`/`.chs` and `.cabal` files,
   project/freeze files, GHC/Cabal versions, components, dependency plan,
   extensions, CI, unsafe/FFI/TH code, test suites, and runtime options.
2. **Run configured gates before supplemental tools.** Existing build, test,
   format, lint, docs, and packaging commands are authoritative. Do not impose a
   greenfield Fourmolu or HLint policy on an unrelated legacy review.
3. **Apply relevant audit checklists.** Treat `rg`, HLint, compiler warnings,
   dependency reports, profiles, and coverage as heat maps. A partial function,
   raw `forkIO`, lazy value, orphan instance, or `unsafe` call may be justified
   by a local invariant; verify it.
4. **Trace non-local semantics.** Confirm what is forced and when, who owns each
   resource/thread, which exceptions can arrive, whether queues and input are
   bounded, and whether public compatibility claims match CI.
5. **Separate defects from preferences.** Report crashes, leaks, deadlocks,
   data loss, injection, unsound abstraction, false bounds, and measured
   regressions. Do not inflate alternate formatters, test frameworks, effect
   styles, Stack/Nix use, or extension choices into defects by themselves.
6. **Report evidence and confidence.** Quote the relevant line, explain the
   concrete failure path, and distinguish confirmed behavior from a suspected
   lead requiring runtime, compiler, or dependency evidence.

### Severity conventions

| Severity | Meaning | Examples |
|---|---|---|
| CRITICAL | Direct compromise, arbitrary code, memory unsafety, or destructive corruption | shell injection; attacker-controlled build/plugin execution with secrets; proven `unsafeCoerce`/FFI type or lifetime violation; auth bypass |
| HIGH | Realistic exploit or production-breaking correctness failure | unbounded hostile input/queue causing OOM; async-exception resource leak or deadlock; swallowed cancellation; path traversal/TOCTOU; public partiality reachable from untrusted data; false compatibility causing release failure |
| MEDIUM | Latent defect or materially weakened defense | orphaned child; lazy state space leak; inaccurate dependency lower bound; unchecked process exit; unreviewed TH/custom setup; missing clean-sdist test for a release |
| LOW | Maintainability, portability, or hygiene risk | broad exports; undocumented partial invariant; stale extension; unscoped or stale HLint/`-Wno-` suppression; missing Haddock contract |
| INFO | Useful observation without required action | optional tooling consolidation; future compiler support opportunity |

Severity scales with reachability, attacker control, data/resource loss, and
blast radius. Confidence is **confirmed** when the relevant data, evaluation,
ownership, or build path was traced and **suspected** when more evidence is
required.

### Finding format

```text
[SEVERITY/confidence] short title
  Where: src/Example.hs:42 (module/function/component)
  Issue: defect and relevant data, evaluation, or ownership flow
  Impact: concrete exploit, crash, leak, deadlock, compatibility, or operational cost
  Evidence: offending code plus observed compiler/runtime/profile behavior
  Fix: smallest specific correction; cite rules/NN section
  Effort: trivial | small | medium | large
```

Group findings by severity. End with commands run, rule files applied,
explicitly clean areas, and anything not reviewed.

## Rules index

| File | Read this when... |
|---|---|
| [rules/01](rules/01-tooling-project-dependencies.md) | Selecting GHC/GHCup/Cabal/HLS; scaffolding packages or workspaces; editing `.cabal`, `cabal.project`, freeze files, bounds, formatter/linter config, or dependency plans |
| [rules/02](rules/02-types-api-design.md) | Designing ADTs, newtypes, classes, instances, modules, export lists, deriving, roles, extensions, public compatibility, Haddock APIs, or money/identifier representation |
| [rules/03](rules/03-evaluation-errors-resources.md) | Reasoning about laziness, strictness, bottom, partial functions, typed errors, exceptions, async exceptions, failures that escape handlers, resource cleanup, streaming, Text, or ByteString |
| [rules/04](rules/04-concurrency-parallelism.md) | Using async/forkIO, STM, MVar, queues, cancellation, masking, parallel strategies, capabilities, worker pools, or graceful shutdown |
| [rules/05](rules/05-security-ffi-supply-chain.md) | Handling hostile input, paths, temp files, commands, archives, secrets, outbound URLs (SSRF), regexes, runtime code loading, unsafe functions, Template Haskell/plugins/custom Setup, Safe Haskell, FFI, native lifetimes, dependency adoption/advisories, or debug surface in release artifacts |
| [rules/06](rules/06-performance.md) | Investigating CPU, allocation, residency, GC, laziness, data structures, fusion, concurrency scaling, Criterion benchmarks, Core, or performance claims |
| [rules/07](rules/07-testing-ci-packaging.md) | Writing/running Cabal tests, Hspec/Tasty/HUnit, QuickCheck, golden tests, HPC, doctest/Haddock, compiler matrices, lower bounds, source distributions, Hackage releases, or provenance |

## Primary references

- https://downloads.haskell.org/ghc/latest/docs/users_guide/
- https://www.haskell.org/ghcup/
- https://cabal.readthedocs.io/en/stable/
- https://hackage.haskell.org/
- https://github.com/haskell/security-advisories
- https://fourmolu.github.io/
- https://github.com/ndmitchell/hlint
- https://haskell-language-server.readthedocs.io/
