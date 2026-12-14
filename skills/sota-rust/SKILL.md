---
name: sota-rust
description: >-
  Write, debug or review Rust code and Cargo.toml: ownership, borrow checker,
  lifetimes, traits, errors, async Rust, tokio, channels, unsafe, FFI, Miri, Cargo
  supply chain, subprocesses, paths, serde, profiling, rustfmt, clippy, MSRV, editions
  and formal verification (Kani, Flux, proof harnesses).
license: CC-BY-4.0
metadata:
  source: martinholovsky/SOTA-skills@d5425a76c6ea9c2416bd42d3f031b5407a1f781d
  adapted-for: opencode
---

# SOTA Rust (2026)

## Local integration policy

Read the repository's `AGENTS.md` and manifests first. Use Cargo, rustfmt, and
Clippy as defaults for new Rust work, but preserve an established project
toolchain unless the user requests a migration. Additional gates such as
nextest, cargo-deny, Miri, or an MSRV matrix are risk-based recommendations,
not permission to replace working project conventions unasked.

Prefer the system-installed, PATH-resolved `rustc`, `cargo`, `rustfmt`, and
`clippy`. Check their versions directly and run plain `cargo ...` commands;
do not install, invoke, or recommend rustup or `cargo +toolchain` when the
system toolchain can perform the task. Prefer the installed system Rust version
over downloading, selecting, or recommending a newer version; upgrade only
when the project explicitly requires a version the system compiler does not
satisfy. If a required nightly, target, component, or historical MSRV compiler
is unavailable system-wide, report the missing requirement and ask before
using rustup; in CI, follow the repository's existing toolchain provisioning.

`sota-testing` owns language-agnostic test strategy. `deep-performance-audit`
owns baseline/profile/equivalence methodology; this skill owns Rust-specific
test runner and optimization mechanics.

Use system Rust when it meets project requirements (mid-2026 baseline: ≥1.85, edition
2024 where supported, Tokio 1.x). Verify releases at blog.rust-lang.org. Select rules by
index; use their audit checklist patterns verbatim in AUDIT mode.

## BUILD mode

When writing or modifying Rust code:

1. **Scope the work, load the rules.** Pick the relevant `rules/` files from
   the index. Touching async code? Load 04. Adding a dependency, parsing
   network input? Load 05. Spawning an external program? Load 08. Writing any `unsafe`? Load 03 — no exceptions.
   Proving a parser, decoder or arithmetic function panic- and overflow-free, or touching any
   `#[kani::*]` or Flux `#[spec]`? Load 09.
2. **Design types first.** Newtypes for domain primitives, errors per
   subsystem (thiserror for libs, anyhow for apps), ownership tree before
   `Arc<Mutex<_>>`, public API minimal and borrowed (`&str`/`&[T]` params).
   Parse, don't validate: constructors enforce invariants.
3. **Write to the non-negotiables** (bottom of this file) without being asked.
   They are defaults, not suggestions; deviations carry a written
   justification at the site (e.g. `expect` with invariant message,
   `#[expect(lint, reason = "...")]`, which fails once the exception is stale; [rules/07](rules/07-tooling-ci.md) §1).
4. **Add scaffolding when scope and risk justify it:** consider lints in
   `[lints]`, `deny.toml` + `cargo deny` for deployed artifacts, Miri for
   unsafe code, nextest, MSRV coverage for libraries, and benchmarks for
   claimed-hot paths. See [rules/07](rules/07-tooling-ci.md) §9 for the CI
   shape. Do not add unrelated CI or replace established gates during a
   focused code change.
5. **Verify before claiming done:** run the project's configured fmt, Clippy,
   test, and documentation gates. For new projects, default to `cargo fmt
   --check`, `cargo clippy --all-targets --all-features -- -D warnings`,
   `cargo test` (or `cargo nextest run` + `cargo test --doc` where nextest is
   configured), and `cargo doc` warning-free for libraries. If you wrote
   unsafe, run an applicable Miri test when available. If the crate has Kani
   harnesses, run them (no `cargo kani` available? report it and ask the user
   rather than skip) through the cover gate
   ([rules/09](rules/09-formal-verification.md) §4) — a bare `cargo kani`
   passes vacuous proofs. If you claimed performance, show the benchmark.
6. **Comment intent at decision points** the next reader will question:
   justified clones, cancel-safety of `select!` arms, SAFETY comments,
   channel-capacity choices, poisoning policy.

## AUDIT mode

Apply every rules file’s audit checklist. Justify each N/A in the report; a missing
control can itself be a finding.

When reviewing or auditing existing Rust:

1. **Recon first:** `cargo metadata`/workspace layout (in a checkout you do not trust, every cargo command runs its `rustc-wrapper` and `[build] rustc`, a toolchain its
   `rust-toolchain.toml` names by path, and a registry credential provider: pin `RUSTUP_TOOLCHAIN`
   first, then both, and read with `--no-deps`, [rules/07](rules/07-tooling-ci.md) §4a), `Cargo.toml` profiles
   and features, CI config, `rg 'unsafe' --count-matches`, dependency tree
   (`cargo tree -d`), and `rg -c 'kani::|flux_rs' -t rust .`. Load 09 when proofs are present (audit
   them as controls that can pass vacuously) **or** when a security-critical crate parses untrusted
   input or wraps `unsafe` behind a safe API (§1 decides whether a missing harness is a finding). This decides which rules files to load and where risk
   concentrates (network input? unsafe? async service?).
2. **Run the audit checklists** at the end of each loaded rules file — they
   are ordered grep/clippy hunts with pre-calibrated severities.
3. **Validate every finding**: read the surrounding code; a grep hit is a
   lead, not a finding. Confirm reachability (is the unwrap on an
   attacker-influenced path?) before assigning severity.
4. **Report with the finding format below.** Prefer few, true, prioritized
   findings over volume. Note positive observations where the code is already
   SOTA (prevents "fixes" that regress good decisions).

### Severity conventions

| Severity | Meaning | Examples |
|---|---|---|
| **Critical** | Exploitable now, or UB | reachable UB, unsound safe API, SQLi/path traversal, authn bypass, unwinding across FFI, secrets in logs+repo |
| **High** | Exploitable under realistic conditions, or correctness loss | attacker-reachable panic/OOM (DoS), wrapped arithmetic on untrusted lengths, cancellation data loss, deadlock (`block_on` in async, lock across await), unbounded channels fed by network, missing dep-audit in deployed-service CI |
| **Medium** | Latent defect or eroded defense | missing SAFETY comments, no Miri CI on unsafe crate, swallowed errors (`.ok()`, `filter_map(Result::ok)`) uncommented, untested MSRV, non-additive features, orphaned spawned tasks |
| **Low** | Hygiene, idiom, maintainability | clone-to-satisfy-borrowck, index loops, missing `#[non_exhaustive]`, missing `# Errors` docs, blanket `#[allow]` without reason |

Severity scales with **reachability** (attacker-controlled > user > operator >
build-time) and **blast radius** (process death > request failure > slow).

### Finding format

Expands the compact row `file:line | rule | severity | effort | fix` (use that row form when
rolling findings up across several skills).

```
[SEVERITY] short title
  Where: path/to/file.rs:123 (fn name / module)
  What:  the defect, in one or two sentences
  Why:   concrete consequence (exploit path, failure mode, cost)
  Fix:   specific change — code sketch or named pattern from rules/NN
  Effort: trivial | small | medium | large
  Refs:  rules/NN §M; clippy lint or RUSTSEC id if applicable
```

Group findings by severity, Critical first. End with: checklist coverage (which
rules files were applied), what was *not* reviewed, and quick wins (one-line
fixes with outsized value).

## Rules index

| File | Read this when... |
|---|---|
| [rules/01](rules/01-ownership-and-api-design.md) | Structs, traits, modules and workspaces; borrowing vs cloning/Rc/Arc, newtypes, typestate, builders, sealing/coherence, Eq/Ord invariants, 1.98 PartialOrd, exhaustive matching, iterators. Money in minor units/decimal; NaN/inf, MIN / -1 and Duration conversion. |
| [rules/02](rules/02-errors-and-panics.md) | Error enums, thiserror vs anyhow/eyre, unwrap/expect, context, Option/Result and sentinel defaults. Server, FFI and Drop panics (extern C escape aborts since 1.81); assert! panics, debug_assert! disappears in release. |
| [rules/03](rules/03-unsafe-discipline.md) | Every unsafe change: SAFETY proofs, aliasing, uninitialized data, transmute, FFI lifetimes, restricted values, nulls, callbacks, widths, bindings, opaque handles, leaks/raw ownership, Miri, sanitizers, loom, cargo-geiger and soundness review. |
| [rules/04](rules/04-async-tokio.md) | All async: Tokio spawning, blocking, Send/Sync, select! cancellation, JoinSet/TaskTracker, channels, locks, traits and shutdown. Request state uses task_local!, never thread_local!. |
| [rules/05](rules/05-security-supply-chain.md) | Networking, deployments or dependencies: cargo audit/deny/vet, overflow, panic DoS, secrets, serde limits, edge defaults. URL checks at connect (reqwest dns_resolver, redirects, IP literals), regex escaping/anchors/backtracking, cookies, production debug/tokio-console and raw SQL (sqlx, diesel). Processes → 08. |
| [rules/06](rules/06-performance.md) | Performance claims: samply/perf/flamegraph, criterion/divan, Cow/SmallVec, buffers, clones, iterator fusion, LTO, codegen units, abort, PGO and hash choice vs HashDoS. |
| [rules/07](rules/07-tooling-ci.md) | Setup and CI: Clippy/pedantic, rustfmt, nextest, MSRV, RUSTFLAGS, ancestor .cargo/config.toml, rustc-wrapper, overflow checks, channel/target tier, additive features, docs.rs, edition 2024 (unsafe env::set_var), crates.io Trusted Publishing. Load [sota-testing](../sota-testing/SKILL.md) for every logic build; this file covers runner mechanics. |
| [rules/08](rules/08-external-programs.md) | std::process::Command: argv vs shell, Windows batch files, environment, cwd, kill and wait on every exit, deadlines and output limits. Input evaluation via mlua, rhai or libloading. |
| [rules/09](rules/09-formal-verification.md) | Build and audit proofs: Kani bounds for panics, overflow, indexing and pointers, function/loop contracts, autoharness and Flux refinements. Require trailing cover!() and cover gate against vacuity; check postcondition mutations, unstable flags and unsafe contract soundness. |

## Top-10 non-negotiables

1. **No `unwrap()`/bare `expect()` on production paths.** Propagate with `?` +
   context; `expect("...")` only with a message proving the invariant. An
   attacker-reachable panic is a DoS. ([rules/02](rules/02-errors-and-panics.md))
2. **Every `unsafe` block has a `// SAFETY:` comment** discharging the called
   API's documented preconditions, and lives behind a sound safe abstraction.
   Unsafe code without Miri in CI is unaudited code. ([rules/03](rules/03-unsafe-discipline.md))
3. **Libraries: thiserror enums with `#[source]` chains. Applications:
   anyhow with `.context()`.** Never `anyhow::Error` in a public lib API;
   never silently swallowed errors. ([rules/02](rules/02-errors-and-panics.md))
4. **Never block the async runtime:** no sync I/O, `std::thread::sleep`, or
   sustained CPU inside `async fn`; `spawn_blocking` or a compute pool. No
   `std::sync::MutexGuard` held across `.await`. ([rules/04](rules/04-async-tokio.md))
5. **Every `select!`/timeout/abort path is cancellation-reviewed:** futures
   dropped at any `.await`; cancel-unsafe ops don't go in `select!` arms;
   invariants spanning awaits get drop guards. Spawned tasks are owned
   (JoinSet/TaskTracker), never orphaned. ([rules/04](rules/04-async-tokio.md))
6. **Untrusted input gets checked arithmetic, size limits, and depth limits:**
   `checked_*`/`try_into` on lengths (release mode wraps silently), body-size
   caps before parsing, no `#[serde(untagged)]` or uncapped
   `with_capacity` on hostile data. ([rules/05](rules/05-security-supply-chain.md))
7. **Supply chain is CI-enforced:** `cargo deny`/`cargo audit` on PRs +
   scheduled, `Cargo.lock` committed, new deps vetted (cargo vet or
   documented review), git deps pinned by rev. ([rules/05](rules/05-security-supply-chain.md))
8. **Secrets are typed (`SecretString`/`Zeroizing`), redacted from
   Debug/logs, and compared in constant time** (`ct_eq`). Key material only
   from OS randomness. ([rules/05](rules/05-security-supply-chain.md))
9. **Don't clone to satisfy the borrow checker; don't take owned params you
   only read.** `&str`/`&[T]` in signatures, split borrows, `mem::take`;
   newtypes over primitive obsession; exhaustive matches (no lazy `_ =>` on
   owned enums). ([rules/01](rules/01-ownership-and-api-design.md))
10. **CI gate: fmt + clippy `-D warnings` (triaged pedantic) + nextest +
    doctests + MSRV job + feature-matrix check.** Performance claims require
    benchmarks; release profile (LTO/codegen-units/panic strategy) is a
    deliberate, documented choice. ([rules/06](rules/06-performance.md), 07)
